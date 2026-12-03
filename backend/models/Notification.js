const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true, required: true, index: true },
    user_id: { type: Number, required: true, index: true },
    type: {
      type: String,
      required: true,
      enum: [
        'review_submitted',
        'place_submitted',
        'place_approved',
        'place_rejected',
        'report_logged',
        'contribution_update',
      ],
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    target_type: { type: String, default: null },
    target_id: { type: Number, default: null },
    is_read: { type: Boolean, default: false, index: true },
    created_at: { type: Date, default: () => new Date(), required: true, index: true },
  },
  { collection: 'notifications' }
);

notificationSchema.methods.toDict = function toDict() {
  return {
    id: this.id,
    user_id: this.user_id,
    type: this.type,
    title: this.title,
    message: this.message,
    target_type: this.target_type,
    target_id: this.target_id,
    is_read: Boolean(this.is_read),
    created_at: this.created_at ? this.created_at.toISOString() : null,
  };
};

module.exports = mongoose.model('Notification', notificationSchema);
