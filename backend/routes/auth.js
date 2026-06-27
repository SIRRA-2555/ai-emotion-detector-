const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const auth = require('../middleware/auth');
const User = require('../models/User');
const Progress = require('../models/Progress');

// Helper to validate Email
const validateEmail = (email) => {
  const re = /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/;
  return re.test(String(email).toLowerCase());
};

// Helper to validate Password Complexity
const validatePasswordComplexity = (password) => {
  if (password.length < 8) return 'Password must be at least 8 characters long';
  if (!/[A-Z]/.test(password)) return 'Password must contain at least one uppercase letter';
  if (!/[a-z]/.test(password)) return 'Password must contain at least one lowercase letter';
  if (!/[0-9]/.test(password)) return 'Password must contain at least one number';
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) return 'Password must contain at least one special character';
  return null;
};

// Account lockout tracking (in-memory for simplicity, resets on server restart)
const loginAttempts = new Map();
const LOCKOUT_THRESHOLD = 5;
const LOCKOUT_DURATION = 15 * 60 * 1000; // 15 minutes

const checkLoginLockout = (email) => {
  const record = loginAttempts.get(email);
  if (!record) return false;
  if (record.count >= LOCKOUT_THRESHOLD) {
    if (Date.now() - record.lastAttempt < LOCKOUT_DURATION) {
      return true; // Still locked out
    }
    // Lockout expired, reset
    loginAttempts.delete(email);
    return false;
  }
  return false;
};

const recordFailedLogin = (email) => {
  const record = loginAttempts.get(email) || { count: 0, lastAttempt: 0 };
  record.count += 1;
  record.lastAttempt = Date.now();
  loginAttempts.set(email, record);
};

const clearLoginAttempts = (email) => {
  loginAttempts.delete(email);
};

// Helper to validate Mobile Number (optional leading +, followed by 10 to 15 digits)
const validateMobile = (mobile) => {
  const re = /^\+?[0-9]{10,15}$/;
  return re.test(String(mobile));
};

// @route    POST api/auth/register
// @desc     Register tutee user
// @access   Public
router.post('/register', async (req, res) => {
  const { username, email, mobileNumber, password, tutoringFocusArea } = req.body;

  try {
    // 1. Mandatory Validations
    if (!username || !email || !mobileNumber || !password) {
      return res.status(400).json({ msg: 'Please provide all required fields' });
    }

    if (!validateEmail(email)) {
      return res.status(400).json({ msg: 'Please enter a valid email address' });
    }

    if (!validateMobile(mobileNumber)) {
      return res.status(400).json({ msg: 'Please enter a valid 10-15 digit mobile number' });
    }

    const passwordError = validatePasswordComplexity(password);
    if (passwordError) {
      return res.status(400).json({ msg: passwordError });
    }

    const focusArea = tutoringFocusArea || 'General Science & Tech';

    // 2. Prevent Duplicates
    let userByEmail = await User.findOne({ email: email.toLowerCase() });
    if (userByEmail) {
      return res.status(400).json({ msg: 'User with this email already exists' });
    }

    let userByMobile = await User.findOne({ mobileNumber });
    if (userByMobile) {
      return res.status(400).json({ msg: 'User with this mobile number already exists' });
    }

    let userByUsername = await User.findOne({ username });
    if (userByUsername) {
      return res.status(400).json({ msg: 'Username is already taken' });
    }

    // 3. Create User Document
    const user = new User({
      username,
      email: email.toLowerCase(),
      mobileNumber,
      password,
      tutoringFocusArea: focusArea,
      profile: {
        subject: focusArea,
        name: username,
        level: 1,
        xp: 0,
        streak: 0,
        lastActive: new Date()
      }
    });

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt);

    await user.save();

    // 4. Create default Progress record for Sentira curriculum mapping
    const progress = new Progress({
      userId: user._id,
      subject: focusArea,
      masteryLevel: 10,
      weakTopics: ['Introduction to ' + focusArea],
      strongTopics: [],
      quizHistory: [],
      dailyXPLogs: [{ date: new Date().toISOString().split('T')[0], xp: 10 }]
    });
    await progress.save();

    res.status(201).json({ 
      success: true, 
      msg: 'Registration Successful! Please sign in using your credentials.' 
    });

  } catch (err) {
    console.error('Registration processing error:', err.message);
    res.status(500).send('Server processing error');
  }
});

// @route    POST api/auth/login
// @desc     Authenticate user & get token
// @access   Public
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    if (!email || !password) {
      return res.status(400).json({ msg: 'Please provide both email and password' });
    }

    const normalizedEmail = email.toLowerCase();

    // Check account lockout
    if (checkLoginLockout(normalizedEmail)) {
      return res.status(429).json({ msg: 'Account temporarily locked due to too many failed attempts. Please try again in 15 minutes.' });
    }

    let user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      recordFailedLogin(normalizedEmail);
      return res.status(400).json({ msg: 'Incorrect email or password' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      recordFailedLogin(normalizedEmail);
      return res.status(400).json({ msg: 'Incorrect email or password' });
    }

    // Successful login — clear lockout counter
    clearLoginAttempts(normalizedEmail);

    // Update active learning streak
    const lastActive = new Date(user.profile.lastActive);
    const today = new Date();
    const diffTime = Math.abs(today - lastActive);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 1) {
      user.profile.streak += 1;
    } else if (diffDays > 1) {
      user.profile.streak = 1; // reset
    }
    user.profile.lastActive = today;
    await user.save();

    const payload = {
      user: {
        id: user._id,
      },
    };

    // 1. Sign short-lived Access Token (15 minutes validity)
    const accessToken = jwt.sign(
      payload,
      process.env.JWT_SECRET || 'supersecretjwtkey_change_this_in_production',
      { expiresIn: '15m' }
    );

    // 2. Sign long-lived Refresh Token (7 days validity)
    const refreshToken = jwt.sign(
      payload,
      process.env.JWT_REFRESH_SECRET || 'supersecretrefreshkey_change_this_in_production',
      { expiresIn: '7d' }
    );

    // 3. Track refresh token in database (User schema)
    if (!user.refreshTokens) {
      user.refreshTokens = [];
    }
    // Limit active sessions to max 5 (remove oldest if exceeded)
    if (user.refreshTokens.length >= 5) {
      user.refreshTokens = user.refreshTokens.slice(-4);
    }
    user.refreshTokens.push(refreshToken);
    await user.save();

    // 4. Set Refresh Token as an HTTP-only secure cookie
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days in ms
    });

    // 5. Send response with both tokens (token is sent as accessToken, and legacy token is sent for compatibility)
    res.json({ 
      token: accessToken,
      accessToken,
      refreshToken,
      user: { 
        id: user._id, 
        username: user.username, 
        email: user.email, 
        mobileNumber: user.mobileNumber,
        tutoringFocusArea: user.tutoringFocusArea,
        profile: user.profile 
      } 
    });
  } catch (err) {
    console.error('Login processing error:', err.message);
    res.status(500).send('Server processing error');
  }
});

// @route    POST api/auth/refresh
// @desc     Rotate Access & Refresh Tokens (Token Rotation protection)
// @access   Public
router.post('/refresh', async (req, res) => {
  const refreshToken = req.cookies.refreshToken || req.body.refreshToken || req.headers['x-refresh-token'];

  if (!refreshToken) {
    return res.status(401).json({ msg: 'No refresh token provided, access denied' });
  }

  try {
    const payload = jwt.verify(
      refreshToken,
      process.env.JWT_REFRESH_SECRET || 'supersecretrefreshkey_change_this_in_production'
    );

    const user = await User.findById(payload.user.id);
    
    // Reuse detection: if user doesn't exist or token is not in user's active list
    if (!user || !user.refreshTokens.includes(refreshToken)) {
      if (user) {
        // Revoke all tokens for this user for security
        user.refreshTokens = [];
        await user.save();
      }
      res.clearCookie('refreshToken');
      return res.status(403).json({ msg: 'Token reuse detected, session fully revoked. Please login again.' });
    }

    // Perform rotation: remove old token
    user.refreshTokens = user.refreshTokens.filter(t => t !== refreshToken);

    const userPayload = { user: { id: user._id } };

    // Sign new Access & Refresh tokens
    const newAccessToken = jwt.sign(
      userPayload,
      process.env.JWT_SECRET || 'supersecretjwtkey_change_this_in_production',
      { expiresIn: '15m' }
    );
    const newRefreshToken = jwt.sign(
      userPayload,
      process.env.JWT_REFRESH_SECRET || 'supersecretrefreshkey_change_this_in_production',
      { expiresIn: '7d' }
    );

    user.refreshTokens.push(newRefreshToken);
    await user.save();

    res.cookie('refreshToken', newRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000
    });

    res.json({
      token: newAccessToken,
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        mobileNumber: user.mobileNumber,
        tutoringFocusArea: user.tutoringFocusArea,
        profile: user.profile
      }
    });

  } catch (err) {
    console.error('Refresh processing error:', err.message);
    res.status(401).json({ msg: 'Invalid or expired refresh token' });
  }
});

// @route    POST api/auth/logout
// @desc     Revoke refresh token and wipe cookies
// @access   Private
router.post('/logout', auth, async (req, res) => {
  const refreshToken = req.cookies.refreshToken || req.body.refreshToken || req.headers['x-refresh-token'];

  try {
    const user = await User.findById(req.user.id);
    if (user && refreshToken) {
      user.refreshTokens = user.refreshTokens.filter(t => t !== refreshToken);
      await user.save();
    }
    
    res.clearCookie('refreshToken');
    res.json({ success: true, msg: 'Session terminated successfully' });
  } catch (err) {
    console.error('Logout error:', err.message);
    res.status(500).send('Server error during logout');
  }
});

// @route    GET api/auth/profile
// @desc     Get current tutee details
// @access   Private
router.get('/profile', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }
    res.json(user);
  } catch (err) {
    console.error('Fetch profile processing error:', err.message);
    res.status(500).send('Server processing error');
  }
});

// Keep compatibility for legacy /user endpoint
router.get('/user', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }
    res.json(user);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

// @route    PUT api/auth/profile
// @desc     Update user profile
// @access   Private
router.put('/profile', auth, async (req, res) => {
  const { name, subject } = req.body;

  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }

    if (name !== undefined) user.profile.name = name;
    if (subject !== undefined) {
      user.profile.subject = subject;
      user.tutoringFocusArea = subject;
      
      // Also update active Progress subject
      await Progress.findOneAndUpdate(
        { userId: user._id },
        { $set: { subject: subject } },
        { upsert: true }
      );
    }

    await user.save();
    res.json(user);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

// @route    POST api/auth/forgot-password
// @desc     Generate OTP & send SMTP reset mail
// @access   Public
router.post('/forgot-password', async (req, res) => {
  const { email } = req.body;

  try {
    if (!email) {
      return res.status(400).json({ msg: 'Please enter your email address' });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(404).json({ msg: 'User not found with this email' });
    }

    // Generate secure 6-digit OTP code
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    user.resetPasswordOTP = otp;
    user.resetPasswordExpires = Date.now() + 10 * 60 * 1000; // 10 minutes expiry

    await user.save();

    // Check if Nodemailer credentials exist
    const mailUser = process.env.EMAIL_USER;
    const mailPass = process.env.EMAIL_PASSWORD;

    if (!mailUser || !mailPass) {
      // DEV FALLBACK LOGGING
      console.log(`\n=============================================`);
      console.log(`[DEVELOPMENT MODE - PASSWORD RESET OTP]`);
      console.log(`Tutee Email: ${email}`);
      console.log(`6-Digit Verification OTP: ${otp}`);
      console.log(`=============================================\n`);

      return res.json({ 
        success: true, 
        msg: 'OTP generated successfully! [DEV FALLBACK]: Check server console log to verify code.' 
      });
    }

    // SMTP Configuration
    const transporter = nodemailer.createTransport({
      service: 'gmail', // customizable, fallback to standard SMTP
      auth: {
        user: mailUser,
        pass: mailPass
      }
    });

    const mailOptions = {
      from: `"Sentira Learning Portal" <${mailUser}>`,
      to: email,
      subject: 'Sentira Tutor - Security Verification OTP',
      html: `
        <div style="background-color:#020617; color:#f8fafc; font-family:monospace,sans-serif; padding:30px; border-radius:16px; border:1px solid #1e293b; max-width:500px; margin:auto;">
          <div style="text-align:center; border-bottom:1px solid #1e293b; padding-bottom:15px; margin-bottom:20px;">
            <h1 style="color:#06b6d4; font-size:24px; font-weight:800; letter-spacing:2px; margin:0;">SENTIRA PORTAL</h1>
            <p style="color:#a855f7; font-size:10px; text-transform:uppercase; margin:5px 0 0 0;">AI Core Security</p>
          </div>
          
          <h2 style="font-size:16px; font-weight:600; color:#cbd5e1; margin-top:0;">Secure Password Verification</h2>
          <p style="font-size:12px; color:#94a3b8; line-height:1.6;">
            A request was initiated to reset your tutee interface password. Input the 6-digit numeric token below inside the reset screen to proceed. This security code is active for 10 minutes.
          </p>
          
          <div style="background-color:#090d16; border:1px solid #06b6d4; border-radius:12px; text-align:center; padding:15px; margin:25px 0;">
            <span style="font-size:28px; font-weight:900; letter-spacing:8px; color:#ec4899;">${otp}</span>
          </div>
          
          <p style="font-size:10px; color:#64748b; line-height:1.4; text-align:center; border-top:1px solid #1e293b; padding-top:15px; margin-top:20px;">
            If you did not execute this trigger, please secure your credentials immediately.
          </p>
        </div>
      `
    };

    await transporter.sendMail(mailOptions);
    res.json({ success: true, msg: 'Verification OTP code dispatched to email successfully!' });

  } catch (err) {
    console.error('Forgot password process failure:', err);
    res.status(500).json({ msg: 'SMTP dispatch error occurred. Please check console fallbacks.' });
  }
});

// @route    POST api/auth/reset-password
// @desc     Verify OTP and restore new password
// @access   Public
router.post('/reset-password', async (req, res) => {
  const { email, otp, newPassword } = req.body;

  try {
    if (!email || !otp || !newPassword) {
      return res.status(400).json({ msg: 'Please provide email, verification OTP, and a new password' });
    }

    const passwordError = validatePasswordComplexity(newPassword);
    if (passwordError) {
      return res.status(400).json({ msg: passwordError });
    }

    const user = await User.findOne({
      email: email.toLowerCase(),
      resetPasswordOTP: otp,
      resetPasswordExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({ msg: 'Invalid or expired verification OTP token' });
    }

    // Securely update tutee password
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    
    // Clear security tokens
    user.resetPasswordOTP = null;
    user.resetPasswordExpires = null;

    await user.save();

    res.json({ success: true, msg: 'Password reset successfully! Please log in using your new password.' });

  } catch (err) {
    console.error('Reset password process failure:', err.message);
    res.status(500).send('Server processing error');
  }
});

module.exports = router;
