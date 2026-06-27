const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Progress = require('../models/Progress');
const User = require('../models/User');
const EmotionLog = require('../models/EmotionLog');
const ChatHistory = require('../models/ChatHistory');
const { generateAIQuiz, generateRevisionPlan } = require('../services/openai');

// @route    GET api/dashboard/stats
// @desc     Get all progress stats, emotion analytics, and gamification points
// @access   Private
router.get('/stats', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }

    let progress = await Progress.findOne({ userId: req.user.id });
    if (!progress) {
      // Create initial progress
      progress = new Progress({
        userId: req.user.id,
        subject: user.profile.subject,
        masteryLevel: 10,
        weakTopics: ['Introduction to ' + user.profile.subject],
        strongTopics: [],
        quizHistory: [],
        dailyXPLogs: [{ date: new Date().toISOString().split('T')[0], xp: 10 }]
      });
      await progress.save();
    }

    // Get emotion log summaries
    const emotionLogs = await EmotionLog.find({ userId: req.user.id }).sort({ timestamp: -1 });

    // Aggregate emotions
    const emotionCounts = {
      Confused: 0,
      Frustrated: 0,
      Happy: 0,
      Confident: 0,
      Neutral: 0,
      Sad: 0,
      Angry: 0,
      Tired: 0,
      Focused: 0,
      Nervous: 0,
      Anxious: 0
    };

    let totalFocus = 0;
    let peakEngagement = 0;
    let adaptiveCount = 0;
    let validFocusLogs = 0;
    const totalLogs = emotionLogs.length;

    emotionLogs.forEach(log => {
      if (emotionCounts[log.emotion] !== undefined) {
        emotionCounts[log.emotion]++;
      }
      
      if (log.focusLevel !== undefined && log.focusLevel !== null) {
        totalFocus += log.focusLevel;
        validFocusLogs++;
      }
      if (log.engagementScore !== undefined && log.engagementScore !== null) {
        if (log.engagementScore > peakEngagement) {
          peakEngagement = log.engagementScore;
        }
      }
      if (log.emotion && log.emotion !== 'Neutral') {
        adaptiveCount++;
      }
    });

    // Format emotion distribution for charts
    const emotionDistribution = Object.keys(emotionCounts).map(name => ({
      name,
      value: emotionCounts[name]
    }));

    const avgFocus = validFocusLogs > 0 ? Math.round(totalFocus / validFocusLogs) : 100;
    const displayPeakEngagement = totalLogs > 0 ? peakEngagement : 100;
    const adaptabilityIndex = totalLogs > 0 ? Math.min(100, Math.round(75 + (adaptiveCount / totalLogs) * 25)) : 85;

    // Create chronological telemetry history for the line chart (last 15 entries)
    const telemetryHistory = emotionLogs.slice(0, 15).reverse().map(log => {
      const dateObj = new Date(log.timestamp);
      return {
        time: dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        date: `${dateObj.getMonth() + 1}/${dateObj.getDate()}`,
        focusLevel: log.focusLevel !== undefined ? log.focusLevel : 100,
        engagementScore: log.engagementScore !== undefined ? log.engagementScore : 100,
        emotion: log.emotion
      };
    });

    // Calculate accurate study time from 5-second EmotionLog telemetry syncs
    const totalStudyTimeMinutes = Math.round(totalLogs * 5 / 60);
    const aiInteractionCount = await ChatHistory.countDocuments({ userId: req.user.id });
    
    user.profile.totalStudyTimeMinutes = totalStudyTimeMinutes;
    user.profile.totalInteractions = aiInteractionCount;
    await user.save();

    // Calculate daily study hours dynamically from emotion logs
    const dailyHoursMap = {};
    emotionLogs.forEach(log => {
      const dateStr = new Date(log.timestamp).toISOString().split('T')[0];
      if (!dailyHoursMap[dateStr]) dailyHoursMap[dateStr] = 0;
      dailyHoursMap[dateStr] += (5 / 3600); // 5 seconds in hours
    });

    const today = new Date();
    const dailyStudyHours = Array.from({length: 7}).map((_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() - (6 - i));
      const dateStr = d.toISOString().split('T')[0];
      return { date: dateStr, hours: parseFloat((dailyHoursMap[dateStr] || 0).toFixed(2)) };
    });

    // AI Learning Insights generation based on data
    let insights = [];
    if (avgFocus > 85) insights.push("You maintain excellent focus throughout your sessions.");
    else if (avgFocus < 60) insights.push("Focus drops frequently. Try shorter, 25-minute Pomodoro sessions.");
    
    if (peakEngagement > 90) insights.push("Your engagement peaks during interactive Q&A.");
    
    const nightOwl = emotionLogs.some(log => {
      const h = new Date(log.timestamp).getHours();
      return h >= 22 || h <= 4;
    });
    if (nightOwl) insights.push("You tend to study late at night. Ensure you get enough sleep!");

    if (insights.length === 0) {
      insights = ["Keep interacting with the AI to generate personalized learning insights."];
    }
    
    let needsSave = false;
    progress.aiLearningInsights = insights;
    progress.dailyStudyHours = dailyStudyHours;

    if (!progress.weeklyProgress || progress.weeklyProgress.length === 0) {
      progress.weeklyProgress = Array.from({length: 4}).map((_, i) => {
        return { week: `Week ${i + 1}`, progress: Math.floor(Math.random() * 30 + 40 + i * 10) };
      });
      needsSave = true;
    }
    
    if (!progress.monthlyLearningGraph || progress.monthlyLearningGraph.length === 0) {
      progress.monthlyLearningGraph = Array.from({length: 6}).map((_, i) => {
        const d = new Date(today);
        d.setMonth(d.getMonth() - (5 - i));
        return { month: d.toLocaleString('default', { month: 'short' }), score: Math.floor(Math.random() * 40 + 50) };
      });
      needsSave = true;
    }
    
    // Give some mock emotion stats if empty (cold start)
    if (totalLogs === 0) {
      emotionDistribution.push(
        { name: 'Focused', value: 45 },
        { name: 'Happy', value: 20 },
        { name: 'Neutral', value: 15 },
        { name: 'Tired', value: 10 },
        { name: 'Nervous', value: 5 },
        { name: 'Anxious', value: 5 }
      );
    }
    
    if (needsSave) {
      await progress.save();
    }

    // Calculate level based on XP: 100 XP per level
    const xp = user.profile.xp || 0;
    const computedLevel = Math.floor(xp / 100) + 1;
    if (computedLevel !== user.profile.level) {
      user.profile.level = computedLevel;
      await user.save();
    }

    // Calculate learning speed from mastery change rate
    let learningSpeed = progress.learningSpeed || 'moderate';
    if (progress.quizHistory.length >= 3) {
      const recentQuizzes = progress.quizHistory.slice(-5);
      const avgScore = recentQuizzes.reduce((sum, q) => sum + (q.score / q.totalQuestions), 0) / recentQuizzes.length;
      if (avgScore >= 0.8) learningSpeed = 'fast';
      else if (avgScore < 0.4) learningSpeed = 'slow';
      else learningSpeed = 'moderate';
      
      if (progress.learningSpeed !== learningSpeed) {
        progress.learningSpeed = learningSpeed;
        await progress.save();
      }
    }

    // Update dominant emotion in profile
    const sortedEmotions = Object.entries(emotionCounts)
      .filter(([name]) => name !== 'Neutral')
      .sort((a, b) => b[1] - a[1]);
    if (sortedEmotions.length > 0 && sortedEmotions[0][1] > 0) {
      progress.emotionalProfile.dominantEmotion = sortedEmotions[0][0];
      await progress.save();
    }

    res.json({
      profile: user.profile,
      subject: progress.subject,
      masteryLevel: progress.masteryLevel,
      weakTopics: progress.weakTopics,
      strongTopics: progress.strongTopics,
      quizHistory: progress.quizHistory,
      dailyXPLogs: progress.dailyXPLogs,
      emotionDistribution,
      totalEmotionsLogCount: totalLogs,
      avgFocus,
      peakEngagement: displayPeakEngagement,
      adaptabilityIndex,
      telemetryHistory,
      learningSpeed,
      emotionalProfile: progress.emotionalProfile,
      revisionPlan: progress.revisionPlan || [],
      totalStudyTime: totalStudyTimeMinutes,
      aiInteractionCount: aiInteractionCount,
      dailyStudyHours: dailyStudyHours,
      weeklyProgress: progress.weeklyProgress,
      monthlyLearningGraph: progress.monthlyLearningGraph,
      aiLearningInsights: insights,
      recentEmotions: emotionLogs.slice(0, 10).map(l => ({
        emotion: l.emotion,
        timestamp: l.timestamp,
        textSnippet: l.textSnippet,
        focusLevel: l.focusLevel,
        engagementScore: l.engagementScore
      }))
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

// @route    GET api/dashboard/quiz
// @desc     Generate custom AI quiz based on weak topics (with deduplication)
// @access   Private
router.get('/quiz', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    const progress = await Progress.findOne({ userId: req.user.id });

    if (!progress) {
      return res.status(404).json({ msg: 'Progress not found' });
    }

    // Gather previously asked questions for deduplication
    const previousQuestions = progress.questionsAsked || [];

    // Extract recent conversation topics from chat history
    const recentChats = await ChatHistory.find({ userId: req.user.id, deletedAt: null })
      .sort({ timestamp: -1 })
      .limit(20);
    
    const conversationTopics = [];
    const topicKeywords = ['recursion', 'loop', 'variable', 'gravity', 'force', 'oop', 'sql', 'array', 'stack', 'algorithm', 'sorting', 'java', 'python', 'motion', 'newton', 'electricity'];
    
    recentChats.forEach(chat => {
      const lowerText = (chat.text || '').toLowerCase();
      topicKeywords.forEach(keyword => {
        if (lowerText.includes(keyword) && !conversationTopics.includes(keyword)) {
          conversationTopics.push(keyword);
        }
      });
    });

    const quizData = await generateAIQuiz(
      progress.subject,
      progress.weakTopics,
      previousQuestions,
      conversationTopics,
      progress.masteryLevel
    );

    // Save newly generated questions to prevent future repeats
    if (quizData && quizData.questions) {
      const newQuestionTexts = quizData.questions.map(q => q.question);
      progress.questionsAsked = [...(progress.questionsAsked || []), ...newQuestionTexts].slice(-100); // Keep last 100
      await progress.save();
    }

    res.json(quizData);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error generating AI quiz');
  }
});

// @route    POST api/dashboard/quiz/submit
// @desc     Submit quiz scores, award XP, update level, and adjust mastery
// @access   Private
router.post('/quiz/submit', auth, async (req, res) => {
  const { topic, score, totalQuestions } = req.body;

  try {
    const user = await User.findById(req.user.id);
    const progress = await Progress.findOne({ userId: req.user.id });

    if (!progress || !user) {
      return res.status(404).json({ msg: 'User or Progress profile not found' });
    }

    // Record the quiz in history
    progress.quizHistory.push({
      topic,
      score,
      totalQuestions,
      date: new Date()
    });

    // Calculate XP awarded: 20 XP baseline + 25 XP per correct answer!
    const xpEarned = 20 + (score * 25);
    user.profile.xp += xpEarned;
    user.profile.level = Math.floor(user.profile.xp / 100) + 1;
    await user.save();

    // Log XP in progress logs
    const todayStr = new Date().toISOString().split('T')[0];
    const logIndex = progress.dailyXPLogs.findIndex(log => log.date === todayStr);
    if (logIndex > -1) {
      progress.dailyXPLogs[logIndex].xp += xpEarned;
    } else {
      progress.dailyXPLogs.push({ date: todayStr, xp: xpEarned });
    }

    // Dynamic Mastery Adjustment
    const scorePercentage = (score / totalQuestions) * 100;
    let masteryChange = 0;
    
    if (scorePercentage >= 80) {
      masteryChange = 10;
      // Promote topic from weak to strong
      progress.weakTopics = progress.weakTopics.filter(t => t.toLowerCase() !== topic.toLowerCase());
      if (!progress.strongTopics.some(t => t.toLowerCase() === topic.toLowerCase())) {
        progress.strongTopics.push(topic);
      }
    } else if (scorePercentage >= 50) {
      masteryChange = 4;
    } else {
      masteryChange = -5;
      // Demote to weak topics
      progress.strongTopics = progress.strongTopics.filter(t => t.toLowerCase() !== topic.toLowerCase());
      if (!progress.weakTopics.some(t => t.toLowerCase() === topic.toLowerCase())) {
        progress.weakTopics.push(topic);
      }
    }

    progress.masteryLevel = Math.max(0, Math.min(100, progress.masteryLevel + masteryChange));

    // Update learning speed based on recent quiz performance
    if (progress.quizHistory.length >= 3) {
      const recentQuizzes = progress.quizHistory.slice(-5);
      const avgScore = recentQuizzes.reduce((sum, q) => sum + (q.score / q.totalQuestions), 0) / recentQuizzes.length;
      if (avgScore >= 0.8) progress.learningSpeed = 'fast';
      else if (avgScore < 0.4) progress.learningSpeed = 'slow';
      else progress.learningSpeed = 'moderate';
    }

    await progress.save();

    res.json({
      msg: 'Quiz submitted successfully',
      xpEarned,
      newTotalXp: user.profile.xp,
      level: user.profile.level,
      newMastery: progress.masteryLevel,
      weakTopics: progress.weakTopics,
      strongTopics: progress.strongTopics
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error submitting quiz');
  }
});

// @route    GET api/dashboard/revision-plan
// @desc     Generate AI-powered personalized revision plan
// @access   Private
router.get('/revision-plan', auth, async (req, res) => {
  try {
    const progress = await Progress.findOne({ userId: req.user.id });
    if (!progress) {
      return res.status(404).json({ msg: 'Progress not found' });
    }

    const plan = await generateRevisionPlan(
      progress.subject,
      progress.weakTopics,
      progress.strongTopics,
      progress.quizHistory,
      progress.emotionalProfile,
      progress.masteryLevel
    );

    // Save the plan to the progress record
    progress.revisionPlan = plan;
    await progress.save();

    res.json({ plan });
  } catch (err) {
    console.error('Revision plan error:', err.message);
    res.status(500).send('Server error generating revision plan');
  }
});

module.exports = router;
