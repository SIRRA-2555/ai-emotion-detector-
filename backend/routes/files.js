const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const pdfParse = require('pdf-parse');
const auth = require('../middleware/auth');
const UploadedFile = require('../models/UploadedFile');
const OpenAI = require('openai');
const { analyzeUploadedFile } = require('../services/openai');

// Ensure upload directory exists
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer storage configuration
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

// File validation
const fileFilter = (req, file, cb) => {
  const allowedExtensions = [
    '.pdf', '.docx', '.txt', '.csv', '.ppt', '.pptx',
    '.png', '.jpg', '.jpeg', '.webp',
    '.js', '.jsx', '.ts', '.tsx', '.py', '.java', '.cpp', '.h', '.html', '.css', '.json', '.md'
  ];
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowedExtensions.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error('Unsupported file format. Please upload PDF, DOCX, TXT, CSV, PPT, Image, or Code files.'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: { fileSize: 15 * 1024 * 1024 } // 15MB file size limit
});

/**
 * Perform Vision-based Image OCR using OpenAI GPT-4o-mini
 */
async function performVisionOCR(filePath, mimeType, keyOverride = null) {
  let activeKey = keyOverride || process.env.OPENAI_API_KEY;
  if (!activeKey) {
    return '[Local Image Simulation]: Image file uploaded successfully. No OpenAI API key configured for deep vision analysis.';
  }

  try {
    const openai = new OpenAI({ apiKey: activeKey });
    const imageBuffer = fs.readFileSync(filePath);
    const base64Image = imageBuffer.toString('base64');

    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are an advanced OCR engine. Extract and transcribe all readable text from the provided image. Do not add any explanations, introductory text, markdown formatting blocks, or chit-chat. Simply return the transcribed text.'
        },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Extract all visible text from this image:'
            },
            {
              type: 'image_url',
              image_url: {
                url: `data:${mimeType};base64,${base64Image}`
              }
            }
          ]
        }
      ],
      max_tokens: 1500
    });

    return response.choices[0].message.content.trim();
  } catch (err) {
    console.error('Vision OCR failed:', err.message);
    return `[OCR Extraction Error]: Could not automatically read image text. (${err.message})`;
  }
}

// @route    POST api/files/upload
// @desc     Upload attachment file, run text extraction/OCR, save to database
// @access   Private
router.post('/upload', auth, (req, res) => {
  upload.single('file')(req, res, async function (err) {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ msg: `Multer upload error: ${err.message}` });
    } else if (err) {
      return res.status(400).json({ msg: err.message });
    }

    if (!req.file) {
      return res.status(400).json({ msg: 'Please provide a file to upload' });
    }

    const { path: filePath, originalname: originalName, size: fileSize, mimetype: mimeType } = req.file;
    const ext = path.extname(originalName).toLowerCase();
    let extractedText = '';

    try {
      // 1. Process and extract text based on extension
      if (ext === '.pdf') {
        const dataBuffer = fs.readFileSync(filePath);
        const parsedData = await pdfParse(dataBuffer);
        extractedText = parsedData.text || '';
      } else if (['.txt', '.csv', '.js', '.jsx', '.ts', '.tsx', '.py', '.java', '.cpp', '.h', '.html', '.css', '.json', '.md'].includes(ext)) {
        extractedText = fs.readFileSync(filePath, 'utf8');
      } else if (['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
        // Run vision OCR using active API key if present
        const keyOverride = req.headers['x-openai-key-override'] || null;
        extractedText = await performVisionOCR(filePath, mimeType, keyOverride);
      } else {
        extractedText = `[File Info]: Uploaded "${originalName}" (${ext.toUpperCase()}). Advanced text indexing is supported primarily for PDFs, TXT, Images, and Code.`;
      }

      // Safeguard: Crop massive document extractions to 40,000 characters to prevent MongoDB BSON overflow
      if (extractedText.length > 40000) {
        extractedText = extractedText.substring(0, 40000) + '\n\n... [Extracted Text truncated due to length limits]';
      }

      // 1.5 Perform automatic presentation slide outline analysis
      const analysisData = await analyzeUploadedFile(originalName, extractedText, ext.replace('.', '').toUpperCase());

      // 2. Save file metadata to MongoDB
      const newFile = new UploadedFile({
        filename: req.file.filename,
        originalName: originalName,
        fileType: ext.replace('.', '').toUpperCase(),
        fileSize: fileSize,
        uploadedBy: req.user.id,
        extractedText: extractedText,
        analysis: analysisData
      });

      await newFile.save();

      res.json({
        success: true,
        file: {
          id: newFile._id,
          originalName: newFile.originalName,
          fileType: newFile.fileType,
          fileSize: newFile.fileSize,
          uploadTime: newFile.uploadTime,
          analysis: newFile.analysis
        }
      });

    } catch (extractionError) {
      console.error('File parsing error:', extractionError);
      
      // Still save file as a metadata entry even if indexing fails
      try {
        const fallbackAnalysis = await analyzeUploadedFile(originalName, "", ext.replace('.', '').toUpperCase());
        const fallbackFile = new UploadedFile({
          filename: req.file.filename,
          originalName: originalName,
          fileType: ext.replace('.', '').toUpperCase(),
          fileSize: fileSize,
          uploadedBy: req.user.id,
          extractedText: `[Indexing Failed]: Could not extract text automatically. (${extractionError.message})`,
          analysis: fallbackAnalysis
        });
        await fallbackFile.save();
        
        return res.json({
          success: true,
          msg: 'File uploaded, but automatic text indexing failed.',
          file: {
            id: fallbackFile._id,
            originalName: fallbackFile.originalName,
            fileType: fallbackFile.fileType,
            fileSize: fallbackFile.fileSize,
            uploadTime: fallbackFile.uploadTime,
            analysis: fallbackFile.analysis
          }
        });
      } catch (dbErr) {
        return res.status(500).json({ msg: 'Database tracking error after upload' });
      }
    }
  });
});

// @route    GET api/files/recent
// @desc     Retrieve 15 most recently uploaded files for user sidebar
// @access   Private
router.get('/recent', auth, async (req, res) => {
  try {
    const files = await UploadedFile.find({ uploadedBy: req.user.id })
      .sort({ uploadTime: -1 })
      .limit(15);
    res.json(files);
  } catch (err) {
    console.error('Fetch files error:', err.message);
    res.status(500).send('Server error retrieving recent files');
  }
});

// @route    DELETE api/files/:id
// @desc     Delete file from database and disk storage
// @access   Private
router.delete('/:id', auth, async (req, res) => {
  try {
    const file = await UploadedFile.findOne({ _id: req.params.id, uploadedBy: req.user.id });
    if (!file) {
      return res.status(404).json({ msg: 'File not found or unauthorized' });
    }

    const filePath = path.join(uploadDir, file.filename);
    
    // Delete from disk if exists
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    await UploadedFile.deleteOne({ _id: req.params.id });

    res.json({ success: true, msg: 'File deleted successfully' });
  } catch (err) {
    console.error('Delete file error:', err.message);
    res.status(500).send('Server error deleting file');
  }
});

module.exports = router;
