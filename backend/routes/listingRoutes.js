const express = require('express');
const {
  Listing,
  Review,
  Favorite,
  User,
  ListingReport,
  ForumPost,
  getNextSequence,
} = require('../models');
const { jwtRequired, optionalJwt } = require('../middleware/auth');
const { AREA_MAP } = require('../data/starterKitData');
const { getCrowdSummariesByListingIds } = require('../utils/crowdSummaryHelper');
const { recordUserActivity, createUserNotification } = require('../utils/activityHelper');
const {
  makeCaseInsensitiveRegex,
  parseBoolFlag,
  parseOptionalNumber,
  getPublishedReviewsByListingIds,
  getUsersByIds,
  serializeListings,
} = require('../utils/queryHelpers');

const router = express.Router();

function buildListingFilterQuery(qs) {
  const andClauses = [{ is_active: true }];

  if (qs.ids) {
    const idList = String(qs.ids)
      .split(',')
      .map((x) => parseInt(x.trim(), 10))
      .filter((x) => !Number.isNaN(x));
    if (idList.length > 0) {
      andClauses.push({ id: { $in: idList } });
    }
  }

  const search = qs.search || qs.q;
  if (search && String(search).trim()) {
    const rx = makeCaseInsensitiveRegex(search);
    andClauses.push({
      $or: [
        { name: rx },
        { description: rx },
        { address: rx },
        { area: rx },
        { subcategory: rx },
        { menu_summary: rx },
      ],
    });
  }

  if (qs.category && String(qs.category).toLowerCase() !== 'all') {
    andClauses.push({ category: String(qs.category).toLowerCase() });
  }

  if (qs.subcategory && String(qs.subcategory).toLowerCase() !== 'all') {
    andClauses.push({ subcategory: String(qs.subcategory).toLowerCase() });
  }

  if (qs.area && String(qs.area).toLowerCase() !== 'all') {
    const areaKey = String(qs.area).toLowerCase().trim();
    const mappedArea = AREA_MAP[areaKey] || String(qs.area).trim();
    andClauses.push({ area: makeCaseInsensitiveRegex(mappedArea) });
  }

  const minPrice = parseOptionalNumber(qs.min_price);
  if (minPrice !== null) {
    andClauses.push({ price: { $gte: minPrice } });
  }

  const maxPrice = parseOptionalNumber(qs.max_price);
  if (maxPrice !== null) {
    andClauses.push({ price: { $lte: maxPrice } });
  }

  if (qs.availability === 'available') {
    andClauses.push({
      $or: [{ available_units: { $gt: 0 } }, { available_units: null }],
    });
  } else if (qs.availability === 'confirmed_zero') {
    andClauses.push({ available_units: 0 });
  }

  if (parseBoolFlag(qs.food_included)) {
    andClauses.push({
      $or: [
        { amenities: /food/i },
        { amenities: /thali/i },
        { amenities: /mess/i },
        { food_charges: /included/i },
      ],
    });
  }

  if (parseBoolFlag(qs.has_ac)) {
    andClauses.push({
      $or: [{ amenities: /ac/i }, { amenities: /air condition/i }],
    });
  }

  if (parseBoolFlag(qs.has_wifi)) {
    andClauses.push({
      $or: [{ amenities: /wifi/i }, { amenities: /wi-fi/i }, { amenities: /internet/i }],
    });
  }

  if (qs.dietary && String(qs.dietary).toLowerCase() !== 'all') {
    const rx = makeCaseInsensitiveRegex(qs.dietary);
    andClauses.push({
      $or: [{ dietary_options: rx }, { amenities: rx }],
    });
  }

  if (parseBoolFlag(qs.trial_available)) {
    andClauses.push({ trial_meal_available: true });
  }

  if (parseBoolFlag(qs.verified_only)) {
    andClauses.push({
      verification_status: {
        $in: ['verified', 'contact_verified', 'provider_verified', 'physically_verified'],
      },
    });
  }

  if (parseBoolFlag(qs.hidden_gems)) {
    andClauses.push({ is_hidden_gem: true });
  }

  if (qs.gem_category && String(qs.gem_category).toLowerCase() !== 'all') {
    andClauses.push({ gem_category: String(qs.gem_category).trim() });
  }

  return andClauses.length === 1 ? andClauses[0] : { $and: andClauses };
}

function sortSerializedListings(list, sortBy, targetLat, targetLng) {
  if (sortBy === 'price_asc') {
    list.sort((a, b) => a.price - b.price);
  } else if (sortBy === 'price_desc') {
    list.sort((a, b) => b.price - a.price);
  } else if (sortBy === 'rating_desc') {
    list.sort((a, b) => {
      const aHas = a.rating !== null ? 1 : 0;
      const bHas = b.rating !== null ? 1 : 0;
      if (bHas !== aHas) return bHas - aHas;
      return (b.rating || 0) - (a.rating || 0);
    });
  } else if (sortBy === 'distance_asc' && targetLat && targetLng) {
    list.sort((a, b) => {
      const aDist = a.distance_km !== null ? a.distance_km : Number.POSITIVE_INFINITY;
      const bDist = b.distance_km !== null ? b.distance_km : Number.POSITIVE_INFINITY;
      return aDist - bDist;
    });
  } else if (sortBy === 'newest') {
    list.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
  }
}

router.get('/listings', async (req, res, next) => {
  try {
    const mongoQuery = buildListingFilterQuery(req.query);
    const allResults = await Listing.find(mongoQuery).sort({ id: 1 });

    const targetLat = parseOptionalNumber(req.query.lat);
    const targetLng = parseOptionalNumber(req.query.lng);
    const radiusKm = parseOptionalNumber(req.query.radius_km);
    const minRating = parseOptionalNumber(req.query.min_rating);

    const listingIds = allResults.map((l) => l.id);
    const [reviewsMap, crowdMap] = await Promise.all([
      getPublishedReviewsByListingIds(listingIds),
      getCrowdSummariesByListingIds(listingIds),
    ]);
    let processed = serializeListings(allResults, reviewsMap, { targetLat, targetLng, crowdMap });

    processed = processed.filter((item) => {
      if (minRating !== null && (item.rating === null || item.rating < minRating)) {
        return false;
      }
      if (radiusKm !== null && item.distance_km !== null && item.distance_km > radiusKm) {
        return false;
      }
      return true;
    });

    sortSerializedListings(processed, req.query.sort || 'default', targetLat, targetLng);

    const rawPage = parseInt(req.query.page || '1', 10);
    const rawLimit = parseInt(req.query.limit || '50', 10);
    const page = Math.max(1, Number.isNaN(rawPage) ? 1 : rawPage);
    const limit = Math.min(Math.max(1, Number.isNaN(rawLimit) ? 50 : rawLimit), 100);

    const totalCount = processed.length;
    const startIdx = (page - 1) * limit;
    const paginatedData = processed.slice(startIdx, startIdx + limit);

    return res.status(200).json({
      success: true,
      count: paginatedData.length,
      total: totalCount,
      page,
      pages: totalCount > 0 ? Math.ceil(totalCount / limit) : 1,
      data: paginatedData,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/listings/compare', async (req, res, next) => {
  try {
    const body = req.body || {};
    const listingIds = Array.isArray(body.listing_ids) ? body.listing_ids.map(Number).filter((n) => !Number.isNaN(n)) : [];
    if (listingIds.length < 2 || listingIds.length > 4) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Please select between 2 and 4 listings to compare.',
      });
    }

    const targetLat = parseOptionalNumber(body.lat);
    const targetLng = parseOptionalNumber(body.lng);

    const listings = await Listing.find({ id: { $in: listingIds }, is_active: true });
    if (listings.length < 2) {
      return res.status(404).json({
        success: false,
        error: 'Not Found',
        message: 'Could not find enough active listings to compare.',
      });
    }

    const reviewsMap = await getPublishedReviewsByListingIds(listings.map((l) => l.id));

    const comparisonItems = listings.map((item) => {
      const d = item.toDict({
        targetLat,
        targetLng,
        publishedReviews: reviewsMap.get(item.id) || [],
      });
      const rent = item.price || 0.0;

      const foodStr = (item.food_charges || '').toLowerCase();
      const foodIncludedBool =
        foodStr.includes('included') ||
        item.getAmenities().some((a) => a.toLowerCase().includes('food') || a.toLowerCase().includes('meals'));
      const estimatedFoodExtra = foodIncludedBool ? 0.0 : 2400.0;
      const foodCostNote = foodIncludedBool
        ? 'Included in Rent'
        : item.food_charges || 'Not included (~₹2,400/mo external mess est.)';

      const elecStr = (item.electricity_charges || '').toLowerCase();
      let elecNote;
      let estimatedElecExtra;
      if (!item.electricity_charges) {
        elecNote = 'Not specified (confirm sub-meter rate with owner)';
        estimatedElecExtra = null;
      } else if (elecStr.includes('included') && !elecStr.includes('above')) {
        elecNote = item.electricity_charges;
        estimatedElecExtra = 0.0;
      } else {
        elecNote = item.electricity_charges;
        estimatedElecExtra = 500.0;
      }

      let depositDisplay;
      let initialMoveInCost;
      let moveInNote;
      const formattedRent = Math.trunc(rent).toLocaleString('en-US');
      if (item.security_deposit === null || item.security_deposit === undefined) {
        depositDisplay = 'Not specified (confirm before token)';
        initialMoveInCost = null;
        moveInNote = `₹${formattedRent} rent + unspecified security deposit`;
      } else {
        depositDisplay =
          item.security_deposit === 0
            ? 'Zero Deposit'
            : `₹${Math.trunc(item.security_deposit).toLocaleString('en-US')}`;
        initialMoveInCost = rent + item.security_deposit;
        moveInNote = `₹${formattedRent} first month + ${depositDisplay} deposit`;
      }

      const estimatedMonthlyTotal = rent + (estimatedFoodExtra || 0.0) + (estimatedElecExtra || 0.0);

      d.comparison_metrics = {
        monthly_rent: rent,
        security_deposit_display: depositDisplay,
        security_deposit_known: item.security_deposit !== null && item.security_deposit !== undefined,
        electricity_display: elecNote,
        electricity_known: Boolean(item.electricity_charges),
        food_display: foodCostNote,
        food_included: foodIncludedBool,
        other_charges_display: item.other_charges || 'Not specified',
        curfew_display: item.curfew_time || 'Not specified',
        estimated_monthly_total: estimatedMonthlyTotal,
        has_unspecified_Variable_costs: !item.electricity_charges || !item.other_charges,
        initial_move_in_cost: initialMoveInCost,
        move_in_note: moveInNote,
      };
      return d;
    });

    return res.status(200).json({
      success: true,
      count: comparisonItems.length,
      data: comparisonItems,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/listings/:listingId', async (req, res, next) => {
  try {
    const listingId = parseInt(req.params.listingId, 10);
    if (Number.isNaN(listingId)) {
      return res.status(404).json({
        success: false,
        error: 'Not Found',
        message: `Listing with ID ${req.params.listingId} not found`,
      });
    }

    const listing = await Listing.findOne({ id: listingId, is_active: true });
    if (!listing) {
      return res.status(404).json({
        success: false,
        error: 'Not Found',
        message: `Listing with ID ${listingId} not found`,
      });
    }

    const targetLat = parseOptionalNumber(req.query.lat);
    const targetLng = parseOptionalNumber(req.query.lng);

    const [reviews, crowdMap] = await Promise.all([
      Review.find({ listing_id: listing.id, status: { $ne: 'hidden' } }).sort({
        created_at: -1,
      }),
      getCrowdSummariesByListingIds([listing.id]),
    ]);
    const usersMap = await getUsersByIds(reviews.map((r) => r.user_id));

    const data = listing.toDict({
      targetLat,
      targetLng,
      publishedReviews: reviews,
      crowdSummary: crowdMap.get(listing.id) || null,
    });
    data.reviews = reviews.map((r) => r.toDict({ user: usersMap.get(r.user_id), listing }));

    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
});

router.post('/listings', optionalJwt, async (req, res, next) => {
  try {
    const body = req.body || {};
    const requiredFields = ['name', 'category', 'address', 'area', 'price'];
    const missing = requiredFields.filter(
      (f) => body[f] === undefined || body[f] === null || String(body[f]).trim() === ''
    );
    if (missing.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: `Missing required fields: ${missing.join(', ')}`,
      });
    }

    const validCategories = ['stays', 'food', 'essentials'];
    const category = String(body.category).toLowerCase().trim();
    if (!validCategories.includes(category)) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: `Invalid category. Must be one of ${JSON.stringify(validCategories)}`,
      });
    }

    const price = Number(body.price);
    if (Number.isNaN(price) || price < 0) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Price must be a valid non-negative number',
      });
    }

    let availableUnits = null;
    if (body.available_units !== undefined && body.available_units !== null && body.available_units !== '') {
      const parsed = parseInt(body.available_units, 10);
      availableUnits = Number.isNaN(parsed) ? null : parsed;
    }

    const currentUser = req.currentUser;
    let verificationStatus = 'pending';
    if (currentUser && currentUser.role === 'admin') {
      verificationStatus = body.verification_status || 'physically_verified';
    } else if (currentUser && currentUser.role === 'owner' && currentUser.is_verified) {
      verificationStatus = 'provider_verified';
    }

    const now = new Date();
    const newId = await getNextSequence('listing');
    const newListing = new Listing({
      id: newId,
      name: String(body.name).trim(),
      category,
      subcategory: body.subcategory ? String(body.subcategory).trim() || null : null,
      description: body.description ? String(body.description).trim() || null : null,
      address: String(body.address).trim(),
      area: String(body.area).trim(),
      city: body.city ? String(body.city).trim() : 'Indore',
      latitude: body.latitude ? Number(body.latitude) : null,
      longitude: body.longitude ? Number(body.longitude) : null,
      price,
      price_period: body.price_period ? String(body.price_period).trim() : 'month',
      security_deposit: parseOptionalNumber(body.security_deposit),
      electricity_charges: body.electricity_charges ? String(body.electricity_charges).trim() || null : null,
      food_charges: body.food_charges ? String(body.food_charges).trim() || null : null,
      other_charges: body.other_charges ? String(body.other_charges).trim() || null : null,
      curfew_time: body.curfew_time ? String(body.curfew_time).trim() || null : null,
      sharing_type: body.sharing_type ? String(body.sharing_type).trim() || null : null,
      weekly_price: parseOptionalNumber(body.weekly_price),
      per_meal_price: parseOptionalNumber(body.per_meal_price),
      meal_timings: body.meal_timings ? String(body.meal_timings).trim() || null : null,
      trial_meal_available: Boolean(body.trial_meal_available),
      trial_meal_price: parseOptionalNumber(body.trial_meal_price),
      menu_summary: body.menu_summary ? String(body.menu_summary).trim() || null : null,
      phone: body.phone ? String(body.phone).trim() || null : null,
      whatsapp: body.whatsapp ? String(body.whatsapp).trim() || null : null,
      available_units: availableUnits,
      verification_status: verificationStatus,
      availability_confirmed_at: availableUnits !== null ? now : null,
      price_updated_at: now,
      owner_id: currentUser ? currentUser.id : null,
      created_at: now,
      updated_at: now,
    });

    if (body.photos !== undefined) newListing.setPhotos(body.photos);
    if (body.amenities !== undefined) newListing.setAmenities(body.amenities);
    if (body.dietary_options !== undefined) newListing.setDietaryOptions(body.dietary_options);
    if (body.rules !== undefined) newListing.setRules(body.rules);

    await newListing.save();

    return res.status(201).json({
      success: true,
      message: 'Listing submitted successfully',
      data: newListing.toDict(),
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/listings/:listingId', jwtRequired, async (req, res, next) => {
  try {
    const listingId = parseInt(req.params.listingId, 10);
    const listing = Number.isNaN(listingId) ? null : await Listing.findOne({ id: listingId });
    if (!listing) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Listing not found' });
    }

    if (req.currentUser.role !== 'admin' && listing.owner_id !== req.currentUser.id) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden',
        message: 'You are not authorized to modify this listing',
      });
    }

    const body = req.body || {};
    const now = new Date();

    if (body.price !== undefined && body.price !== null) {
      const newPrice = Number(body.price);
      if (!Number.isNaN(newPrice) && newPrice !== listing.price) {
        listing.price = newPrice;
        listing.price_updated_at = now;
      }
    }

    const updatableFields = [
      'name', 'description', 'address', 'area', 'city', 'price_period',
      'phone', 'whatsapp', 'latitude', 'longitude', 'is_active',
      'security_deposit', 'electricity_charges', 'food_charges', 'other_charges',
      'curfew_time', 'sharing_type', 'weekly_price', 'per_meal_price',
      'meal_timings', 'trial_meal_available', 'trial_meal_price', 'menu_summary',
    ];
    for (const field of updatableFields) {
      if (field in body) {
        listing[field] = body[field];
      }
    }

    if ('available_units' in body) {
      const raw = body.available_units;
      listing.available_units = raw !== null && raw !== '' ? parseInt(raw, 10) : null;
      listing.availability_confirmed_at = now;
    }

    if (body.confirm_availability) {
      listing.availability_confirmed_at = now;
    }

    if ('photos' in body) listing.setPhotos(body.photos);
    if ('amenities' in body) listing.setAmenities(body.amenities);
    if ('dietary_options' in body) listing.setDietaryOptions(body.dietary_options);
    if ('rules' in body) listing.setRules(body.rules);

    if ('verification_status' in body && req.currentUser.role === 'admin') {
      listing.verification_status = body.verification_status;
    }

    listing.updated_at = now;
    await listing.save();

    const reviewsMap = await getPublishedReviewsByListingIds([listing.id]);
    return res.status(200).json({
      success: true,
      message: 'Listing updated successfully',
      data: listing.toDict({ publishedReviews: reviewsMap.get(listing.id) || [] }),
    });
  } catch (err) {
    return next(err);
  }
});

// ==============================================================================
// Reviews & Trust Endpoints
// ==============================================================================

router.get('/listings/:listingId/reviews', async (req, res, next) => {
  try {
    const listingId = parseInt(req.params.listingId, 10);
    const listing = Number.isNaN(listingId) ? null : await Listing.findOne({ id: listingId });
    if (!listing) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Listing not found' });
    }

    const reviews = await Review.find({ listing_id: listing.id, status: { $ne: 'hidden' } }).sort({
      created_at: -1,
    });
    const usersMap = await getUsersByIds(reviews.map((r) => r.user_id));
    const serialized = reviews.map((r) => r.toDict({ user: usersMap.get(r.user_id), listing }));
    const listingDict = listing.toDict({ publishedReviews: reviews });

    return res.status(200).json({
      success: true,
      count: serialized.length,
      aspect_averages: listingDict.aspect_ratings,
      data: serialized,
    });
  } catch (err) {
    return next(err);
  }
});

function parseAspect(val) {
  if (val === undefined || val === null || val === '') return null;
  const v = parseInt(val, 10);
  return !Number.isNaN(v) && v >= 1 && v <= 5 ? v : null;
}

router.post('/listings/:listingId/reviews', optionalJwt, async (req, res, next) => {
  try {
    const listingId = parseInt(req.params.listingId, 10);
    const listing = Number.isNaN(listingId) ? null : await Listing.findOne({ id: listingId });
    if (!listing) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Listing not found' });
    }

    const body = req.body || {};
    const ratingInt = parseInt(body.rating, 10);
    if (Number.isNaN(ratingInt) || ratingInt < 1 || ratingInt > 5) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Rating must be an integer between 1 and 5',
      });
    }

    const comment = String(body.comment || '').trim();
    if (!comment) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Comment is required',
      });
    }

    const cleanlinessR = parseAspect(body.cleanliness_rating);
    const foodR = parseAspect(body.food_rating);
    const waterR = parseAspect(body.water_rating);
    const safetyR = parseAspect(body.safety_rating);
    const valueR = parseAspect(body.value_rating);

    let authorUser = req.currentUser;
    let visitVerified = false;

    if (authorUser) {
      visitVerified = Boolean(authorUser.is_verified || (body.visit_verified !== undefined ? body.visit_verified : true));
      const existingReview = await Review.findOne({ listing_id: listing.id, user_id: authorUser.id });
      if (existingReview) {
        if (body.allow_update) {
          existingReview.rating = ratingInt;
          existingReview.comment = comment;
          existingReview.cleanliness_rating = cleanlinessR || existingReview.cleanliness_rating;
          existingReview.food_rating = foodR || existingReview.food_rating;
          existingReview.water_rating = waterR || existingReview.water_rating;
          existingReview.safety_rating = safetyR || existingReview.safety_rating;
          existingReview.value_rating = valueR || existingReview.value_rating;
          existingReview.updated_at = new Date();
          await existingReview.save();
          return res.status(200).json({
            success: true,
            message: 'Your existing review was updated',
            data: existingReview.toDict({ user: authorUser, listing }),
          });
        }
        return res.status(409).json({
          success: false,
          error: 'Conflict',
          message: 'You have already reviewed this listing. Pass allow_update=true to update your review.',
        });
      }
    } else {
      authorUser = await User.findOne({ username: 'guest_student' });
      if (!authorUser) {
        const guestId = await getNextSequence('user');
        authorUser = new User({
          id: guestId,
          username: 'guest_student',
          email: 'guest@nearu.in',
          name: 'Verified Student',
          password_hash: 'placeholder',
        });
        authorUser.setPassword('nearu-guest-pass-2026');
        await authorUser.save();
      }
      visitVerified = Boolean(body.visit_verified);
    }

    const reviewId = await getNextSequence('review');
    const newReview = new Review({
      id: reviewId,
      listing_id: listing.id,
      user_id: authorUser.id,
      rating: ratingInt,
      cleanliness_rating: cleanlinessR,
      food_rating: foodR,
      water_rating: waterR,
      safety_rating: safetyR,
      value_rating: valueR,
      comment,
      visit_verified: visitVerified,
      upvotes: 1,
      status: 'published',
    });
    await newReview.save();

    if (req.currentUser) {
      await Promise.all([
        recordUserActivity({
          userId: req.currentUser.id,
          actionType: 'added_review',
          targetType: 'listing',
          targetId: listing.id,
          targetTitle: listing.name,
          summary: `Reviewed ${listing.name} (${ratingInt}★)`,
        }),
        createUserNotification({
          userId: req.currentUser.id,
          type: 'review_submitted',
          title: 'Review published',
          message: `Your ${ratingInt}★ review for "${listing.name}" is now live.`,
          targetType: 'listing',
          targetId: listing.id,
        }),
      ]);
    }

    return res.status(201).json({
      success: true,
      message: 'Review submitted successfully',
      data: newReview.toDict({ user: authorUser, listing }),
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/reviews/:reviewId', jwtRequired, async (req, res, next) => {
  try {
    const reviewId = parseInt(req.params.reviewId, 10);
    const review = Number.isNaN(reviewId) ? null : await Review.findOne({ id: reviewId });
    if (!review) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Review not found' });
    }

    if (req.currentUser.role !== 'admin' && review.user_id !== req.currentUser.id) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden',
        message: 'Not authorized to edit this review',
      });
    }

    const body = req.body || {};
    if ('rating' in body) {
      const r = parseInt(body.rating, 10);
      if (r >= 1 && r <= 5) review.rating = r;
    }
    if (body.comment && String(body.comment).trim()) {
      review.comment = String(body.comment).trim();
    }
    for (const asp of ['cleanliness_rating', 'food_rating', 'water_rating', 'safety_rating', 'value_rating']) {
      if (asp in body && body[asp] !== null && body[asp] !== undefined) {
        review[asp] = parseInt(body[asp], 10);
      }
    }
    if ('status' in body && req.currentUser.role === 'admin') {
      review.status = body.status;
    }

    review.updated_at = new Date();
    await review.save();

    const [user, listing] = await Promise.all([
      User.findOne({ id: review.user_id }),
      Listing.findOne({ id: review.listing_id }),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Review updated',
      data: review.toDict({ user, listing }),
    });
  } catch (err) {
    return next(err);
  }
});

router.delete('/reviews/:reviewId', jwtRequired, async (req, res, next) => {
  try {
    const reviewId = parseInt(req.params.reviewId, 10);
    const review = Number.isNaN(reviewId) ? null : await Review.findOne({ id: reviewId });
    if (!review) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Review not found' });
    }

    if (req.currentUser.role !== 'admin' && review.user_id !== req.currentUser.id) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden',
        message: 'Not authorized to delete this review',
      });
    }

    const listing = await Listing.findOne({ id: review.listing_id });
    await Review.deleteOne({ id: review.id });

    await recordUserActivity({
      userId: req.currentUser.id,
      actionType: 'deleted_review',
      targetType: 'listing',
      targetId: review.listing_id,
      targetTitle: listing ? listing.name : `Place #${review.listing_id}`,
      summary: `Deleted review for ${listing ? listing.name : `Place #${review.listing_id}`}`,
    });

    return res.status(200).json({
      success: true,
      message: 'Review deleted successfully',
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/reviews/:reviewId/upvote', async (req, res, next) => {
  try {
    const reviewId = parseInt(req.params.reviewId, 10);
    const review = Number.isNaN(reviewId) ? null : await Review.findOne({ id: reviewId });
    if (!review) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Review not found' });
    }

    review.upvotes = (review.upvotes || 0) + 1;
    await review.save();

    const [user, listing] = await Promise.all([
      User.findOne({ id: review.user_id }),
      Listing.findOne({ id: review.listing_id }),
    ]);

    return res.status(200).json({
      success: true,
      upvotes: review.upvotes,
      data: review.toDict({ user, listing }),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/reports', optionalJwt, async (req, res, next) => {
  try {
    const body = req.body || {};
    const targetType = String(body.target_type || 'listing').trim().toLowerCase();
    const targetId = parseInt(body.target_id, 10);
    const reason = String(body.reason || '').trim();

    if (Number.isNaN(targetId) || !reason) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'target_id and reason are required',
      });
    }

    const reportId = await getNextSequence('listing_report');
    const report = new ListingReport({
      id: reportId,
      target_type: targetType,
      target_id: targetId,
      user_id: req.currentUser ? req.currentUser.id : null,
      reason,
      details: body.details ? String(body.details).trim() || null : null,
    });
    await report.save();

    if (targetType === 'review') {
      await Review.updateOne({ id: targetId }, { $set: { status: 'flagged' } });
    } else if (targetType === 'post') {
      await ForumPost.updateOne({ id: targetId }, { $set: { is_reported: true } });
    }

    if (req.currentUser) {
      await Promise.all([
        recordUserActivity({
          userId: req.currentUser.id,
          actionType: 'reported_info',
          targetType,
          targetId,
          targetTitle: `${targetType} #${targetId}`,
          summary: `Reported inaccurate info (${targetType} #${targetId})`,
        }),
        createUserNotification({
          userId: req.currentUser.id,
          type: 'report_logged',
          title: 'Report submitted',
          message: `Thank you for flagging ${targetType} #${targetId}. Our team will review it.`,
          targetType,
          targetId,
        }),
      ]);
    }

    return res.status(201).json({
      success: true,
      message: 'Report submitted for moderation team review.',
      data: report.toDict(),
    });
  } catch (err) {
    return next(err);
  }
});

// ==============================================================================
// Favorites Endpoints
// ==============================================================================

router.get('/favorites', jwtRequired, async (req, res, next) => {
  try {
    const favs = await Favorite.find({ user_id: req.currentUser.id });
    const listingIds = favs.map((f) => f.listing_id);
    const listings = await Listing.find({ id: { $in: listingIds } });
    const reviewsMap = await getPublishedReviewsByListingIds(listingIds);
    const listingsById = new Map(
      listings.map((l) => [l.id, l.toDict({ publishedReviews: reviewsMap.get(l.id) || [] })])
    );

    return res.status(200).json({
      success: true,
      count: favs.length,
      data: favs.map((f) => f.toDict({ listingDict: listingsById.get(f.listing_id) || null })),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/favorites', jwtRequired, async (req, res, next) => {
  try {
    const body = req.body || {};
    const listingId = parseInt(body.listing_id, 10);
    if (Number.isNaN(listingId)) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'listing_id is required',
      });
    }

    const listing = await Listing.findOne({ id: listingId });
    if (!listing) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Listing not found' });
    }

    const existing = await Favorite.findOne({ user_id: req.currentUser.id, listing_id: listing.id });
    if (existing) {
      await Favorite.deleteOne({ _id: existing._id });
      await recordUserActivity({
        userId: req.currentUser.id,
        actionType: 'removed_saved_place',
        targetType: 'listing',
        targetId: listing.id,
        targetTitle: listing.name,
        summary: `Removed ${listing.name} from saved places`,
      });
      return res.status(200).json({
        success: true,
        action: 'removed',
        message: 'Removed from favorites',
      });
    }

    const favId = await getNextSequence('favorite');
    const newFav = new Favorite({
      id: favId,
      user_id: req.currentUser.id,
      listing_id: listing.id,
    });
    await newFav.save();
    await recordUserActivity({
      userId: req.currentUser.id,
      actionType: 'saved_place',
      targetType: 'listing',
      targetId: listing.id,
      targetTitle: listing.name,
      summary: `Saved ${listing.name}`,
    });

    const reviewsMap = await getPublishedReviewsByListingIds([listing.id]);
    const listingDict = listing.toDict({ publishedReviews: reviewsMap.get(listing.id) || [] });

    return res.status(201).json({
      success: true,
      action: 'added',
      message: 'Added to favorites',
      data: newFav.toDict({ listingDict }),
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
