const mongoose = require('mongoose');

const forumPostSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true, required: true, index: true },
    user_id: { type: Number, required: true, index: true },
    category: { type: String, default: 'Discussion' },
    locality_tag: { type: String, default: 'All Indore' },
    title: { type: String, required: true },
    content: { type: String, required: true },
    status: { type: String, default: 'Open' },
    upvotes: { type: Number, default: 0 },
    is_reported: { type: Boolean, default: false },
    created_at: { type: Date, default: () => new Date() },
  },
  { collection: 'forum_posts' }
);

forumPostSchema.methods.toDict = function toDict({ user = null, comments = null, includeComments = true, totalCommentsCount = 0 } = {}) {
  const data = {
    id: this.id,
    user_id: this.user_id,
    author_name: user ? user.name || user.username : 'Indore Student',
    author_type: user ? user.user_type || 'student' : 'student',
    is_author_verified: Boolean(user && user.is_verified),
    category: this.category || 'Discussion',
    locality_tag: this.locality_tag || 'All Indore',
    title: this.title,
    content: this.content,
    status: this.status || 'Open',
    upvotes: this.upvotes || 0,
    comment_count: totalCommentsCount,
    created_at: this.created_at ? this.created_at.toISOString() : null,
  };
  if (includeComments) {
    data.comments = Array.isArray(comments) ? comments : [];
  }
  return data;
};

module.exports = mongoose.model('ForumPost', forumPostSchema);
