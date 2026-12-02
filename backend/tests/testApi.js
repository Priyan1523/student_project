process.env.NODE_ENV = 'testing';
process.env.TESTING = 'true';

const assert = require('assert');
const http = require('http');
const { connectDB } = require('../config/db');
const { createApp } = require('../server');
const { User, Review, ForumComment, UserChecklist, UserBudget } = require('../models');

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

    // Clean up test user and its checklist/budget
    const testUserDoc = await User.findOne({ email: testEmail });
    if (testUserDoc) {
      await UserChecklist.deleteOne({ user_id: testUserDoc.id });
      await UserBudget.deleteOne({ user_id: testUserDoc.id });
      await User.deleteOne({ id: testUserDoc.id });
    }

    console.log('\n>>> ALL 14 MERN BACKEND API TEST SUITES PASSED SUCCESSFULLY! <<<');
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
