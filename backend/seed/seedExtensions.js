const {
  getNextSequence,
  Listing,
  Notice,
  SafetyReport,
} = require('../models');

async function seedExtensionFeatures({ studentUser, rahulUser, priyaUser }) {
  const now = new Date();

  // 1. Seed Hidden Gems (using Listing model with is_hidden_gem = true) if none exist
  const hiddenGemCount = await Listing.countDocuments({ is_hidden_gem: true });
  if (hiddenGemCount === 0) {
    console.log('Seeding Indore Hidden Gems...');
    const gems = [
      {
        name: 'Banyan Courtyard Reading Nook',
        category: 'essentials',
        subcategory: 'study_spot',
        is_hidden_gem: true,
        gem_category: 'Quiet Study Places',
        budget_note: 'Free – ₹50/day (filter coffee optional)',
        description: 'Shaded quiet courtyard behind Khandwa Road book depot with power strips, cool breeze, and zero traffic noise during exam season.',
        address: 'Lane 3, Behind IT Park Square, Khandwa Road, Indore',
        area: 'Khandwa Road',
        city: 'Indore',
        latitude: 22.6858,
        longitude: 75.8752,
        price: 40.0,
        price_period: 'visit',
        verification_status: 'verified',
        suggested_by_user_id: studentUser.id,
        recommendation_count: 18,
        recommended_by: [studentUser.id, rahulUser.id],
        amenities: ['Quiet Zone', 'Power Sockets', 'Shaded Seating', 'Student-Friendly'],
        photos: ['https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=800&q=80'],
      },
      {
        name: 'Kaka Ji Poha & Masala Chai Corner',
        category: 'food',
        subcategory: 'street_food',
        is_hidden_gem: true,
        gem_category: 'Local Street Food',
        budget_note: '₹25 – ₹60 per plate',
        description: 'Tucked inside an Indrapuri bylane—steaming Indori poha with usal, jeeravan, and fresh ginger tea starting 6:30 AM before early coaching classes.',
        address: '14 Indrapuri Sector B, Bhawarkua, Indore',
        area: 'Bhawarkua',
        city: 'Indore',
        latitude: 22.6904,
        longitude: 75.8685,
        price: 30.0,
        price_period: 'plate',
        verification_status: 'verified',
        suggested_by_user_id: rahulUser.id,
        recommendation_count: 27,
        recommended_by: [rahulUser.id, studentUser.id],
        amenities: ['Pure Veg', 'Early Morning 6:30 AM', 'Budget Friendly'],
        photos: ['https://images.unsplash.com/photo-1606491956689-2ea866880c84?auto=format&fit=crop&w=800&q=80'],
      },
      {
        name: 'Terrace Roastery Book Cafe',
        category: 'food',
        subcategory: 'cafe',
        is_hidden_gem: true,
        gem_category: 'Hidden Cafes',
        budget_note: '₹90 – ₹180 per visit',
        description: 'Quiet 2nd-floor terrace cafe near Scheme 54 with vinyl bookshelves, solid Wi-Fi, and no loud speaker music—great for solo laptop sprints.',
        address: '2nd Floor, Plot 48, Scheme 54 PU4, Vijay Nagar, Indore',
        area: 'Vijay Nagar',
        city: 'Indore',
        latitude: 22.7508,
        longitude: 75.8918,
        price: 120.0,
        price_period: 'visit',
        verification_status: 'verified',
        suggested_by_user_id: priyaUser.id,
        recommendation_count: 14,
        recommended_by: [priyaUser.id],
        amenities: ['High-Speed Wi-Fi', 'Quiet Seating', 'Power Outlets', 'Book Shelf'],
        photos: ['https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=800&q=80'],
      },
      {
        name: 'Khajuri Student Book & Stationery Exchange',
        category: 'essentials',
        subcategory: 'shopping',
        is_hidden_gem: true,
        gem_category: 'Affordable Shopping',
        budget_note: '₹80 – ₹400 (used engineering & GATE books)',
        description: 'Small upstairs stall trusted by seniors for half-price semester textbooks, lab manuals, and scientific calculators with buyback options.',
        address: 'Shop 19, Bhawarkua Book Arcade, Indore',
        area: 'Bhawarkua',
        city: 'Indore',
        latitude: 22.6942,
        longitude: 75.8661,
        price: 150.0,
        price_period: 'item',
        verification_status: 'verified',
        suggested_by_user_id: studentUser.id,
        recommendation_count: 21,
        recommended_by: [studentUser.id],
        amenities: ['Second-Hand Books', 'Buyback Option', 'Exam Stationery'],
        photos: ['https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=800&q=80'],
      },
    ];

    for (const g of gems) {
      const existing = await Listing.findOne({ name: g.name });
      if (!existing) {
        const id = await getNextSequence('listing');
        await new Listing({
          id,
          ...g,
          availability_confirmed_at: now,
          price_updated_at: now,
          created_at: now,
          updated_at: now,
        }).save();
      } else if (!existing.is_hidden_gem) {
        existing.is_hidden_gem = true;
        existing.gem_category = g.gem_category;
        existing.budget_note = g.budget_note;
        await existing.save();
      }
    }
  }

  // 2. Seed Hyperlocal Notices if empty
  if ((await Notice.countDocuments()) === 0) {
    console.log('Seeding Hyperlocal Noticeboard updates...');
    const sevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const threeDays = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

    const notices = [
      {
        user_id: studentUser.id,
        title: 'Found: Blue Casio Scientific Calculator near IET-DAVV Block C',
        description: 'Found a Casio fx-991EX near the Block C staircase around 4:30 PM today. Message me with the sticker initials on the back cover to collect it.',
        category: 'Lost & Found',
        location_name: 'Khandwa Road',
        latitude: 22.6811,
        longitude: 75.8781,
        expiry_option: '7d',
        expires_at: sevenDays,
      },
      {
        user_id: rahulUser.id,
        title: 'Selling Bajaj Desert Air Cooler + Study Chair (Moving Out)',
        description: 'Used for 1 summer semester only, clean cooling pads and silent fan. Ideal for Bhawarkua / Khandwa Road PG rooms. Both together for ₹2,400.',
        category: 'Buy/Sell',
        location_name: 'Bhawarkua',
        latitude: 22.6928,
        longitude: 75.8669,
        expiry_option: '7d',
        expires_at: sevenDays,
      },
      {
        user_id: priyaUser.id,
        title: 'GATE CS & DSA Handwritten Notes + GateOverflow Printed Set',
        description: 'Complete neat spiral-bound notes for OS, DBMS, CN, and Algorithms available for juniors at print cost or free exchange.',
        category: 'Books and Study Material',
        location_name: 'Vijay Nagar',
        latitude: 22.7529,
        longitude: 75.8935,
        expiry_option: '7d',
        expires_at: sevenDays,
      },
      {
        user_id: studentUser.id,
        title: 'Water Tank Cleaning Notice: Khandwa Road Lane 2 (10 AM - 1 PM)',
        description: 'Local municipal maintenance scheduled tomorrow morning near Gate 2 hostels. Keep a bucket filled tonight for morning classes.',
        category: 'Urgent Community Updates',
        location_name: 'Khandwa Road',
        latitude: 22.6838,
        longitude: 75.8790,
        expiry_option: '3d',
        expires_at: threeDays,
      },
    ];

    for (const n of notices) {
      const id = await getNextSequence('notice');
      await new Notice({ id, ...n, created_at: now, updated_at: now }).save();
    }
  }

  // 3. Seed Sample Community Safety Reports if empty
  if ((await SafetyReport.countDocuments()) === 0) {
    console.log('Seeding sample community safety reports...');
    const reports = [
      {
        user_id: rahulUser.id,
        category: 'Broken Streetlight',
        description: 'Two consecutive LED poles near the back lane behind Rajiv Gandhi Square iBus depot have been flickering/out after 9:30 PM.',
        area: 'Bhawarkua',
        latitude: 22.6901,
        longitude: 75.8639,
        severity: 'medium',
      },
      {
        user_id: studentUser.id,
        category: 'Poorly Lit Area',
        description: 'Short stretch connecting Khandwa Road side gate to the hostel lane is dark late evening; prefer main gate road after 9 PM.',
        area: 'Khandwa Road',
        latitude: 22.6834,
        longitude: 75.8768,
        severity: 'medium',
      },
    ];

    for (const r of reports) {
      const id = await getNextSequence('safety_report');
      await new SafetyReport({ id, ...r, created_at: now }).save();
    }
  }
}

module.exports = { seedExtensionFeatures };
