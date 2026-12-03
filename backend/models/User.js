const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { hashOtp, verifyOtpHash } = require('../services/emailService');

const userSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true, required: true, index: true },
    username: { type: String, unique: true, required: true, trim: true, index: true },
    email: { type: String, unique: true, required: true, trim: true, lowercase: true, index: true },
    name: { type: String, default: null },
    password_hash: { type: String, required: true },
    role: { type: String, default: 'student', required: true },
    user_type: { type: String, default: 'student', required: true },
    is_verified: { type: Boolean, default: false, required: true },
    otp_code: { type: String, default: null },
    otp_expires_at: { type: Date, default: null },
    created_at: { type: Date, default: () => new Date(), required: true },
    full_name: { type: String, default: null },
    course: { type: String, default: null },
    location: { type: String, default: null },
    food_habit: { type: String, default: null },
    smoking_preference: { type: String, default: null },
    study_habit: { type: String, default: null },
    bio: { type: String, default: null },
    avatar_url: { type: String, default: null },
    occupation_or_college: { type: String, default: null },
    locality: { type: String, default: null },
    interests: { type: [String], default: [] },
    privacy_settings: {
      profile_visibility: { type: String, enum: ['public', 'private'], default: 'public' },
      show_saved_places: { type: Boolean, default: true },
      show_activity: { type: Boolean, default: true },
    },
  },
  { collection: 'users' }
);

userSchema.methods.setPassword = function setPassword(password) {
  const salt = bcrypt.genSaltSync(10);
  this.password_hash = bcrypt.hashSync(String(password), salt);
};

userSchema.methods.checkPassword = function checkPassword(password) {
  const hash = this.password_hash || '';
  const pw = String(password || '');

  // Support standard bcrypt hashes ($2a$, $2b$, $2y$)
  if (hash.startsWith('$2')) {
    return bcrypt.compareSync(pw, hash);
  }

  // Support migrated Werkzeug scrypt hashes: scrypt:N:r:p$salt$hex
  if (hash.startsWith('scrypt:')) {
    const parts = hash.split('$');
    if (parts.length !== 3) return false;
    const [method, salt, hexDigest] = parts;
    const methodParts = method.split(':');
    const n = parseInt(methodParts[1] || '32768', 10);
    const r = parseInt(methodParts[2] || '8', 10);
    const p = parseInt(methodParts[3] || '1', 10);
    const expected = Buffer.from(hexDigest, 'hex');
    const derived = crypto.scryptSync(pw, Buffer.from(salt, 'utf8'), expected.length, {
      N: n,
      r,
      p,
      maxmem: 128 * n * r * 2,
    });
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  }

  // Support migrated Werkzeug pbkdf2:sha256 hashes if any exist
  if (hash.startsWith('pbkdf2:sha256:')) {
    const parts = hash.split('$');
    if (parts.length !== 3) return false;
    const [method, salt, hexDigest] = parts;
    const iterations = parseInt(method.split(':')[2] || '260000', 10);
    const expected = Buffer.from(hexDigest, 'hex');
    const derived = crypto.pbkdf2Sync(pw, salt, iterations, expected.length, 'sha256');
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  }

  return false;
};

userSchema.methods.setOtp = function setOtp(otp, expiresMinutes = 10) {
  this.otp_code = hashOtp(String(otp).trim());
  this.otp_expires_at = new Date(Date.now() + expiresMinutes * 60 * 1000);
};

userSchema.methods.verifyOtp = function verifyOtp(candidateOtp) {
  if (!this.otp_code || !this.otp_expires_at) {
    return false;
  }
  if (this.otp_expires_at.getTime() < Date.now()) {
    return false;
  }
  const cand = String(candidateOtp).trim();
  if (verifyOtpHash(cand, this.otp_code)) {
    return true;
  }
  const a = Buffer.from(cand, 'utf8');
  const b = Buffer.from(this.otp_code, 'utf8');
  if (a.length === b.length) {
    return crypto.timingSafeEqual(a, b);
  }
  return false;
};

userSchema.methods.clearOtp = function clearOtp() {
  this.otp_code = null;
  this.otp_expires_at = null;
};

userSchema.methods.toDict = function toDict() {
  const privacy = this.privacy_settings || {};
  return {
    id: this.id,
    username: this.username,
    name: this.name || this.full_name || this.username,
    email: this.email,
    role: this.role,
    user_type: this.user_type,
    is_verified: Boolean(this.is_verified),
    avatar_url: this.avatar_url || null,
    bio: this.bio || '',
    occupation_or_college: this.occupation_or_college || this.course || '',
    locality: this.locality || this.location || '',
    interests: Array.isArray(this.interests) ? this.interests : [],
    privacy_settings: {
      profile_visibility: privacy.profile_visibility === 'private' ? 'private' : 'public',
      show_saved_places: privacy.show_saved_places !== false,
      show_activity: privacy.show_activity !== false,
    },
    created_at: this.created_at ? this.created_at.toISOString() : null,
  };
};

userSchema.methods.toPublicProfile = function toPublicProfile() {
  const privacy = this.privacy_settings || {};
  const isPrivate = privacy.profile_visibility === 'private';
  if (isPrivate) {
    return {
      id: this.id,
      username: this.username,
      name: this.name || this.full_name || this.username,
      is_private: true,
      privacy_settings: { profile_visibility: 'private' },
    };
  }
  return {
    id: this.id,
    username: this.username,
    name: this.name || this.full_name || this.username,
    user_type: this.user_type,
    is_verified: Boolean(this.is_verified),
    avatar_url: this.avatar_url || null,
    bio: this.bio || '',
    occupation_or_college: this.occupation_or_college || this.course || '',
    locality: this.locality || this.location || '',
    interests: Array.isArray(this.interests) ? this.interests : [],
    is_private: false,
    created_at: this.created_at ? this.created_at.toISOString() : null,
  };
};

module.exports = mongoose.model('User', userSchema);
