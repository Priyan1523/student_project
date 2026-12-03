const express = require('express');
const {
  User,
  Listing,
  Review,
  Favorite,
  ListingReport,
  Notice,
  UserCollection,
  UserActivity,
  Notification,
  getNextSequence,
} = require('../models');
const { jwtRequired, optionalJwt } = require('../middleware/auth');
const { getPublishedReviewsByListingIds, parseOptionalNumber } = require('../utils/queryHelpers');
const { getCrowdSummariesByListingIds } = require('../utils/crowdSummaryHelper');
const { resolveHubCoords } = require('../utils/geo');
const { recordUserActivity, createUserNotification } = require('../utils/activityHelper');

const router = express.Router();

const INTEREST_OPTIONS = [
  'Cafes',
  'Study Spots',
  'Budget Food',
  'Hostels & PGs',
  'Hidden Gems',
  'Street Food',
  'Quiet Hangouts',
  'Affordable Shopping',
];

const MAX_AVATAR_BYTES = 500 * 1024; // 500 KB max raw decoded size

function validateAvatarData(rawAvatar) {
  if (rawAvatar === null || rawAvatar === '') {
    return { valid: true, value: null };
  }
  const str = String(rawAvatar).trim();
  if (/^https?:\/\/\S{4,490}$/i.test(str)) {
    return { valid: true, value: str };
  }
  const match = str.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) {
    return {
      valid: false,
      message: 'Avatar must be a PNG, JPEG, or WebP image (or a valid https:// image URL).',
    };
  }
  const approxBytes = Math.ceil((match[2].length * 3) / 4);
  if (approxBytes > MAX_AVATAR_BYTES) {
    return {
      valid: false,
      message: 'Profile picture must be 500 KB or smaller.',
    };
  }
  return { valid: true, value: str };
}

async function buildListingLookup(listingIds) {
  const uniqueIds = [...new Set((listingIds || []).filter((n) => Number.isInteger(n)))];
  if (uniqueIds.length === 0) return new Map();
  const [listings, reviewsMap, crowdMap] = await Promise.all([
    Listing.find({ id: { $in: uniqueIds } }),
    getPublishedReviewsByListingIds(uniqueIds),
    getCrowdSummariesByListingIds(uniqueIds),
  ]);
  return new Map(
    listings.map((l) => [
      l.id,
      l.toDict({
        publishedReviews: reviewsMap.get(l.id) || [],
        crowdSummary: crowdMap.get(l.id) || null,
      }),
    ])
  );
}

// ==============================================================================
// 1. User Profile Read / Edit / Avatar / Public View
// ==============================================================================

router.get('/users/me', jwtRequired, async (req, res, next) => {
  try {
    const uid = req.currentUser.id;
    const [reviewsCount, savedCount, collectionsCount, suggestionsCount, reportsCount, unreadNotifs] =
      await Promise.all([
        Review.countDocuments({ user_id: uid, status: { $ne: 'hidden' } }),
        Favorite.countDocuments({ user_id: uid }),
        UserCollection.countDocuments({ user_id: uid }),
        Listing.countDocuments({ $or: [{ suggested_by_user_id: uid }, { owner_id: uid }] }),
        ListingReport.countDocuments({ user_id: uid }),
        Notification.countDocuments({ user_id: uid, is_read: false }),
      ]);

    return res.status(200).json({
      success: true,
      interest_options: INTEREST_OPTIONS,
      data: req.currentUser.toDict(),
      stats: {
        reviews_count: reviewsCount,
        saved_count: savedCount,
        collections_count: collectionsCount,
        places_submitted_count: suggestionsCount,
        reports_count: reportsCount,
        unread_notifications: unreadNotifs,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.put('/users/me', jwtRequired, async (req, res, next) => {
  try {
    const user = req.currentUser;
    const body = req.body || {};

    if (body.name !== undefined) {
      const cleanName = String(body.name || '').trim();
      if (!cleanName || cleanName.length > 80) {
        return res.status(400).json({
          success: false,
          error: 'Bad Request',
          message: 'Full name must be between 1 and 80 characters.',
        });
      }
      user.name = cleanName;
      user.full_name = cleanName;
    }

    if (body.username !== undefined) {
      const cleanUsername = String(body.username || '').trim();
      if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(cleanUsername)) {
        return res.status(400).json({
          success: false,
          error: 'Bad Request',
          message: 'Username must be 3-30 characters (letters, numbers, _, ., - only).',
        });
      }
      if (cleanUsername.toLowerCase() !== (user.username || '').toLowerCase()) {
        const conflict = await User.findOne({
          username: new RegExp(`^${cleanUsername.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
          id: { $ne: user.id },
        });
        if (conflict) {
          return res.status(409).json({
            success: false,
            error: 'Conflict',
            message: 'That username is already taken. Please choose another.',
          });
        }
        user.username = cleanUsername;
      }
    }

    if (body.bio !== undefined) {
      const cleanBio = String(body.bio || '').trim();
      if (cleanBio.length > 300) {
        return res.status(400).json({
          success: false,
          error: 'Bad Request',
          message: 'Bio cannot exceed 300 characters.',
        });
      }
      user.bio = cleanBio;
    }

    if (body.occupation_or_college !== undefined) {
      user.occupation_or_college = String(body.occupation_or_college || '').trim().slice(0, 100);
    }

    if (body.locality !== undefined || body.city !== undefined) {
      const loc = String(body.locality !== undefined ? body.locality : body.city || '').trim().slice(0, 80);
      user.locality = loc;
      user.location = loc;
    }

    if (body.interests !== undefined) {
      if (!Array.isArray(body.interests)) {
        return res.status(400).json({
          success: false,
          error: 'Bad Request',
          message: 'Interests must be an array.',
        });
      }
      user.interests = body.interests
        .map((i) => String(i).trim())
        .filter(Boolean)
        .slice(0, 12);
    }

    if (body.avatar_url !== undefined) {
      const avatarCheck = validateAvatarData(body.avatar_url);
      if (!avatarCheck.valid) {
        return res.status(400).json({
          success: false,
          error: 'Bad Request',
          message: avatarCheck.message,
        });
      }
      user.avatar_url = avatarCheck.value;
    }

    if (body.privacy_settings && typeof body.privacy_settings === 'object') {
      const existingPrivacy = user.privacy_settings || {};
      const nextVisibility = ['public', 'private'].includes(body.privacy_settings.profile_visibility)
        ? body.privacy_settings.profile_visibility
        : existingPrivacy.profile_visibility || 'public';

      user.privacy_settings = {
        profile_visibility: nextVisibility,
        show_saved_places:
          body.privacy_settings.show_saved_places !== undefined
            ? Boolean(body.privacy_settings.show_saved_places)
            : existingPrivacy.show_saved_places !== false,
        show_activity:
          body.privacy_settings.show_activity !== undefined
            ? Boolean(body.privacy_settings.show_activity)
            : existingPrivacy.show_activity !== false,
      };
    }

    await user.save();
    await recordUserActivity({
      userId: user.id,
      actionType: 'updated_profile',
      targetType: 'user',
      targetId: user.id,
      targetTitle: user.username,
      summary: 'Updated profile & preferences',
    });

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      data: user.toDict(),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/users/me/avatar', jwtRequired, async (req, res, next) => {
  try {
    const avatarCheck = validateAvatarData((req.body || {}).avatar_url ?? null);
    if (!avatarCheck.valid) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: avatarCheck.message,
      });
    }

    req.currentUser.avatar_url = avatarCheck.value;
    await req.currentUser.save();

    return res.status(200).json({
      success: true,
      message: avatarCheck.value ? 'Profile picture updated.' : 'Profile picture removed.',
      avatar_url: req.currentUser.avatar_url,
      data: req.currentUser.toDict(),
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/users/profile/:username', optionalJwt, async (req, res, next) => {
  try {
    const username = String(req.params.username || '').trim();
    const user = await User.findOne({
      username: new RegExp(`^${username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    });
    if (!user) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Profile not found' });
    }

    const isSelf = req.currentUser && req.currentUser.id === user.id;
    const privacy = user.privacy_settings || {};
    if (privacy.profile_visibility === 'private' && !isSelf) {
      return res.status(200).json({
        success: true,
        data: user.toPublicProfile(),
      });
    }

    const publicData = user.toPublicProfile();
    if (isSelf || privacy.show_saved_places !== false) {
      publicData.saved_count = await Favorite.countDocuments({ user_id: user.id });
    }
    if (isSelf || privacy.show_activity !== false) {
      const recentAct = await UserActivity.find({ user_id: user.id }).sort({ created_at: -1 }).limit(10);
      publicData.recent_activity = recentAct.map((a) => a.toDict());
    }

    return res.status(200).json({
      success: true,
      data: publicData,
    });
  } catch (err) {
    return next(err);
  }
});

// ==============================================================================
// 2. My Reviews
// ==============================================================================

router.get('/users/me/reviews', jwtRequired, async (req, res, next) => {
  try {
    const reviews = await Review.find({ user_id: req.currentUser.id, status: { $ne: 'hidden' } }).sort({
      created_at: -1,
    });
    const listingsById = await buildListingLookup(reviews.map((r) => r.listing_id));

    return res.status(200).json({
      success: true,
      count: reviews.length,
      data: reviews.map((r) => {
        const listingDict = listingsById.get(r.listing_id) || null;
        return {
          ...r.toDict({ user: req.currentUser, listing: listingDict }),
          listing: listingDict,
        };
      }),
    });
  } catch (err) {
    return next(err);
  }
});

// ==============================================================================
// 3. Saved Places (Reuses Favorite collection)
// ==============================================================================

router.get('/users/me/saved', jwtRequired, async (req, res, next) => {
  try {
    const favs = await Favorite.find({ user_id: req.currentUser.id }).sort({ created_at: -1 });
    const listingsById = await buildListingLookup(favs.map((f) => f.listing_id));

    return res.status(200).json({
      success: true,
      count: favs.length,
      data: favs
        .map((f) => f.toDict({ listingDict: listingsById.get(f.listing_id) || null }))
        .filter((item) => item.listing !== null),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/users/me/saved/:placeId', jwtRequired, async (req, res, next) => {
  try {
    const placeId = parseInt(req.params.placeId, 10);
    const listing = Number.isNaN(placeId) ? null : await Listing.findOne({ id: placeId, is_active: true });
    if (!listing) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Place not found' });
    }

    let fav = await Favorite.findOne({ user_id: req.currentUser.id, listing_id: listing.id });
    if (!fav) {
      const id = await getNextSequence('favorite');
      fav = new Favorite({ id, user_id: req.currentUser.id, listing_id: listing.id });
      await fav.save();
      await recordUserActivity({
        userId: req.currentUser.id,
        actionType: 'saved_place',
        targetType: 'listing',
        targetId: listing.id,
        targetTitle: listing.name,
        summary: `Saved ${listing.name}`,
      });
    }

    const listingsById = await buildListingLookup([listing.id]);
    return res.status(201).json({
      success: true,
      message: 'Place saved to your profile.',
      data: fav.toDict({ listingDict: listingsById.get(listing.id) }),
    });
  } catch (err) {
    return next(err);
  }
});

router.delete('/users/me/saved/:placeId', jwtRequired, async (req, res, next) => {
  try {
    const placeId = parseInt(req.params.placeId, 10);
    if (Number.isNaN(placeId)) {
      return res.status(400).json({ success: false, error: 'Bad Request', message: 'Invalid placeId' });
    }
    const existing = await Favorite.findOne({ user_id: req.currentUser.id, listing_id: placeId });
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Saved place not found' });
    }

    await Favorite.deleteOne({ _id: existing._id });
    const listing = await Listing.findOne({ id: placeId });
    await recordUserActivity({
      userId: req.currentUser.id,
      actionType: 'removed_saved_place',
      targetType: 'listing',
      targetId: placeId,
      targetTitle: listing ? listing.name : `Place #${placeId}`,
      summary: `Removed ${listing ? listing.name : `Place #${placeId}`} from saved places`,
    });

    return res.status(200).json({
      success: true,
      message: 'Removed from saved places.',
    });
  } catch (err) {
    return next(err);
  }
});

// ==============================================================================
// 4. My Collections CRUD
// ==============================================================================

router.get('/users/me/collections', jwtRequired, async (req, res, next) => {
  try {
    const collections = await UserCollection.find({ user_id: req.currentUser.id }).sort({ updated_at: -1 });
    const allPlaceIds = collections.flatMap((c) => c.place_ids || []);
    const listingsById = await buildListingLookup(allPlaceIds);

    return res.status(200).json({
      success: true,
      count: collections.length,
      data: collections.map((c) => {
        const places = (c.place_ids || []).map((pid) => listingsById.get(pid)).filter(Boolean);
        return c.toDict({ places });
      }),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/users/me/collections', jwtRequired, async (req, res, next) => {
  try {
    const body = req.body || {};
    const name = String(body.name || '').trim();
    const description = String(body.description || '').trim().slice(0, 300);

    if (!name || name.length > 80) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Collection name is required (max 80 chars).',
      });
    }

    const id = await getNextSequence('user_collection');
    const collection = new UserCollection({
      id,
      user_id: req.currentUser.id,
      name,
      description,
      place_ids: Array.isArray(body.place_ids)
        ? body.place_ids.map((n) => parseInt(n, 10)).filter((n) => !Number.isNaN(n))
        : [],
    });
    await collection.save();

    await recordUserActivity({
      userId: req.currentUser.id,
      actionType: 'created_collection',
      targetType: 'collection',
      targetId: collection.id,
      targetTitle: collection.name,
      summary: `Created collection "${collection.name}"`,
    });

    const listingsById = await buildListingLookup(collection.place_ids);
    const places = collection.place_ids.map((pid) => listingsById.get(pid)).filter(Boolean);

    return res.status(201).json({
      success: true,
      message: 'Collection created.',
      data: collection.toDict({ places }),
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/users/me/collections/:collectionId', jwtRequired, async (req, res, next) => {
  try {
    const collectionId = parseInt(req.params.collectionId, 10);
    const collection = Number.isNaN(collectionId)
      ? null
      : await UserCollection.findOne({ id: collectionId });
    if (!collection) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Collection not found' });
    }
    if (collection.user_id !== req.currentUser.id) {
      return res.status(403).json({ success: false, error: 'Forbidden', message: 'Not authorized' });
    }

    const body = req.body || {};
    if (body.name !== undefined) {
      const clean = String(body.name || '').trim();
      if (!clean || clean.length > 80) {
        return res.status(400).json({ success: false, error: 'Bad Request', message: 'Invalid collection name.' });
      }
      collection.name = clean;
    }
    if (body.description !== undefined) {
      collection.description = String(body.description || '').trim().slice(0, 300);
    }
    collection.updated_at = new Date();
    await collection.save();

    await recordUserActivity({
      userId: req.currentUser.id,
      actionType: 'updated_collection',
      targetType: 'collection',
      targetId: collection.id,
      targetTitle: collection.name,
      summary: `Updated collection "${collection.name}"`,
    });

    const listingsById = await buildListingLookup(collection.place_ids);
    const places = collection.place_ids.map((pid) => listingsById.get(pid)).filter(Boolean);

    return res.status(200).json({
      success: true,
      message: 'Collection updated.',
      data: collection.toDict({ places }),
    });
  } catch (err) {
    return next(err);
  }
});

router.delete('/users/me/collections/:collectionId', jwtRequired, async (req, res, next) => {
  try {
    const collectionId = parseInt(req.params.collectionId, 10);
    const collection = Number.isNaN(collectionId)
      ? null
      : await UserCollection.findOne({ id: collectionId });
    if (!collection) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Collection not found' });
    }
    if (collection.user_id !== req.currentUser.id) {
      return res.status(403).json({ success: false, error: 'Forbidden', message: 'Not authorized' });
    }

    await UserCollection.deleteOne({ id: collection.id });
    return res.status(200).json({ success: true, message: 'Collection deleted.' });
  } catch (err) {
    return next(err);
  }
});

router.post('/users/me/collections/:collectionId/places/:placeId', jwtRequired, async (req, res, next) => {
  try {
    const collectionId = parseInt(req.params.collectionId, 10);
    const placeId = parseInt(req.params.placeId, 10);
    const [collection, listing] = await Promise.all([
      Number.isNaN(collectionId) ? null : UserCollection.findOne({ id: collectionId }),
      Number.isNaN(placeId) ? null : Listing.findOne({ id: placeId, is_active: true }),
    ]);

    if (!collection) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Collection not found' });
    }
    if (collection.user_id !== req.currentUser.id) {
      return res.status(403).json({ success: false, error: 'Forbidden', message: 'Not authorized' });
    }
    if (!listing) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Place not found' });
    }

    if (!collection.place_ids.includes(listing.id)) {
      collection.place_ids.push(listing.id);
      collection.updated_at = new Date();
      await collection.save();
    }

    const listingsById = await buildListingLookup(collection.place_ids);
    const places = collection.place_ids.map((pid) => listingsById.get(pid)).filter(Boolean);

    return res.status(200).json({
      success: true,
      message: `Added ${listing.name} to "${collection.name}".`,
      data: collection.toDict({ places }),
    });
  } catch (err) {
    return next(err);
  }
});

router.delete('/users/me/collections/:collectionId/places/:placeId', jwtRequired, async (req, res, next) => {
  try {
    const collectionId = parseInt(req.params.collectionId, 10);
    const placeId = parseInt(req.params.placeId, 10);
    const collection = Number.isNaN(collectionId)
      ? null
      : await UserCollection.findOne({ id: collectionId });
    if (!collection) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Collection not found' });
    }
    if (collection.user_id !== req.currentUser.id) {
      return res.status(403).json({ success: false, error: 'Forbidden', message: 'Not authorized' });
    }

    collection.place_ids = (collection.place_ids || []).filter((id) => id !== placeId);
    collection.updated_at = new Date();
    await collection.save();

    const listingsById = await buildListingLookup(collection.place_ids);
    const places = collection.place_ids.map((pid) => listingsById.get(pid)).filter(Boolean);

    return res.status(200).json({
      success: true,
      message: 'Place removed from collection.',
      data: collection.toDict({ places }),
    });
  } catch (err) {
    return next(err);
  }
});

// ==============================================================================
// 5. Place Contributions & Pending Approval Workflow
// ==============================================================================

router.get('/users/me/contributions', jwtRequired, async (req, res, next) => {
  try {
    const uid = req.currentUser.id;
    const [places, reviews, reports, notices] = await Promise.all([
      Listing.find({ $or: [{ suggested_by_user_id: uid }, { owner_id: uid }] }).sort({ created_at: -1 }),
      Review.find({ user_id: uid, status: { $ne: 'hidden' } }).sort({ created_at: -1 }),
      ListingReport.find({ user_id: uid }).sort({ created_at: -1 }),
      Notice.find({ user_id: uid }).sort({ created_at: -1 }),
    ]);

    const listingsById = await buildListingLookup(reviews.map((r) => r.listing_id));

    return res.status(200).json({
      success: true,
      stats: {
        places_added: places.length,
        places_approved: places.filter((p) => p.is_active && p.verification_status !== 'pending').length,
        places_pending: places.filter((p) => p.verification_status === 'pending').length,
        reviews_submitted: reviews.length,
        reports_submitted: reports.length,
        notices_published: notices.length,
      },
      data: {
        places: places.map((p) => p.toDict()),
        reviews: reviews.map((r) => r.toDict({ user: req.currentUser, listing: listingsById.get(r.listing_id) })),
        reports: reports.map((rep) => rep.toDict()),
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/users/me/suggestions', jwtRequired, async (req, res, next) => {
  try {
    const suggestions = await Listing.find({ suggested_by_user_id: req.currentUser.id }).sort({ created_at: -1 });
    return res.status(200).json({
      success: true,
      count: suggestions.length,
      data: suggestions.map((s) => s.toDict()),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/users/me/suggestions', jwtRequired, async (req, res, next) => {
  try {
    const body = req.body || {};
    const name = String(body.name || '').trim();
    const category = String(body.category || '').trim().toLowerCase();
    const description = String(body.description || '').trim();
    const address = String(body.address || '').trim();
    const area = String(body.area || '').trim();

    if (!name || !category || !description || !address || !area) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Place name, category, description, address, and locality are required.',
      });
    }

    if (!['stays', 'food', 'essentials'].includes(category)) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Category must be stays, food, or essentials.',
      });
    }

    const price = parseOptionalNumber(body.price) ?? 0;
    const coords = resolveHubCoords(area);
    const lat = parseOptionalNumber(body.latitude) ?? coords.lat;
    const lng = parseOptionalNumber(body.longitude) ?? coords.lng;

    let photoUrl = null;
    if (body.photo) {
      const check = validateAvatarData(body.photo);
      if (!check.valid) {
        return res.status(400).json({ success: false, error: 'Bad Request', message: check.message });
      }
      photoUrl = check.value;
    }

    const now = new Date();
    const newId = await getNextSequence('listing');
    const suggestion = new Listing({
      id: newId,
      name,
      category,
      subcategory: body.subcategory ? String(body.subcategory).trim() : category,
      description,
      address,
      area,
      city: body.city ? String(body.city).trim() : 'Indore',
      latitude: lat,
      longitude: lng,
      price: Math.max(0, price),
      price_period: category === 'stays' ? 'month' : category === 'food' ? 'visit' : 'walk-in',
      phone: body.phone ? String(body.phone).trim() : null,
      photos: photoUrl ? [photoUrl] : [],
      amenities: Array.isArray(body.amenities) ? body.amenities.slice(0, 6) : ['Community Suggested'],
      verification_status: 'pending',
      is_active: false, // Held for admin review before public live listing publication
      suggested_by_user_id: req.currentUser.id,
      owner_id: req.currentUser.id,
      created_at: now,
      updated_at: now,
    });
    await suggestion.save();

    await Promise.all([
      recordUserActivity({
        userId: req.currentUser.id,
        actionType: 'submitted_place',
        targetType: 'listing',
        targetId: suggestion.id,
        targetTitle: suggestion.name,
        summary: `Suggested new place "${suggestion.name}" (pending verification)`,
      }),
      createUserNotification({
        userId: req.currentUser.id,
        type: 'place_submitted',
        title: 'Place suggestion received',
        message: `"${suggestion.name}" in ${suggestion.area} has been submitted for NearU verification.`,
        targetType: 'listing',
        targetId: suggestion.id,
      }),
    ]);

    return res.status(201).json({
      success: true,
      message: 'Place suggestion submitted for admin verification.',
      data: suggestion.toDict(),
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/admin/suggestions/:listingId', jwtRequired, async (req, res, next) => {
  try {
    if (req.currentUser.role !== 'admin') {
      return res.status(403).json({
        success: false,
        error: 'Forbidden',
        message: 'Only NearU administrators can approve or reject place suggestions.',
      });
    }

    const listingId = parseInt(req.params.listingId, 10);
    const listing = Number.isNaN(listingId) ? null : await Listing.findOne({ id: listingId });
    if (!listing) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Suggested place not found' });
    }

    const decision = String((req.body || {}).decision || '').trim().toLowerCase();
    if (!['approve', 'reject'].includes(decision)) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'decision must be "approve" or "reject".',
      });
    }

    if (decision === 'approve') {
      listing.verification_status = 'verified';
      listing.is_active = true;
    } else {
      listing.verification_status = 'rejected';
      listing.is_active = false;
    }
    listing.updated_at = new Date();
    await listing.save();

    if (listing.suggested_by_user_id) {
      await createUserNotification({
        userId: listing.suggested_by_user_id,
        type: decision === 'approve' ? 'place_approved' : 'place_rejected',
        title: decision === 'approve' ? 'Place suggestion approved' : 'Place suggestion declined',
        message:
          decision === 'approve'
            ? `Your suggested place "${listing.name}" is now live on NearU!`
            : `Your suggestion "${listing.name}" could not be verified at this time.`,
        targetType: 'listing',
        targetId: listing.id,
      });
    }

    return res.status(200).json({
      success: true,
      message: `Suggestion ${decision === 'approve' ? 'approved' : 'rejected'}.`,
      data: listing.toDict(),
    });
  } catch (err) {
    return next(err);
  }
});

// ==============================================================================
// 6. Activity Feed & Notifications
// ==============================================================================

router.get('/users/me/activity', jwtRequired, async (req, res, next) => {
  try {
    const activities = await UserActivity.find({ user_id: req.currentUser.id })
      .sort({ created_at: -1 })
      .limit(50);

    return res.status(200).json({
      success: true,
      count: activities.length,
      data: activities.map((a) => a.toDict()),
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/users/me/notifications', jwtRequired, async (req, res, next) => {
  try {
    const notifs = await Notification.find({ user_id: req.currentUser.id })
      .sort({ created_at: -1 })
      .limit(40);
    const unreadCount = notifs.filter((n) => !n.is_read).length;

    return res.status(200).json({
      success: true,
      count: notifs.length,
      unread_count: unreadCount,
      data: notifs.map((n) => n.toDict()),
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/users/me/notifications/:notifId/read', jwtRequired, async (req, res, next) => {
  try {
    const notifId = parseInt(req.params.notifId, 10);
    const notif = Number.isNaN(notifId) ? null : await Notification.findOne({ id: notifId });
    if (!notif) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Notification not found' });
    }
    if (notif.user_id !== req.currentUser.id) {
      return res.status(403).json({ success: false, error: 'Forbidden', message: 'Not authorized' });
    }

    notif.is_read = true;
    await notif.save();
    return res.status(200).json({ success: true, data: notif.toDict() });
  } catch (err) {
    return next(err);
  }
});

router.post('/users/me/notifications/read-all', jwtRequired, async (req, res, next) => {
  try {
    await Notification.updateMany(
      { user_id: req.currentUser.id, is_read: false },
      { $set: { is_read: true } }
    );
    return res.status(200).json({ success: true, message: 'All notifications marked as read.' });
  } catch (err) {
    return next(err);
  }
});

// ==============================================================================
// 7. Lightweight Personalised Recommendations (Interest + Real DB History)
// ==============================================================================

const INTEREST_CATEGORY_MAP = {
  Cafes: { category: 'food', keywords: ['cafe', 'coffee', 'roastery', 'chai'] },
  'Study Spots': { category: 'essentials', keywords: ['study', 'reading', 'quiet', 'library', 'book'] },
  'Budget Food': { category: 'food', keywords: ['mess', 'tiffin', 'thali', 'poha', 'budget'] },
  'Hostels & PGs': { category: 'stays', keywords: ['pg', 'hostel', 'room', 'flat'] },
  'Hidden Gems': { is_hidden_gem: true, keywords: [] },
  'Street Food': { category: 'food', keywords: ['street', 'poha', 'chai', 'snack'] },
  'Quiet Hangouts': { keywords: ['peaceful', 'courtyard', 'quiet', 'terrace', 'nook'] },
  'Affordable Shopping': { keywords: ['stationery', 'book', 'shopping', 'affordable', 'exchange'] },
};

router.get('/users/me/recommendations', jwtRequired, async (req, res, next) => {
  try {
    const user = req.currentUser;
    const [allListings, favs, collections, reviews] = await Promise.all([
      Listing.find({ is_active: true }),
      Favorite.find({ user_id: user.id }),
      UserCollection.find({ user_id: user.id }),
      Review.find({ user_id: user.id, status: { $ne: 'hidden' } }),
    ]);

    const interactedIds = new Set([
      ...favs.map((f) => f.listing_id),
      ...collections.flatMap((c) => c.place_ids || []),
      ...reviews.map((r) => r.listing_id),
    ]);

    const interactedListings = allListings.filter((l) => interactedIds.has(l.id));
    const preferredCategories = new Set(interactedListings.map((l) => l.category));
    const preferredAreas = new Set(interactedListings.map((l) => (l.area || '').toLowerCase()));
    if (user.locality) preferredAreas.add(user.locality.toLowerCase());

    const userInterests = Array.isArray(user.interests) ? user.interests : [];
    const hasPersonalSignals = userInterests.length > 0 || interactedIds.size > 0 || Boolean(user.locality);

    const reviewsMap = await getPublishedReviewsByListingIds(allListings.map((l) => l.id));
    const crowdMap = await getCrowdSummariesByListingIds(allListings.map((l) => l.id));

    const scored = allListings
      .map((listing) => {
        const dict = listing.toDict({
          publishedReviews: reviewsMap.get(listing.id) || [],
          crowdSummary: crowdMap.get(listing.id) || null,
        });
        let score = (dict.rating || 4.0) * 2;
        const reasons = [];

        if (interactedIds.has(listing.id)) {
          score -= 4; // Prefer fresh discoveries over already-saved places
        }

        if (user.locality && (listing.area || '').toLowerCase().includes(user.locality.toLowerCase())) {
          score += 6;
          reasons.push(`Near ${user.locality}`);
        } else if (preferredAreas.has((listing.area || '').toLowerCase())) {
          score += 3;
          reasons.push(`Popular in ${listing.area}`);
        }

        if (preferredCategories.has(listing.category)) {
          score += 3;
          reasons.push(`Matches your ${listing.category} history`);
        }

        const searchable = [
          listing.name,
          listing.description,
          listing.category,
          listing.subcategory,
          listing.gem_category,
          ...(listing.amenities || []),
        ]
          .join(' ')
          .toLowerCase();

        for (const interest of userInterests) {
          const rule = INTEREST_CATEGORY_MAP[interest];
          if (!rule) continue;
          const catMatch = rule.category && listing.category === rule.category;
          const gemMatch = rule.is_hidden_gem && listing.is_hidden_gem;
          const kwMatch = (rule.keywords || []).some((kw) => searchable.includes(kw));
          if (catMatch || gemMatch || kwMatch) {
            score += 5;
            reasons.push(`Matches interest: ${interest}`);
          }
        }

        if (reasons.length === 0) {
          reasons.push(`Top-rated in ${listing.area || 'Indore'}`);
        }

        return {
          ...dict,
          recommendation_score: Number(score.toFixed(1)),
          recommendation_reason: reasons[0],
        };
      })
      .sort((a, b) => b.recommendation_score - a.recommendation_score)
      .slice(0, 6);

    return res.status(200).json({
      success: true,
      based_on: hasPersonalSignals ? 'interests_and_history' : 'popular_nearby',
      count: scored.length,
      data: scored,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
