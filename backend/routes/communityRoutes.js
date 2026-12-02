const express = require('express');
const {
  RoommateProfile,
  RoommateRequest,
  ForumPost,
  ForumComment,
  Listing,
  Enquiry,
  getNextSequence,
} = require('../models');
const { jwtRequired, optionalJwt } = require('../middleware/auth');
const {
  makeCaseInsensitiveRegex,
  parseOptionalNumber,
  getUsersByIds,
  getPublishedReviewsByListingIds,
} = require('../utils/queryHelpers');

const router = express.Router();

// ==============================================================================
// 8. Roommate Matching Endpoints
// ==============================================================================

function computeCompatibility(profile, filters) {
  let score = 72;
  const reasons = [];

  const prefLoc = (filters.locality || '').toLowerCase();
  if (prefLoc && prefLoc !== 'all' && (profile.preferred_locality || '').toLowerCase().includes(prefLoc)) {
    score += 10;
    reasons.push(`Same locality (${profile.preferred_locality})`);
  }

  const prefFood = (filters.food_preference || '').toLowerCase();
  if (prefFood && prefFood !== 'all' && (profile.food_preference || '').toLowerCase().includes(prefFood)) {
    score += 8;
    reasons.push(`${profile.food_preference} diet match`);
  } else {
    reasons.push(`${profile.food_preference} kitchen preference`);
  }

  const prefSleep = (filters.sleep_schedule || '').toLowerCase();
  if (prefSleep && prefSleep !== 'all' && (profile.sleep_schedule || '').toLowerCase().includes(prefSleep)) {
    score += 6;
    reasons.push(`${profile.sleep_schedule} schedule match`);
  } else {
    reasons.push(`${profile.sleep_schedule} routine`);
  }

  if (profile.smoking_drinking === 'Strictly No') {
    score += 4;
    reasons.push('Non-smoker');
  }

  const maxB = parseOptionalNumber(filters.max_budget);
  if (maxB !== null && profile.budget_min <= maxB) {
    reasons.push(
      `Fits ₹${Math.trunc(profile.budget_min).toLocaleString('en-US')}–₹${Math.trunc(profile.budget_max).toLocaleString('en-US')} budget`
    );
  }

  return [Math.min(99, score), reasons.slice(0, 3)];
}

router.get('/roommates/profiles', async (req, res, next) => {
  try {
    const filter = { is_active: true };

    if (req.query.locality && String(req.query.locality).toLowerCase() !== 'all') {
      filter.preferred_locality = makeCaseInsensitiveRegex(req.query.locality);
    }
    if (req.query.food_preference && String(req.query.food_preference).toLowerCase() !== 'all') {
      filter.food_preference = makeCaseInsensitiveRegex(req.query.food_preference);
    }
    if (req.query.sleep_schedule && String(req.query.sleep_schedule).toLowerCase() !== 'all') {
      filter.sleep_schedule = makeCaseInsensitiveRegex(req.query.sleep_schedule);
    }
    const maxBudget = parseOptionalNumber(req.query.max_budget);
    if (maxBudget !== null) {
      filter.budget_min = { $lte: maxBudget };
    }

    const profiles = await RoommateProfile.find(filter).sort({ created_at: -1 });
    const usersMap = await getUsersByIds(profiles.map((p) => p.user_id));

    const filters = {
      locality: req.query.locality,
      food_preference: req.query.food_preference,
      sleep_schedule: req.query.sleep_schedule,
      max_budget: maxBudget,
    };

    const data = profiles.map((p) => {
      const pd = p.toDict({ user: usersMap.get(p.user_id) });
      const [score, reasons] = computeCompatibility(p, filters);
      pd.compatibility_score = score;
      pd.compatibility_reasons = reasons;
      return pd;
    });

    return res.status(200).json({ success: true, count: data.length, data });
  } catch (err) {
    return next(err);
  }
});

router.post('/roommates/profiles', jwtRequired, async (req, res, next) => {
  try {
    const body = req.body || {};
    const preferredLocality = String(body.preferred_locality || 'Khandwa Road').trim();
    const budgetMin = Number(body.budget_min ?? 4000);
    const budgetMax = Number(body.budget_max ?? 6500);

    if (Number.isNaN(budgetMin) || Number.isNaN(budgetMax)) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Invalid budget values',
      });
    }

    let profile = await RoommateProfile.findOne({ user_id: req.currentUser.id });
    if (!profile) {
      const rpId = await getNextSequence('roommate_profile');
      profile = new RoommateProfile({
        id: rpId,
        user_id: req.currentUser.id,
        preferred_locality: preferredLocality,
      });
    }

    profile.preferred_locality = preferredLocality;
    profile.budget_min = budgetMin;
    profile.budget_max = Math.max(budgetMin, budgetMax);
    profile.move_in_date = String(body.move_in_date || 'Immediate').trim();
    profile.accommodation_type = String(body.accommodation_type || 'PG / Shared Flat').trim();
    profile.sleep_schedule = String(body.sleep_schedule || 'Flexible').trim();
    profile.cleanliness = String(body.cleanliness || 'Neat & Organized').trim();
    profile.food_preference = String(body.food_preference || 'Pure Veg').trim();
    profile.smoking_drinking = String(body.smoking_drinking || 'Strictly No').trim();
    profile.study_habit = String(body.study_habit || 'Late Night Study').trim();
    profile.gender_preference = String(body.gender_preference || 'Same Gender').trim();
    profile.college_or_company = String(body.college_or_company || 'Indore Student').trim();
    profile.bio = String(body.bio || '').trim() || 'Looking for a like-minded roommate in Indore.';
    if ('is_active' in body) {
      profile.is_active = Boolean(body.is_active);
    }
    profile.updated_at = new Date();
    await profile.save();

    const pd = profile.toDict({ user: req.currentUser });
    pd.compatibility_score = 95;
    pd.compatibility_reasons = ['Your Active Profile'];

    return res.status(201).json({
      success: true,
      message: 'Roommate profile saved successfully',
      data: pd,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/roommates/requests', jwtRequired, async (req, res, next) => {
  try {
    const body = req.body || {};
    const profileId = parseInt(body.profile_id, 10);
    const message = String(body.message || '').trim();

    if (Number.isNaN(profileId) || !message) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'profile_id and message are required',
      });
    }

    const profile = await RoommateProfile.findOne({ id: profileId });
    if (!profile) {
      return res.status(404).json({
        success: false,
        error: 'Not Found',
        message: 'Roommate profile not found',
      });
    }

    if (profile.user_id === req.currentUser.id) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'You cannot send a request to your own profile',
      });
    }

    const existing = await RoommateRequest.findOne({
      sender_id: req.currentUser.id,
      profile_id: profile.id,
    });
    if (existing) {
      return res.status(409).json({
        success: false,
        error: 'Conflict',
        message: 'You have already sent an interest request to this roommate',
      });
    }

    const reqId = await getNextSequence('roommate_request');
    const rmReq = new RoommateRequest({
      id: reqId,
      sender_id: req.currentUser.id,
      profile_id: profile.id,
      receiver_id: profile.user_id,
      message,
      contact_note: body.contact_note ? String(body.contact_note).trim() || null : null,
    });
    await rmReq.save();

    const usersMap = await getUsersByIds([req.currentUser.id, profile.user_id]);
    const profileDict = profile.toDict({ user: usersMap.get(profile.user_id) });

    return res.status(201).json({
      success: true,
      message: `Interest sent privately to ${profileDict.display_name}!`,
      data: rmReq.toDict({
        sender: req.currentUser,
        receiver: usersMap.get(profile.user_id),
      }),
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/roommates/requests', jwtRequired, async (req, res, next) => {
  try {
    const [received, sent] = await Promise.all([
      RoommateRequest.find({ receiver_id: req.currentUser.id }).sort({ created_at: -1 }),
      RoommateRequest.find({ sender_id: req.currentUser.id }).sort({ created_at: -1 }),
    ]);

    const userIds = [];
    for (const r of [...received, ...sent]) {
      userIds.push(r.sender_id, r.receiver_id);
    }
    const usersMap = await getUsersByIds(userIds);

    return res.status(200).json({
      success: true,
      received: received.map((r) =>
        r.toDict({ sender: usersMap.get(r.sender_id), receiver: usersMap.get(r.receiver_id) })
      ),
      sent: sent.map((s) =>
        s.toDict({ sender: usersMap.get(s.sender_id), receiver: usersMap.get(s.receiver_id) })
      ),
    });
  } catch (err) {
    return next(err);
  }
});

// ==============================================================================
// 9. Community & Local Q&A Endpoints
// ==============================================================================

router.get('/community/posts', async (req, res, next) => {
  try {
    const filter = { is_reported: false };
    if (req.query.category && String(req.query.category).toLowerCase() !== 'all') {
      filter.category = makeCaseInsensitiveRegex(req.query.category);
    }
    if (req.query.locality && String(req.query.locality).toLowerCase() !== 'all') {
      filter.locality_tag = makeCaseInsensitiveRegex(req.query.locality);
    }
    if (req.query.search && String(req.query.search).trim()) {
      const rx = makeCaseInsensitiveRegex(req.query.search);
      filter.$or = [{ title: rx }, { content: rx }];
    }

    const posts = await ForumPost.find(filter).sort({ upvotes: -1, created_at: -1 });
    const postIds = posts.map((p) => p.id);
    const allComments = await ForumComment.find({ post_id: { $in: postIds } }).sort({ created_at: 1 });

    const userIds = [
      ...posts.map((p) => p.user_id),
      ...allComments.map((c) => c.user_id),
    ];
    const usersMap = await getUsersByIds(userIds);

    const commentsByPost = new Map();
    const totalCountByPost = new Map();
    for (const c of allComments) {
      totalCountByPost.set(c.post_id, (totalCountByPost.get(c.post_id) || 0) + 1);
      if (!c.is_reported) {
        if (!commentsByPost.has(c.post_id)) commentsByPost.set(c.post_id, []);
        commentsByPost.get(c.post_id).push(c.toDict({ user: usersMap.get(c.user_id) }));
      }
    }

    const data = posts.map((p) =>
      p.toDict({
        user: usersMap.get(p.user_id),
        comments: commentsByPost.get(p.id) || [],
        includeComments: true,
        totalCommentsCount: totalCountByPost.get(p.id) || 0,
      })
    );

    return res.status(200).json({ success: true, count: data.length, data });
  } catch (err) {
    return next(err);
  }
});

router.post('/community/posts', jwtRequired, async (req, res, next) => {
  try {
    const body = req.body || {};
    const title = String(body.title || '').trim();
    const content = String(body.content || '').trim();
    const category = String(body.category || 'Hostel Help').trim();
    const localityTag = String(body.locality_tag || 'All Indore').trim();

    if (!title || !content) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Title and content are required',
      });
    }

    const postId = await getNextSequence('forum_post');
    const post = new ForumPost({
      id: postId,
      user_id: req.currentUser.id,
      category,
      locality_tag: localityTag,
      title,
      content,
      upvotes: 1,
    });
    await post.save();

    return res.status(201).json({
      success: true,
      message: 'Question posted to Indore Community!',
      data: post.toDict({ user: req.currentUser, comments: [], includeComments: true, totalCommentsCount: 0 }),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/community/posts/:postId/comments', jwtRequired, async (req, res, next) => {
  try {
    const postId = parseInt(req.params.postId, 10);
    const post = Number.isNaN(postId) ? null : await ForumPost.findOne({ id: postId });
    if (!post) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Post not found' });
    }

    const body = req.body || {};
    const content = String(body.content || '').trim();
    if (!content) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Comment cannot be empty',
      });
    }

    const commentId = await getNextSequence('forum_comment');
    const comment = new ForumComment({
      id: commentId,
      post_id: post.id,
      user_id: req.currentUser.id,
      content,
      upvotes: 1,
    });
    await comment.save();

    return res.status(201).json({
      success: true,
      message: 'Reply posted',
      data: comment.toDict({ user: req.currentUser }),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/community/posts/:postId/vote', async (req, res, next) => {
  try {
    const postId = parseInt(req.params.postId, 10);
    const post = Number.isNaN(postId) ? null : await ForumPost.findOne({ id: postId });
    if (!post) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Post not found' });
    }

    post.upvotes = (post.upvotes || 0) + 1;
    await post.save();

    const usersMap = await getUsersByIds([post.user_id]);
    const totalCommentsCount = await ForumComment.countDocuments({ post_id: post.id });

    return res.status(200).json({
      success: true,
      upvotes: post.upvotes,
      data: post.toDict({
        user: usersMap.get(post.user_id),
        includeComments: false,
        totalCommentsCount,
      }),
    });
  } catch (err) {
    return next(err);
  }
});

// ==============================================================================
// 10. Enquiries & Provider Dashboard Endpoints
// ==============================================================================

router.post('/enquiries', optionalJwt, async (req, res, next) => {
  try {
    const body = req.body || {};
    const listingId = parseInt(body.listing_id, 10);
    const name = String(body.name || '').trim() || (req.currentUser ? req.currentUser.name || '' : '');
    const phone = String(body.phone || '').trim();
    const enquiryType = String(body.enquiry_type || 'stay_visit').trim();

    if (Number.isNaN(listingId) || !name || !phone) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'listing_id, name, and phone are required',
      });
    }

    const listing = await Listing.findOne({ id: listingId });
    if (!listing) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Listing not found' });
    }

    const enqId = await getNextSequence('enquiry');
    const enq = new Enquiry({
      id: enqId,
      listing_id: listing.id,
      user_id: req.currentUser ? req.currentUser.id : null,
      name,
      phone,
      enquiry_type: enquiryType,
      preferred_date: body.preferred_date ? String(body.preferred_date).trim() || null : null,
      message:
        (body.message && String(body.message).trim()) ||
        `Interested in ${enquiryType.replace(/_/g, ' ')} at ${listing.name}`,
    });
    await enq.save();

    return res.status(201).json({
      success: true,
      message: 'Enquiry sent directly to provider!',
      data: enq.toDict({ listing }),
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/provider/dashboard', jwtRequired, async (req, res, next) => {
  try {
    const myListings =
      req.currentUser.role === 'admin'
        ? await Listing.find({}).sort({ created_at: -1 })
        : await Listing.find({ owner_id: req.currentUser.id }).sort({ created_at: -1 });

    const listingIds = myListings.map((l) => l.id);
    const listingById = new Map(myListings.map((l) => [l.id, l]));

    const enquiries =
      listingIds.length > 0
        ? await Enquiry.find({ listing_id: { $in: listingIds } }).sort({ created_at: -1 })
        : [];
    const reviewsMap = await getPublishedReviewsByListingIds(listingIds);

    return res.status(200).json({
      success: true,
      listings_count: myListings.length,
      enquiries_count: enquiries.length,
      listings: myListings.map((l) => l.toDict({ publishedReviews: reviewsMap.get(l.id) || [] })),
      enquiries: enquiries.map((e) => e.toDict({ listing: listingById.get(e.listing_id) })),
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/provider/enquiries/:enquiryId', jwtRequired, async (req, res, next) => {
  try {
    const enquiryId = parseInt(req.params.enquiryId, 10);
    const enq = Number.isNaN(enquiryId) ? null : await Enquiry.findOne({ id: enquiryId });
    if (!enq) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Enquiry not found' });
    }

    const listing = await Listing.findOne({ id: enq.listing_id });
    if (req.currentUser.role !== 'admin' && (!listing || listing.owner_id !== req.currentUser.id)) {
      return res.status(403).json({ success: false, error: 'Forbidden', message: 'Not authorized' });
    }

    const body = req.body || {};
    if ('status' in body) {
      enq.status = body.status;
    }
    await enq.save();

    return res.status(200).json({
      success: true,
      data: enq.toDict({ listing }),
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
