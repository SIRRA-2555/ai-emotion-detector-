const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const auth = require('../middleware/auth');
const User = require('../models/User');
const Progress = require('../models/Progress');
const ChatHistory = require('../models/ChatHistory');
const EmotionLog = require('../models/EmotionLog');
const UploadedFile = require('../models/UploadedFile');
const { transcribeAudio, analyzeTextSentiment, generateAdaptiveResponse, generateStreamingResponse, generateSpeech } = require('../services/openai');

// Ensure upload directory exists
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer storage config
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname || '.webm'));
  }
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// Helper: Process conversation turn, update DB records
const processConversationTurn = async (userId, userText, subject, progress, chatHistoryList, faceEmotion = null, focusLevel = null, engagementScore = null, openAIKeyOverride = null, fileId = null, fileName = null, fileType = null, originalText = null, studyMode = 'Focus Mode') => {
  // Generate adaptive tutoring feedback
  const aiResult = await generateAdaptiveResponse(chatHistoryList, userText, subject, progress, faceEmotion, focusLevel, openAIKeyOverride, studyMode);
  
  const { emotion, faceEmotion: returnedFaceEmotion, textSentiment, textConfidence, strategy, response: replyText, topic, isTopicWeak, isTopicStrong, xpGained } = aiResult;

  // Save User Chat entry
  const userChat = new ChatHistory({
    userId,
    role: 'user',
    text: originalText || userText,
    emotion: faceEmotion || 'Neutral', // legacy support
    faceEmotion: faceEmotion || 'Neutral',
    textSentiment: textSentiment || 'Neutral',
    textConfidence: textConfidence || 75,
    fileId: fileId || null,
    fileName: fileName || null,
    fileType: fileType || null
  });
  await userChat.save();

  // Save Assistant Chat entry
  const assistantChat = new ChatHistory({
    userId,
    role: 'assistant',
    text: replyText,
    strategy
  });
  await assistantChat.save();

  // Save Emotion log entry
  const emotionLog = new EmotionLog({
    userId,
    emotion: faceEmotion || 'Neutral',
    focusLevel: focusLevel !== null ? Number(focusLevel) : 100,
    engagementScore: engagementScore !== null ? Number(engagementScore) : 80,
    textSnippet: (originalText || userText).substring(0, 100)
  });
  await emotionLog.save();

  // Award XP and update levels
  const user = await User.findById(userId);
  if (user) {
    user.profile.xp += xpGained;
    user.profile.level = Math.floor(user.profile.xp / 100) + 1;
    user.profile.lastActive = new Date();
    await user.save();
  }

  // Update Progress XP logs & strength/weak topics
  const todayStr = new Date().toISOString().split('T')[0];
  const logIndex = progress.dailyXPLogs.findIndex(log => log.date === todayStr);
  if (logIndex > -1) {
    progress.dailyXPLogs[logIndex].xp += xpGained;
  } else {
    progress.dailyXPLogs.push({ date: todayStr, xp: xpGained });
  }

  // Update topics classification based on emotion reasoning
  const cleanTopic = topic.trim();
  if (isTopicWeak) {
    progress.strongTopics = progress.strongTopics.filter(t => t.toLowerCase() !== cleanTopic.toLowerCase());
    if (!progress.weakTopics.some(t => t.toLowerCase() === cleanTopic.toLowerCase())) {
      progress.weakTopics.push(cleanTopic);
    }
    progress.masteryLevel = Math.max(0, progress.masteryLevel - 2);
  } else if (isTopicStrong) {
    progress.weakTopics = progress.weakTopics.filter(t => t.toLowerCase() !== cleanTopic.toLowerCase());
    if (!progress.strongTopics.some(t => t.toLowerCase() === cleanTopic.toLowerCase())) {
      progress.strongTopics.push(cleanTopic);
    }
    progress.masteryLevel = Math.min(100, progress.masteryLevel + 3);
  }

  // Update emotional profile
  if (emotion === 'Frustrated') progress.emotionalProfile.frustrationCount += 1;
  if (emotion === 'Confused') progress.emotionalProfile.confusionCount += 1;
  if (emotion === 'Sad') progress.emotionalProfile.sadnessCount += 1;
  if (emotion === 'Happy') progress.emotionalProfile.happyCount += 1;

  await progress.save();

  // Optionally generate speech using OpenAI TTS
  let audioBase64 = null;
  const audioBuffer = await generateSpeech(replyText, openAIKeyOverride);
  if (audioBuffer) {
    audioBase64 = audioBuffer.toString('base64');
  }

  return {
    userText: originalText || userText,
    replyText,
    emotion,
    strategy,
    xpGained,
    audioBase64,
    subject: progress.subject,
    masteryLevel: progress.masteryLevel
  };
};

// @route    POST api/tutor/chat
// @desc     Standard text chat tutoring session (non-streaming)
// @access   Private
router.post('/chat', auth, async (req, res) => {
  const { text, message, faceEmotion, focusLevel, engagementScore, fileId, studyMode } = req.body;
  const userMessage = message || text;

  if (!userMessage) {
    return res.status(400).json({ msg: 'Please provide text or message parameter' });
  }

  try {
    const progress = await Progress.findOne({ userId: req.user.id });
    const chatHistoryList = await ChatHistory.find({ userId: req.user.id, deletedAt: null }).sort({ timestamp: 1 });
    const user = await User.findById(req.user.id);

    if (!progress || !user) {
      return res.status(404).json({ msg: 'User progress stats not found' });
    }

    const keyOverride = req.headers['x-openai-key-override'] || null;

    let finalUserMessage = userMessage;
    let attachedFile = null;
    if (fileId) {
      attachedFile = await UploadedFile.findById(fileId);
      if (attachedFile) {
        finalUserMessage = `[Attached File: ${attachedFile.originalName} (${attachedFile.fileType})]\nContent:\n${attachedFile.extractedText}\n\n${userMessage}`;
      }
    }

    const result = await processConversationTurn(
      req.user.id, 
      finalUserMessage, 
      user.profile.subject, 
      progress, 
      chatHistoryList,
      faceEmotion,
      focusLevel !== undefined ? Number(focusLevel) : null,
      engagementScore !== undefined ? Number(engagementScore) : null,
      keyOverride,
      fileId || null,
      attachedFile ? attachedFile.originalName : null,
      attachedFile ? attachedFile.fileType : null,
      userMessage,
      studyMode || 'Focus Mode'
    );

    res.json(result);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error processing chat interaction');
  }
});

// @route    POST api/tutor/chat/stream
// @desc     SSE streaming text chat — sends tokens in real-time
// @access   Private
router.post('/chat/stream', auth, async (req, res) => {
  const { text, message, faceEmotion, focusLevel, engagementScore, fileId, studyMode } = req.body;
  const userMessage = message || text;

  if (!userMessage) {
    return res.status(400).json({ msg: 'Please provide text or message parameter' });
  }

  try {
    const progress = await Progress.findOne({ userId: req.user.id });
    const chatHistoryList = await ChatHistory.find({ userId: req.user.id, deletedAt: null }).sort({ timestamp: 1 });
    const user = await User.findById(req.user.id);

    if (!progress || !user) {
      return res.status(404).json({ msg: 'User progress stats not found' });
    }

    const keyOverride = req.headers['x-openai-key-override'] || null;

    let finalUserMessage = userMessage;
    let attachedFile = null;
    if (fileId) {
      attachedFile = await UploadedFile.findById(fileId);
      if (attachedFile) {
        finalUserMessage = `[Attached File: ${attachedFile.originalName} (${attachedFile.fileType})]\nContent:\n${attachedFile.extractedText}\n\n${userMessage}`;
      }
    }

    // Set SSE headers
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no'
    });

    const { sentiment: textSentiment, confidence: textConfidence } = await analyzeTextSentiment(userMessage, keyOverride);

    // Save user message to history
    const userChat = new ChatHistory({
      userId: req.user.id,
      role: 'user',
      text: userMessage,
      emotion: faceEmotion || 'Neutral', // legacy support
      faceEmotion: faceEmotion || 'Neutral',
      textSentiment: textSentiment || 'Neutral',
      textConfidence: textConfidence || 75,
      fileId: fileId || null,
      fileName: attachedFile ? attachedFile.originalName : null,
      fileType: attachedFile ? attachedFile.fileType : null
    });
    await userChat.save();

    // Stream the response
    const result = await generateStreamingResponse(
      res,
      chatHistoryList,
      finalUserMessage,
      user.profile.subject,
      progress,
      faceEmotion,
      focusLevel !== undefined ? Number(focusLevel) : null,
      keyOverride,
      studyMode || 'Focus Mode'
    );

    // After streaming completes, save assistant response and update records
    const assistantChat = new ChatHistory({
      userId: req.user.id,
      role: 'assistant',
      text: result.response,
      strategy: result.strategy
    });
    await assistantChat.save();

    // Save emotion log
    const emotionLog = new EmotionLog({
      userId: req.user.id,
      emotion: result.emotion,
      focusLevel: focusLevel !== undefined ? Number(focusLevel) : 100,
      engagementScore: engagementScore !== undefined ? Number(engagementScore) : 80,
      textSnippet: userMessage.substring(0, 100)
    });
    await emotionLog.save();

    // Award XP
    const xpGained = result.xpGained || 15;
    if (user) {
      user.profile.xp += xpGained;
      user.profile.level = Math.floor(user.profile.xp / 100) + 1;
      user.profile.lastActive = new Date();
      await user.save();
    }

    // Update progress
    const todayStr = new Date().toISOString().split('T')[0];
    const logIndex = progress.dailyXPLogs.findIndex(log => log.date === todayStr);
    if (logIndex > -1) {
      progress.dailyXPLogs[logIndex].xp += xpGained;
    } else {
      progress.dailyXPLogs.push({ date: todayStr, xp: xpGained });
    }

    const cleanTopic = (result.topic || '').trim();
    if (result.isTopicWeak && cleanTopic) {
      progress.strongTopics = progress.strongTopics.filter(t => t.toLowerCase() !== cleanTopic.toLowerCase());
      if (!progress.weakTopics.some(t => t.toLowerCase() === cleanTopic.toLowerCase())) {
        progress.weakTopics.push(cleanTopic);
      }
      progress.masteryLevel = Math.max(0, progress.masteryLevel - 2);
    } else if (result.isTopicStrong && cleanTopic) {
      progress.weakTopics = progress.weakTopics.filter(t => t.toLowerCase() !== cleanTopic.toLowerCase());
      if (!progress.strongTopics.some(t => t.toLowerCase() === cleanTopic.toLowerCase())) {
        progress.strongTopics.push(cleanTopic);
      }
      progress.masteryLevel = Math.min(100, progress.masteryLevel + 3);
    }

    if (result.emotion === 'Frustrated') progress.emotionalProfile.frustrationCount += 1;
    if (result.emotion === 'Confused') progress.emotionalProfile.confusionCount += 1;
    if (result.emotion === 'Sad') progress.emotionalProfile.sadnessCount += 1;
    if (result.emotion === 'Happy') progress.emotionalProfile.happyCount += 1;

    await progress.save();

  } catch (err) {
    console.error('Streaming chat error:', err.message);
    if (!res.headersSent) {
      res.status(500).send('Server error processing streaming chat');
    }
  }
});

// @route    POST api/tutor/voice
// @desc     Upload audio recording, run Whisper, run adaptive tutoring
// @access   Private
router.post('/voice', [auth, upload.single('audio')], async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ msg: 'No audio recording file uploaded' });
  }

  const filePath = req.file.path;
  const { faceEmotion, focusLevel, engagementScore, studyMode } = req.body;

  try {
    const keyOverride = req.headers['x-openai-key-override'] || null;

    // 1. Transcribe audio with Whisper
    const transcription = await transcribeAudio(filePath, keyOverride);

    // 2. Fetch context
    const progress = await Progress.findOne({ userId: req.user.id });
    const chatHistoryList = await ChatHistory.find({ userId: req.user.id, deletedAt: null }).sort({ timestamp: 1 });
    const user = await User.findById(req.user.id);

    if (!progress || !user) {
      // Clean file
      fs.unlinkSync(filePath);
      return res.status(404).json({ msg: 'User progress stats not found' });
    }

    // 3. Process dialogue turn using transcribed text
    const result = await processConversationTurn(
      req.user.id, 
      transcription, 
      user.profile.subject, 
      progress, 
      chatHistoryList,
      faceEmotion,
      focusLevel !== undefined ? Number(focusLevel) : null,
      engagementScore !== undefined ? Number(engagementScore) : null,
      keyOverride,
      null, null, null, null,
      studyMode || 'Focus Mode'
    );

    // 4. Delete temp file async
    fs.unlink(filePath, (err) => {
      if (err) console.error("Error deleting temp audio file:", err);
    });

    res.json(result);

  } catch (err) {
    // Clean file in case of crash
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    console.error(err.message);
    res.status(500).send('Server error processing speech interaction: ' + err.message);
  }
});

// @route    GET api/tutor/history
// @desc     Get all past dialogue logs
// @access   Private
router.get('/history', auth, async (req, res) => {
  try {
    const history = await ChatHistory.find({ userId: req.user.id, deletedAt: null }).sort({ timestamp: 1 }).limit(100);
    res.json(history);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error fetching history');
  }
});

// @route    DELETE api/tutor/history
// @desc     Soft clear active tutoring chat history logs (moved to Recently Deleted for 30 days)
// @access   Private
router.delete('/history', auth, async (req, res) => {
  try {
    await ChatHistory.updateMany(
      { userId: req.user.id, deletedAt: null },
      { $set: { deletedAt: new Date() } }
    );
    
    // Also reset progress stats slightly to original levels for safety
    const progress = await Progress.findOne({ userId: req.user.id });
    if (progress) {
      progress.masteryLevel = 10;
      progress.weakTopics = ['Introduction to ' + progress.subject];
      progress.strongTopics = [];
      await progress.save();
    }

    res.json({ msg: 'Tutoring session history cleared and moved to Recently Deleted' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error clearing history');
  }
});

// @route    GET api/tutor/history/deleted
// @desc     Get all soft-deleted dialogue logs (Recently Deleted)
// @access   Private
router.get('/history/deleted', auth, async (req, res) => {
  try {
    const deletedHistory = await ChatHistory.find({ userId: req.user.id, deletedAt: { $ne: null } })
      .sort({ deletedAt: -1 })
      .limit(100);
    res.json(deletedHistory);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error fetching deleted history');
  }
});

// @route    POST api/tutor/history/restore
// @desc     Restore soft-deleted history logs back to active
// @access   Private
router.post('/history/restore', auth, async (req, res) => {
  try {
    const { messageIds } = req.body;
    
    let query = { userId: req.user.id, deletedAt: { $ne: null } };
    if (messageIds && Array.isArray(messageIds) && messageIds.length > 0) {
      query._id = { $in: messageIds };
    }

    const result = await ChatHistory.updateMany(
      query,
      { $set: { deletedAt: null } }
    );

    res.json({ msg: `${result.modifiedCount} messages restored successfully` });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error restoring history');
  }
});

// @route    DELETE api/tutor/history/:id
// @desc     Soft delete a single message by ID
// @access   Private
router.delete('/history/:id', auth, async (req, res) => {
  try {
    const message = await ChatHistory.findOne({ _id: req.params.id, userId: req.user.id });
    if (!message) {
      return res.status(404).json({ msg: 'Message not found' });
    }
    message.deletedAt = new Date();
    await message.save();
    res.json({ msg: 'Message moved to Recently Deleted' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error deleting message');
  }
});

// @route    GET api/tutor/speech
// @desc     Proxy Google Translate TTS or generate OpenAI TTS stream
// @access   Private
router.get('/speech', auth, async (req, res) => {
  const { text, lang } = req.query;
  if (!text) {
    return res.status(400).json({ msg: 'Please provide text parameter' });
  }

  const targetLang = lang || 'en';
  
  // 1. Try to generate realistic OpenAI TTS first if key is available
  try {
    const keyOverride = req.headers['x-openai-key-override'] || null;
    const audioBuffer = await generateSpeech(text, keyOverride);
    if (audioBuffer) {
      res.set('Content-Type', 'audio/mpeg');
      return res.send(audioBuffer);
    }
  } catch (err) {
    console.error("OpenAI TTS stream fallback in proxy failed:", err.message);
  }

  // 2. Otherwise, fall back to Google Translate TTS via server proxy to avoid CORS/403
  try {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${targetLang}&client=tw-ob&q=${encodeURIComponent(text)}`;
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      }
    });

    if (!response.ok) {
      throw new Error(`Google Translate TTS responded with status ${response.status}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    res.set('Content-Type', 'audio/mpeg');
    res.send(buffer);
  } catch (err) {
    console.error("Server-side TTS proxy failure:", err.message);
    res.status(500).send("TTS proxy generation failure: " + err.message);
  }
});

// @route    POST api/tutor/emotion
// @desc     Background continuous facial telemetry log sync
// @access   Private
router.post('/emotion', auth, async (req, res) => {
  const { emotion, focusLevel, engagementScore, confidenceScore } = req.body;
  
  if (!emotion) {
    return res.status(400).json({ msg: 'Please provide detected emotion' });
  }

  try {
    const emotionLog = new EmotionLog({
      userId: req.user.id,
      emotion,
      focusLevel: focusLevel !== undefined ? Number(focusLevel) : 100,
      engagementScore: engagementScore !== undefined ? Number(engagementScore) : 80,
      confidenceScore: confidenceScore !== undefined ? Number(confidenceScore) : 1.0,
      textSnippet: '[Continuous Webcam Telemetry Log]'
    });
    await emotionLog.save();
    res.json({ msg: 'Telemetry synced successfully', logId: emotionLog._id });
  } catch (err) {
    console.error("Continuous emotion logging error:", err.message);
    res.status(500).send('Server telemetry logging error');
  }
});

module.exports = router;
