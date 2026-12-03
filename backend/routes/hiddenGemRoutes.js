const express = require('express');
const { Listing, getNextSequence } = require('../models');
const { jwtRequired } = require('../middleware/auth');
const { AREA_MAP } = require('../data/starterKitData');
const { resolveHubCoords } = require('../utils/geo');
const { getCrowdSummariesByListingIds } = require('../utils/crowdSummaryHelper');
const {
  makeCaseInsensitiveRegex,
  parseOptionalNumber,
  getPublishedReviewsByListingIds,
} = require('../utils/queryHelpers');

const router = express.Router();

const GEM_CATEGORIES = [
  'Hidden Cafes',
  'Budget Food Spots',
  'Quiet Study Places',
  'Affordable Shopping',
  'Local Street Food',
  'Peaceful Hangout Spots',
  'Student-Friendly Places',
];

function mapGemToListingCategory(gemCategory) {
  if (['Hidden Cafes', 'Budget Food Spots', 'Local Street Food'].includes(gemCategory)) {
    return { category: 'food', subcategory: gemCategory === 'Hidden Cafes' ? 'cafe' : 'street_food' };
  }
  return { category: 'essentials', subcategory: gemCategory === 'Quiet Study Places' ? 'study_spot' : 'gem_spot' };
}

router.get('/hidden-gems', async (req, res, next) => {
  try {
    const filter = { is_active: true, is_hidden_gem: true };

    if (req.query.gem_category && String(req.query.gem_category).toLowerCase() !== 'all') {
      filter.gem_category = String(req.query.gem_category).trim();
    }

    if (req.query.area && String(req.query.area).toLowerCase() !== 'all') {
      const areaKey = String(req.query.area).toLowerCase().trim();
      const mapped = AREA_MAP[areaKey] || String(req.query.area).trim();
      filter.area = makeCaseInsensitiveRegex(mapped);
    }

    if (req.query.search && String(req.query.search).trim()) {
      const rx = makeCaseInsensitiveRegex(req.query.search);
      filter.$or = [{ name: rx }, { description: rx }, { area: rx }, { gem_category: rx }, { address: rx }];
    }

    const targetLat = parseOptionalNumber(req.query.lat);
    const targetLng = parseOptionalNumber(req.query.lng);

    const gems = await Listing.find(filter).sort({ recommendation_count: -1, id: 1 });
    const ids = gems.map((g) => g.id);
    const [reviewsMap, crowdMap] = await Promise.all([
      getPublishedReviewsByListingIds(ids),
      getCrowdSummariesByListingIds(ids),
    ]);

    const data = gems.map((g) =>
      g.toDict({
        targetLat,
        targetLng,
        publishedReviews: reviewsMap.get(g.id) || [],
        crowdSummary: crowdMap.get(g.id) || null,
      })
    );

    return res.status(200).json({
      success: true,
      categories: GEM_CATEGORIES,
      count: data.length,
      data,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/hidden-gems', jwtRequired, async (req, res, next) => {
  try {
    const body = req.body || {};
    const name = String(body.name || '').trim();
    const gemCategory = String(body.gem_category || '').trim();
    const description = String(body.description || '').trim();
    const area = String(body.area || '').trim();
    const address = String(body.address || '').trim() || `${area}, Indore`;
    const budgetNote = String(body.budget_note || '').trim() || 'Student-friendly pricing';
    const price = parseOptionalNumber(body.price) ?? 0;

    if (!name || !gemCategory || !description || !area) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Name, category, description, and area are required',
      });
    }

    if (!GEM_CATEGORIES.includes(gemCategory)) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: `Invalid hidden gem category. Choose one of: ${GEM_CATEGORIES.join(', ')}`,
      });
    }

    // Prevent duplicate places by normalized name + area
    const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const duplicate = await Listing.findOne({
      name: new RegExp(`^${escapedName}$`, 'i'),
      area: makeCaseInsensitiveRegex(area),
      is_active: true,
    });
    if (duplicate) {
      return res.status(409).json({
        success: false,
        error: 'Conflict',
        message: `"${duplicate.name}" in ${duplicate.area} already exists in NearU.`,
      });
    }

    const { category, subcategory } = mapGemToListingCategory(gemCategory);
    const coords = resolveHubCoords(area);
    const lat = parseOptionalNumber(body.latitude) ?? coords.lat;
    const lng = parseOptionalNumber(body.longitude) ?? coords.lng;

    const photos = Array.isArray(body.photos)
      ? body.photos.map((p) => String(p).trim()).filter(Boolean)
      : typeof body.photo === 'string' && body.photo.trim()
        ? [body.photo.trim()]
        : ['https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=800&q=80'];

    const now = new Date();
    const id = await getNextSequence('listing');
    const gem = new Listing({
      id,
      name,
      category,
      subcategory,
      description,
      address,
      area,
      city: 'Indore',
      latitude: lat,
      longitude: lng,
      price,
      price_period: 'visit',
      is_hidden_gem: true,
      gem_category: gemCategory,
      budget_note: budgetNote,
      suggested_by_user_id: req.currentUser.id,
      recommendation_count: 1,
      recommended_by: [req.currentUser.id],
      verification_status: 'pending',
      owner_id: req.currentUser.id,
      amenities: [gemCategory, budgetNote, 'Community Suggested'],
      photos,
      created_at: now,
      updated_at: now,
    });
    await gem.save();

    return res.status(201).json({
      success: true,
      message: 'Hidden gem suggested and added to Indore discovery!',
      data: gem.toDict(),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/hidden-gems/:gemId/recommend', jwtRequired, async (req, res, next) => {
  try {
    const gemId = parseInt(req.params.gemId, 10);
    const gem = Number.isNaN(gemId) ? null : await Listing.findOne({ id: gemId, is_active: true });
    if (!gem) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Place not found' });
    }

    const uid = req.currentUser.id;
    const recommendedBy = Array.isArray(gem.recommended_by) ? gem.recommended_by : [];
    const already = recommendedBy.includes(uid);
    if (already) {
      gem.recommended_by = recommendedBy.filter((x) => x !== uid);
      gem.recommendation_count = Math.max(0, (gem.recommendation_count || 1) - 1);
    } else {
      gem.recommended_by = [...recommendedBy, uid];
      gem.recommendation_count = (gem.recommendation_count || 0) + 1;
    }
    await gem.save();

    return res.status(200).json({
      success: true,
      recommended: !already,
      recommendation_count: gem.recommendation_count,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
module.exports.GEM_CATEGORIES = GEM_CATEGORIES;
