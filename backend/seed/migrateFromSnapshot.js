const fs = require('fs');
const path = require('path');
const { connectDB } = require('../config/db');
const {
  syncSequence,
  User,
  Listing,
  Review,
  Favorite,
  RoommateProfile,
  RoommateRequest,
  Enquiry,
  ListingReport,
  UserChecklist,
  UserBudget,
  ForumPost,
  ForumComment,
} = require('../models');

function parseUtcDate(val) {
  if (!val) return null;
  if (val instanceof Date) return val;
  const s = String(val).trim();
  if (!s) return null;
  // SQLite stores naive UTC timestamps like "2026-10-10 03:21:59.809554"
  const iso = s.includes('T') ? s : s.replace(' ', 'T');
  const withZ = iso.endsWith('Z') || iso.includes('+') ? iso : `${iso}Z`;
  const d = new Date(withZ);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

function parseJsonArray(val) {
  if (Array.isArray(val)) return val;
  if (!val || typeof val !== 'string') return [];
  try {
    const parsed = JSON.parse(val);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return val.split(',').map((x) => x.trim()).filter(Boolean);
  }
}

async function migrateSnapshot() {
  const snapshotPath = path.join(__dirname, 'sqlite_snapshot.json');
  if (!fs.existsSync(snapshotPath)) {
    throw new Error(`Snapshot file not found at ${snapshotPath}`);
  }

  const snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
  await connectDB();

  let maxId = 0;

  // 1. Users
  for (const row of snapshot.user || []) {
    maxId = Math.max(maxId, row.id);
    await User.updateOne(
      { id: row.id },
      {
        $setOnInsert: {
          id: row.id,
          username: row.username,
          email: String(row.email || '').toLowerCase(),
          name: row.name,
          password_hash: row.password_hash,
          role: row.role || 'student',
          user_type: row.user_type || 'student',
          is_verified: Boolean(row.is_verified),
          otp_code: row.otp_code || null,
          otp_expires_at: parseUtcDate(row.otp_expires_at),
          created_at: parseUtcDate(row.created_at) || new Date(),
          full_name: row.full_name || null,
          course: row.course || null,
          location: row.location || null,
          food_habit: row.food_habit || null,
          smoking_preference: row.smoking_preference || null,
          study_habit: row.study_habit || null,
          bio: row.bio || null,
        },
      },
      { upsert: true }
    );
  }
  await syncSequence('user', maxId);

  // 2. Listings
  maxId = 0;
  for (const row of snapshot.listing || []) {
    maxId = Math.max(maxId, row.id);
    await Listing.updateOne(
      { id: row.id },
      {
        $setOnInsert: {
          id: row.id,
          name: row.name,
          category: row.category,
          subcategory: row.subcategory || null,
          description: row.description || null,
          address: row.address,
          area: row.area,
          city: row.city || 'Indore',
          latitude: row.latitude ?? null,
          longitude: row.longitude ?? null,
          price: row.price,
          price_period: row.price_period || 'month',
          phone: row.phone || null,
          whatsapp: row.whatsapp || null,
          photos: parseJsonArray(row.photos),
          amenities: parseJsonArray(row.amenities),
          available_units: row.available_units ?? null,
          verification_status: row.verification_status || 'unverified',
          is_active: row.is_active !== undefined ? Boolean(row.is_active) : true,
          created_at: parseUtcDate(row.created_at) || new Date(),
          updated_at: parseUtcDate(row.updated_at) || new Date(),
          security_deposit: row.security_deposit ?? null,
          electricity_charges: row.electricity_charges || null,
          food_charges: row.food_charges || null,
          other_charges: row.other_charges || null,
          curfew_time: row.curfew_time || null,
          rules: parseJsonArray(row.rules),
          sharing_type: row.sharing_type || null,
          weekly_price: row.weekly_price ?? null,
          per_meal_price: row.per_meal_price ?? null,
          dietary_options: parseJsonArray(row.dietary_options),
          meal_timings: row.meal_timings || null,
          trial_meal_available: Boolean(row.trial_meal_available),
          trial_meal_price: row.trial_meal_price ?? null,
          menu_summary: row.menu_summary || null,
          availability_confirmed_at: parseUtcDate(row.availability_confirmed_at),
          price_updated_at: parseUtcDate(row.price_updated_at),
          owner_id: row.owner_id ?? null,
        },
      },
      { upsert: true }
    );
  }
  await syncSequence('listing', maxId);

  // 3. Reviews
  maxId = 0;
  for (const row of snapshot.review || []) {
    maxId = Math.max(maxId, row.id);
    await Review.updateOne(
      { id: row.id },
      {
        $setOnInsert: {
          id: row.id,
          listing_id: row.listing_id,
          user_id: row.user_id,
          rating: row.rating,
          comment: row.comment,
          visit_verified: Boolean(row.visit_verified),
          upvotes: row.upvotes || 0,
          cleanliness_rating: row.cleanliness_rating ?? null,
          food_rating: row.food_rating ?? null,
          water_rating: row.water_rating ?? null,
          safety_rating: row.safety_rating ?? null,
          value_rating: row.value_rating ?? null,
          status: row.status || 'published',
          created_at: parseUtcDate(row.created_at) || new Date(),
          updated_at: parseUtcDate(row.updated_at) || new Date(),
        },
      },
      { upsert: true }
    );
  }
  await syncSequence('review', maxId);

  // 4. Favorites
  maxId = 0;
  for (const row of snapshot.favorite || []) {
    maxId = Math.max(maxId, row.id);
    await Favorite.updateOne(
      { id: row.id },
      {
        $setOnInsert: {
          id: row.id,
          user_id: row.user_id,
          listing_id: row.listing_id,
          created_at: parseUtcDate(row.created_at) || new Date(),
        },
      },
      { upsert: true }
    );
  }
  await syncSequence('favorite', maxId);

  // 5. Roommate Profiles
  maxId = 0;
  for (const row of snapshot.roommate_profile || []) {
    maxId = Math.max(maxId, row.id);
    await RoommateProfile.updateOne(
      { id: row.id },
      {
        $setOnInsert: {
          id: row.id,
          user_id: row.user_id,
          preferred_locality: row.preferred_locality,
          budget_min: row.budget_min,
          budget_max: row.budget_max,
          move_in_date: row.move_in_date || null,
          accommodation_type: row.accommodation_type || 'PG / Shared Flat',
          sleep_schedule: row.sleep_schedule || 'Flexible',
          cleanliness: row.cleanliness || 'Neat & Organized',
          food_preference: row.food_preference || 'Pure Veg',
          smoking_drinking: row.smoking_drinking || 'Strictly No',
          study_habit: row.study_habit || 'Late Night Study',
          gender_preference: row.gender_preference || 'Same Gender',
          college_or_company: row.college_or_company || null,
          bio: row.bio || null,
          is_active: row.is_active !== undefined ? Boolean(row.is_active) : true,
          created_at: parseUtcDate(row.created_at) || new Date(),
          updated_at: parseUtcDate(row.updated_at) || new Date(),
        },
      },
      { upsert: true }
    );
  }
  await syncSequence('roommate_profile', maxId);

  // 6. Roommate Requests
  maxId = 0;
  for (const row of snapshot.roommate_request || []) {
    maxId = Math.max(maxId, row.id);
    await RoommateRequest.updateOne(
      { id: row.id },
      {
        $setOnInsert: {
          id: row.id,
          sender_id: row.sender_id,
          profile_id: row.profile_id,
          receiver_id: row.receiver_id,
          message: row.message,
          contact_note: row.contact_note || null,
          status: row.status || 'pending',
          created_at: parseUtcDate(row.created_at) || new Date(),
        },
      },
      { upsert: true }
    );
  }
  await syncSequence('roommate_request', maxId);

  // 7. Enquiries
  maxId = 0;
  for (const row of snapshot.enquiry || []) {
    maxId = Math.max(maxId, row.id);
    await Enquiry.updateOne(
      { id: row.id },
      {
        $setOnInsert: {
          id: row.id,
          listing_id: row.listing_id,
          user_id: row.user_id ?? null,
          name: row.name,
          phone: row.phone,
          enquiry_type: row.enquiry_type || 'stay_visit',
          preferred_date: row.preferred_date || null,
          message: row.message || null,
          status: row.status || 'new',
          created_at: parseUtcDate(row.created_at) || new Date(),
        },
      },
      { upsert: true }
    );
  }
  await syncSequence('enquiry', maxId);

  // 8. Listing Reports
  maxId = 0;
  for (const row of snapshot.listing_report || []) {
    maxId = Math.max(maxId, row.id);
    await ListingReport.updateOne(
      { id: row.id },
      {
        $setOnInsert: {
          id: row.id,
          target_type: row.target_type,
          target_id: row.target_id,
          user_id: row.user_id ?? null,
          reason: row.reason,
          details: row.details || null,
          status: row.status || 'open',
          created_at: parseUtcDate(row.created_at) || new Date(),
        },
      },
      { upsert: true }
    );
  }
  await syncSequence('listing_report', maxId);

  // 9. User Checklists
  maxId = 0;
  for (const row of snapshot.user_checklist || []) {
    maxId = Math.max(maxId, row.id);
    await UserChecklist.updateOne(
      { user_id: row.user_id },
      {
        $setOnInsert: {
          id: row.id,
          user_id: row.user_id,
          completed_items: parseJsonArray(row.completed_items),
          selected_locality: row.selected_locality || 'iet-davv',
          updated_at: parseUtcDate(row.updated_at) || new Date(),
        },
      },
      { upsert: true }
    );
  }
  await syncSequence('user_checklist', maxId);

  // 10. User Budgets
  maxId = 0;
  for (const row of snapshot.user_budget || []) {
    maxId = Math.max(maxId, row.id);
    await UserBudget.updateOne(
      { user_id: row.user_id },
      {
        $setOnInsert: {
          id: row.id,
          user_id: row.user_id,
          monthly_budget: row.monthly_budget ?? 10000,
          rent_estimate: row.rent_estimate ?? 5500,
          food_estimate: row.food_estimate ?? 2500,
          transport_estimate: row.transport_estimate ?? 600,
          utilities_estimate: row.utilities_estimate ?? 500,
          misc_estimate: row.misc_estimate ?? 900,
          preferred_locality: row.preferred_locality || 'Khandwa Road',
          updated_at: parseUtcDate(row.updated_at) || new Date(),
        },
      },
      { upsert: true }
    );
  }
  await syncSequence('user_budget', maxId);

  // 11. Forum Posts
  maxId = 0;
  for (const row of snapshot.forum_post || []) {
    maxId = Math.max(maxId, row.id);
    await ForumPost.updateOne(
      { id: row.id },
      {
        $setOnInsert: {
          id: row.id,
          user_id: row.user_id,
          category: row.category || 'Discussion',
          locality_tag: row.locality_tag || 'All Indore',
          title: row.title,
          content: row.content,
          status: row.status || 'Open',
          upvotes: row.upvotes || 0,
          is_reported: Boolean(row.is_reported),
          created_at: parseUtcDate(row.created_at) || new Date(),
        },
      },
      { upsert: true }
    );
  }
  await syncSequence('forum_post', maxId);

  // 12. Forum Comments
  maxId = 0;
  for (const row of snapshot.forum_comment || []) {
    maxId = Math.max(maxId, row.id);
    await ForumComment.updateOne(
      { id: row.id },
      {
        $setOnInsert: {
          id: row.id,
          post_id: row.post_id,
          user_id: row.user_id,
          content: row.content,
          upvotes: row.upvotes || 0,
          is_reported: Boolean(row.is_reported),
          created_at: parseUtcDate(row.created_at) || new Date(),
        },
      },
      { upsert: true }
    );
  }
  await syncSequence('forum_comment', maxId);

  console.log('SQLite -> MongoDB migration completed successfully!');
}

if (require.main === module) {
  migrateSnapshot()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Migration error:', err);
      process.exit(1);
    });
}

module.exports = { migrateSnapshot };
