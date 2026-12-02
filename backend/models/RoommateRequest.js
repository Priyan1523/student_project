const mongoose = require('mongoose');

const roommateRequestSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true, required: true, index: true },
    sender_id: { type: Number, required: true, index: true },
    profile_id: { type: Number, required: true, index: true },
    receiver_id: { type: Number, required: true, index: true },
    message: { type: String, required: true },
    contact_note: { type: String, default: null },
    status: { type: String, default: 'pending', required: true },
    created_at: { type: Date, default: () => new Date(), required: true },
  },
  { collection: 'roommate_requests' }
);

roommateRequestSchema.methods.toDict = function toDict({ sender = null, receiver = null } = {}) {
  return {
    id: this.id,
    sender_id: this.sender_id,
    sender_name: sender ? sender.name || sender.username : 'Student',
    profile_id: this.profile_id,
    receiver_id: this.receiver_id,
    receiver_name: receiver ? receiver.name || receiver.username : 'Student',
    message: this.message,
    contact_note: this.contact_note,
    status: this.status,
    created_at: this.created_at ? this.created_at.toISOString() : null,
  };
};

module.exports = mongoose.model('RoommateRequest', roommateRequestSchema);
