const mongoose = require('mongoose');
const { calculateDistanceKm } = require('../utils/geo');

const NOTICE_CATEGORIES = [
  'Lost & Found',
  'Room/PG Available',
  'Roommate Required',
  'Books and Study Material',
  'Buy/Sell',
  'Student Events',
  'Local Recommendations',
  'Urgent Community Updates',
];

const noticeSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true, required: true, index: true },
    user_id: { type: Number, required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    category: { type: String, required: true, enum: NOTICE_CATEGORIES, index: true },
    images: { type: [String], default: [] },
    location_name: { type: String, required: true, trim: true, index: true },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    contact_note: { type: String, default: null }, // Stored privately; never exposed publicly on notice cards
    status: { type: String, default: 'active', enum: ['active', 'resolved', 'expired', 'flagged'], index: true },
    expiry_option: { type: String, default: '7d', enum: ['24h', '3d', '7d'] },
    expires_at: { type: Date, required: true, index: true },
    bookmarked_by: { type: [Number], default: [] },
    is_reported: { type: Boolean, default: false, index: true },
    created_at: { type: Date, default: () => new Date(), required: true },
    updated_at: { type: Date, default: () => new Date(), required: true },
  },
  { collection: 'notices' }
);

noticeSchema.methods.toDict = function toDict({ currentUserId = null, user = null, targetLat = null, targetLng = null } = {}) {
  const now = new Date();
  const isExpired = this.expires_at && this.expires_at.getTime() <= now.getTime();
  const computedStatus = isExpired && this.status === 'active' ? 'expired' : this.status;
  const distKm = targetLat && targetLng ? calculateDistanceKm(targetLat, targetLng, this.latitude, this.longitude) : null;

  let distStr = `Near ${this.location_name}`;
  if (distKm !== null) {
    distStr = distKm < 1.0 ? `${Math.trunc(distKm * 1000)}m away` : `${distKm}km away`;
  }

  return {
    id: this.id,
    user_id: this.user_id,
    author_name: user ? user.name || user.username : 'Indore Student',
    is_author_verified: Boolean(user && user.is_verified),
    is_owner: currentUserId !== null && this.user_id === currentUserId,
    title: this.title,
    description: this.description,
    category: this.category,
    images: Array.isArray(this.images) ? this.images : [],
    location_name: this.location_name,
    latitude: this.latitude,
    longitude: this.longitude,
    distance_km: distKm,
    distance_text: distStr,
    status: computedStatus,
    expiry_option: this.expiry_option,
    expires_at: this.expires_at ? this.expires_at.toISOString() : null,
    is_expired: Boolean(isExpired),
    is_bookmarked: currentUserId !== null && Array.isArray(this.bookmarked_by) && this.bookmarked_by.includes(currentUserId),
    bookmark_count: Array.isArray(this.bookmarked_by) ? this.bookmarked_by.length : 0,
    has_safe_contact: true,
    created_at: this.created_at ? this.created_at.toISOString() : null,
    updated_at: this.updated_at ? this.updated_at.toISOString() : null,
  };
};

const Notice = mongoose.model('Notice', noticeSchema);
Notice.CATEGORIES = NOTICE_CATEGORIES;

module.exports = Notice;
