const mongoose = require('mongoose');

const listingSchema = new mongoose.Schema(
  {
    id: { type: Number, unique: true, required: true, index: true },
    name: { type: String, required: true, index: true },
    category: { type: String, required: true, index: true },
    subcategory: { type: String, default: null },
    description: { type: String, default: null },
    address: { type: String, required: true },
    area: { type: String, required: true, index: true },
    city: { type: String, default: 'Indore', required: true, index: true },
    latitude: { type: Number, default: null, index: true },
    longitude: { type: Number, default: null, index: true },
    price: { type: Number, required: true, index: true },
    price_period: { type: String, default: 'month', required: true },
    phone: { type: String, default: null },
    whatsapp: { type: String, default: null },
    photos: { type: [String], default: [] },
    amenities: { type: [String], default: [] },
    available_units: { type: Number, default: null },
    verification_status: { type: String, default: 'unverified', required: true, index: true },
    is_active: { type: Boolean, default: true, required: true, index: true },
    created_at: { type: Date, default: () => new Date(), required: true },
    updated_at: { type: Date, default: () => new Date(), required: true },

    // Cost transparency & stay rules
    security_deposit: { type: Number, default: null },
    electricity_charges: { type: String, default: null },
    food_charges: { type: String, default: null },
    other_charges: { type: String, default: null },
    curfew_time: { type: String, default: null },
    rules: { type: [String], default: [] },
    sharing_type: { type: String, default: null },

    // Mess & Tiffin specific fields
    weekly_price: { type: Number, default: null },
    per_meal_price: { type: Number, default: null },
    dietary_options: { type: [String], default: [] },
    meal_timings: { type: String, default: null },
    trial_meal_available: { type: Boolean, default: false },
    trial_meal_price: { type: Number, default: null },
    menu_summary: { type: String, default: null },

    // Verification timestamps
    availability_confirmed_at: { type: Date, default: null },
    price_updated_at: { type: Date, default: null },

    // Hidden Gems Discovery fields
    is_hidden_gem: { type: Boolean, default: false, index: true },
    gem_category: { type: String, default: null, index: true },
    budget_note: { type: String, default: null },
    suggested_by_user_id: { type: Number, default: null },
    recommendation_count: { type: Number, default: 0 },
    recommended_by: { type: [Number], default: [] },

    owner_id: { type: Number, default: null, index: true },
  },
  { collection: 'listings' }
);

function parseStringArray(val) {
  if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed.map((v) => String(v).trim()).filter(Boolean);
    } catch {
      // ignore JSON parse error and split on commas
    }
    return trimmed.split(',').map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

listingSchema.methods.getPhotos = function getPhotos() {
  return parseStringArray(this.photos);
};

listingSchema.methods.setPhotos = function setPhotos(list) {
  this.photos = Array.isArray(list) ? list : typeof list === 'string' && list ? [list] : [];
};

listingSchema.methods.getAmenities = function getAmenities() {
  return parseStringArray(this.amenities);
};

listingSchema.methods.setAmenities = function setAmenities(list) {
  this.amenities = parseStringArray(list);
};

listingSchema.methods.getDietaryOptions = function getDietaryOptions() {
  return parseStringArray(this.dietary_options);
};

listingSchema.methods.setDietaryOptions = function setDietaryOptions(list) {
  this.dietary_options = parseStringArray(list);
};

listingSchema.methods.getRules = function getRules() {
  return parseStringArray(this.rules);
};

listingSchema.methods.setRules = function setRules(list) {
  this.rules = parseStringArray(list);
};

listingSchema.methods.calculateDistanceKm = function calculateDistanceKm(targetLat, targetLng) {
  if (
    this.latitude === null || this.latitude === undefined ||
    this.longitude === null || this.longitude === undefined ||
    targetLat === null || targetLat === undefined ||
    targetLng === null || targetLng === undefined
  ) {
    return null;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const r = 6371.0;
  const lat1 = toRad(targetLat);
  const lon1 = toRad(targetLng);
  const lat2 = toRad(this.latitude);
  const lon2 = toRad(this.longitude);

  const dlat = lat2 - lat1;
  const dlon = lon2 - lon1;
  const a = Math.sin(dlat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dlon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(r * c * 100) / 100;
};

listingSchema.methods.getVerificationLabel = function getVerificationLabel() {
  const mapping = {
    physically_verified: 'Physically Verified by NearU',
    provider_verified: 'Provider Identity Verified',
    contact_verified: 'Phone & WhatsApp Verified',
    verified: 'NearU Verified',
    pending: 'Pending Verification',
    unverified: 'Community Listed (Unverified)',
  };
  return mapping[this.verification_status] || 'Community Listed';
};

function computeReviewStats(publishedReviews) {
  if (!publishedReviews || publishedReviews.length === 0) {
    return { avgRating: null, reviewCount: 0, aspectRatings: null };
  }
  const sum = publishedReviews.reduce((acc, r) => acc + (r.rating || 0), 0);
  const avgRating = Math.round((sum / publishedReviews.length) * 10) / 10;

  const aspects = ['cleanliness_rating', 'food_rating', 'water_rating', 'safety_rating', 'value_rating'];
  const aspectRatings = {};
  for (const asp of aspects) {
    const vals = publishedReviews.map((r) => r[asp]).filter((v) => v !== null && v !== undefined);
    const key = asp.replace('_rating', '');
    aspectRatings[key] = vals.length > 0 ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null;
  }

  return { avgRating, reviewCount: publishedReviews.length, aspectRatings };
}

listingSchema.methods.toDict = function toDict({ targetLat = null, targetLng = null, publishedReviews = [], crowdSummary = null } = {}) {
  const { avgRating, reviewCount, aspectRatings } = computeReviewStats(publishedReviews);
  const distKm = targetLat && targetLng ? this.calculateDistanceKm(targetLat, targetLng) : null;

  let distStr;
  if (distKm !== null) {
    distStr = distKm < 1.0 ? `${Math.trunc(distKm * 1000)}m away` : `${distKm}km away`;
  } else {
    distStr = `Near ${this.area}`;
  }

  const photosList = this.getPhotos();
  const amenitiesList = this.getAmenities();
  const verifiedBool = ['verified', 'contact_verified', 'provider_verified', 'physically_verified'].includes(
    this.verification_status
  );

  let statusText;
  if (this.available_units === null || this.available_units === undefined) {
    statusText = 'Contact to confirm';
  } else if (this.available_units === 0) {
    statusText = 'Full / 0 left';
  } else {
    statusText = `${this.available_units} beds/slots left`;
  }

  return {
    id: this.id,
    name: this.name,
    category: this.category,
    subcategory: this.subcategory,
    type: (this.subcategory || this.category).toUpperCase(),
    description: this.description,
    address: this.address,
    locationText: this.address,
    area: this.area,
    city: this.city,
    latitude: this.latitude,
    longitude: this.longitude,
    price: this.price,
    price_period: this.price_period,
    priceUnit: this.price_period ? `/${this.price_period}` : '/month',
    security_deposit: this.security_deposit,
    electricity_charges: this.electricity_charges,
    food_charges: this.food_charges,
    other_charges: this.other_charges,
    curfew_time: this.curfew_time,
    rules: this.getRules(),
    sharing_type: this.sharing_type,
    sharingType: this.sharing_type || 'Single / Double Sharing',
    weekly_price: this.weekly_price,
    per_meal_price: this.per_meal_price,
    dietary_options: this.getDietaryOptions(),
    meal_timings: this.meal_timings,
    trial_meal_available: Boolean(this.trial_meal_available),
    trial_meal_price: this.trial_meal_price,
    menu_summary: this.menu_summary,
    phone: this.phone,
    whatsapp: this.whatsapp,
    photos: photosList,
    images:
      photosList.length > 0
        ? photosList
        : ['https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80'],
    amenities: amenitiesList,
    available_units: this.available_units,
    statusText,
    verification_status: this.verification_status,
    verification_label: this.getVerificationLabel(),
    is_verified: verifiedBool,
    verified: verifiedBool,
    availability_confirmed_at: this.availability_confirmed_at ? this.availability_confirmed_at.toISOString() : null,
    price_updated_at: this.price_updated_at ? this.price_updated_at.toISOString() : null,
    is_active: Boolean(this.is_active),
    created_at: this.created_at ? this.created_at.toISOString() : null,
    updated_at: this.updated_at ? this.updated_at.toISOString() : null,
    rating: avgRating,
    review_count: reviewCount,
    reviewsCount: reviewCount,
    aspect_ratings: aspectRatings,
    distance_km: distKm,
    distance_text: distStr,
    distance: distStr,
    is_hidden_gem: Boolean(this.is_hidden_gem),
    gem_category: this.gem_category || null,
    budget_note: this.budget_note || null,
    recommendation_count: this.recommendation_count || 0,
    crowd_summary: crowdSummary || null,
    owner_id: this.owner_id,
  };
};

module.exports = mongoose.model('Listing', listingSchema);
