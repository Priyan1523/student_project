const mongoose = require('mongoose');

const listingReportSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true, required: true, index: true },
    target_type: { type: String, required: true },
    target_id: { type: Number, required: true },
    user_id: { type: Number, default: null },
    reason: { type: String, required: true },
    details: { type: String, default: null },
    status: { type: String, default: 'open', required: true },
    created_at: { type: Date, default: () => new Date(), required: true },
  },
  { collection: 'listing_reports' }
);

listingReportSchema.methods.toDict = function toDict() {
  return {
    id: this.id,
    target_type: this.target_type,
    target_id: this.target_id,
    user_id: this.user_id,
    reason: this.reason,
    details: this.details,
    status: this.status,
    created_at: this.created_at ? this.created_at.toISOString() : null,
  };
};

module.exports = mongoose.model('ListingReport', listingReportSchema);
