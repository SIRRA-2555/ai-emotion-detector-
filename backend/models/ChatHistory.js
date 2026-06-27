const mongoose = require('mongoose');

const ChatHistorySchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  role: {
    type: String,
    enum: ['user', 'assistant'],
    required: true,
  },
  text: {
    type: String,
    required: true,
  },
  emotion: {
    type: String,
    enum: ['Confused', 'Frustrated', 'Happy', 'Confident', 'Neutral', 'Sad', 'Angry', 'Tired', 'Focused', 'Surprised', 'Anxious', 'Nervous', null],
    default: null,
  },
  faceEmotion: {
    type: String,
    enum: ['Confused', 'Frustrated', 'Happy', 'Confident', 'Neutral', 'Sad', 'Angry', 'Tired', 'Focused', 'Surprised', 'Anxious', 'Nervous', null],
    default: null,
  },
  textSentiment: {
    type: String,
    enum: ['Confused', 'Frustrated', 'Happy', 'Confident', 'Neutral', 'Sad', 'Angry', 'Tired', 'Focused', 'Surprised', 'Anxious', 'Nervous', null],
    default: null,
  },
  textConfidence: {
    type: Number,
    default: null,
  },
  strategy: {
    type: String,
    default: '',
  },
  fileId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'UploadedFile',
    default: null,
  },
  fileName: {
    type: String,
    default: null,
  },
  fileType: {
    type: String,
    default: null,
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
  deletedAt: {
    type: Date,
    default: null,
    index: { expires: '30d' } // Expire 30 days after deletedAt is set to a timestamp
  }
});

module.exports = mongoose.model('ChatHistory', ChatHistorySchema);
