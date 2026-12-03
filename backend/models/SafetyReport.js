const mongoose = require('mongoose');

const SAFETY_REPORT_CATEGORIES = [
  'Poorly Lit Area',
  'Broken Streetlight',
  'Suspicious Activity',
  'Unsafe Traffic / Crossing',
  'Isolated Stretch',
  'Other Infrastructure Concern',
];

const safetyReportSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true, required: true, index: true },
    user_id: { type: Number, required: true, index: true },
    category: { type: String, required: true, enum: SAFETY_REPORT_CATEGORIES },
    description: { type: String, required: true, trim: true },
    area: { type: String, required: true, trim: true },
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    severity: { type: String, default: 'medium', enum: ['low', 'medium', 'high'] },
    source_type: { type: String, default: 'community_submitted', required: true },
    is_verified: { type: Boolean, default: false, required: true },
    created_at: { type: Date, default: () => new Date(), required: true },
  },
  { collection: 'safety_reports' }
);

safetyReportSchema.methods.toDict = function toDict() {
  return {
    id: this.id,
    category: this.category,
    description: this.description,
    area: this.area,
    latitude: this.latitude,
    longitude: this.longitude,
    severity: this.severity,
    source_type: this.source_type,
    source_label: 'Community-Submitted Report (Unverified)',
    is_verified: Boolean(this.is_verified),
    created_at: this.created_at ? this.created_at.toISOString() : null,
  };
};

const SafetyReport = mongoose.model('SafetyReport', safetyReportSchema);
SafetyReport.CATEGORIES = SAFETY_REPORT_CATEGORIES;

module.exports = SafetyReport;
