const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true, required: true, index: true },
    listing_id: { type: Number, required: true, index: true },
    user_id: { type: Number, required: true, index: true },
    rating: { type: Number, required: true },
    comment: { type: String, required: true },
    visit_verified: { type: Boolean, default: false, required: true },
    upvotes: { type: Number, default: 0, required: true },
    cleanliness_rating: { type: Number, default: null },
    food_rating: { type: Number, default: null },
    water_rating: { type: Number, default: null },
    safety_rating: { type: Number, default: null },
    value_rating: { type: Number, default: null },
    status: { type: String, default: 'published', required: true },
    created_at: { type: Date, default: () => new Date(), required: true },
    updated_at: { type: Date, default: () => new Date() },
  },
  { collection: 'reviews' }
);

function capitalize(str) {
  if (!str) return 'Student';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

reviewSchema.methods.toDict = function toDict({ user = null, listing = null } = {}) {
  return {
    id: this.id,
    listing_id: this.listing_id,
    listing_name: listing ? listing.name : null,
    user_id: this.user_id,
    author_name: user ? user.name || user.username : 'Indore Student',
    author_role: user ? capitalize(user.user_type || 'student') : 'Student',
    rating: this.rating,
    cleanliness_rating: this.cleanliness_rating,
    food_rating: this.food_rating,
    water_rating: this.water_rating,
    safety_rating: this.safety_rating,
    value_rating: this.value_rating,
    comment: this.comment,
    visit_verified: Boolean(this.visit_verified),
    upvotes: this.upvotes || 0,
    status: this.status || 'published',
    created_at: this.created_at ? this.created_at.toISOString() : null,
    updated_at: this.updated_at ? this.updated_at.toISOString() : null,
  };
};

module.exports = mongoose.model('Review', reviewSchema);
