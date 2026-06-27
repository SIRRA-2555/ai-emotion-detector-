const mongoose = require('mongoose');

const UploadedFileSchema = new mongoose.Schema({
  filename: {
    type: String,
    required: true,
  },
  originalName: {
    type: String,
    required: true,
  },
  fileType: {
    type: String,
    required: true,
  },
  fileSize: {
    type: Number,
    required: true,
  },
  uploadTime: {
    type: Date,
    default: Date.now,
  },
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  extractedText: {
    type: String,
    default: '',
  },
  analysis: {
    summary: { type: String, default: '' },
    presentationTips: { type: [String], default: [] },
    vivaQuestions: { type: [String], default: [] },
    improvements: { type: [String], default: [] }
  }
});

module.exports = mongoose.model('UploadedFile', UploadedFileSchema);
