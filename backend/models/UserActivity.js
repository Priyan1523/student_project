const mongoose = require('mongoose');

const userActivitySchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true, required: true, index: true },
    user_id: { type: Number, required: true, index: true },
    action_type: {
      type: String,
      required: true,
      enum: [
        'saved_place',
        'removed_saved_place',
        'added_review',
        'updated_review',
        'deleted_review',
        'created_collection',
        'updated_collection',
        'submitted_place',
        'reported_info',
        'updated_profile',
      ],
      index: true,
    },
    target_type: { type: String, default: null },
    target_id: { type: Number, default: null },
    target_title: { type: String, default: null },
    summary: { type: String, required: true, trim: true },
    created_at: { type: Date, default: () => new Date(), required: true, index: true },
  },
  { collection: 'user_activities' }
);

userActivitySchema.methods.toDict = function toDict() {
  return {
    id: this.id,
    user_id: this.user_id,
    action_type: this.action_type,
    target_type: this.target_type,
    target_id: this.target_id,
    target_title: this.target_title,
    summary: this.summary,
    created_at: this.created_at ? this.created_at.toISOString() : null,
  };
};

module.exports = mongoose.model('UserActivity', userActivitySchema);
