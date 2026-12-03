const { connectDB } = require('../config/db');
const { seedExtensionFeatures } = require('./seedExtensions');
const {
  getNextSequence,
  User,
  Listing,
  Review,
  RoommateProfile,
  ForumPost,
  ForumComment,
} = require('../models');

async function ensureUser({ username, email, name, role, user_type, password }) {
  let user = await User.findOne({ $or: [{ username }, { email }] });
  if (!user) {
    const id = await getNextSequence('user');
    user = new User({
      id,
      username,
      email,
      name,
      role,
      user_type,
      is_verified: true,
      password_hash: 'temp',
    });
    user.setPassword(password);
    await user.save();
  } else if (!user.is_verified) {
    user.is_verified = true;
    await user.save();
  }
  return user;
}

async function seedDatabase({ skipIfPopulated = false } = {}) {
  await connectDB();
  if (skipIfPopulated) {
    const [listingCount, userCount] = await Promise.all([
      Listing.countDocuments(),
      User.countDocuments(),
    ]);
    if (listingCount > 0 && userCount > 0) {
      // Ensure new feature collections are seeded once even on an already populated DB
      const [su, ru, pu] = await Promise.all([
        User.findOne({ username: 'ananya_iet' }),
        User.findOne({ username: 'rahul_davv' }),
        User.findOne({ username: 'priya_tech' }),
      ]);
      if (su && ru && pu) {
        await seedExtensionFeatures({ studentUser: su, rahulUser: ru, priyaUser: pu });
      }
      return;
    }
  }
  console.log('Ensuring initial student & owner users...');

  const studentUser = await ensureUser({
    username: 'ananya_iet',
    email: 'ananya.iet@davv.ac.in',
    name: 'Ananya Sharma',
    role: 'student',
    user_type: 'student',
    password: 'student123',
  });
  const rahulUser = await ensureUser({
    username: 'rahul_davv',
    email: 'rahul.davv@gmail.com',
    name: 'Rahul Verma',
    role: 'student',
    user_type: 'student',
    password: 'student123',
  });
  const priyaUser = await ensureUser({
    username: 'priya_tech',
    email: 'priya.tech@gmail.com',
    name: 'Priya Patel',
    role: 'student',
    user_type: 'working',
    password: 'student123',
  });
  const ownerUser = await ensureUser({
    username: 'sharma_properties',
    email: 'owner@nearu.in',
    name: 'Rajesh Sharma (PG Owner)',
    role: 'owner',
    user_type: 'working',
    password: 'owner123',
  });
  await ensureUser({
    username: 'nearu_admin',
    email: 'admin@nearu.in',
    name: 'NearU Indore Admin',
    role: 'admin',
    user_type: 'working',
    password: 'indoreAdmin2026!',
  });

  const now = new Date();
  const listingsCatalog = [
    {
      name: 'Campus View PG',
      category: 'stays',
      subcategory: 'pg',
      description: 'Located right behind IET-DAVV Gate 2. Spacious 2-sharing rooms with study tables, high-speed fiber internet, and home-cooked meals by an Indore native aunty.',
      address: 'Near Gate 2, Khandwa Road, Indore',
      area: 'Khandwa Road',
      city: 'Indore',
      latitude: 22.6845,
      longitude: 75.8792,
      price: 6500.0,
      price_period: 'month',
      security_deposit: 6500.0,
      electricity_charges: 'Included up to 100 units (₹9/unit above)',
      food_charges: 'Included (Breakfast, Lunch & Dinner)',
      other_charges: 'Zero Maintenance • Free RO & Laundry',
      curfew_time: '10:30 PM (Exam pass allowed)',
      sharing_type: 'Double Sharing',
      rules: ['No smoking inside rooms', 'Gate closes at 10:30 PM', 'Parents allowed in common area', '1-month notice period'],
      phone: '+91 98260 12345',
      whatsapp: '919826012345',
      available_units: 2,
      verification_status: 'physically_verified',
      availability_confirmed_at: now,
      price_updated_at: now,
      owner_id: ownerUser.id,
      amenities: ['Wi-Fi 100Mbps', '3 Times Food', 'RO Water', 'CCTV', 'Daily Cleaning', 'AC Available'],
      photos: [
        'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=800&q=80',
      ],
    },
    {
      name: 'Maa’s Kitchen',
      category: 'food',
      subcategory: 'mess',
      description: 'Authentic Indori ghar-ka-khana. Low oil, fresh rotis right from tawa, and daily rotating seasonal subzis. Highly rated by DAVV hostelites.',
      address: 'Main Market, Khandwa Road, near IET Canteen',
      area: 'Khandwa Road',
      city: 'Indore',
      latitude: 22.6820,
      longitude: 75.8765,
      price: 2500.0,
      price_period: 'month',
      weekly_price: 700.0,
      per_meal_price: 70.0,
      dietary_options: ['Pure Veg', 'Jain Available', 'Low Oil Home-Style'],
      meal_timings: 'Lunch: 12:00 PM - 2:30 PM • Dinner: 7:30 PM - 10:00 PM',
      trial_meal_available: true,
      trial_meal_price: 70.0,
      menu_summary: '5 Hot Tawa Phulkas, 2 Seasonal Subzis, Dal Tadka, Jeera Rice, Salad, Papad & Sunday Special Kheer/Gulab Jamun',
      phone: '+91 94250 88921',
      whatsapp: '919425088921',
      available_units: 15,
      verification_status: 'physically_verified',
      availability_confirmed_at: now,
      price_updated_at: now,
      owner_id: ownerUser.id,
      amenities: ['Pure Veg', 'Unlimited Lunch & Dinner', 'Sunday Special Desserts', 'Jain Food Option', 'Trial Meal ₹70'],
      photos: [
        'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1610057099443-fde8c4d50f91?auto=format&fit=crop&w=800&q=80',
      ],
    },
    {
      name: 'Student Stay Hostel',
      category: 'stays',
      subcategory: 'hostel',
      description: 'Budget-friendly student rooms with great cross-ventilation. Peaceful study atmosphere, regular cleaning, and flexible entry timings for coaching students.',
      address: 'Bhawarkua Main Road, Rajiv Gandhi Square',
      area: 'Bhawarkua',
      city: 'Indore',
      latitude: 22.6935,
      longitude: 75.8650,
      price: 5500.0,
      price_period: 'month',
      security_deposit: 5000.0,
      electricity_charges: '₹500/month fixed',
      food_charges: 'Optional Tiffin Tie-up (₹2,200/mo)',
      other_charges: 'Zero Brokerage • ₹200 ID Card fee',
      curfew_time: '11:00 PM',
      sharing_type: 'Double / Triple Sharing',
      rules: ['Quiet hours after 11:00 PM', 'No alcohol or contraband', 'Visitors allowed till 8:00 PM'],
      phone: '+91 97555 43210',
      whatsapp: '919755543210',
      available_units: 5,
      verification_status: 'provider_verified',
      availability_confirmed_at: now,
      price_updated_at: now,
      owner_id: ownerUser.id,
      amenities: ['Power Backup', 'Wi-Fi', 'Geyser', 'Bike Parking', 'Warden Onsite'],
      photos: [
        'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1505691938895-1758d7feb511?auto=format&fit=crop&w=800&q=80',
      ],
    },
    {
      name: 'Apollo & MedPlus 24x7',
      category: 'essentials',
      subcategory: 'pharmacy',
      description: 'Trusted 24-hour medical pharmacy right outside the main gate. Delivers prescribed medicines directly to campus hostels at odd hours.',
      address: 'Opposite DAVV University Gate, Indore',
      area: 'Khandwa Road',
      city: 'Indore',
      latitude: 22.6815,
      longitude: 75.8780,
      price: 0.0,
      price_period: 'walk-in',
      phone: '+91 98930 77112',
      whatsapp: '919893077112',
      available_units: null,
      verification_status: 'contact_verified',
      availability_confirmed_at: now,
      amenities: ['24/7 Open', 'Home Delivery to Hostel', 'First Aid', 'Doctor Consult', 'Digital Payments'],
      photos: [
        'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?auto=format&fit=crop&w=800&q=80',
      ],
    },
    {
      name: 'Chai & Charcha Co-study Cafe',
      category: 'food',
      subcategory: 'cafe',
      description: 'The unofficial engineering hangout of DAVV. Chill lo-fi music, great adrak tea, charging points on every desk, and open through midnight exam crunches.',
      address: 'Near IET Ground Corner, Indore',
      area: 'Khandwa Road',
      city: 'Indore',
      latitude: 22.6830,
      longitude: 75.8810,
      price: 80.0,
      price_period: 'order',
      per_meal_price: 80.0,
      dietary_options: ['Pure Veg', 'Quick Snacks & Maggi'],
      meal_timings: 'Open Daily: 10:00 AM - 2:00 AM',
      trial_meal_available: false,
      menu_summary: 'Adrak Kullhad Chai, Paneer Cheese Sandwich, Cold Coffee, Peri-Peri Maggi, Bun Maska',
      phone: '+91 91110 54321',
      whatsapp: '919111054321',
      available_units: null,
      verification_status: 'physically_verified',
      availability_confirmed_at: now,
      amenities: ['High-speed Wi-Fi 300Mbps', 'Power Sockets at every table', 'Quiet Study Zone', 'Kullhad Chai', 'Quick Sandwiches', 'Open till 2:00 AM'],
      photos: [
        'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=800&q=80',
      ],
    },
    {
      name: 'The Hive Modern Residency',
      category: 'stays',
      subcategory: 'pg',
      description: 'Designed for young professionals and design/tech students. Soundproof work pods, ergonomic chairs, super clean washrooms, and chef-curated meals.',
      address: 'Plot 124, Scheme 54, Behind C21 Mall, Vijay Nagar',
      area: 'Vijay Nagar',
      city: 'Indore',
      latitude: 22.7540,
      longitude: 75.8945,
      price: 8500.0,
      price_period: 'month',
      security_deposit: 8500.0,
      electricity_charges: '₹11/unit sub-meter (AC usage)',
      food_charges: 'Included ( Breakfast + Dinner + High Tea)',
      other_charges: 'Zero Brokerage • Gym & Lounge Included',
      curfew_time: 'No Curfew (24/7 Biometric Access)',
      sharing_type: 'Single & Twin Deluxe',
      rules: ['24/7 Biometric Entry', 'Registered guests allowed till 9 PM', '1-month security deposit refundable'],
      phone: '+91 93011 22334',
      whatsapp: '919301122334',
      available_units: 1,
      verification_status: 'physically_verified',
      availability_confirmed_at: now,
      price_updated_at: now,
      owner_id: ownerUser.id,
      amenities: ['Air Conditioned', 'Biometric Entry', 'Housekeeping', '4 Meals Included', 'Gaming Lounge', 'Gym', 'Wi-Fi'],
      photos: [
        'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80',
      ],
    },
    {
      name: 'Shree Annapurna Jain & Veg Tiffin',
      category: 'food',
      subcategory: 'tiffin',
      description: 'Dedicated Pure Veg and strict Jain tiffin service delivering hot stainless-steel dabbas across Bhawarkua, Indrapuri, and Vallabh Nagar.',
      address: 'Indrapuri Main Lane, Bhawarkua, Indore',
      area: 'Bhawarkua',
      city: 'Indore',
      latitude: 22.6912,
      longitude: 75.8642,
      price: 2200.0,
      price_period: 'month',
      weekly_price: 600.0,
      per_meal_price: 65.0,
      dietary_options: ['Pure Veg', 'Jain Available', 'No Onion No Garlic Option', 'Doorstep Tiffin Delivery'],
      meal_timings: 'Lunch Delivery: 11:30 AM - 1:30 PM • Dinner Delivery: 7:00 PM - 9:00 PM',
      trial_meal_available: true,
      trial_meal_price: 60.0,
      menu_summary: '4 Butter Rotis, 1 Paneer/Seasonal Veg, Dal Fry, Steamed Rice, Pickle & Wednesday Dal-Bafla Special',
      phone: '+91 98272 65432',
      whatsapp: '919827265432',
      available_units: 25,
      verification_status: 'provider_verified',
      availability_confirmed_at: now,
      price_updated_at: now,
      owner_id: ownerUser.id,
      amenities: ['Pure Veg', 'Jain Food Option', 'Free Hostel Delivery', 'Steel Tiffin Boxes', 'Trial Meal ₹60'],
      photos: [
        'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=800&q=80',
      ],
    },
    {
      name: 'Scholar’s Nest Boys & Girls Hostel',
      category: 'stays',
      subcategory: 'hostel',
      description: 'Walking distance from SGSITS Gate 1 in Vallabh Nagar. Dedicated silent study floor, solar hot water, and 24x7 security guard.',
      address: '42 Vallabh Nagar, Near SGSITS College, Indore',
      area: 'Vallabh Nagar',
      city: 'Indore',
      latitude: 22.7252,
      longitude: 75.8725,
      price: 5200.0,
      price_period: 'month',
      security_deposit: 5200.0,
      electricity_charges: 'Included (Non-AC)',
      food_charges: 'Not Included (3 Messes within 100m)',
      other_charges: 'Zero Brokerage',
      curfew_time: '10:30 PM',
      sharing_type: 'Double Sharing',
      rules: ['ID card mandatory at entry', 'No loud music after 10 PM'],
      phone: '+91 94253 11890',
      whatsapp: '919425311890',
      available_units: 4,
      verification_status: 'physically_verified',
      availability_confirmed_at: now,
      price_updated_at: now,
      owner_id: ownerUser.id,
      amenities: ['Wi-Fi', 'RO Water', 'Study Hall', 'Solar Geyser', 'CCTV', 'Cycle Stand'],
      photos: [
        'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80',
      ],
    },
    {
      name: 'Green Valley Student Residency',
      category: 'stays',
      subcategory: 'pg',
      description: 'Ideal for Medicaps University and IIM corridor students in Rau. Spacious balcony rooms, shuttle bus stop right outside, and homestyle mess.',
      address: 'AB Road, Pigdambar, Rau, Indore',
      area: 'Rau',
      city: 'Indore',
      latitude: 22.6340,
      longitude: 75.8098,
      price: 4800.0,
      price_period: 'month',
      security_deposit: 4800.0,
      electricity_charges: 'Included',
      food_charges: 'Included (2 Meals + Morning Tea)',
      other_charges: 'Zero Maintenance',
      curfew_time: '10:30 PM',
      sharing_type: 'Double Sharing',
      rules: ['College bus pickup outside gate', '1-month notice'],
      phone: '+91 99260 44556',
      whatsapp: '919926044556',
      available_units: 6,
      verification_status: 'provider_verified',
      availability_confirmed_at: now,
      price_updated_at: now,
      owner_id: ownerUser.id,
      amenities: ['Wi-Fi', 'Food Included', 'RO Water', 'Power Backup', 'Balcony Rooms'],
      photos: [
        'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=800&q=80',
      ],
    },
  ];

  const savedListings = [];
  for (const item of listingsCatalog) {
    let existing = await Listing.findOne({ name: item.name });
    if (existing) {
      Object.assign(existing, item, { updated_at: now });
      await existing.save();
      savedListings.push(existing);
    } else {
      const id = await getNextSequence('listing');
      const created = new Listing({ id, ...item, created_at: now, updated_at: now });
      await created.save();
      savedListings.push(created);
    }
  }

  if ((await Review.countDocuments()) === 0) {
    const seedReviews = [
      {
        listing_id: savedListings[0].id,
        user_id: studentUser.id,
        rating: 5,
        cleanliness_rating: 5,
        food_rating: 4,
        water_rating: 5,
        safety_rating: 5,
        value_rating: 5,
        comment: 'Stayed here for 8 months. Food is actually decent and owner stays on ground floor so deliveries and medical emergencies are sorted.',
        visit_verified: true,
        upvotes: 42,
      },
      {
        listing_id: savedListings[2].id,
        user_id: rahulUser.id,
        rating: 4,
        cleanliness_rating: 4,
        food_rating: 4,
        water_rating: 4,
        safety_rating: 5,
        value_rating: 5,
        comment: 'Best thing is how close everything is in Bhawarkua. Mess, pharmacy and iBus stop are within a 4-minute walk.',
        visit_verified: true,
        upvotes: 38,
      },
      {
        listing_id: savedListings[5].id,
        user_id: priyaUser.id,
        rating: 5,
        cleanliness_rating: 5,
        food_rating: 5,
        water_rating: 5,
        safety_rating: 5,
        value_rating: 4,
        comment: 'Room was exactly like the photos. Zero broker drama and biometric access works smoothly for late office shifts.',
        visit_verified: true,
        upvotes: 56,
      },
      {
        listing_id: savedListings[1].id,
        user_id: studentUser.id,
        rating: 5,
        cleanliness_rating: 5,
        food_rating: 5,
        water_rating: 5,
        safety_rating: 5,
        value_rating: 5,
        comment: 'Maa’s Kitchen literally saved my semester. Actual ghar ka khana without floating in 2 inches of oil. Sunday special kheer is top tier!',
        visit_verified: true,
        upvotes: 67,
      },
    ];
    for (const r of seedReviews) {
      const id = await getNextSequence('review');
      await new Review({ id, ...r }).save();
    }
  }

  if ((await RoommateProfile.countDocuments()) === 0) {
    console.log('Seeding privacy-first roommate profiles...');
    const profiles = [
      {
        user_id: studentUser.id,
        preferred_locality: 'Khandwa Road',
        budget_min: 4500,
        budget_max: 6500,
        move_in_date: 'Immediate / This Month',
        accommodation_type: 'PG / 2-Sharing Flat',
        sleep_schedule: 'Night Owl',
        cleanliness: 'Very Neat',
        food_preference: 'Pure Veg',
        smoking_drinking: 'Strictly No',
        study_habit: 'Late Night Coding & Competitive Prep',
        gender_preference: 'Female Only',
        college_or_company: 'IET-DAVV (CSE 2nd Year)',
        bio: 'Looking for a chill, hygienic female roommate near DAVV Gate 2 or Bhawarkua. Love evening chai walks and keeping the study desk organized!',
      },
      {
        user_id: rahulUser.id,
        preferred_locality: 'Bhawarkua',
        budget_min: 4000,
        budget_max: 5500,
        move_in_date: 'Next Month',
        accommodation_type: 'Shared 2BHK Flat / Hostel',
        sleep_schedule: 'Early Bird',
        cleanliness: 'Neat & Organized',
        food_preference: 'Pure Veg',
        smoking_drinking: 'Strictly No',
        study_habit: 'Morning Library & Coaching',
        gender_preference: 'Male Only',
        college_or_company: 'DAVV / GATE Aspirant',
        bio: 'Moving to Bhawarkua near Rajiv Gandhi Square. Prefer someone who wakes up early and wants to split a clean 2BHK or twin room.',
      },
      {
        user_id: priyaUser.id,
        preferred_locality: 'Vijay Nagar',
        budget_min: 6500,
        budget_max: 9000,
        move_in_date: 'Immediate',
        accommodation_type: 'Modern PG / Co-living',
        sleep_schedule: 'Flexible',
        cleanliness: 'Very Neat',
        food_preference: 'Jain',
        smoking_drinking: 'Strictly No',
        study_habit: 'Remote Work & Design Projects',
        gender_preference: 'Female Only',
        college_or_company: 'TCS / Scheme 54 Tech Park',
        bio: 'Working professional in Vijay Nagar looking for a flatmate near C21 Mall / Scheme 54 with high-speed Wi-Fi and peaceful environment.',
      },
    ];
    for (const p of profiles) {
      const id = await getNextSequence('roommate_profile');
      await new RoommateProfile({ id, ...p }).save();
    }
  }

  if ((await ForumPost.countDocuments()) === 0) {
    console.log('Seeding Indore Community Q&A posts...');
    const p1Id = await getNextSequence('forum_post');
    const p1 = await new ForumPost({
      id: p1Id,
      user_id: studentUser.id,
      category: 'Mess & Food',
      locality_tag: 'Khandwa Road',
      title: 'Which mess near IET-DAVV serves actual low-oil rotis and allows a 1-day trial?',
      content: 'Just shifted to Khandwa Road hostel and our hostel mess is super oily. Looking for a monthly tiffin or walk-in mess within 500m of Gate 2 that lets you try 1 meal before paying for the whole month.',
      upvotes: 19,
    }).save();

    const p2Id = await getNextSequence('forum_post');
    const p2 = await new ForumPost({
      id: p2Id,
      user_id: rahulUser.id,
      category: 'Area Advice',
      locality_tag: 'Bhawarkua',
      title: 'How does the iBus student pass work between Bhawarkua and Vijay Nagar?',
      content: 'Can freshers get a monthly student pass at Rajiv Gandhi Square or Shivaji Vatika iBus station? What documents do they ask for?',
      upvotes: 24,
    }).save();

    const p3Id = await getNextSequence('forum_post');
    await new ForumPost({
      id: p3Id,
      user_id: priyaUser.id,
      category: 'Hostel Help',
      locality_tag: 'Vijay Nagar',
      title: 'Checklist before paying security deposit to PGs in Scheme 54 / 78',
      content: 'Sharing a quick tip for newcomers: always ask whether electricity sub-meter rate is ₹9 or ₹12 per unit and get the 1-month notice refund written on the receipt!',
      upvotes: 31,
    }).save();

    const c1Id = await getNextSequence('forum_comment');
    await new ForumComment({
      id: c1Id,
      post_id: p1.id,
      user_id: rahulUser.id,
      content: "Go to Maa's Kitchen right near the IET Canteen lane! Trial thali is ₹70 and they don't use dalda or heavy oil.",
      upvotes: 8,
    }).save();

    const c2Id = await getNextSequence('forum_comment');
    await new ForumComment({
      id: c2Id,
      post_id: p2.id,
      user_id: studentUser.id,
      content: 'Yes! Carry your college ID card + Aadhaar copy + 1 passport photo to the AICTSL pass counter at Rajiv Gandhi Square or Geeta Bhawan. Student monthly pass is super discounted.',
      upvotes: 12,
    }).save();
  }

  await seedExtensionFeatures({ studentUser, rahulUser, priyaUser });

  console.log('MongoDB database seeding completed successfully!');
}

if (require.main === module) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed error:', err);
      process.exit(1);
    });
}

module.exports = { seedDatabase };
