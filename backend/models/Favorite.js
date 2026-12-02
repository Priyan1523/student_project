const mongoose = require('mongoose');

const favoriteSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true, required: true, index: true },
    user_id: { type: Number, required: true, index: true },
    listing_id: { type: Number, required: true, index: true },
    created_at: { type: Date, default: () => new Date(), required: true },
  },
  { collection: 'favorites' }
);

favoriteSchema.index({ user_id: 1, listing_id: 1 }, { unique: true });

favoriteSchema.methods.toDict = function toDict({ listingDict = null } = {}) {
  return {
    id: this.id,
    user_id: this.user_id,
    listing_id: this.listing_id,
    created_at: this.created_at ? this.created_at.toISOString() : null,
    listing: listingDict,
  };
};

module.exports = mongoose.model('Favorite', favoriteSchema);
