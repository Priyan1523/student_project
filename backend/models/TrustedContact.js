const mongoose = require('mongoose');

const trustedContactSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true, required: true, index: true },
    user_id: { type: Number, required: true, index: true },
    name: { type: String, required: true, trim: true },
    relationship: { type: String, default: 'Friend / Family', trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, default: null, trim: true, lowercase: true },
    created_at: { type: Date, default: () => new Date(), required: true },
  },
  { collection: 'trusted_contacts' }
);

trustedContactSchema.methods.toDict = function toDict() {
  return {
    id: this.id,
    user_id: this.user_id,
    name: this.name,
    relationship: this.relationship,
    phone: this.phone,
    email: this.email,
    created_at: this.created_at ? this.created_at.toISOString() : null,
  };
};

module.exports = mongoose.model('TrustedContact', trustedContactSchema);
