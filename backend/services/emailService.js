const crypto = require('crypto');
const nodemailer = require('nodemailer');
const config = require('../config/env');

/**
 * Generate a cryptographically secure numeric OTP.
 */
function generateSecureOtp(length = 6) {
  let otp = '';
  for (let i = 0; i < length; i += 1) {
    otp += crypto.randomInt(0, 10).toString();
  }
  return otp;
}

/**
 * Securely hash an OTP before database storage using SHA-256.
 */
function hashOtp(otp, salt = '') {
  return crypto.createHash('sha256').update(`${salt}${otp}`, 'utf8').digest('hex');
}

/**
 * Verify an input OTP against stored hash in constant time.
 */
function verifyOtpHash(inputOtp, storedHash, salt = '') {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const computed = hashOtp(inputOtp, salt);
  const a = Buffer.from(computed, 'utf8');
  const b = Buffer.from(storedHash, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Send OTP via SMTP using Nodemailer.
 * Returns { success: boolean, message: string }.
 * Never throws an uncaught error to avoid crashing request handling.
 */
async function sendOtpEmail(toEmail, otpCode, appName = 'NearU Indore') {
  const { server, port, username, password, fromEmail, useTls } = config.smtp;

  if (!server || !username || !password) {
    console.info(`[DEV/SANDBOX EMAIL] SMTP not configured. OTP generated for ${toEmail}. (Code concealed for security)`);
    return {
      success: false,
      configured: false,
      message: 'SMTP email server is not configured on this deployment.',
    };
  }

  const textBody = `Hello,

Your verification code for ${appName} is: ${otpCode}

This code will expire in 10 minutes. Please do not share this code with anyone.

If you did not request this verification, please ignore this email.

Best regards,
The ${appName} Team
Indore, Madhya Pradesh
`;

  const htmlBody = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #FAF8F5; margin: 0; padding: 24px; color: #121417; }
    .container { max-width: 500px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #E5E7EB; padding: 32px; box-shadow: 0 4px 12px rgba(0,0,0,0.05); }
    .logo { font-size: 24px; font-weight: 800; color: #121417; margin-bottom: 20px; }
    .badge { display: inline-block; background-color: #D2FC00; color: #000000; font-size: 11px; font-weight: 800; padding: 3px 8px; border-radius: 6px; text-transform: uppercase; }
    .code-box { background-color: #F3F4F6; border: 2px dashed #121417; border-radius: 12px; padding: 18px; text-align: center; margin: 24px 0; }
    .code { font-family: 'Courier New', monospace; font-size: 32px; font-weight: 800; letter-spacing: 6px; color: #121417; }
    .footer { font-size: 11px; color: #6B7280; margin-top: 24px; border-top: 1px solid #E5E7EB; padding-top: 16px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="logo">NearU <span class="badge">Indore</span></div>
    <h2 style="font-size: 20px; font-weight: 800; margin-top: 0;">Verify Your Email Address</h2>
    <p style="font-size: 14px; line-height: 1.5; color: #374151;">
      Use the following single-use verification code to complete your login or registration for NearU Indore:
    </p>
    <div class="code-box">
      <div class="code">${otpCode}</div>
    </div>
    <p style="font-size: 12px; color: #6B7280; line-height: 1.4;">
      This code expires in 10 minutes. For your security, never share this code with anyone.
    </p>
    <div class="footer">
      Sent with care from NearU Indore · India's Cleanest Student City Platform
    </div>
  </div>
</body>
</html>
`;

  try {
    const transporter = nodemailer.createTransport({
      host: server,
      port,
      secure: port === 465,
      requireTLS: useTls && port !== 465,
      auth: {
        user: username,
        pass: password,
      },
      connectionTimeout: 10000,
    });

    await transporter.sendMail({
      from: fromEmail,
      to: toEmail,
      subject: `${otpCode} is your ${appName} verification code`,
      text: textBody,
      html: htmlBody,
    });

    console.info(`Verification OTP email successfully dispatched to ${toEmail}`);
    return { success: true, message: 'Verification email sent successfully.' };
  } catch (err) {
    console.error(`Failed to send email to ${toEmail}: ${err.message}`);
    return { success: false, message: `Email delivery failed: ${err.message}` };
  }
}

/**
 * Send Safety Companion SOS email ONLY when SMTP is genuinely configured.
 * Never simulates delivery if SMTP credentials are absent.
 */
async function sendSafetySosEmail({ toEmail, contactName, senderName, destinationLabel, mapLink, shareUrl, note }) {
  const { server, port, username, password, fromEmail, useTls } = config.smtp;
  if (!server || !username || !password) {
    return {
      success: false,
      delivered: false,
      reason: 'SMTP email transport is not configured on the server.',
    };
  }

  const textBody = `EMERGENCY SOS ALERT from ${senderName} (via NearU Safety Companion)

Destination / Context: ${destinationLabel || 'Not specified'}
Note: ${note || 'Emergency SOS triggered by user'}
${mapLink ? `Latest Consented Map Coordinates: ${mapLink}\n` : ''}${shareUrl ? `Live Safety Status Link: ${shareUrl}\n` : ''}
Please try reaching ${senderName} immediately by phone or emergency services (112 / 1090).
`;

  try {
    const transporter = nodemailer.createTransport({
      host: server,
      port,
      secure: port === 465,
      requireTLS: useTls && port !== 465,
      auth: { user: username, pass: password },
      connectionTimeout: 10000,
    });

    await transporter.sendMail({
      from: fromEmail,
      to: toEmail,
      subject: `SOS Alert from ${senderName} - NearU Safety Companion`,
      text: textBody,
    });

    return { success: true, delivered: true, recipient: contactName || toEmail };
  } catch (err) {
    return { success: false, delivered: false, reason: err.message };
  }
}

module.exports = {
  generateSecureOtp,
  hashOtp,
  verifyOtpHash,
  sendOtpEmail,
  sendSafetySosEmail,
};
