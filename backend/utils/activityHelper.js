const { getNextSequence, UserActivity, Notification } = require('../models');

/**
 * Persist a verified user activity item without interrupting the primary request flow on log errors.
 */
async function recordUserActivity({ userId, actionType, targetType = null, targetId = null, targetTitle = null, summary }) {
  if (!userId || !actionType || !summary) return null;
  try {
    const id = await getNextSequence('user_activity');
    const doc = new UserActivity({
      id,
      user_id: userId,
      action_type: actionType,
      target_type: targetType,
      target_id: targetId,
      target_title: targetTitle,
      summary: String(summary).trim(),
    });
    await doc.save();
    return doc;
  } catch (err) {
    console.error('[NearU Activity Log Error]', err.message);
    return null;
  }
}

/**
 * Create a genuine user notification for real events (reviews, suggestions, approvals, reports).
 */
async function createUserNotification({ userId, type, title, message, targetType = null, targetId = null }) {
  if (!userId || !type || !title || !message) return null;
  try {
    const id = await getNextSequence('notification');
    const doc = new Notification({
      id,
      user_id: userId,
      type,
      title: String(title).trim(),
      message: String(message).trim(),
      target_type: targetType,
      target_id: targetId,
      is_read: false,
    });
    await doc.save();
    return doc;
  } catch (err) {
    console.error('[NearU Notification Error]', err.message);
    return null;
  }
}

module.exports = {
  recordUserActivity,
  createUserNotification,
};
