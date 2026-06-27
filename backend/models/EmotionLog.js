const mongoose = require('mongoose');

const EmotionLogSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  emotion: {
    type: String,
    enum: ['Confused', 'Frustrated', 'Happy', 'Confident', 'Neutral', 'Sad', 'Angry', 'Tired', 'Focused', 'Surprised', 'Anxious', 'Nervous'],
    required: true,
  },
  confidenceScore: {
    type: Number,
    default: 1.0,
  },
  focusLevel: {
    type: Number,
    default: 100,
  },
  engagementScore: {
    type: Number,
    default: 100,
  },
  textSnippet: {
    type: String,
    default: '',
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('EmotionLog', EmotionLogSchema);
