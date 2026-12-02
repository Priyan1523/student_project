const express = require('express');
const {
  Listing,
  UserChecklist,
  UserBudget,
  getNextSequence,
} = require('../models');
const { jwtRequired, optionalJwt } = require('../middleware/auth');
const {
  DESTINATIONS,
  AREA_MAP,
  STARTER_KIT_DATA,
  CURATED_POIS,
} = require('../data/starterKitData');
const {
  makeCaseInsensitiveRegex,
  getPublishedReviewsByListingIds,
} = require('../utils/queryHelpers');

const router = express.Router();

// Simple in-memory cache for POIs (15 mins TTL)
const POI_CACHE = new Map();

// ==============================================================================
// 1. Health & Destination Info
// ==============================================================================

router.get('/health', (_req, res) => {
  return res.status(200).json({
    success: true,
    status: 'healthy',
    service: 'NearU Indore City Discovery Platform',
    version: '2.0.0',
    city: 'Indore',
    timestamp: new Date().toISOString(),
  });
});

router.get('/destinations', (_req, res) => {
  return res.status(200).json({ success: true, data: DESTINATIONS });
});

// ==============================================================================
// 6. Student Budget Planner Endpoints
// ==============================================================================

async function calculateBudgetRecommendations({
  monthlyBudget,
  rentEst,
  foodEst,
  transportEst,
  utilitiesEst,
  miscEst,
  locality,
}) {
  const totalExpenses = rentEst + foodEst + transportEst + utilitiesEst + miscEst;
  const remaining = monthlyBudget - totalExpenses;

  const stayFilter = { is_active: true, category: 'stays' };
  const messFilter = {
    is_active: true,
    category: 'food',
    subcategory: { $in: ['mess', 'tiffin'] },
  };

  if (locality && !['all', 'all indore', ''].includes(String(locality).toLowerCase())) {
    const mapped = AREA_MAP[String(locality).toLowerCase().trim()] || String(locality).trim();
    const rx = makeCaseInsensitiveRegex(mapped);
    stayFilter.area = rx;
    messFilter.area = rx;
  }

  const [allStays, allMesses] = await Promise.all([
    Listing.find(stayFilter).sort({ price: 1 }),
    Listing.find(messFilter).sort({ price: 1 }),
  ]);

  const reviewsMap = await getPublishedReviewsByListingIds([
    ...allStays.map((s) => s.id),
    ...allMesses.map((m) => m.id),
  ]);

  const stayDicts = allStays.map((s) => ({
    raw: s,
    dict: s.toDict({ publishedReviews: reviewsMap.get(s.id) || [] }),
  }));
  const messDicts = allMesses.map((m) => ({
    raw: m,
    dict: m.toDict({ publishedReviews: reviewsMap.get(m.id) || [] }),
  }));

  const stayPlusFoodCap = rentEst + foodEst;
  const affordableStays = [];
  for (const { raw: s, dict: sd } of stayDicts) {
    const foodInc =
      (s.food_charges || '').toLowerCase().includes('included') ||
      s.getAmenities().some((a) => a.toLowerCase().includes('food'));
    const effectiveCap = foodInc ? stayPlusFoodCap : rentEst;
    if (s.price <= effectiveCap) {
      sd.food_included_in_rent = foodInc;
      sd.estimated_move_in = s.price + (s.security_deposit !== null && s.security_deposit !== undefined ? s.security_deposit : s.price);
      affordableStays.push(sd);
    }
  }

  const affordableMesses = messDicts.filter(({ raw: m }) => m.price <= foodEst).map(({ dict }) => dict);

  const combos = [];
  const otherMonthly = transportEst + utilitiesEst + miscEst;
  for (const { raw: s, dict: sDict } of stayDicts) {
    const foodInc =
      (s.food_charges || '').toLowerCase().includes('included') ||
      s.getAmenities().some((a) => a.toLowerCase().includes('food'));
    const deposit = s.security_deposit !== null && s.security_deposit !== undefined ? s.security_deposit : s.price;

    if (foodInc) {
      const comboMonthly = s.price + otherMonthly;
      if (comboMonthly <= monthlyBudget) {
        combos.push({
          id: `stay-${s.id}-all-in`,
          title: `${s.name} (Food Included)`,
          area: s.area,
          stay: sDict,
          mess: null,
          monthly_stay_plus_food: s.price,
          estimated_total_monthly: comboMonthly,
          monthly_savings: monthlyBudget - comboMonthly,
          initial_move_in_cost: s.price + deposit,
        });
      }
    } else {
      for (const { raw: m, dict: mDict } of messDicts) {
        const comboMonthly = s.price + m.price + otherMonthly;
        if (comboMonthly <= monthlyBudget) {
          combos.push({
            id: `stay-${s.id}-mess-${m.id}`,
            title: `${s.name} + ${m.name}`,
            area: s.area,
            stay: sDict,
            mess: mDict,
            monthly_stay_plus_food: s.price + m.price,
            estimated_total_monthly: comboMonthly,
            monthly_savings: monthlyBudget - comboMonthly,
            initial_move_in_cost: s.price + deposit + m.price,
          });
        }
      }
    }
  }

  combos.sort((a, b) => a.estimated_total_monthly - b.estimated_total_monthly);

  return {
    success: true,
    summary: {
      monthly_budget: monthlyBudget,
      rent_estimate: rentEst,
      food_estimate: foodEst,
      transport_estimate: transportEst,
      utilities_estimate: utilitiesEst,
      misc_estimate: miscEst,
      total_expenses: totalExpenses,
      remaining_balance: remaining,
      status: remaining >= 0 ? 'surplus' : 'shortfall',
      estimated_initial_move_in: rentEst * 2 + 1500,
    },
    affordable_stays: affordableStays.slice(0, 6),
    affordable_messes: affordableMesses.slice(0, 6),
    recommended_combos: combos.slice(0, 4),
  };
}

router.get('/budget', optionalJwt, async (req, res, next) => {
  try {
    if (req.currentUser) {
      const b = await UserBudget.findOne({ user_id: req.currentUser.id });
      if (b) {
        return res.status(200).json({ success: true, data: b.toDict() });
      }
    }
    return res.status(200).json({
      success: true,
      data: {
        monthly_budget: 10000.0,
        rent_estimate: 5500.0,
        food_estimate: 2500.0,
        transport_estimate: 600.0,
        utilities_estimate: 500.0,
        misc_estimate: 900.0,
        total_expenses: 10000.0,
        remaining_balance: 0.0,
        preferred_locality: 'Khandwa Road',
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/budget', optionalJwt, async (req, res, next) => {
  try {
    const body = req.body || {};
    const monthlyBudget = Number(body.monthly_budget ?? 10000);
    const rentEst = Number(body.rent_estimate ?? 5500);
    const foodEst = Number(body.food_estimate ?? 2500);
    const transportEst = Number(body.transport_estimate ?? 600);
    const utilitiesEst = Number(body.utilities_estimate ?? 500);
    const miscEst = Number(body.misc_estimate ?? 900);
    const locality = body.preferred_locality || 'All';

    if (req.currentUser) {
      let b = await UserBudget.findOne({ user_id: req.currentUser.id });
      if (!b) {
        const bId = await getNextSequence('user_budget');
        b = new UserBudget({ id: bId, user_id: req.currentUser.id });
      }
      b.monthly_budget = monthlyBudget;
      b.rent_estimate = rentEst;
      b.food_estimate = foodEst;
      b.transport_estimate = transportEst;
      b.utilities_estimate = utilitiesEst;
      b.misc_estimate = miscEst;
      b.preferred_locality = locality;
      b.updated_at = new Date();
      await b.save();
    }

    const payload = await calculateBudgetRecommendations({
      monthlyBudget,
      rentEst,
      foodEst,
      transportEst,
      utilitiesEst,
      miscEst,
      locality,
    });
    return res.status(200).json(payload);
  } catch (err) {
    return next(err);
  }
});

router.post('/budget/recommendations', async (req, res, next) => {
  try {
    const body = req.body || {};
    const payload = await calculateBudgetRecommendations({
      monthlyBudget: Number(body.monthly_budget ?? 10000),
      rentEst: Number(body.rent_estimate ?? 5500),
      foodEst: Number(body.food_estimate ?? 2500),
      transportEst: Number(body.transport_estimate ?? 600),
      utilitiesEst: Number(body.utilities_estimate ?? 500),
      miscEst: Number(body.misc_estimate ?? 900),
      locality: body.preferred_locality || 'All',
    });
    return res.status(200).json(payload);
  } catch (err) {
    return next(err);
  }
});

// ==============================================================================
// 7. New-in-Indore Starter Kit Endpoints
// ==============================================================================

router.get('/starter-kit', optionalJwt, async (req, res, next) => {
  try {
    let completed = [];
    let selectedLocality = req.query.locality || 'iet-davv';
    if (req.currentUser) {
      const uc = await UserChecklist.findOne({ user_id: req.currentUser.id });
      if (uc) {
        completed = Array.isArray(uc.completed_items) ? uc.completed_items : [];
        if (!req.query.locality && uc.selected_locality) {
          selectedLocality = uc.selected_locality;
        }
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        ...STARTER_KIT_DATA,
        completed_items: completed,
        selected_locality: selectedLocality,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/starter-kit/checklist', jwtRequired, async (req, res, next) => {
  try {
    const body = req.body || {};
    const completedItems = Array.isArray(body.completed_items) ? body.completed_items : [];
    const selectedLocality = body.selected_locality || 'iet-davv';

    let uc = await UserChecklist.findOne({ user_id: req.currentUser.id });
    if (!uc) {
      const ucId = await getNextSequence('user_checklist');
      uc = new UserChecklist({ id: ucId, user_id: req.currentUser.id });
    }
    uc.completed_items = completedItems;
    uc.selected_locality = selectedLocality;
    uc.updated_at = new Date();
    await uc.save();

    return res.status(200).json({
      success: true,
      message: 'Checklist progress saved',
      data: uc.toDict(),
    });
  } catch (err) {
    return next(err);
  }
});

// ==============================================================================
// 11. Ask NearU — Grounded AI Local Assistant
// ==============================================================================

function containsAny(str, words) {
  return words.some((w) => str.includes(w));
}

router.post('/assistant/ask', async (req, res, next) => {
  try {
    const body = req.body || {};
    const queryText = String(body.query || '').trim();
    if (!queryText) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Query is required',
      });
    }

    const qLower = queryText.toLowerCase();

    // 1. Parse Category Intent
    let detectedCategory = null;
    let detectedSubcategory = null;
    if (containsAny(qLower, ['mess', 'tiffin', 'thali', 'khana', 'food', 'lunch', 'dinner', 'dabba'])) {
      detectedCategory = 'food';
      if (qLower.includes('tiffin') || qLower.includes('dabba')) {
        detectedSubcategory = 'tiffin';
      } else if (qLower.includes('mess') || qLower.includes('thali')) {
        detectedSubcategory = 'mess';
      }
    } else if (containsAny(qLower, ['cafe', 'chai', 'coffee', 'study zone'])) {
      detectedCategory = 'food';
      detectedSubcategory = 'cafe';
    } else if (containsAny(qLower, ['pharmacy', 'medical', 'chemist', 'medicine', 'dawai', 'hospital', '24/7', 'emergency'])) {
      detectedCategory = 'essentials';
    } else if (containsAny(qLower, ['pg', 'hostel', 'room', 'flat', 'stay', 'kamra', 'residence', 'living'])) {
      detectedCategory = 'stays';
    }

    // 2. Parse Locality Intent
    let detectedArea = null;
    if (containsAny(qLower, ['davv', 'iet', 'khandwa', 'it park'])) {
      detectedArea = 'Khandwa Road';
    } else if (containsAny(qLower, ['bhawarkua', 'bhanwarkuan', 'indrapuri', 'rajiv gandhi'])) {
      detectedArea = 'Bhawarkua';
    } else if (containsAny(qLower, ['vijay nagar', 'vijaynagar', 'scheme 54', 'scheme 78', 'c21'])) {
      detectedArea = 'Vijay Nagar';
    } else if (containsAny(qLower, ['rau', 'medicaps', 'iim', 'pigdambar'])) {
      detectedArea = 'Rau';
    } else if (containsAny(qLower, ['sgsits', 'vallabh', 'lantern', 'regal', 'station'])) {
      detectedArea = 'Vallabh Nagar';
    }

    // 3. Parse Budget Intent
    let maxPrice = null;
    const kMatch = qLower.match(/(\d+(?:\.\d+)?)\s*k\b/);
    const numMatch = qLower.match(/\b([1-9]\d{2,4})\b/);
    if (kMatch) {
      maxPrice = parseFloat(kMatch[1]) * 1000.0;
    } else if (numMatch) {
      const val = parseFloat(numMatch[1]);
      if (val >= 50 && val <= 25000 && val !== 24) {
        maxPrice = val;
      }
    } else if (containsAny(qLower, ['sasta', 'budget', 'cheap', 'affordable'])) {
      maxPrice = detectedCategory !== 'food' ? 6000.0 : 2500.0;
    }

    // 4. Parse Amenity / Dietary Preferences
    const wantsJain = qLower.includes('jain');
    const wantsVeg = qLower.includes('veg') || wantsJain;
    const wantsAc = /\bac\b/.test(qLower) || qLower.includes('air condition');
    const wantsWifi = qLower.includes('wifi') || qLower.includes('wi-fi') || qLower.includes('internet');
    const wantsFoodInc = (qLower.includes('food') || qLower.includes('khana') || qLower.includes('meal')) && detectedCategory === 'stays';
    const wantsTrial = qLower.includes('trial') || qLower.includes('demo');

    // 5. Query Database
    const dbFilter = { is_active: true };
    if (detectedCategory) dbFilter.category = detectedCategory;
    if (detectedSubcategory) dbFilter.subcategory = detectedSubcategory;
    if (detectedArea) dbFilter.area = makeCaseInsensitiveRegex(detectedArea);
    if (maxPrice !== null) dbFilter.price = { $lte: maxPrice };

    let candidates = await Listing.find(dbFilter).sort({ price: 1 });
    let relaxedNote = null;

    if (candidates.length === 0 && detectedCategory) {
      candidates = await Listing.find({ is_active: true, category: detectedCategory }).sort({ price: 1 });
      relaxedNote = 'No exact match fit every single constraint, so here are the closest verified options in our Indore database:';
    } else if (candidates.length === 0) {
      candidates = await Listing.find({ is_active: true }).sort({ id: 1 }).limit(4);
      relaxedNote = 'Here are top verified student spots across Indore from our database:';
    }

    const reviewsMap = await getPublishedReviewsByListingIds(candidates.map((c) => c.id));
    const matchedResults = candidates.map((item) => {
      const d = item.toDict({ publishedReviews: reviewsMap.get(item.id) || [] });
      const reasons = [];
      const dietaryAndAmenities = [...item.getDietaryOptions(), ...item.getAmenities()].map((x) => x.toLowerCase());

      if (detectedArea && (item.area || '').toLowerCase().includes(detectedArea.toLowerCase())) {
        reasons.push(`Located in ${item.area}`);
      }
      if (maxPrice !== null && item.price <= maxPrice) {
        reasons.push(
          `Within ₹${Math.trunc(maxPrice).toLocaleString('en-US')} budget (₹${Math.trunc(item.price).toLocaleString('en-US')}/${item.price_period})`
        );
      }
      if (wantsJain && dietaryAndAmenities.some((x) => x.includes('jain'))) {
        reasons.push('Jain food option verified');
      } else if (wantsVeg && dietaryAndAmenities.some((x) => x.includes('veg'))) {
        reasons.push('Pure Veg verified');
      }
      if (wantsAc && item.getAmenities().some((x) => x.toLowerCase().includes('ac') || x.toLowerCase().includes('air condition'))) {
        reasons.push('AC room available');
      }
      if (wantsWifi && item.getAmenities().some((x) => x.toLowerCase().includes('wi-fi') || x.toLowerCase().includes('wifi'))) {
        reasons.push('High-speed Wi-Fi included');
      }
      if (wantsFoodInc && ((item.food_charges || '').toLowerCase().includes('included') || item.getAmenities().some((x) => x.toLowerCase().includes('food')))) {
        reasons.push('Meals included in rent');
      }
      if (wantsTrial && item.trial_meal_available) {
        reasons.push(`Trial meal available (₹${Math.trunc(item.trial_meal_price || 70)})`);
      }
      if (['physically_verified', 'provider_verified', 'verified'].includes(item.verification_status)) {
        reasons.push(item.getVerificationLabel());
      }
      if (reasons.length === 0) {
        reasons.push(`Verified ${item.subcategory || item.category} in ${item.area}`);
      }
      d.match_reasons = reasons;
      return d;
    });

    const topMatches = matchedResults.slice(0, 4);
    let answerText;
    if (topMatches.length > 0) {
      const first = topMatches[0];
      const priceLabel =
        first.price === 0
          ? 'Walk-in / 24x7'
          : `₹${Math.trunc(first.price).toLocaleString('en-US')}/${first.price_period}`;
      const intro =
        relaxedNote ||
        `I searched the live NearU Indore database and found ${topMatches.length} verified match${topMatches.length > 1 ? 'es' : ''}.`;
      const highlight = `Top match: **${first.name}** in ${first.area} (${priceLabel}, ${first.verification_label}). Why it fits: ${first.match_reasons.slice(0, 3).join(', ')}.`;
      answerText = `${intro} ${highlight}`;
    } else {
      answerText = "I checked the NearU Indore database, and we don't have a verified listing matching those exact criteria yet.";
    }

    const followUps = [];
    if (!detectedArea) {
      followUps.push('Which Indore hub are you targeting (IET-DAVV, Bhawarkua, Vijay Nagar, Rau, or SGSITS)?');
    }
    if (maxPrice === null && ['stays', 'food', null].includes(detectedCategory)) {
      followUps.push('What is your monthly budget ceiling?');
    }

    return res.status(200).json({
      success: true,
      query: queryText,
      parsed_filters: {
        category: detectedCategory,
        subcategory: detectedSubcategory,
        area: detectedArea,
        max_price: maxPrice,
        dietary_veg_or_jain: wantsVeg,
      },
      answer: answerText,
      follow_up_questions: followUps,
      matches: topMatches,
    });
  } catch (err) {
    return next(err);
  }
});

// ==============================================================================
// 12. Cached Map POIs Endpoint
// ==============================================================================

router.get('/map/pois', (req, res) => {
  const lat = Number(req.query.lat || 22.6806);
  const lng = Number(req.query.lng || 75.8778);
  const poiType = String(req.query.type || 'all').toLowerCase();

  const cacheKey = `${lat.toFixed(3)}_${lng.toFixed(3)}_${poiType}`;
  const now = Date.now();
  if (POI_CACHE.has(cacheKey)) {
    const { cachedAt, data } = POI_CACHE.get(cacheKey);
    if (now - cachedAt < 900 * 1000) {
      return res.status(200).json({ success: true, source: 'cache', data });
    }
  }

  let pois = CURATED_POIS;
  if (poiType !== 'all') {
    pois = CURATED_POIS.filter((p) => p.category === poiType);
  }

  POI_CACHE.set(cacheKey, { cachedAt: now, data: pois });
  return res.status(200).json({
    success: true,
    source: 'verified_indore_pois',
    data: pois,
  });
});

module.exports = router;
