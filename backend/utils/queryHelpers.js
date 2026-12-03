const { Review, User } = require('../models');

function escapeRegex(text) {
  return String(text || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function makeCaseInsensitiveRegex(term) {
  return new RegExp(escapeRegex(term.trim()), 'i');
}

function parseBoolFlag(val) {
  return ['true', '1', 'yes'].includes(String(val || '').toLowerCase());
}

function parseOptionalNumber(val) {
  if (val === undefined || val === null || val === '') return null;
  const num = Number(val);
  return Number.isNaN(num) ? null : num;
}

/**
 * Bulk-load published reviews for a list of listings and group them by listing_id.
 */
async function getPublishedReviewsByListingIds(listingIds) {
  if (!listingIds || listingIds.length === 0) return new Map();
  const reviews = await Review.find({
    listing_id: { $in: listingIds },
    status: { $ne: 'hidden' },
  }).sort({ created_at: -1 });

  const grouped = new Map();
  for (const rev of reviews) {
    if (!grouped.has(rev.listing_id)) {
      grouped.set(rev.listing_id, []);
    }
    grouped.get(rev.listing_id).push(rev);
  }
  return grouped;
}

/**
 * Bulk-load users by numeric user IDs into a Map<number, User>.
 */
async function getUsersByIds(userIds) {
  const uniqueIds = [...new Set(userIds.filter((id) => id !== null && id !== undefined))];
  if (uniqueIds.length === 0) return new Map();
  const users = await User.find({ id: { $in: uniqueIds } });
  const map = new Map();
  for (const u of users) {
    map.set(u.id, u);
  }
  return map;
}

function serializeListings(listings, reviewsMap, { targetLat = null, targetLng = null, crowdMap = null } = {}) {
  return listings.map((item) =>
    item.toDict({
      targetLat,
      targetLng,
      publishedReviews: reviewsMap.get(item.id) || [],
      crowdSummary: crowdMap ? crowdMap.get(item.id) || null : null,
    })
  );
}

module.exports = {
  escapeRegex,
  makeCaseInsensitiveRegex,
  parseBoolFlag,
  parseOptionalNumber,
  getPublishedReviewsByListingIds,
  getUsersByIds,
  serializeListings,
};
