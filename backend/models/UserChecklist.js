const mongoose = require('mongoose');

const userChecklistSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true, required: true, index: true },
    user_id: { type: Number, unique: true, required: true },
    completed_items: { type: [String], default: [] },
    selected_locality: { type: String, default: 'iet-davv' },
    updated_at: { type: Date, default: () => new Date() },
  },
  { collection: 'user_checklists' }
);

userChecklistSchema.methods.toDict = function toDict() {
  return {
    user_id: this.user_id,
    completed_items: Array.isArray(this.completed_items) ? this.completed_items : [],
    selected_locality: this.selected_locality,
    updated_at: this.updated_at ? this.updated_at.toISOString() : null,
  };
};

module.exports = mongoose.model('UserChecklist', userChecklistSchema);
