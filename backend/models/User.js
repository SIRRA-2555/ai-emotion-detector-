const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true,
  },
  mobileNumber: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  password: {
    type: String,
    required: true,
  },
  tutoringFocusArea: {
    type: String,
    required: true,
    default: 'General Science & Tech',
  },
  profile: {
    name: { type: String, default: '' },
    subject: { type: String, default: 'General Science & Tech' },
    level: { type: Number, default: 1 },
    xp: { type: Number, default: 0 },
    streak: { type: Number, default: 0 },
    totalStudyTimeMinutes: { type: Number, default: 0 },
    totalInteractions: { type: Number, default: 0 },
    lastActive: { type: Date, default: Date.now },
  },
  settings: {
    focusModeAlertsEnabled: { type: Boolean, default: true },
    focusModeAlertSensitivity: { type: String, default: 'medium', enum: ['low', 'medium', 'high'] },
    focusModeVoice: { type: String, default: 'AI Assistant' },
    silentMode: { type: Boolean, default: false }
  },
  resetPasswordOTP: {
    type: String,
    default: null,
  },
  resetPasswordExpires: {
    type: Date,
    default: null,
  },
  refreshTokens: {
    type: [String],
    default: [],
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('User', UserSchema);
