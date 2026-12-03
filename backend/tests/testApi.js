process.env.NODE_ENV = 'testing';
process.env.TESTING = 'true';

const assert = require('assert');
const http = require('http');
const { connectDB } = require('../config/db');
const { createApp } = require('../server');
const {
  User, Review, Favorite, ForumComment, UserChecklist, UserBudget,
  Listing, Notice, TrustedContact, SafetySession, SafetyReport, CrowdReport, ListingReport,
  UserCollection, UserActivity, Notification
} = require('../models');

async function jsonRequest(baseUrl, path, { method = 'GET', body = null, headers = {} } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function runTests() {
  await connectDB();
  const app = createApp();

  const server = await new Promise((resolve) => {
    const srv = http.createServer(app);
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });

  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  try {
    console.log('--- 1. Testing GET /api/v1/health ---');
    let r = await jsonRequest(baseUrl, '/health');
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.data.status, 'healthy');
    console.log('Health response:', r.data.status);

    console.log('\n--- 2. Testing GET /api/v1/destinations ---');
    r = await jsonRequest(baseUrl, '/destinations');
    assert.strictEqual(r.status, 200);
    assert(r.data.data.length === 5);
    console.log('Destinations count:', r.data.data.length);

    console.log('\n--- 3. Testing GET /api/v1/listings ---');
    r = await jsonRequest(baseUrl, '/listings');
    assert.strictEqual(r.status, 200);
    assert(r.data.count >= 6, `Expected >= 6 listings, got ${r.data.count}`);
    console.log('Listings count:', r.data.count);

    console.log("\n--- 4. Testing Category & Dietary Filtering: 'food' + 'Jain' ---");
    r = await jsonRequest(baseUrl, '/listings?category=food&dietary=Jain');
    assert.strictEqual(r.status, 200);
    const foodData = r.data.data;
    assert(foodData.length >= 1);
    console.log('Jain food listings found:', foodData.map((f) => f.name));

    console.log('\n--- 5. Testing POST /api/v1/listings/compare ---');
    const staysRes = await jsonRequest(baseUrl, '/listings?category=stays');
    const stayIds = staysRes.data.data.slice(0, 3).map((s) => s.id);
    r = await jsonRequest(baseUrl, '/listings/compare', {
      method: 'POST',
      body: { listing_ids: stayIds },
    });
    assert.strictEqual(r.status, 200);
    assert(r.data.data[0].comparison_metrics);
    console.log('Compared items:', r.data.data.map((c) => c.name));

    console.log('\n--- 6. Testing Distance Calculation from IET-DAVV (22.6806, 75.8778) ---');
    r = await jsonRequest(baseUrl, '/listings?lat=22.6806&lng=75.8778&sort=distance_asc');
    assert.strictEqual(r.status, 200);
    const distData = r.data.data;
    console.log('Closest spot to IET-DAVV:', distData[0].name, 'distance:', distData[0].distance_text);

    console.log('\n--- 7. Testing Migrated User Login (scrypt hash verification) ---');
    r = await jsonRequest(baseUrl, '/auth/login', {
      method: 'POST',
      body: { email: 'ananya.iet@davv.ac.in', password: 'student123' },
    });
    assert.strictEqual(r.status, 200, `Migrated login failed: ${JSON.stringify(r.data)}`);
    assert(r.data.token);
    console.log('Migrated user login verified:', r.data.user.username);

    console.log('\n--- 8. Testing User Registration, Email OTP & Invalid OTP ---');
    const testEmail = 'mern_fresher_test@gmail.com';
    await User.deleteOne({ email: testEmail });

    const regRes = await jsonRequest(baseUrl, '/auth/register', {
      method: 'POST',
      body: {
        email: testEmail,
        password: 'Password123!',
        name: 'Pooja Sharma',
        user_type: 'student',
      },
    });
    assert.strictEqual(regRes.status, 201);
    assert(!('otp' in regRes.data), "Security check: raw 'otp' key must never be exposed");
    const otp = regRes.data._test_otp;
    assert(otp, 'Test OTP should be provided in testing mode');

    // Invalid OTP check
    const badOtp = await jsonRequest(baseUrl, '/auth/verify-otp', {
      method: 'POST',
      body: { email: testEmail, otp: '000000' },
    });
    assert.strictEqual(badOtp.status, 401);

    // Valid OTP check
    const verifyRes = await jsonRequest(baseUrl, '/auth/verify-otp', {
      method: 'POST',
      body: { email: testEmail, otp },
    });
    assert.strictEqual(verifyRes.status, 200);
    const token = verifyRes.data.token;
    const authHeaders = { Authorization: `Bearer ${token}` };

    // Reuse same OTP check (single-use)
    const reuseOtp = await jsonRequest(baseUrl, '/auth/verify-otp', {
      method: 'POST',
      body: { email: testEmail, otp },
    });
    assert.strictEqual(reuseOtp.status, 401);
    console.log('OTP registration, invalid rejection, and single-use verification passed.');

    console.log('\n--- 9. Testing Aspect Review Submission & Duplicate Prevention ---');
    const listingId = distData[0].id;
    const revRes = await jsonRequest(baseUrl, `/listings/${listingId}/reviews`, {
      method: 'POST',
      headers: authHeaders,
      body: {
        rating: 5,
        cleanliness_rating: 5,
        food_rating: 4,
        water_rating: 5,
        safety_rating: 5,
        value_rating: 5,
        comment: 'Awesome location, genuinely 2 mins from college gate!',
        allow_update: true,
      },
    });
    assert([200, 201].includes(revRes.status));
    const dupRes = await jsonRequest(baseUrl, `/listings/${listingId}/reviews`, {
      method: 'POST',
      headers: authHeaders,
      body: { rating: 4, comment: 'Duplicate test' },
    });
    assert.strictEqual(dupRes.status, 409);
    // Clean up test review
    if (revRes.data.data?.id) {
      await Review.deleteOne({ id: revRes.data.data.id });
    }
    console.log('Duplicate review prevention verified (409 Conflict).');

    console.log('\n--- 10. Testing Student Budget Planner (/api/v1/budget) ---');
    r = await jsonRequest(baseUrl, '/budget', {
      method: 'POST',
      headers: authHeaders,
      body: {
        monthly_budget: 10000,
        rent_estimate: 6000,
        food_estimate: 2500,
        transport_estimate: 500,
        utilities_estimate: 400,
        misc_estimate: 600,
        preferred_locality: 'All',
      },
    });
    assert.strictEqual(r.status, 200);
    console.log('Budget status:', r.data.summary.status, 'Combos found:', r.data.recommended_combos.length);

    console.log('\n--- 11. Testing Starter Kit & Checklist Persistence ---');
    r = await jsonRequest(baseUrl, '/starter-kit?locality=iet-davv', { headers: authHeaders });
    assert.strictEqual(r.status, 200);
    r = await jsonRequest(baseUrl, '/starter-kit/checklist', {
      method: 'POST',
      headers: authHeaders,
      body: { completed_items: ['doc_aadhaar', 'stay_meter'], selected_locality: 'iet-davv' },
    });
    assert.strictEqual(r.status, 200);
    assert(r.data.data.completed_items.includes('doc_aadhaar'));
    console.log('Starter kit checklist persistence verified.');

    console.log('\n--- 12. Testing Roommate Profiles & Privacy ---');
    r = await jsonRequest(baseUrl, '/roommates/profiles?locality=Khandwa Road');
    assert.strictEqual(r.status, 200);
    assert(r.data.data.length >= 1);
    assert('compatibility_score' in r.data.data[0]);
    assert(!('email' in r.data.data[0]), 'Privacy check: email must not be exposed');
    console.log('Roommate profiles count:', r.data.data.length);

    console.log('\n--- 13. Testing Community Q&A Posts & Comments ---');
    r = await jsonRequest(baseUrl, '/community/posts');
    assert.strictEqual(r.status, 200);
    const postId = r.data.data[0].id;
    const replyRes = await jsonRequest(baseUrl, `/community/posts/${postId}/comments`, {
      method: 'POST',
      headers: authHeaders,
      body: { content: 'Confirmed! Student pass counter at Rajiv Gandhi Sq is open 10 AM to 5 PM.' },
    });
    assert.strictEqual(replyRes.status, 201);
    if (replyRes.data.data?.id) {
      await ForumComment.deleteOne({ id: replyRes.data.data.id });
    }
    console.log('Community Q&A comment added.');

    console.log('\n--- 14. Testing Ask NearU Grounded AI Assistant & Map POIs ---');
    r = await jsonRequest(baseUrl, '/assistant/ask', {
      method: 'POST',
      body: { query: 'Find a pure veg mess near DAVV under 2600 with trial meal' },
    });
    assert.strictEqual(r.status, 200);
    assert(r.data.matches.length >= 1);

    r = await jsonRequest(baseUrl, '/map/pois?lat=22.6806&lng=75.8778');
    assert.strictEqual(r.status, 200);
    assert(r.data.data.length >= 1);

    console.log('\n--- 15. Testing Hyperlocal Noticeboard (CRUD, Bookmark, Contact, Ownership) ---');
    r = await jsonRequest(baseUrl, '/notices');
    assert.strictEqual(r.status, 200);
    assert(r.data.data.length >= 1, 'Seeded notices should be present');
    const seededNoticeId = r.data.data[0].id;

    const createNoticeRes = await jsonRequest(baseUrl, '/notices', {
      method: 'POST',
      headers: authHeaders,
      body: {
        title: 'Found Scientific Calculator near Engineering Block',
        description: 'Casio fx-991ES found near Gate 2 bench around 4 PM.',
        category: 'Lost & Found',
        location_name: 'Khandwa Road',
        expiry_option: '24h',
      },
    });
    assert.strictEqual(createNoticeRes.status, 201);
    const createdNoticeId = createNoticeRes.data.data.id;

    r = await jsonRequest(baseUrl, `/notices/${createdNoticeId}/bookmark`, {
      method: 'POST',
      headers: authHeaders,
    });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.data.is_bookmarked, true);

    r = await jsonRequest(baseUrl, `/notices/${createdNoticeId}`, {
      method: 'PATCH',
      headers: authHeaders,
      body: { title: 'Found Casio fx-991ES near IET Gate 2' },
    });
    assert.strictEqual(r.status, 200);
    assert(r.data.data.title.includes('IET Gate 2'));

    r = await jsonRequest(baseUrl, `/notices/${seededNoticeId}/contact`, {
      method: 'POST',
      headers: authHeaders,
      body: { message: 'Is this still available?', contact_info: 'Hostel Block B' },
    });
    assert.strictEqual(r.status, 200);

    r = await jsonRequest(baseUrl, `/notices/${createdNoticeId}`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    assert.strictEqual(r.status, 200);

    console.log('\n--- 16. Testing Safety Companion (Contacts, Session, Share Link, Honest SOS, Reports) ---');
    const addContactRes = await jsonRequest(baseUrl, '/safety/contacts', {
      method: 'POST',
      headers: authHeaders,
      body: { name: 'Parent Contact', phone: '+919826000111', relationship: 'Parent' },
    });
    assert.strictEqual(addContactRes.status, 201);
    const safetyContactId = addContactRes.data.data.id;

    const startSessionRes = await jsonRequest(baseUrl, '/safety/sessions', {
      method: 'POST',
      headers: authHeaders,
      body: {
        destination_label: 'Evening Library Walk',
        location_consent_given: true,
        latitude: 22.6812,
        longitude: 75.8794,
        check_in_minutes: 30,
        selected_contact_ids: [safetyContactId],
      },
    });
    assert.strictEqual(startSessionRes.status, 201);
    const sessionObj = startSessionRes.data.data;
    assert(sessionObj.share_token);

    r = await jsonRequest(baseUrl, `/safety/share/${sessionObj.share_token}`);
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.data.data.destination_label, 'Evening Library Walk');

    const sosRes = await jsonRequest(baseUrl, '/safety/sos', {
      method: 'POST',
      headers: authHeaders,
      body: { session_id: sessionObj.id, note: 'Test SOS alert check' },
    });
    assert.strictEqual(sosRes.status, 200);
    assert.strictEqual(typeof sosRes.data.sos_delivered, 'boolean');

    r = await jsonRequest(baseUrl, `/safety/sessions/${sessionObj.id}`, {
      method: 'PATCH',
      headers: authHeaders,
      body: { action: 'complete' },
    });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.data.data.status, 'completed');

    const safetyReportRes = await jsonRequest(baseUrl, '/safety/reports', {
      method: 'POST',
      headers: authHeaders,
      body: {
        category: 'Poorly Lit Area',
        area: 'Bhawarkua',
        severity: 'moderate',
        description: 'Streetlight pole near corner shop needs repair.',
      },
    });
    assert.strictEqual(safetyReportRes.status, 201);
    assert.strictEqual(safetyReportRes.data.data.is_verified, false);
    assert.strictEqual(safetyReportRes.data.data.source_type, 'community_submitted');

    await SafetyReport.deleteOne({ id: safetyReportRes.data.data.id });
    await SafetySession.deleteOne({ id: sessionObj.id });
    await TrustedContact.deleteOne({ id: safetyContactId });

    console.log('\n--- 17. Testing Hidden Gems Discovery & Duplicate Prevention ---');
    await Listing.deleteMany({ name: 'Test Secret Chai Corner' });
    r = await jsonRequest(baseUrl, '/hidden-gems');
    assert.strictEqual(r.status, 200);
    assert(r.data.data.length >= 1, 'Seeded hidden gems should be present');

    const gemCreateRes = await jsonRequest(baseUrl, '/hidden-gems', {
      method: 'POST',
      headers: authHeaders,
      body: {
        name: 'Test Secret Chai Corner',
        gem_category: 'Hidden Cafes',
        area: 'Khandwa Road',
        budget_note: 'Under ₹60 per person',
        description: 'Peaceful courtyard seating behind the stationery lane.',
      },
    });
    assert.strictEqual(gemCreateRes.status, 201);
    const createdGemId = gemCreateRes.data.data.id;

    // Duplicate gem check must reject with 409
    const dupGemRes = await jsonRequest(baseUrl, '/hidden-gems', {
      method: 'POST',
      headers: authHeaders,
      body: {
        name: 'Test Secret Chai Corner',
        gem_category: 'Hidden Cafes',
        area: 'Khandwa Road',
        description: 'Duplicate entry check',
      },
    });
    assert.strictEqual(dupGemRes.status, 409);

    r = await jsonRequest(baseUrl, `/hidden-gems/${createdGemId}/recommend`, {
      method: 'POST',
      headers: authHeaders,
    });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.data.recommended, false);

    r = await jsonRequest(baseUrl, `/hidden-gems/${createdGemId}/recommend`, {
      method: 'POST',
      headers: authHeaders,
    });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.data.recommended, true);

    await Listing.deleteMany({ name: 'Test Secret Chai Corner' });

    console.log('\n--- 18. Testing Live Crowd & Waiting-Time Indicator + Spam Rate Limit ---');
    const allListingsForCrowd = await jsonRequest(baseUrl, '/listings');
    const crowdListingId = allListingsForCrowd.data.data[0].id;
    const crowdGetBefore = await jsonRequest(baseUrl, `/listings/${crowdListingId}/crowd`);
    assert.strictEqual(crowdGetBefore.status, 200);
    assert(crowdGetBefore.data.summary);

    const crowdSubmitRes = await jsonRequest(baseUrl, `/listings/${crowdListingId}/crowd`, {
      method: 'POST',
      headers: authHeaders,
      body: { crowd_level: 'Moderate Crowd', wait_time_minutes: 10, note: 'Steady lunch rush' },
    });
    assert.strictEqual(crowdSubmitRes.status, 201);
    assert.strictEqual(crowdSubmitRes.data.summary.crowd_level, 'Moderate Crowd');

    // Immediate repeat submission by same user for same listing must return 429 cooldown
    const crowdSpamRes = await jsonRequest(baseUrl, `/listings/${crowdListingId}/crowd`, {
      method: 'POST',
      headers: authHeaders,
      body: { crowd_level: 'High Crowd', wait_time_minutes: 25 },
    });
    assert.strictEqual(crowdSpamRes.status, 429);

    if (crowdSubmitRes.data.data?.id) {
      await CrowdReport.deleteOne({ id: crowdSubmitRes.data.data.id });
    }

    console.log('\n--- 19. Testing User Profile, Avatar Validation, Privacy & Auth Guards ---');
    // Unauthenticated access must return 401
    const unauthMe = await jsonRequest(baseUrl, '/users/me');
    assert.strictEqual(unauthMe.status, 401);

    r = await jsonRequest(baseUrl, '/users/me', { headers: authHeaders });
    assert.strictEqual(r.status, 200);
    assert(!('password_hash' in r.data.data), 'Sensitive field password_hash must never be exposed');

    // Duplicate username must fail with 409
    const dupUserRes = await jsonRequest(baseUrl, '/users/me', {
      method: 'PUT',
      headers: authHeaders,
      body: { username: 'ananya_iet' },
    });
    assert.strictEqual(dupUserRes.status, 409);

    // Invalid avatar format must return 400
    const badAvatarRes = await jsonRequest(baseUrl, '/users/me/avatar', {
      method: 'POST',
      headers: authHeaders,
      body: { avatar_url: 'data:text/plain;base64,SGVsbG8=' },
    });
    assert.strictEqual(badAvatarRes.status, 400);

    // Valid profile update + tiny PNG avatar upload + privacy toggle
    const tinyPngDataUri = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const profUpdRes = await jsonRequest(baseUrl, '/users/me', {
      method: 'PUT',
      headers: authHeaders,
      body: {
        name: 'Pooja Updated',
        bio: 'CS student exploring Indore cafes and quiet study spots.',
        occupation_or_college: 'IET-DAVV',
        locality: 'Bhawarkua',
        interests: ['Cafes', 'Study Spots'],
        avatar_url: tinyPngDataUri,
        privacy_settings: { profile_visibility: 'private', show_saved_places: false, show_activity: false },
      },
    });
    assert.strictEqual(profUpdRes.status, 200);
    assert.strictEqual(profUpdRes.data.data.locality, 'Bhawarkua');

    // Public view when set to private (unauthenticated) must hide private info
    const pubViewPrivate = await jsonRequest(baseUrl, `/users/profile/${profUpdRes.data.data.username}`);
    assert.strictEqual(pubViewPrivate.status, 200);
    assert.strictEqual(pubViewPrivate.data.data.is_private, true);
    assert(!('bio' in pubViewPrivate.data.data));
    assert(!('email' in pubViewPrivate.data.data));

    console.log('\n--- 20. Testing Saved Places, Collections & My Reviews ---');
    const saveRes = await jsonRequest(baseUrl, `/users/me/saved/${crowdListingId}`, {
      method: 'POST',
      headers: authHeaders,
    });
    assert.strictEqual(saveRes.status, 201);

    const savedList = await jsonRequest(baseUrl, '/users/me/saved', { headers: authHeaders });
    assert.strictEqual(savedList.status, 200);
    assert(savedList.data.data.some((s) => s.listing_id === crowdListingId));

    const colCreate = await jsonRequest(baseUrl, '/users/me/collections', {
      method: 'POST',
      headers: authHeaders,
      body: { name: 'Best Study Spots', description: 'Calm spots near DAVV' },
    });
    assert.strictEqual(colCreate.status, 201);
    const colId = colCreate.data.data.id;

    r = await jsonRequest(baseUrl, `/users/me/collections/${colId}/places/${crowdListingId}`, {
      method: 'POST',
      headers: authHeaders,
    });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.data.data.place_count, 1);

    r = await jsonRequest(baseUrl, `/users/me/collections/${colId}`, {
      method: 'PATCH',
      headers: authHeaders,
      body: { name: 'Top Study & Reading Spots' },
    });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.data.data.name, 'Top Study & Reading Spots');

    // My reviews: create -> list -> update -> delete
    const revCreate2 = await jsonRequest(baseUrl, `/listings/${crowdListingId}/reviews`, {
      method: 'POST',
      headers: authHeaders,
      body: { rating: 5, comment: 'Great place for daily student stay' },
    });
    assert.strictEqual(revCreate2.status, 201);
    const myRevId = revCreate2.data.data.id;

    const myRevs = await jsonRequest(baseUrl, '/users/me/reviews', { headers: authHeaders });
    assert.strictEqual(myRevs.status, 200);
    assert(myRevs.data.data.some((rv) => rv.id === myRevId));

    const delRev = await jsonRequest(baseUrl, `/reviews/${myRevId}`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    assert.strictEqual(delRev.status, 200);

    await jsonRequest(baseUrl, `/users/me/collections/${colId}/places/${crowdListingId}`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    await jsonRequest(baseUrl, `/users/me/collections/${colId}`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    await jsonRequest(baseUrl, `/users/me/saved/${crowdListingId}`, {
      method: 'DELETE',
      headers: authHeaders,
    });

    console.log('\n--- 21. Testing Pending Place Suggestion, Contributions, Notifications, Activity & Recommendations ---');
    const sugRes = await jsonRequest(baseUrl, '/users/me/suggestions', {
      method: 'POST',
      headers: authHeaders,
      body: {
        name: 'Test Pending Library Cafe',
        category: 'food',
        area: 'Bhawarkua',
        address: 'Lane 5, Bhawarkua, Indore',
        price: 80,
        description: 'Quiet student tea & reading room pending verification.',
      },
    });
    assert.strictEqual(sugRes.status, 201);
    assert.strictEqual(sugRes.data.data.verification_status, 'pending');
    const sugId = sugRes.data.data.id;

    // Must NOT appear directly in public live /listings before admin approval
    const publicListingsAfterSug = await jsonRequest(baseUrl, '/listings');
    assert(!publicListingsAfterSug.data.data.some((l) => l.id === sugId));

    // Non-admin user cannot approve suggestion (403 Forbidden)
    const nonAdminApprove = await jsonRequest(baseUrl, `/admin/suggestions/${sugId}`, {
      method: 'PATCH',
      headers: authHeaders,
      body: { decision: 'approve' },
    });
    assert.strictEqual(nonAdminApprove.status, 403);

    const contribRes = await jsonRequest(baseUrl, '/users/me/contributions', { headers: authHeaders });
    assert.strictEqual(contribRes.status, 200);
    assert(contribRes.data.stats.places_added >= 1);

    const notifRes = await jsonRequest(baseUrl, '/users/me/notifications', { headers: authHeaders });
    assert.strictEqual(notifRes.status, 200);
    assert(notifRes.data.data.length >= 1);

    const readAllRes = await jsonRequest(baseUrl, '/users/me/notifications/read-all', {
      method: 'POST',
      headers: authHeaders,
    });
    assert.strictEqual(readAllRes.status, 200);

    const actRes = await jsonRequest(baseUrl, '/users/me/activity', { headers: authHeaders });
    assert.strictEqual(actRes.status, 200);
    assert(actRes.data.data.length >= 1);

    const recRes = await jsonRequest(baseUrl, '/users/me/recommendations', { headers: authHeaders });
    assert.strictEqual(recRes.status, 200);
    assert(recRes.data.data.length >= 1);

    // Clean up test user and its checklist/budget/social records
    const testUserDoc = await User.findOne({ email: testEmail });
    if (testUserDoc) {
      await Listing.deleteOne({ id: sugId });
      await Favorite.deleteMany({ user_id: testUserDoc.id });
      await Review.deleteMany({ user_id: testUserDoc.id });
      await UserCollection.deleteMany({ user_id: testUserDoc.id });
      await UserActivity.deleteMany({ user_id: testUserDoc.id });
      await Notification.deleteMany({ user_id: testUserDoc.id });
      await UserChecklist.deleteOne({ user_id: testUserDoc.id });
      await UserBudget.deleteOne({ user_id: testUserDoc.id });
      await Notice.deleteMany({ user_id: testUserDoc.id });
      await ListingReport.deleteMany({ user_id: testUserDoc.id });
      await User.deleteOne({ id: testUserDoc.id });
    }

    console.log('\n>>> ALL 21 MERN BACKEND API TEST SUITES PASSED SUCCESSFULLY! <<<');
  } finally {
    server.close();
  }
}

runTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('TEST FAILURE:', err);
    process.exit(1);
  });
