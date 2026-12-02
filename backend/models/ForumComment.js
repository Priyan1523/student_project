const mongoose = require('mongoose');

const forumCommentSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true, required: true, index: true },
    post_id: { type: Number, required: true, index: true },
    user_id: { type: Number, required: true, index: true },
    content: { type: String, required: true },
    upvotes: { type: Number, default: 0 },
    is_reported: { type: Boolean, default: false },
    created_at: { type: Date, default: () => new Date(), required: true },
  },
  { collection: 'forum_comments' }
);

forumCommentSchema.methods.toDict = function toDict({ user = null } = {}) {
  return {
    id: this.id,
    post_id: this.post_id,
    user_id: this.user_id,
    author_name: user ? user.name || user.username : 'Indore Student',
    author_type: user ? user.user_type || 'student' : 'student',
    content: this.content,
    upvotes: this.upvotes || 0,
    created_at: this.created_at ? this.created_at.toISOString() : null,
  };
};

module.exports = mongoose.model('ForumComment', forumCommentSchema);
