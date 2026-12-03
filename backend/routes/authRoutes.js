const express = require('express');
const config = require('../config/env');
const { User, getNextSequence } = require('../models');
const { generateToken } = require('../middleware/auth');
const { generateSecureOtp, sendOtpEmail } = require('../services/emailService');

const router = express.Router();

router.post('/auth/register', async (req, res, next) => {
  try {
    const body = req.body || {};
    const email = String(body.email || '').trim().toLowerCase();
    let username = String(body.username || '').trim();
    const password = String(body.password || '');
    let name = String(body.name || '').trim();
    const userType = String(body.user_type || 'student').trim().toLowerCase();
    const role = String(body.role || 'student').trim().toLowerCase();

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Email and password are required',
      });
    }

    if (!username) {
      const randSuffix = Math.floor(100 + Math.random() * 900);
      username = `${email.split('@')[0]}${randSuffix}`;
    }
    if (!name) {
      name = username;
    }

    if (!/^[^@]+@[^@]+\.[^@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Invalid email address format',
      });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({
        success: false,
        error: 'Conflict',
        message: 'An account with this email already exists',
      });
    }

    const otp = generateSecureOtp(6);
    const userId = await getNextSequence('user');
    const user = new User({
      id: userId,
      username,
      email,
      name,
      role: ['student', 'owner', 'admin'].includes(role) ? role : 'student',
      user_type: ['working', 'working professional', 'professional'].includes(userType) ? 'working' : 'student',
      is_verified: false,
      password_hash: 'temp',
    });
    user.setPassword(password);
    user.setOtp(otp, 10);
    await user.save();

    const emailResult = await sendOtpEmail(email, otp);
    const token = generateToken(user);
    const smtpUnconfigured = !emailResult.success && emailResult.configured === false;

    const responseData = {
      success: true,
      message: emailResult.success
        ? `Registration successful. A 6-digit verification code has been sent to ${email}.`
        : smtpUnconfigured
          ? 'Account created! Email OTP service is not configured on the server yet, so you have been signed in directly.'
          : `Account created, but email delivery failed (${emailResult.message}).`,
      otp_required: emailResult.success,
      email_sent: emailResult.success,
      token,
      user: user.toDict(),
    };

    if (config.isTesting) {
      responseData._test_otp = otp;
    }

    return res.status(201).json(responseData);
  } catch (err) {
    return next(err);
  }
});

router.post('/auth/send-otp', async (req, res, next) => {
  try {
    const body = req.body || {};
    const email = String(body.email || '').trim().toLowerCase();

    if (!email) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Email is required',
      });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'Not Found',
        message: 'No user found with this email address',
      });
    }

    if (user.otp_expires_at) {
      const remainingSec = (user.otp_expires_at.getTime() - Date.now()) / 1000;
      if (remainingSec > 570) {
        return res.status(429).json({
          success: false,
          error: 'Too Many Requests',
          message: 'Please wait a moment before requesting another verification code.',
        });
      }
    }

    const otp = generateSecureOtp(6);
    user.setOtp(otp, 10);
    await user.save();

    const emailResult = await sendOtpEmail(email, otp);
    const responseData = {
      success: emailResult.success,
      message: emailResult.success
        ? `A fresh verification code has been dispatched to ${email}.`
        : emailResult.message || 'Email delivery failed.',
      email_sent: emailResult.success,
    };

    if (config.isTesting) {
      responseData._test_otp = otp;
    }

    return res.status(emailResult.success || config.isTesting ? 200 : 503).json(responseData);
  } catch (err) {
    return next(err);
  }
});

router.post('/auth/verify-otp', async (req, res, next) => {
  try {
    const body = req.body || {};
    const email = String(body.email || '').trim().toLowerCase();
    const otp = String(body.otp || '').trim();

    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Email and verification code are required',
      });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'Not Found',
        message: 'User not found',
      });
    }

    if (!user.verifyOtp(otp)) {
      if (user.otp_expires_at && user.otp_expires_at.getTime() < Date.now()) {
        return res.status(401).json({
          success: false,
          error: 'Unauthorized',
          message: 'Verification code has expired. Please request a new one.',
        });
      }
      return res.status(401).json({
        success: false,
        error: 'Unauthorized',
        message: 'Invalid verification code. Please check your email and try again.',
      });
    }

    user.is_verified = true;
    user.clearOtp();
    await user.save();

    const token = generateToken(user);

    return res.status(200).json({
      success: true,
      message: 'Email verified successfully! Welcome to NearU.',
      token,
      user: user.toDict(),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/auth/login', async (req, res, next) => {
  try {
    const body = req.body || {};
    const identifier = body.email || body.username;
    const password = body.password;

    if (!identifier || !password) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Email and password are required',
      });
    }

    const cleanId = String(identifier).trim().toLowerCase();
    const user = await User.findOne({
      $or: [{ email: cleanId }, { username: cleanId }],
    });

    if (!user || !user.checkPassword(password)) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized',
        message: 'Invalid email or password',
      });
    }

    const token = generateToken(user);

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: user.toDict(),
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
