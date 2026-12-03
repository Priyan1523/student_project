const mongoose = require('mongoose');

const CROWD_LEVELS = ['Low Crowd', 'Moderate Crowd', 'High Crowd'];

const crowdReportSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true, required: true, index: true },
    listing_id: { type: Number, required: true, index: true },
    user_id: { type: Number, required: true, index: true },
    crowd_level: { type: String, required: true, enum: CROWD_LEVELS },
    wait_time_minutes: { type: Number, default: null, min: 0, max: 180 },
    note: { type: String, default: null, trim: true },
    created_at: { type: Date, default: () => new Date(), required: true, index: true },
    expires_at: { type: Date, required: true, index: true },
  },
  { collection: 'crowd_reports' }
);

crowdReportSchema.methods.toDict = function toDict() {
  return {
    id: this.id,
    listing_id: this.listing_id,
    crowd_level: this.crowd_level,
    wait_time_minutes: this.wait_time_minutes,
    note: this.note,
    created_at: this.created_at ? this.created_at.toISOString() : null,
    expires_at: this.expires_at ? this.expires_at.toISOString() : null,
  };
};

const CrowdReport = mongoose.model('CrowdReport', crowdReportSchema);
CrowdReport.CROWD_LEVELS = CROWD_LEVELS;

module.exports = CrowdReport;
