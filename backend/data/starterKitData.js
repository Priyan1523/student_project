const DESTINATIONS = [
  { id: 'iet-davv', name: 'IET-DAVV', subtitle: 'Khandwa Road Hub', latitude: 22.6806, longitude: 75.8778, area: 'Khandwa Road' },
  { id: 'bhawarkua', name: 'Bhawarkua', subtitle: 'Student & Coaching Central', latitude: 22.6923, longitude: 75.8672, area: 'Bhawarkua' },
  { id: 'vijay-nagar', name: 'Vijay Nagar', subtitle: 'Tech Park & Cafes', latitude: 22.7533, longitude: 75.8937, area: 'Vijay Nagar' },
  { id: 'rau', name: 'Rau', subtitle: 'Medicaps & IIM Corridor', latitude: 22.6324, longitude: 75.8085, area: 'Rau' },
  { id: 'sgsits', name: 'SGSITS', subtitle: 'Vallabh Nagar / Lantern Sq', latitude: 22.7244, longitude: 75.8711, area: 'Vallabh Nagar' },
];

const AREA_MAP = {
  'iet-davv': 'Khandwa Road',
  bhawarkua: 'Bhawarkua',
  'vijay-nagar': 'Vijay Nagar',
  rau: 'Rau',
  sgsits: 'Vallabh Nagar',
};

const STARTER_KIT_DATA = {
  checklists: [
    { id: 'doc_aadhaar', category: 'Documents & ID', title: 'Aadhaar Card + 4 Self-Attested Photocopies', detail: 'Required for PG police verification & AICTSL iBus student pass.' },
    { id: 'doc_college', category: 'Documents & ID', title: 'College Admission Receipt / ID Card Copy', detail: 'Needed for student discounts on mess subscriptions and library memberships.' },
    { id: 'doc_photos', category: 'Documents & ID', title: '6 Passport-Size Photographs', detail: 'Keep ready for hostel registration form, SIM card, and bus pass.' },
    { id: 'stay_agreement', category: 'Moving-In & Deposit', title: 'Written Rent & Deposit Receipt with Notice Period', detail: 'Ensure security deposit refund terms (usually 30-day notice) and electricity unit rate are written on the receipt.' },
    { id: 'stay_meter', category: 'Moving-In & Deposit', title: 'Click Photo of Room Sub-Meter Reading on Day 1', detail: 'Prevents billing disputes on your first month electricity calculation.' },
    { id: 'ess_bedding', category: 'Room Essentials', title: 'Cotton Bed Sheet, Pillow & Mosquito Repellent', detail: 'Available at Bhawarkua Main Market, Rajwada, or Vishal Mega Mart.' },
    { id: 'ess_lock', category: 'Room Essentials', title: 'Personal Padlock & Extension Cord (Surge Protected)', detail: 'Handy for almirah security and charging laptop + phone at your study desk.' },
    { id: 'food_trial', category: 'Food & Health', title: 'Take 2-Day Trial Meals Before Monthly Mess Payment', detail: 'Test both lunch and dinner quality at 2 nearby messes before committing.' },
  ],
  locality_guides: {
    'iet-davv': {
      name: 'IET-DAVV / Khandwa Road',
      vibe: 'Green campus corridor, affordable PGs, and late-night engineering tea stalls.',
      avg_rent: '₹5,000 – ₹7,000 / month',
      avg_mess: '₹2,200 – ₹2,600 / month',
      transport_tip: 'Direct city buses & shared autos connect DAVV Gate 1 to Bhawarkua Square (1.5 km) in 5 minutes for ₹10.',
      medical_hub: 'Apollo & MedPlus 24x7 opposite University Gate; Apple Hospital at Bhawarkua (5 mins).',
      shopping_spot: 'IT Park Square & Bhawarkua Main Market for stationery, second-hand engineering books, and bedding.',
    },
    bhawarkua: {
      name: 'Bhawarkua & Indrapuri',
      vibe: 'The beating heart of student Indore — packed with coaching institutes, book depots, and 100+ tiffin centers.',
      avg_rent: '₹4,800 – ₹6,800 / month',
      avg_mess: '₹2,000 – ₹2,500 / month',
      transport_tip: 'Major AICTSL iBus corridor (Rajiv Gandhi Sq & Bhawarkua Sq). AC iBuses run every 4 mins towards Geeta Bhawan & Vijay Nagar.',
      medical_hub: 'Apple Hospital & 24/7 chemists along AB Road.',
      shopping_spot: 'Indrapuri Main Lane for student stationery, Khajuri Bazaar (15 mins) for cheap textbooks.',
    },
    'vijay-nagar': {
      name: 'Vijay Nagar (Scheme 54 / 78)',
      vibe: 'Modern co-living PGs, IT parks, cafes, C21/Malhar Malls, and tree-lined residential sectors.',
      avg_rent: '₹6,500 – ₹10,000 / month',
      avg_mess: '₹2,500 – ₹3,200 / month',
      transport_tip: 'Terminal iBus station at Niranjanpur/Vijay Nagar connects straight down AB Road. Chalo App works for live bus tracking.',
      medical_hub: 'Bombay Hospital & Shalby Hospital nearby; 24x7 Apollo Pharmacies in Scheme 54.',
      shopping_spot: 'Scheme 54 Market, C21 Mall, and Chappan Dukan (15 mins via iBus).',
    },
    rau: {
      name: 'Rau (Medicaps & IIM Corridor)',
      vibe: 'Peaceful highway student town with spacious hostels and breezy balcony flats.',
      avg_rent: '₹4,200 – ₹6,000 / month',
      avg_mess: '₹2,000 – ₹2,400 / month',
      transport_tip: 'iBus runs directly from Silicon City / Rajiv Gandhi Square connecting Rau to central Indore.',
      medical_hub: 'Rau Civil Hospital & 24x7 highway pharmacies near Rau Circle.',
      shopping_spot: 'Rau Main Market & D-Mart on AB Road for bulk student groceries.',
    },
    sgsits: {
      name: 'SGSITS / Vallabh Nagar',
      vibe: 'Central Indore heritage student pocket next to Railway Station, Lantern Square, and Chappan Dukan.',
      avg_rent: '₹5,000 – ₹7,200 / month',
      avg_mess: '₹2,200 – ₹2,700 / month',
      transport_tip: '10-minute walk to Indore Junction Railway Station & Sarwate Bus Stand; e-rickshaws available round the clock.',
      medical_hub: 'Gokuldas Hospital & MYH Corridor within 2 km.',
      shopping_spot: 'Regal Square, Chappan Dukan for food, and Lantern Square markets.',
    },
  },
  emergency_contacts: [
    { label: 'All-India Emergency / Police Control', number: '112', note: '24x7 PCR Van Response in Indore' },
    { label: 'Women Helpline (MP Police Urja Desk)', number: '1090', note: 'Dedicated student & women safety helpline' },
    { label: 'Ambulance & Medical Emergency', number: '108', note: 'Free emergency response' },
    { label: 'AICTSL iBus / City Bus Helpline', number: '0731-2499888', note: 'Student pass & route enquiries' },
    { label: 'Cyber Crime / UPI Fraud Helpline', number: '1930', note: 'Report fake broker token scams immediately' },
  ],
  faqs: [
    {
      q: 'Should I ever pay a "visit card fee" or advance token online before seeing the room?',
      a: 'Never! Genuine Indore PG owners never charge to show a room. Always inspect the room physically or via live video call and verify on NearU.',
    },
    {
      q: 'How do I get the discounted student iBus monthly pass in Indore?',
      a: 'Visit any major AICTSL iBus pass counter (Rajiv Gandhi Sq, Geeta Bhawan, or Vijay Nagar) with your College ID/Admission slip, Aadhaar copy, and 1 passport photo.',
    },
    {
      q: 'What is the standard security deposit rule in Bhawarkua and Khandwa Road?',
      a: 'Most student PGs take 1 month rent as refundable security deposit and require a 30-day notice before vacating. Always get this written on your fee receipt.',
    },
  ],
};

const CURATED_POIS = [
  { id: 'poi-1', name: 'Rajiv Gandhi Square iBus Station', category: 'bus_stop', latitude: 22.6895, longitude: 75.8625, area: 'Bhawarkua' },
  { id: 'poi-2', name: 'IET-DAVV Main Library & Study Center', category: 'library', latitude: 22.6812, longitude: 75.8790, area: 'Khandwa Road' },
  { id: 'poi-3', name: 'SBI ATM & Campus Branch DAVV', category: 'atm', latitude: 22.6819, longitude: 75.8772, area: 'Khandwa Road' },
  { id: 'poi-4', name: 'Apple Hospital 24x7 Emergency', category: 'hospital', latitude: 22.6908, longitude: 75.8648, area: 'Bhawarkua' },
  { id: 'poi-5', name: 'Vijay Nagar AICTSL iBus Terminal', category: 'bus_stop', latitude: 22.7525, longitude: 75.8930, area: 'Vijay Nagar' },
];

module.exports = {
  DESTINATIONS,
  AREA_MAP,
  STARTER_KIT_DATA,
  CURATED_POIS,
};
