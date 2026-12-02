const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { User } = require('../models');

function generateToken(user) {
  const payload = {
    sub: String(user.id),
    user_id: user.id,
    username: user.username,
    role: user.role,
  };
  return jwt.sign(payload, config.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: `${config.jwtExpirationHours}h`,
  });
}

function decodeToken(token) {
  try {
    return jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    return null;
  }
}

async function resolveUserFromHeader(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { error: 'Missing or invalid authentication token', user: null };
  }
  const token = authHeader.split(' ')[1];
  const payload = decodeToken(token);
  if (!payload) {
    return { error: 'Token has expired or is invalid', user: null };
  }
  const uid = payload.user_id || parseInt(payload.sub, 10);
  if (!uid || Number.isNaN(uid)) {
    return { error: 'Token has expired or is invalid', user: null };
  }
  const user = await User.findOne({ id: Number(uid) });
  if (!user) {
    return { error: 'User no longer exists', user: null };
  }
  return { error: null, user };
}

async function jwtRequired(req, res, next) {
  try {
    const { error, user } = await resolveUserFromHeader(req);
    if (error || !user) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized',
        message: error || 'Missing or invalid authentication token',
      });
    }
    req.currentUser = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

async function optionalJwt(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    req.currentUser = null;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const { user } = await resolveUserFromHeader(req);
      if (user) {
        req.currentUser = user;
      }
    }
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  generateToken,
  decodeToken,
  jwtRequired,
  optionalJwt,
};
