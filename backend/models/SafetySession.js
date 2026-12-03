const mongoose = require('mongoose');

const safetySessionSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true, required: true, index: true },
    user_id: { type: Number, required: true, index: true },
    share_token: { type: String, unique: true, required: true, index: true },
    status: { type: String, default: 'active', enum: ['active', 'completed', 'sos_triggered', 'expired'], index: true },
    destination_label: { type: String, required: true, trim: true },
    location_consent_given: { type: Boolean, default: false, required: true },
    last_latitude: { type: Number, default: null },
    last_longitude: { type: Number, default: null },
    check_in_minutes: { type: Number, default: 30 },
    next_check_in_at: { type: Date, required: true },
    selected_contact_ids: { type: [Number], default: [] },
    sos_note: { type: String, default: null },
    started_at: { type: Date, default: () => new Date(), required: true },
    completed_at: { type: Date, default: null },
    updated_at: { type: Date, default: () => new Date(), required: true },
  },
  { collection: 'safety_sessions' }
);

safetySessionSchema.methods.toDict = function toDict({ includeShareToken = true } = {}) {
  const data = {
    id: this.id,
    user_id: this.user_id,
    status: this.status,
    destination_label: this.destination_label,
    location_consent_given: Boolean(this.location_consent_given),
    last_latitude: this.location_consent_given ? this.last_latitude : null,
    last_longitude: this.location_consent_given ? this.last_longitude : null,
    check_in_minutes: this.check_in_minutes,
    next_check_in_at: this.next_check_in_at ? this.next_check_in_at.toISOString() : null,
    selected_contact_ids: Array.isArray(this.selected_contact_ids) ? this.selected_contact_ids : [],
    sos_note: this.sos_note,
    started_at: this.started_at ? this.started_at.toISOString() : null,
    completed_at: this.completed_at ? this.completed_at.toISOString() : null,
    updated_at: this.updated_at ? this.updated_at.toISOString() : null,
  };
  if (includeShareToken) {
    data.share_token = this.share_token;
  }
  return data;
};

module.exports = mongoose.model('SafetySession', safetySessionSchema);
