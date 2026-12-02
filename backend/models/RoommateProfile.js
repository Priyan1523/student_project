const mongoose = require('mongoose');

const roommateProfileSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true, required: true, index: true },
    user_id: { type: Number, required: true, index: true },
    preferred_locality: { type: String, required: true, index: true },
    budget_min: { type: Number, required: true, default: 3500.0 },
    budget_max: { type: Number, required: true, default: 6500.0 },
    move_in_date: { type: String, default: null },
    accommodation_type: { type: String, default: 'PG / Shared Flat' },
    sleep_schedule: { type: String, default: 'Flexible' },
    cleanliness: { type: String, default: 'Neat & Organized' },
    food_preference: { type: String, default: 'Pure Veg' },
    smoking_drinking: { type: String, default: 'Strictly No' },
    study_habit: { type: String, default: 'Late Night Study' },
    gender_preference: { type: String, default: 'Same Gender' },
    college_or_company: { type: String, default: null },
    bio: { type: String, default: null },
    is_active: { type: Boolean, default: true, required: true },
    created_at: { type: Date, default: () => new Date(), required: true },
    updated_at: { type: Date, default: () => new Date() },
  },
  { collection: 'roommate_profiles' }
);

roommateProfileSchema.methods.toDict = function toDict({ user = null } = {}) {
  const displayName = user ? user.name || user.username : 'Indore Student';
  return {
    id: this.id,
    user_id: this.user_id,
    display_name: displayName,
    user_type: user ? user.user_type : 'student',
    is_user_verified: Boolean(user && user.is_verified),
    preferred_locality: this.preferred_locality,
    budget_min: this.budget_min,
    budget_max: this.budget_max,
    move_in_date: this.move_in_date || 'Flexible',
    accommodation_type: this.accommodation_type,
    sleep_schedule: this.sleep_schedule,
    cleanliness: this.cleanliness,
    food_preference: this.food_preference,
    smoking_drinking: this.smoking_drinking,
    study_habit: this.study_habit,
    gender_preference: this.gender_preference,
    college_or_company: this.college_or_company || 'Indore Campus',
    bio: this.bio,
    is_active: Boolean(this.is_active),
    created_at: this.created_at ? this.created_at.toISOString() : null,
  };
};

module.exports = mongoose.model('RoommateProfile', roommateProfileSchema);
