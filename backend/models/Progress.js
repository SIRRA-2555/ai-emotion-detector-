const mongoose = require('mongoose');

const ProgressSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  subject: {
    type: String,
    required: true,
    default: 'General Science & Tech',
  },
  masteryLevel: {
    type: Number,
    min: 0,
    max: 100,
    default: 0,
  },
  weakTopics: {
    type: [String],
    default: [],
  },
  strongTopics: {
    type: [String],
    default: [],
  },
  questionsAsked: {
    type: [String],
    default: [],
  },
  learningSpeed: {
    type: String,
    enum: ['slow', 'moderate', 'fast'],
    default: 'moderate',
  },
  emotionalProfile: {
    dominantEmotion: { type: String, default: 'Neutral' },
    frustrationCount: { type: Number, default: 0 },
    confusionCount: { type: Number, default: 0 },
    sadnessCount: { type: Number, default: 0 },
    happyCount: { type: Number, default: 0 },
  },
  revisionPlan: [{
    topic: { type: String, required: true },
    priority: { type: String, enum: ['high', 'medium', 'low'], default: 'medium' },
    suggestedAction: { type: String, default: '' },
    generatedAt: { type: Date, default: Date.now },
  }],
  quizHistory: [{
    topic: { type: String, required: true },
    score: { type: Number, required: true },
    totalQuestions: { type: Number, required: true },
    date: { type: Date, default: Date.now },
  }],
  dailyXPLogs: [{
    date: { type: String, required: true }, // Format YYYY-MM-DD
    xp: { type: Number, required: true },
  }],
  totalStudyTime: { type: Number, default: 0 },
  aiInteractionCount: { type: Number, default: 0 },
  dailyStudyHours: [{
    date: { type: String, required: true },
    hours: { type: Number, required: true }
  }],
  weeklyProgress: [{
    week: { type: String, required: true },
    progress: { type: Number, required: true }
  }],
  monthlyLearningGraph: [{
    month: { type: String, required: true },
    score: { type: Number, required: true }
  }],
  aiLearningInsights: {
    type: [String],
    default: []
  },
}, { timestamps: true });

module.exports = mongoose.model('Progress', ProgressSchema);
