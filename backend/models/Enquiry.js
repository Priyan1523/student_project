const mongoose = require('mongoose');

const enquirySchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true, required: true, index: true },
    listing_id: { type: Number, required: true, index: true },
    user_id: { type: Number, default: null, index: true },
    name: { type: String, required: true },
    phone: { type: String, required: true },
    enquiry_type: { type: String, default: 'stay_visit', required: true },
    preferred_date: { type: String, default: null },
    message: { type: String, default: null },
    status: { type: String, default: 'new', required: true },
    created_at: { type: Date, default: () => new Date(), required: true },
  },
  { collection: 'enquiries' }
);

enquirySchema.methods.toDict = function toDict({ listing = null } = {}) {
  return {
    id: this.id,
    listing_id: this.listing_id,
    listing_name: listing ? listing.name : null,
    user_id: this.user_id,
    name: this.name,
    phone: this.phone,
    enquiry_type: this.enquiry_type,
    preferred_date: this.preferred_date,
    message: this.message,
    status: this.status,
    created_at: this.created_at ? this.created_at.toISOString() : null,
  };
};

module.exports = mongoose.model('Enquiry', enquirySchema);
