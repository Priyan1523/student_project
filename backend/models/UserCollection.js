const mongoose = require('mongoose');

const userCollectionSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true, required: true, index: true },
    user_id: { type: Number, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, default: '', trim: true, maxlength: 300 },
    place_ids: { type: [Number], default: [] },
    created_at: { type: Date, default: () => new Date(), required: true },
    updated_at: { type: Date, default: () => new Date(), required: true },
  },
  { collection: 'user_collections' }
);

userCollectionSchema.methods.toDict = function toDict({ places = null } = {}) {
  const data = {
    id: this.id,
    user_id: this.user_id,
    name: this.name,
    description: this.description || '',
    place_ids: Array.isArray(this.place_ids) ? this.place_ids : [],
    place_count: Array.isArray(this.place_ids) ? this.place_ids.length : 0,
    created_at: this.created_at ? this.created_at.toISOString() : null,
    updated_at: this.updated_at ? this.updated_at.toISOString() : null,
  };
  if (Array.isArray(places)) {
    data.places = places;
  }
  return data;
};

module.exports = mongoose.model('UserCollection', userCollectionSchema);
