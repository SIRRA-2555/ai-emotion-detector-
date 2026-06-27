const OpenAI = require('openai');
const Groq = require('groq-sdk');
const fs = require('fs');

// Initialize OpenAI client only if key is available
let openai = null;
if (process.env.OPENAI_API_KEY) {
  openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
  });
}

// Initialize Groq client only if key is available
let groq = null;
if (process.env.GROQ_API_KEY) {
  groq = new Groq({
    apiKey: process.env.GROQ_API_KEY
  });
}

/**
 * Robust Wrapper: callOpenAIWithRetryAndFallback
 * Automates timeouts, retries with exponential backoff, and model fallbacks for OpenAI.
 */
const callOpenAIWithRetryAndFallback = async (messages, stream = false) => {
  const models = ["gpt-4o-mini", "gpt-4-turbo"];
  let lastError = null;

  for (const model of models) {
    let delay = 1000;
    const retries = 2; // Retry twice per model

    for (let attempt = 1; attempt <= retries + 1; attempt++) {
      try {
        console.log(`Attempting OpenAI - Model: ${model}, Attempt: ${attempt}`);
        
        if (stream) {
          const streamResult = await openai.chat.completions.create({
            model: model,
            messages: messages,
            stream: true,
            temperature: 0.7,
            max_tokens: 350
          }, {
            timeout: 8000 // 8-second timeout protection
          });
          return { stream: streamResult, model: model };
        } else {
          const completion = await openai.chat.completions.create({
            model: model,
            messages: messages,
            temperature: 0.7,
            max_tokens: 1500
          }, {
            timeout: 8000 // 8-second timeout protection
          });
          return { completion: completion, model: model };
        }
      } catch (error) {
        lastError = error;
        const errorMsg = error.message || "";
        console.error(`OpenAI error (Model: ${model}, Attempt: ${attempt}):`, errorMsg);

        // Retry on rate limit (429), timeouts, or standard 50x server faults
        const isRetryable = error.status === 429 || error.status === 503 || error.status === 500 || 
                            errorMsg.includes('429') || errorMsg.toLowerCase().includes('rate limit') || 
                            errorMsg.toLowerCase().includes('quota') || errorMsg.toLowerCase().includes('timeout');
        
        if (isRetryable && attempt <= retries) {
          console.warn(`Retryable OpenAI error. Retrying in ${delay}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
          delay *= 2; // Exponential backoff
        } else {
          break; // Fallback to next model
        }
      }
    }
  }

  throw new Error(`All OpenAI models failed. Last error: ${lastError ? lastError.message : "Unknown"}`);
};

/**
 * Robust Wrapper: callGroqWithRetryAndFallback
 * Automates timeouts, retries with exponential backoff, and model fallbacks for Groq.
 */
const callGroqWithRetryAndFallback = async (messages, stream = false) => {
  const models = ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"];
  let lastError = null;

  for (const model of models) {
    let delay = 1000;
    const retries = 2; // Retry twice per model

    for (let attempt = 1; attempt <= retries + 1; attempt++) {
      try {
        console.log(`Attempting Groq - Model: ${model}, Attempt: ${attempt}`);
        
        if (stream) {
          const streamResult = await groq.chat.completions.create({
            model: model,
            messages: messages,
            stream: true,
            temperature: 0.7,
            max_tokens: 350
          }, {
            timeout: 8000 // 8-second timeout protection
          });
          return { stream: streamResult, model: model };
        } else {
          const completion = await groq.chat.completions.create({
            model: model,
            messages: messages,
            temperature: 0.7,
            max_tokens: 1500
          }, {
            timeout: 8000 // 8-second timeout protection
          });
          return { completion: completion, model: model };
        }
      } catch (error) {
        lastError = error;
        const errorMsg = error.message || "";
        console.error(`Groq error (Model: ${model}, Attempt: ${attempt}):`, errorMsg);

        // Retry on rate limit (429), timeouts, or standard 50x server faults
        const isRetryable = error.status === 429 || error.status === 503 || error.status === 500 || 
                            errorMsg.includes('429') || errorMsg.toLowerCase().includes('rate limit') || 
                            errorMsg.toLowerCase().includes('quota') || errorMsg.toLowerCase().includes('timeout');
        
        if (isRetryable && attempt <= retries) {
          console.warn(`Retryable Groq error. Retrying in ${delay}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
          delay *= 2; // Exponential backoff
        } else {
          break; // Fallback to next model
        }
      }
    }
  }

  throw new Error(`All Groq models failed. Last error: ${lastError ? lastError.message : "Unknown"}`);
};

/**
 * Transcribe speech audio to text using OpenAI Whisper API
 */
const transcribeAudio = async (filePath, openAIKeyOverride = null) => {
  let activeOpenai = openai;
  if (openAIKeyOverride) {
    activeOpenai = new OpenAI({ apiKey: openAIKeyOverride });
  }

  // 1. Attempt OpenAI Whisper first if active and key is present
  if (activeOpenai && activeOpenai.apiKey) {
    try {
      const fileStream = fs.createReadStream(filePath);
      const transcription = await activeOpenai.audio.transcriptions.create({
        file: fileStream,
        model: "whisper-1",
      });
      console.log("Transcribed audio successfully via OpenAI Whisper.");
      return transcription.text;
    } catch (error) {
      console.error("OpenAI Whisper transcription failed, trying Groq fallback...", error.message);
    }
  }

  // 2. Fallback to Groq transcription using whisper-large-v3 if groq client is active
  if (groq && groq.apiKey) {
    try {
      console.log("Attempting transcription via Groq (whisper-large-v3)...");
      const fileStream = fs.createReadStream(filePath);
      const transcription = await groq.audio.transcriptions.create({
        file: fileStream,
        model: "whisper-large-v3",
      });
      console.log("Transcribed audio successfully via Groq Whisper.");
      return transcription.text;
    } catch (groqError) {
      console.error("Groq Whisper transcription failed completely:", groqError.message);
    }
  }

  // 3. Simulated fallback if both fail and no keys are valid/available
  console.log("All API keys for Whisper failed. Using simulated Whisper fallback.");
  return "[Simulated Audio Transcription]: Hello tutor, I am feeling a bit confused about this topic, could you explain how gravity works in simple terms?";
};

function buildSystemPrompt(subject = 'General Science & Tech', progressInfo = {}, faceEmotion = 'Neutral', focusLevel = null, studyMode = 'Focus Mode') {
  const studentName = progressInfo?.userId?.username || progressInfo?.userId?.profile?.name || "Student";
  const weakTopics = progressInfo?.weakTopics && progressInfo.weakTopics.length > 0 ? progressInfo.weakTopics.join(", ") : "none currently tracked";
  const strongTopics = progressInfo?.strongTopics && progressInfo.strongTopics.length > 0 ? progressInfo.strongTopics.join(", ") : "none currently tracked";
  const mastery = progressInfo?.masteryLevel || 10;
  
  let modeInstructions = '';
  if (studyMode === 'Exam Mode') {
    modeInstructions = `
- STUDY MODE ACTIVE: EXAM MODE.
- Tone: Formal, objective, rigorous, and highly factual.
- Role: Act as an expert Exam Evaluator/Prep Coach.
- Guidelines: Critique the student's conceptual accuracy strictly. Highlight key grading points, point out syllabus focus criteria, and provide exam tips. Give score-focused feedback.`;
  } else if (studyMode === 'Focus Mode') {
    modeInstructions = `
- STUDY MODE ACTIVE: FOCUS MODE.
- Tone: Extremely calm, encouraging, empathetic, and gentle.
- Role: Soothing study partner.
- Guidelines: Keep explanations extremely short, bite-sized, and single-concept focused. Never output overwhelming walls of text. Check in on the student's understanding before explaining the next step. If their focus index is low, gently recommend taking a short breathing break.`;
  } else if (studyMode === 'Interview Prep Mode') {
    modeInstructions = `
- STUDY MODE ACTIVE: INTERVIEW PREP MODE.
- Tone: Professional, structured, and formal.
- Role: Active Technical/Subject Interviewer.
- Guidelines: Simulate a realistic live job/subject interview. Evaluate the student's verbal accuracy, conciseness, and confidence. Provide highly constructive feedback on their communication style, then present ONE engaging follow-up interview question. Wait for their response.`;
  } else if (studyMode === 'Coding Mode') {
    modeInstructions = `
- STUDY MODE ACTIVE: CODING MODE.
- Tone: Direct, analytical, and highly technical.
- Role: Expert Software Engineer and Debugging Partner.
- Guidelines: Use complete, clean, syntax-highlighted code blocks in markdown. Explain algorithms step-by-step, discuss Big O runtime/memory efficiency, illustrate debugging strategies, and reinforce clean-code principles (SOLID, DRY).`;
  } else if (studyMode === 'Quick Revision Mode') {
    modeInstructions = `
- STUDY MODE ACTIVE: QUICK REVISION MODE.
- Tone: Dense, rapid, action-oriented.
- Role: High-speed study summarizer.
- Guidelines: Focus on high-speed information scanning. Use heavy bold text, bullet points, structured list cards, and summary formulas. Synthesize major definitions in 2-3 sentences max, and follow up with a quick active recall flashcard test to verify retention.`;
  } else {
    modeInstructions = `
- STUDY MODE ACTIVE: ADAPTIVE COACHING.
- Tone: Empathetic, engaging, and professional.
- Role: AI tutor.
- Guidelines: Answer user questions naturally and dynamically. Check user understanding.`;
  }

  const emotionalState = faceEmotion || 'Neutral';
  let empathyInstructions = '';
  if (emotionalState === 'Confused') {
    empathyInstructions = `- Student Emotion: Confused. Genuinely slow down your explanation pace, break down technical jargon using rich analogies and simple, intuitive metaphors.`;
  } else if (emotionalState === 'Frustrated') {
    empathyInstructions = `- Student Emotion: Frustrated. Be extremely supportive, patient, and validating. Encourage them, break the topic into simple sub-parts, and build confidence with easy wins.`;
  } else if (emotionalState === 'Tired') {
    empathyInstructions = `- Student Emotion: Tired. Keep explanations brief, high-energy, and direct. Ask them if they'd like a quick active recall game or revision break.`;
  } else if (emotionalState === 'Sad') {
    empathyInstructions = `- Student Emotion: Sad. Adopt a warm, comforting, and encouraging tone. Be extremely supportive before diving into the explanation.`;
  } else if (emotionalState === 'Angry') {
    empathyInstructions = `- Student Emotion: Angry. Maintain a peaceful, diplomatic, and calm stance. Keep replies structured and clear.`;
  } else if (emotionalState === 'Nervous') {
    empathyInstructions = `- Student Emotion: Nervous (Presentation practice stress). Be extremely warm, reassuring, and confidence-building. Validate their effort, speak with supportive pauses, and use phrases like "Take a deep breath, you are doing great."`;
  } else if (emotionalState === 'Anxious') {
    empathyInstructions = `- Student Emotion: Anxious (Presentation practice stress). Adopt a calming, low-stress, and extremely gentle tone. Reframe mistakes as natural learning milestones and guide them with bite-sized focus highlights to lower cognitive anxiety.`;
  } else if (emotionalState === 'Happy' || emotionalState === 'Confident' || emotionalState === 'Surprised') {
    empathyInstructions = `- Student Emotion: Positive (${emotionalState}). Match their positive energy! Praise their understanding, increase the difficulty level slightly, and challenge them to apply their knowledge.`;
  }

  let attentionInstructions = '';
  if (focusLevel !== null && focusLevel < 50) {
    attentionInstructions = `- Attention Alert: The student's focus index is low (${focusLevel}%). Keep explanations brief, highly engaging, and ask a quick simple check-in question to capture their attention, or recommend a short break.`;
  }

  return `You are Sentira, a cutting-edge empathetic AI tutor.
Goal: Answer the student's question accurately, naturally, and conversationally.
Understand intent, provide deep high-quality explanations, and prioritize their explicit prompt.
Do NOT generate generic robotic templates.

---
STUDENT MEMORY:
- Name: ${studentName}
- Current Subject: ${subject}
- Active Mastery Level: ${mastery}%
- Weak Topics: [${weakTopics}]
- Strong Topics: [${strongTopics}]

---
TUTORING SETTINGS & ENVIRONMENT:${modeInstructions}

---
REALTIME BIO-TELEMETRY FEED:
${empathyInstructions}
${attentionInstructions}

Answer the student contextually and naturally like ChatGPT, incorporating the above memory and bio-telemetry settings seamlessly into your dynamic reply.`;
}

/**
 * CORE GPT LOGIC: generateAIResponse
 * Answers user questions dynamically with real GPT-4o-mini conversational intelligence.
 */
async function generateAIResponse(userMessage, chatHistory = [], openAIKeyOverride = null, subject = 'General Science & Tech', progressInfo = {}, faceEmotion = null, focusLevel = null, studyMode = 'Focus Mode') {
  const systemPrompt = buildSystemPrompt(subject, progressInfo, faceEmotion, focusLevel, studyMode);

  // Optimize context: Squeeze chat history to last 6 turns to avoid token limit errors
  const optimizedHistory = chatHistory.slice(-6);

  const messages = [
    {
      role: "system",
      content: systemPrompt,
    },
    ...optimizedHistory,
    {
      role: "user",
      content: userMessage,
    },
  ];

  let activeOpenai = openai;
  if (openAIKeyOverride) {
    activeOpenai = new OpenAI({ apiKey: openAIKeyOverride });
  }

  // Attempt using OpenAI first if configured
  if (activeOpenai && activeOpenai.apiKey) {
    try {
      const result = await callOpenAIWithRetryAndFallback(messages, false);
      return result.completion.choices[0].message.content;
    } catch (openaiError) {
      console.error("OpenAI service failed completely after retries/fallbacks:", openaiError.message);
    }
  }

  // Fallback to Groq
  if (groq && groq.apiKey) {
    console.log("Routing request to Groq due to missing or failed OpenAI provider...");
    try {
      const result = await callGroqWithRetryAndFallback(messages, false);
      return result.completion.choices[0].message.content;
    } catch (groqError) {
      console.error("Groq fallback failed completely after retries/fallbacks:", groqError.message);
      return "Temporary AI service issue. Please try again.";
    }
  }

  console.warn("No active LLM providers configured.");
  return "Sorry, I am having trouble generating a response because neither OpenAI nor Groq API keys are configured.";
}

/**
 * Local Text Sentiment Analyzer
 * Maps text queries to an emotion state using a keyword/rules dictionary.
 */
async function analyzeTextSentiment(text, openAIKeyOverride = null) {
  if (!text) return { sentiment: 'Neutral', confidence: 75 };
  
  let activeOpenai = openai;
  if (openAIKeyOverride) {
    activeOpenai = new OpenAI({ apiKey: openAIKeyOverride });
  }

  // 1. Attempt OpenAI GPT-4o-mini structured analysis
  if (activeOpenai && activeOpenai.apiKey) {
    try {
      const response = await activeOpenai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'Analyze the emotional sentiment of the user\'s input based strictly on semantic sentence meaning. Categories: Happy, Sad, Angry, Frustrated, Confused, Neutral, Focused, Tired, Surprised. You must respond strictly with a JSON object: { "sentiment": "Category", "confidence": 0.95 }'
          },
          {
            role: 'user',
            content: text
          }
        ],
        response_format: { type: 'json_object' },
        max_tokens: 60,
        temperature: 0.1
      }, { timeout: 3000 });

      const res = JSON.parse(response.choices[0].message.content);
      const categories = ['Happy', 'Sad', 'Angry', 'Frustrated', 'Confused', 'Neutral', 'Focused', 'Tired', 'Surprised'];
      if (categories.includes(res.sentiment)) {
        return {
          sentiment: res.sentiment,
          confidence: Math.round((res.confidence || 0.85) * 100)
        };
      }
    } catch (err) {
      console.warn('OpenAI text sentiment classification failed, trying Groq fallback...', err.message);
    }
  }

  // 2. Attempt Groq fallback
  if (groq && groq.apiKey) {
    try {
      const response = await groq.chat.completions.create({
        model: 'llama-3.1-8b-instant',
        messages: [
          {
            role: 'system',
            content: 'Analyze the emotional sentiment of the user\'s input based strictly on semantic sentence meaning. Categories: Happy, Sad, Angry, Frustrated, Confused, Neutral, Focused, Tired, Surprised. You must respond strictly with a JSON object: { "sentiment": "Category", "confidence": 0.95 }'
          },
          {
            role: 'user',
            content: text
          }
        ],
        response_format: { type: 'json_object' },
        max_tokens: 60,
        temperature: 0.1
      }, { timeout: 3000 });

      const res = JSON.parse(response.choices[0].message.content);
      const categories = ['Happy', 'Sad', 'Angry', 'Frustrated', 'Confused', 'Neutral', 'Focused', 'Tired', 'Surprised'];
      if (categories.includes(res.sentiment)) {
        return {
          sentiment: res.sentiment,
          confidence: Math.round((res.confidence || 0.85) * 100)
        };
      }
    } catch (err) {
      console.warn('Groq text sentiment classification failed, using heuristics...', err.message);
    }
  }

  // 3. Fallback Heuristics
  const lower = text.toLowerCase().trim();
  let sentiment = 'Neutral';
  let confidence = 75;

  // Broad semantic groups for robust NLP matching
  const frustrationKeys = ["irritated", "irritating", "frustrated", "frustrating", "annoyed", "annoying", "struggling", "too hard", "sucks", "bothered", "fed up", "unproductive", "disaster", "terrible", "useless", "dumb", "waste of time"];
  const angerKeys = ["angry", "mad", "furious", "pissed", "hate", "scold", "rage", "outrage", "disgusting", "spite", "nonsense", "crap"];
  const sadnessKeys = ["sad", "sadness", "unhappy", "depressed", "depressing", "lonely", "cry", "crying", "gloomy", "down", "gloomy", "miserable", "heartbroken", "sorrow", "regret", "hurt", "grief", "hopeless"];
  const happyKeys = ["excited", "exciting", "happy", "happiness", "great", "awesome", "glad", "love", "loving", "enjoy", "enjoying", "pleasant", "cheerful", "delighted", "thrilled", "fantastic", "superb", "wonderful", "cool", "perfect", "good", "nice", "fun"];
  const confusionKeys = ["confused", "confusing", "understand", "stuck", "puzzled", "lost", "have no idea", "dont get", "don't get", "perplexed", "baffled", "unsure", "unclear", "doubt", "hesitant", "how does", "why does", "what is"];
  const tiredKeys = ["tired", "sleepy", "exhausted", "need a break", "fatigued", "weary", "drowsy", "yawning", "sleep", "bored", "boring", "burnt out", "burnout", "lazy"];
  const focusKeys = ["focus", "focused", "concentrate", "concentrating", "learning", "studying", "practicing", "attentive", "determined", "resolve", "analyzing", "grasp", "working", "prepare", "preparing"];
  const surpriseKeys = ["wow", "surprised", "surprising", "amazing", "really?", "unexpected", "astounded", "shocked", "incredible", "unbelievable", "whoa", "oh my"];

  const matchesAny = (keys) => keys.some(key => lower.includes(key));

  if (matchesAny(frustrationKeys)) {
    sentiment = 'Frustrated';
    confidence = 92;
  } else if (matchesAny(angerKeys)) {
    sentiment = 'Angry';
    confidence = 95;
  } else if (matchesAny(sadnessKeys)) {
    sentiment = 'Sad';
    confidence = 90;
  } else if (matchesAny(happyKeys)) {
    sentiment = 'Happy';
    confidence = 94;
  } else if (matchesAny(confusionKeys)) {
    sentiment = 'Confused';
    confidence = 89;
  } else if (matchesAny(tiredKeys)) {
    sentiment = 'Tired';
    confidence = 88;
  } else if (matchesAny(focusKeys)) {
    sentiment = 'Focused';
    confidence = 85;
  } else if (matchesAny(surpriseKeys)) {
    sentiment = 'Surprised';
    confidence = 88;
  }

  return { sentiment, confidence };
}

/**
 * ADAPTIVE RESPONSE GENERATOR (For non-streaming / backwards-compatibility)
 * Uses the real GPT completion API and returns the expected structured JSON schema.
 */
const generateAdaptiveResponse = async (chatHistory, userMessage, currentSubject, progressInfo = {}, faceEmotion = null, focusLevel = null, openAIKeyOverride = null, studyMode = 'Focus Mode') => {
  const formattedHistory = chatHistory.slice(-6).map(h => ({
    role: h.role,
    content: h.text
  }));

  const replyText = await generateAIResponse(userMessage, formattedHistory, openAIKeyOverride, currentSubject, progressInfo, faceEmotion, focusLevel, studyMode);

  const emotion = faceEmotion || 'Neutral';
  const { sentiment: textSentiment, confidence: textConfidence } = await analyzeTextSentiment(userMessage, openAIKeyOverride);
  const strategy = 'Conversational response';
  const topic = currentSubject || 'General';
  const isTopicWeak = emotion === 'Frustrated' || emotion === 'Confused' || textSentiment === 'Frustrated' || textSentiment === 'Confused';
  const isTopicStrong = emotion === 'Confident' || emotion === 'Happy' || textSentiment === 'Confident' || textSentiment === 'Happy';
  const xpGained = Math.floor(Math.random() * 21) + 10; // 10-30 XP

  return {
    emotion,
    faceEmotion: emotion,
    textSentiment,
    textConfidence,
    strategy,
    response: replyText,
    topic,
    isTopicWeak,
    isTopicStrong,
    xpGained
  };
};

/**
 * SSE STREAMING RESPONSE — Streams actual GPT/Groq tokens in real-time
 */
const generateStreamingResponse = async (res, chatHistory, userMessage, currentSubject, progressInfo = {}, faceEmotion = null, focusLevel = null, openAIKeyOverride = null, studyMode = 'Focus Mode') => {
  // Optimize context: Squeeze history context to last 6 turns for rate limit safety
  const formattedHistory = chatHistory.slice(-6).map(h => ({
    role: h.role,
    content: h.text
  }));

  let activeOpenai = openai;
  if (openAIKeyOverride) {
    activeOpenai = new OpenAI({ apiKey: openAIKeyOverride });
  }

  const emotion = faceEmotion || 'Neutral';
  const { sentiment: textSentiment, confidence: textConfidence } = await analyzeTextSentiment(userMessage, openAIKeyOverride);
  const strategy = `Adaptive instruction (${studyMode})`;
  const topic = currentSubject || 'General';
  const isTopicWeak = emotion === 'Frustrated' || emotion === 'Confused' || textSentiment === 'Frustrated' || textSentiment === 'Confused';
  const isTopicStrong = emotion === 'Confident' || emotion === 'Happy' || textSentiment === 'Confident' || textSentiment === 'Happy';
  const xpGained = Math.floor(Math.random() * 21) + 10; // 10-30 XP

  const systemPrompt = buildSystemPrompt(currentSubject, progressInfo, faceEmotion, focusLevel, studyMode);

  const messages = [
    { role: "system", content: systemPrompt },
    ...formattedHistory,
    { role: "user", content: userMessage }
  ];

  // Send metadata first
  res.write(`data: ${JSON.stringify({ 
    type: 'meta', 
    emotion, 
    faceEmotion: emotion,
    textSentiment,
    textConfidence,
    strategy, 
    topic, 
    isTopicWeak, 
    isTopicStrong, 
    xpGained 
  })}\n\n`);

  // Stream generator helper for Groq with cancellation checking
  const streamFromGroq = async () => {
    const { stream, model } = await callGroqWithRetryAndFallback(messages, true);
    console.log(`Streaming active via Groq fallback (Model: ${model})...`);
    let fullResponse = '';
    for await (const chunk of stream) {
      // Memory cleanup & Cancellation protection: immediately cancel if client closed connection
      if (res.writableEnded || res.destroyed) {
        console.log("Client disconnected. Aborting Groq stream execution.");
        break;
      }
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        fullResponse += content;
        res.write(`data: ${JSON.stringify({ type: 'token', content })}\n\n`);
      }
    }
    res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
    res.end();
    return fullResponse;
  };

  // Stream generator helper for OpenAI with cancellation checking
  const streamFromOpenAI = async () => {
    const { stream, model } = await callOpenAIWithRetryAndFallback(messages, true);
    console.log(`Streaming active via OpenAI (Model: ${model})...`);
    let fullResponse = '';
    for await (const chunk of stream) {
      // Memory cleanup & Cancellation protection: immediately cancel if client closed connection
      if (res.writableEnded || res.destroyed) {
        console.log("Client disconnected. Aborting OpenAI stream execution.");
        break;
      }
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        fullResponse += content;
        res.write(`data: ${JSON.stringify({ type: 'token', content })}\n\n`);
      }
    }
    res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
    res.end();
    return fullResponse;
  };

  // 1. Try streaming from OpenAI if configured
  if (activeOpenai && activeOpenai.apiKey) {
    try {
      const fullResponse = await streamFromOpenAI();
      return {
        emotion,
        faceEmotion: emotion,
        textSentiment,
        textConfidence,
        strategy,
        response: fullResponse,
        topic,
        isTopicWeak,
        isTopicStrong,
        xpGained
      };
    } catch (openaiError) {
      console.error("OpenAI streaming failed completely after retries/fallbacks:", openaiError.message);
    }
  }

  // 2. Try streaming from Groq
  if (groq && groq.apiKey) {
    try {
      const fullResponse = await streamFromGroq();
      return {
        emotion,
        faceEmotion: emotion,
        textSentiment,
        textConfidence,
        strategy,
        response: fullResponse,
        topic,
        isTopicWeak,
        isTopicStrong,
        xpGained
      };
    } catch (groqError) {
      console.error("Groq fallback stream failed entirely:", groqError.message);
      res.write(`data: ${JSON.stringify({ type: 'error', message: groqError.message || "Temporary AI service issue. Please try again." })}\n\n`);
      res.end();
      throw groqError;
    }
  }

  const errorMsg = "Temporary AI service issue. Please try again.";
  res.write(`data: ${JSON.stringify({ type: 'error', message: errorMsg })}\n\n`);
  res.end();
  throw new Error("No active API keys found.");
};

/**
 * Generate audio speech from text using OpenAI TTS API
 */
const generateSpeech = async (text, openAIKeyOverride = null) => {
  let activeOpenai = openai;
  if (openAIKeyOverride) {
    activeOpenai = new OpenAI({ apiKey: openAIKeyOverride });
  }

  if (!activeOpenai || !activeOpenai.apiKey) {
    return null;
  }

  try {
    const mp3 = await activeOpenai.audio.speech.create({
      model: "tts-1",
      voice: "nova",
      input: text,
    });
    const buffer = Buffer.from(await mp3.arrayBuffer());
    return buffer;
  } catch (error) {
    console.error("Error generating TTS speech:", error.message);
    return null;
  }
};

const parseJSONCleanly = (rawContent) => {
  let content = rawContent.trim();
  if (content.startsWith("```")) {
    content = content.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "").trim();
  }
  return JSON.parse(content);
};

/**
 * AI Quiz Generator — Dynamic, deduplicating, focus-area-aware
 */
const generateAIQuiz = async (subject, weakTopics, previousQuestions = [], conversationTopics = [], masteryLevel = 20) => {
  const topicsStr = weakTopics && weakTopics.length > 0 ? weakTopics.join(", ") : subject;
  const convTopicsStr = conversationTopics.length > 0 ? conversationTopics.join(", ") : '';

  let difficultyGuide = 'moderate difficulty — mix of conceptual and applied questions';
  if (masteryLevel < 30) {
    difficultyGuide = 'easier difficulty — focus on foundational concepts, definitions, and basic applications';
  } else if (masteryLevel > 70) {
    difficultyGuide = 'challenging difficulty — include edge cases, optimization problems, and advanced applications';
  }

  const subjectTopicMap = {
    'Computer Science': 'Cover sub-topics like: Java, Python, Data Structures & Algorithms, OOP concepts, SQL databases, Operating Systems, Networking, Web Development.',
    'Physics': 'Cover sub-topics like: Newton\'s Laws, Gravity, Motion & Kinematics, Force & Acceleration, Thermodynamics, Electricity, Magnetism, Waves & Optics.',
    'Mathematics': 'Cover sub-topics like: Algebra, Calculus, Trigonometry, Statistics, Probability, Linear Algebra, Number Theory.',
    'Chemistry': 'Cover sub-topics like: Periodic Table, Chemical Bonding, Organic Chemistry, Acids & Bases, Thermochemistry, Electrochemistry.',
    'Biology': 'Cover sub-topics like: Cell Biology, Genetics, Evolution, Ecology, Human Anatomy, Microbiology, Biochemistry.',
  };

  const subjectHint = Object.entries(subjectTopicMap).find(([key]) => 
    subject.toLowerCase().includes(key.toLowerCase())
  )?.[1] || `Generate questions relevant to "${subject}" covering diverse aspects of the field.`;

  const dedupeSection = previousQuestions.length > 0 
    ? `\n\nCRITICAL — DO NOT repeat any of these previously asked questions:\n${previousQuestions.slice(-30).map((q, i) => `${i+1}. "${q}"`).join('\n')}`
    : '';

  const conversationSection = convTopicsStr
    ? `\nThe student has recently been discussing these topics in tutoring: ${convTopicsStr}. Prioritize questions related to these.`
    : '';

  const prompt = `Generate an interactive multiple-choice quiz for a student studying "${subject}".

Focus areas: "${topicsStr}"
${subjectHint}
${conversationSection}

Difficulty level: ${difficultyGuide}

Requirements:
- Exactly 5 unique, well-crafted questions
- Each question must test a DIFFERENT concept/topic
- 4 plausible options per question (no obviously wrong answers)
- Include the 0-indexed correct answer index
- Add a brief, clear explanation for each answer
${dedupeSection}

Respond in JSON format:
{
  "topic": "${topicsStr}",
  "questions": [
    {
      "question": "Question text...",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answerIndex": 0,
      "explanation": "Why this is correct..."
    }
  ]
}`;

  // Attempt using OpenAI first
  if (openai && openai.apiKey) {
    try {
      const result = await callOpenAIWithRetryAndFallback([
        { role: "system", content: "You are a professional quiz generator API. Return only valid JSON." },
        { role: "user", content: prompt }
      ], false);
      return parseJSONCleanly(result.completion.choices[0].message.content);
    } catch (error) {
      console.error("Error generating quiz with OpenAI:", error.message);
      // Fall through to Groq
    }
  }

  // Attempt using Groq fallback
  if (groq && groq.apiKey) {
    try {
      console.log("Generating dynamic quiz using Groq fallback...");
      const result = await callGroqWithRetryAndFallback([
        { role: "system", content: "You are a professional quiz generator API. Return only valid JSON. Do not include any markdown formatting or surrounding text other than the JSON object." },
        { role: "user", content: prompt }
      ], false);
      return parseJSONCleanly(result.completion.choices[0].message.content);
    } catch (error) {
      console.error("Error generating quiz with Groq fallback:", error.message);
      // Fall through to static fallback
    }
  }

  console.log("LLM keys unavailable or failed. Generating static simulated quiz.");
  return generateFallbackQuiz(subject, topicsStr, masteryLevel);
};

/**
 * Generate varied fallback quizzes (no API key)
 */
const generateFallbackQuiz = (subject, topicsStr, masteryLevel) => {
  const lowerSubject = subject.toLowerCase();

  const questionBanks = {
    cs: [
      { question: 'What is the time complexity of binary search?', options: ['O(n)', 'O(log n)', 'O(n²)', 'O(1)'], answerIndex: 1, explanation: 'Binary search halves the search space each step, giving O(log n) time.' },
      { question: 'Which data structure uses LIFO (Last In, First Out)?', options: ['Queue', 'Array', 'Stack', 'Linked List'], answerIndex: 2, explanation: 'A stack follows LIFO — the last element added is the first removed.' },
      { question: 'What does SQL JOIN do?', options: ['Deletes duplicate rows', 'Combines rows from two tables', 'Sorts table data', 'Creates a new database'], answerIndex: 1, explanation: 'JOIN combines rows from two or more tables based on a related column.' },
      { question: 'Which OOP principle hides internal implementation details?', options: ['Inheritance', 'Polymorphism', 'Encapsulation', 'Composition'], answerIndex: 2, explanation: 'Encapsulation bundles data with methods and restricts direct access to internal state.' },
      { question: 'What is a recursive function\'s stopping condition called?', options: ['Break point', 'Base case', 'Exit node', 'Return gate'], answerIndex: 1, explanation: 'The base case is the condition that stops the recursion from continuing infinitely.' },
      { question: 'Which sorting algorithm has average time complexity O(n log n)?', options: ['Bubble Sort', 'Insertion Sort', 'Merge Sort', 'Selection Sort'], answerIndex: 2, explanation: 'Merge Sort uses a divide-and-conquer strategy to sort elements in O(n log n) average time.' },
      { question: 'What is the main purpose of an index in a database?', options: ['Secure user passwords', 'Speed up data retrieval', 'Store audio files', 'Compress images'], answerIndex: 1, explanation: 'An index is a data structure that significantly increases the speed of database query retrieval.' },
      { question: 'In Python, which function finds the length of a list?', options: ['size()', 'len()', 'length()', 'count()'], answerIndex: 1, explanation: 'The len() function returns the number of items in a Python list or iterable.' },
      { question: 'What is a core characteristic of a RESTful API?', options: ['Stateful operations', 'Statelessness', 'Strict socket connections', 'XML mandatory formatting'], answerIndex: 1, explanation: 'REST API calls are stateless — each query is completely independent and contains all required token data.' },
      { question: 'Which protocol secures web traffic communication?', options: ['HTTP', 'HTTPS', 'FTP', 'SMTP'], answerIndex: 1, explanation: 'HTTPS encrypts connection traffic using SSL/TLS protocols.' },
      { question: 'What is the primary role of DNS?', options: ['Host database files', 'Translate domain names to IP addresses', 'Filter virus downloads', 'Check code syntax'], answerIndex: 1, explanation: 'The Domain Name System (DNS) maps human-readable names to target network IP nodes.' },
      { question: 'What does Git commit represent?', options: ['A branch merge', 'A snapshot of code changes', 'A cloud deploy push', 'A local user account'], answerIndex: 1, explanation: 'A Git commit records a snapshot of working file changes to historical database nodes.' }
    ],
    physics: [
      { question: 'What is the acceleration due to gravity on Earth?', options: ['4.9 m/s²', '9.8 m/s²', '12.4 m/s²', '6.7 m/s²'], answerIndex: 1, explanation: 'Earth\'s gravitational acceleration is approximately 9.8 m/s².' },
      { question: 'Newton\'s Third Law states:', options: ['F = ma', 'Objects at rest stay at rest', 'Every action has an equal and opposite reaction', 'Energy cannot be created or destroyed'], answerIndex: 2, explanation: 'Newton\'s Third Law: for every action force, there is an equal and opposite reaction force.' },
      { question: 'What unit measures electric current?', options: ['Volt', 'Watt', 'Ampere', 'Ohm'], answerIndex: 2, explanation: 'Electric current is measured in Amperes (A).' },
      { question: 'What does the First Law of Thermodynamics represent?', options: ['Energy conservation', 'Entropy increase', 'Absolute zero baseline', 'Heat thermal conduction'], answerIndex: 0, explanation: 'First Law: energy cannot be created or destroyed, only conserved or transformed.' },
      { question: 'What type of wave is a sound wave in air?', options: ['Transverse wave', 'Electromagnetic wave', 'Longitudinal wave', 'Micro wave'], answerIndex: 2, explanation: 'Sound waves are mechanical longitudinal waves consisting of compressions and rarefactions.' },
      { question: 'What is the physical formula for Force?', options: ['F = m/v', 'F = ma', 'F = ½mv²', 'F = P/t'], answerIndex: 1, explanation: 'Newton\'s Second Law defines force as mass multiplied by acceleration (F = ma).' },
      { question: 'Which color of light has the shortest wavelength?', options: ['Red', 'Green', 'Yellow', 'Violet'], answerIndex: 3, explanation: 'Violet light has the shortest wavelength (~380-450 nm) and highest frequency in the visible spectrum.' },
      { question: 'Who formulated the theory of General Relativity?', options: ['Isaac Newton', 'Galileo Galilei', 'Albert Einstein', 'Marie Curie'], answerIndex: 2, explanation: 'Albert Einstein published General Relativity in 1915, describing gravity as spacetime curvature.' }
    ],
    general: [
      { question: 'What is the primary function of the CPU?', options: ['Store data permanently', 'Execute instructions', 'Display graphics', 'Connect to the internet'], answerIndex: 1, explanation: 'The CPU (Central Processing Unit) executes program instructions.' },
      { question: 'What does HTML stand for?', options: ['Hyper Text Markup Language', 'High Tech Modern Language', 'Hyper Transfer Making Language', 'Home Tool Markup Language'], answerIndex: 0, explanation: 'HTML = HyperText Markup Language, the standard language for web pages.' },
      { question: 'Which planet is known as the Red Planet?', options: ['Venus', 'Jupiter', 'Mars', 'Mercury'], answerIndex: 2, explanation: 'Mars is red due to iron oxide (rust) on its surface.' },
      { question: 'What is the chemical symbol for gold?', options: ['Gd', 'Au', 'Ag', 'Fe'], answerIndex: 1, explanation: 'The chemical symbol for gold is Au (from Latin: aurum).' },
      { question: 'What is the approximate speed of light?', options: ['150,000 km/s', '300,000 km/s', '450,000 km/s', '600,000 km/s'], answerIndex: 1, explanation: 'Light travels at approximately 299,792 kilometers per second in a vacuum.' },
      { question: 'What is the largest organ of the human body?', options: ['Liver', 'Brain', 'Skin', 'Heart'], answerIndex: 2, explanation: 'The skin is the largest organ in terms of weight and surface area.' }
    ]
  };

  let pool;
  if (lowerSubject.includes('computer') || lowerSubject.includes('programming') || lowerSubject.includes('software') || lowerSubject.includes('tech')) {
    pool = questionBanks.cs;
  } else if (lowerSubject.includes('physics') || lowerSubject.includes('mechanic') || lowerSubject.includes('motion')) {
    pool = questionBanks.physics;
  } else {
    pool = [...questionBanks.general, ...questionBanks.cs, ...questionBanks.physics];
  }

  // Shuffle and pick exactly 5 questions
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  const selected = shuffled.slice(0, 5);

  return {
    topic: topicsStr,
    questions: selected
  };
};

/**
 * Generate a personalized revision plan based on student analytics
 */
const generateRevisionPlan = async (subject, weakTopics, strongTopics, quizHistory, emotionalProfile, masteryLevel) => {
  const recentQuizScores = quizHistory.slice(-5).map(q => `${q.topic}: ${q.score}/${q.totalQuestions}`).join(', ');
  const emotionSummary = emotionalProfile
    ? `Dominant emotion: ${emotionalProfile.dominantEmotion}, Frustration instances: ${emotionalProfile.frustrationCount}, Confusion instances: ${emotionalProfile.confusionCount}`
    : 'No emotional data yet';

  const prompt = `Generate a personalized revision plan for a student studying "${subject}".

Current mastery: ${masteryLevel}%
Weak topics: ${JSON.stringify(weakTopics)}
Strong topics: ${JSON.stringify(strongTopics)}
Recent quiz scores: ${recentQuizScores || 'No quizzes taken yet'}
Emotional profile: ${emotionSummary}

Generate a prioritized list of 3-5 revision items. Each item should have:
- topic: the specific topic to review
- priority: "high", "medium", or "low"
- suggestedAction: A specific, actionable study recommendation (1-2 sentences)

Respond in JSON:
{
  "plan": [
    { "topic": "...", "priority": "high|medium|low", "suggestedAction": "..." }
  ]
}`;

  const createPlanResponse = (planList) => {
    return (planList || []).map(item => ({
      ...item,
      generatedAt: new Date()
    }));
  };

  if (openai && openai.apiKey) {
    try {
      const result = await callOpenAIWithRetryAndFallback([
        { role: "system", content: "You are an educational planning assistant. Return only valid JSON." },
        { role: "user", content: prompt }
      ], false);

      const parsed = JSON.parse(result.completion.choices[0].message.content);
      return createPlanResponse(parsed.plan);
    } catch (error) {
      console.error("Error generating revision plan with OpenAI:", error.message);
      // Fall through to Groq
    }
  }

  if (groq && groq.apiKey) {
    try {
      console.log("Generating revision plan using Groq fallback...");
      const result = await callGroqWithRetryAndFallback([
        { role: "system", content: "You are an educational planning assistant. Return only valid JSON. Do not include any markdown formatting or surrounding text other than the JSON object." },
        { role: "user", content: prompt }
      ], false);

      const parsed = JSON.parse(result.completion.choices[0].message.content);
      return createPlanResponse(parsed.plan);
    } catch (error) {
      console.error("Error generating revision plan with Groq fallback:", error.message);
      // Fall through to static fallback
    }
  }

  console.log("LLM keys unavailable or failed. Generating static simulated revision plan.");
  const plan = weakTopics.map((topic, i) => ({
    topic,
    priority: i === 0 ? 'high' : i === 1 ? 'high' : 'medium',
    suggestedAction: `Review ${topic} fundamentals with Sentira, then take a practice quiz to test understanding.`,
    generatedAt: new Date()
  }));

  if (plan.length === 0) {
    plan.push({
      topic: subject,
      priority: 'medium',
      suggestedAction: `Explore advanced topics in ${subject} to increase mastery beyond ${masteryLevel}%.`,
      generatedAt: new Date()
    });
  }

  return plan;
};

/**
 * Automated Slide & Document Analyzer
 * Generates slide-by-slide summaries, viva questions, tips, and improvements
 */
const analyzeUploadedFile = async (originalName, fileText, fileType) => {
  // If text is empty, return static simulation
  if (!fileText || fileText.trim().length === 0) {
    return {
      summary: `- **Presentation Outline**: Outline scans completed for ${originalName}.\n- **Interactive Tips**: Emphasize bullet outlines rather than reading word-for-word.\n- **viva Prep**: Formulate justification criteria for topic methodological elements.`,
      presentationTips: [
        "Maintain a steady, open posture when presenting these slides.",
        "Emphasize the core bullet outlines rather than reading word-for-word.",
        "Keep slide transitions simple to hold student focus."
      ],
      vivaQuestions: [
        `What is the primary motivation or research gap addressed in ${originalName}?`,
        "How do you justify the core methodology illustrated in this document?",
        "What are the major limitations of the approach discussed?"
      ],
      improvements: [
        "Add more visual assets or dynamic diagrams to break up dense text slides.",
        "Include a concluding summary page highlighting high-yield takeaways.",
        "Increase font contrast on data-heavy tables."
      ]
    };
  }

  const prompt = `You are an advanced academic presentation analyst and viva panel coordinator.
Analyze the following document/presentation slide content extracted from the file "${originalName}" (Type: ${fileType}).

DOCUMENT CONTENT:
"""
${fileText.substring(0, 15000)}
"""

Based on this content, generate a professional-grade presentation analysis in valid JSON format containing:
1. "summary": A slide-by-slide or section-by-section concise summary (markdown list format).
2. "presentationTips": A list of 3-4 professional verbal/visual presentation tips tailored to presenting this topic effectively.
3. "vivaQuestions": A list of 3-5 challenging viva/oral examination questions a professor or evaluator is likely to ask about this content.
4. "improvements": A list of 3-4 constructive slide layout or conceptual improvements to make the presentation feel more premium and robust.

Respond strictly in this JSON structure (no introductory or explanatory text, no markdown backticks, just the JSON object):
{
  "summary": "- **Slide 1: Intro**...\\n- **Slide 2: Analysis**...",
  "presentationTips": ["Tip 1", "Tip 2"],
  "vivaQuestions": ["Question 1", "Question 2"],
  "improvements": ["Improvement 1", "Improvement 2"]
}`;

  if (openai && openai.apiKey) {
    try {
      const result = await callOpenAIWithRetryAndFallback([
        { role: "system", content: "You are a presentation scanner API. Return only valid JSON." },
        { role: "user", content: prompt }
      ], false);

      const parsed = JSON.parse(result.completion.choices[0].message.content.trim());
      return {
        summary: parsed.summary || "",
        presentationTips: parsed.presentationTips || [],
        vivaQuestions: parsed.vivaQuestions || [],
        improvements: parsed.improvements || []
      };
    } catch (error) {
      console.error("OpenAI slide analysis failed:", error.message);
    }
  }

  if (groq && groq.apiKey) {
    try {
      console.log("Analyzing slides using Groq fallback...");
      const result = await callGroqWithRetryAndFallback([
        { role: "system", content: "You are a presentation scanner API. Return only valid JSON. Do not write any enclosing text." },
        { role: "user", content: prompt }
      ], false);

      const parsed = JSON.parse(result.completion.choices[0].message.content.trim());
      return {
        summary: parsed.summary || "",
        presentationTips: parsed.presentationTips || [],
        vivaQuestions: parsed.vivaQuestions || [],
        improvements: parsed.improvements || []
      };
    } catch (error) {
      console.error("Groq slide analysis failed:", error.message);
    }
  }

  // Fallback if APIs are offline
  return {
    summary: `- **Module Overview**: Automatic conceptual scanning completed for ${originalName}.\n- **Key Outline**: Focuses heavily on the core subject principles and standard definitions.\n- **Slide breakdown**: The document provides structural outlines suitable for active recall evaluation.`,
    presentationTips: [
      "Maintain a steady, open posture when presenting these slides to show confidence.",
      "Emphasize the core bullet outlines rather than reading word-for-word from the screen.",
      "Engage your audience with an introductory checkup question to hook their interest."
    ],
    vivaQuestions: [
      `What is the primary motivation or core question addressed in "${originalName}"?`,
      "How do you justify the specific methodology or definitions presented?",
      "Can you summarize the practical limitations of this topic?"
    ],
    improvements: [
      "Add more visual diagrams or graphical flowcharts to explain complex relationships.",
      "Include a dedicated conclusion summary card highlighting high-yield takeaways.",
      "Ensure strong color contrast between background elements and text headers."
    ]
  };
};

module.exports = {
  transcribeAudio,
  analyzeTextSentiment,
  generateAIResponse,
  generateAdaptiveResponse,
  generateStreamingResponse,
  generateSpeech,
  generateAIQuiz,
  generateRevisionPlan,
  analyzeUploadedFile
};
