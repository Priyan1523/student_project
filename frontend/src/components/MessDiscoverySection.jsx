import React, { useState, useEffect } from 'react';
import { Utensils, Clock, Check, Star, Phone, Sparkles, Calendar, X, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';

export function MessDiscoverySection({ onViewDetails, onContact, currentUser }) {
  const [messListings, setMessListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [dietaryFilter, setDietaryFilter] = useState('all'); // 'all', 'Pure Veg', 'Jain'
  const [onlyTrialAvailable, setOnlyTrialAvailable] = useState(false);
  const [selectedArea, setSelectedArea] = useState('all');

  // Trial Meal Modal state
  const [trialTarget, setTrialTarget] = useState(null);
  const [trialName, setTrialName] = useState(currentUser?.name || '');
  const [trialPhone, setTrialPhone] = useState('');
  const [trialDate, setTrialDate] = useState('Today - Lunch');
  const [trialNote, setTrialNote] = useState('');
  const [trialSubmitted, setTrialSubmitted] = useState(false);
  const [submittingTrial, setSubmittingTrial] = useState(false);

  const fetchMesses = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { category: 'food' };
      if (dietaryFilter !== 'all') params.dietary = dietaryFilter;
      if (onlyTrialAvailable) params.trial_available = 'true';
      if (selectedArea !== 'all') params.area = selectedArea;

      const res = await api.getListings(params);
      setMessListings(res.data || []);
    } catch (err) {
      setError('Could not load mess & tiffin services from server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMesses();
  }, [dietaryFilter, onlyTrialAvailable, selectedArea]);

  const handleBookTrial = async (e) => {
    e.preventDefault();
    if (!trialTarget) return;
    setSubmittingTrial(true);
    try {
      await api.createEnquiry({
        listing_id: trialTarget.id,
        name: trialName,
        phone: trialPhone,
        enquiry_type: 'trial_meal',
        preferred_date: trialDate,
        message: trialNote || `Booking trial meal (${trialDate}) at ${trialTarget.name}`
      });
      setTrialSubmitted(true);
    } catch (err) {
      alert(err.message || 'Could not submit trial meal request.');
    } finally {
      setSubmittingTrial(false);
    }
  };

  return (
    <section id="food" className="py-20 sm:py-24 bg-[#FAF8F5] relative border-t border-black/[0.05]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-xs font-extrabold uppercase tracking-wider mb-3">
              <Utensils className="w-3.5 h-3.5" />
              <span>Daily Mess & Tiffin Services</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold font-display tracking-tight text-[#121417]">
              Mess & Tiffin Discovery.
            </h2>
          </div>
          <p className="text-sm sm:text-base text-stone-600 max-w-md font-medium">
            Compare monthly thali subscriptions, weekly passes, Pure Veg & Jain kitchens, and book a single-day trial meal before paying for a full month.
          </p>
        </div>

        {/* Filter Bar */}
        <div className="bg-white rounded-3xl p-4 sm:p-5 border border-stone-200/90 shadow-xs mb-8 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all', label: 'All Kitchens' },
              { id: 'Pure Veg', label: 'Pure Veg Only' },
              { id: 'Jain', label: 'Jain Available' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setDietaryFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                  dietaryFilter === tab.id
                    ? 'bg-[#121417] text-[#D2FC00]'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                {tab.label}
              </button>
            ))}

            <button
              onClick={() => setOnlyTrialAvailable(!onlyTrialAvailable)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                onlyTrialAvailable
                  ? 'bg-emerald-900 text-white border-emerald-900'
                  : 'bg-stone-100 text-stone-700 border-stone-200 hover:bg-stone-200'
              }`}
            >
              Trial Meal Available
            </button>
          </div>

          <select
            value={selectedArea}
            onChange={(e) => setSelectedArea(e.target.value)}
            className="px-3.5 py-1.5 rounded-xl bg-stone-100 border border-stone-200 text-xs font-bold text-stone-800 cursor-pointer"
          >
            <option value="all">All Indore Hubs</option>
            <option value="Khandwa Road">IET-DAVV / Khandwa Road</option>
            <option value="Bhawarkua">Bhawarkua & Indrapuri</option>
            <option value="Vijay Nagar">Vijay Nagar</option>
            <option value="Rau">Rau</option>
          </select>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="bg-white rounded-3xl p-12 border border-stone-200 text-center text-sm font-bold text-stone-500">
            Loading verified Indore messes & tiffin kitchens...
          </div>
        ) : error ? (
          <div className="bg-rose-50 rounded-3xl p-8 border border-rose-200 text-center">
            <p className="text-sm font-bold text-rose-900">{error}</p>
            <button
              onClick={fetchMesses}
              className="mt-3 px-4 py-2 rounded-xl bg-[#121417] text-white text-xs font-bold cursor-pointer"
            >
              Retry Connection
            </button>
          </div>
        ) : messListings.length === 0 ? (
          <div className="bg-white rounded-3xl p-10 border border-stone-200 text-center">
            <h4 className="text-base font-bold text-stone-900">No mess or tiffin matches this filter</h4>
            <button
              onClick={() => {
                setDietaryFilter('all');
                setOnlyTrialAvailable(false);
                setSelectedArea('all');
              }}
              className="mt-3 px-4 py-2 rounded-xl bg-[#121417] text-white text-xs font-bold cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {messListings.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-3xl p-6 border border-stone-200/90 shadow-xs hover:shadow-xl transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="px-2.5 py-0.5 rounded-md bg-[#121417] text-[#D2FC00] text-[10px] font-extrabold uppercase tracking-wider">
                      {item.subcategory || 'Mess & Food'} · {item.area}
                    </span>
                    <div className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-stone-100 text-xs font-bold">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      <span>{item.rating || '4.6'}</span>
                    </div>
                  </div>

                  <h3 className="text-xl font-extrabold font-display text-stone-900 mb-1">
                    {item.name}
                  </h3>
                  <p className="text-xs text-stone-500 mb-3">{item.address}</p>

                  {/* Pricing Matrix */}
                  <div className="grid grid-cols-3 gap-2 bg-stone-50 p-3 rounded-2xl border border-stone-200/80 mb-4 text-center">
                    <div>
                      <span className="block text-[10px] uppercase font-bold text-stone-400">Monthly</span>
                      <span className="text-sm font-black text-stone-900">
                        {item.price_period === 'month' ? `₹${item.price.toLocaleString('en-IN')}` : 'Walk-in'}
                      </span>
                    </div>
                    <div className="border-x border-stone-200">
                      <span className="block text-[10px] uppercase font-bold text-stone-400">Weekly</span>
                      <span className="text-sm font-black text-stone-900">
                        {item.weekly_price ? `₹${item.weekly_price}` : '—'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase font-bold text-stone-400">Per Meal</span>
                      <span className="text-sm font-black text-emerald-700">
                        ₹{item.per_meal_price || item.trial_meal_price || item.price}
                      </span>
                    </div>
                  </div>

                  {/* Menu Summary */}
                  {item.menu_summary && (
                    <div className="mb-3 p-3 rounded-xl bg-amber-50/70 border border-amber-200/70">
                      <span className="block text-[10px] font-extrabold uppercase text-amber-900 mb-0.5">
                        Today's Typical Thali / Menu
                      </span>
                      <p className="text-xs text-stone-800 leading-relaxed">{item.menu_summary}</p>
                    </div>
                  )}

                  {/* Meal Timings */}
                  {item.meal_timings && (
                    <div className="flex items-center gap-1.5 text-xs text-stone-600 mb-3">
                      <Clock className="w-3.5 h-3.5 text-stone-400 flex-shrink-0" />
                      <span>{item.meal_timings}</span>
                    </div>
                  )}

                  {/* Dietary Badges */}
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {(item.dietary_options?.length ? item.dietary_options : item.amenities?.slice(0, 3) || []).map((tag, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Actions */}
                <div className="pt-4 border-t border-stone-100 flex items-center justify-between gap-2">
                  <button
                    onClick={() => onViewDetails(item)}
                    className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold cursor-pointer"
                  >
                    Reviews & Info
                  </button>

                  {item.trial_meal_available ? (
                    <button
                      onClick={() => {
                        setTrialTarget(item);
                        setTrialSubmitted(false);
                      }}
                      className="px-4 py-2 rounded-xl bg-[#121417] hover:bg-black text-[#D2FC00] text-xs font-extrabold cursor-pointer shadow-xs"
                    >
                      Book Trial Meal (₹{item.trial_meal_price || 70})
                    </button>
                  ) : (
                    <button
                      onClick={() => onContact(item)}
                      className="px-4 py-2 rounded-xl bg-[#121417] hover:bg-black text-white text-xs font-bold cursor-pointer"
                    >
                      Contact Kitchen
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Trial Meal Enquiry Modal */}
      {trialTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setTrialTarget(null)}
        >
          <div
            className="relative w-full max-w-md bg-white rounded-3xl p-6 sm:p-7 border border-stone-200 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setTrialTarget(null)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {trialSubmitted ? (
              <div className="text-center py-6 space-y-3">
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto font-bold text-xl">
                  ✓
                </div>
                <h4 className="text-xl font-extrabold font-display text-stone-900">
                  Trial Meal Requested!
                </h4>
                <p className="text-xs text-stone-600">
                  Your trial slot for <strong>{trialTarget.name}</strong> has been logged. You can also message them on WhatsApp to confirm delivery or dine-in time.
                </p>
                <button
                  onClick={() => setTrialTarget(null)}
                  className="px-5 py-2 rounded-xl bg-[#121417] text-white text-xs font-bold cursor-pointer"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleBookTrial} className="space-y-4">
                <div>
                  <span className="px-2 py-0.5 rounded bg-[#D2FC00] text-black text-[10px] font-black uppercase">
                    Zero Commitment Trial
                  </span>
                  <h3 className="text-xl font-extrabold font-display text-stone-900 mt-1">
                    Try 1 Meal at {trialTarget.name}
                  </h3>
                  <p className="text-xs text-stone-500">
                    Trial price: ₹{trialTarget.trial_meal_price || 70} · Pay directly at kitchen or on tiffin delivery
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-stone-600 mb-1">Your Name</label>
                  <input
                    type="text"
                    required
                    value={trialName}
                    onChange={(e) => setTrialName(e.target.value)}
                    placeholder="e.g. Rohan Sharma"
                    className="w-full px-3.5 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs sm:text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-stone-600 mb-1">WhatsApp / Phone Number</label>
                  <input
                    type="tel"
                    required
                    value={trialPhone}
                    onChange={(e) => setTrialPhone(e.target.value)}
                    placeholder="98XXXXXXXX"
                    className="w-full px-3.5 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs sm:text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-stone-600 mb-1">Preferred Slot</label>
                  <select
                    value={trialDate}
                    onChange={(e) => setTrialDate(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs sm:text-sm"
                  >
                    <option value="Today - Lunch (12:30 PM)">Today - Lunch (12:30 PM)</option>
                    <option value="Today - Dinner (8:00 PM)">Today - Dinner (8:00 PM)</option>
                    <option value="Tomorrow - Lunch">Tomorrow - Lunch</option>
                    <option value="Tomorrow - Dinner">Tomorrow - Dinner</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-stone-600 mb-1">Dietary Preference / Hostel Address</label>
                  <input
                    type="text"
                    value={trialNote}
                    onChange={(e) => setTrialNote(e.target.value)}
                    placeholder="e.g. Jain thali / Deliver to Gate 2 Hostel"
                    className="w-full px-3.5 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs sm:text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingTrial}
                  className="w-full py-3 rounded-xl bg-[#121417] hover:bg-black text-[#D2FC00] font-extrabold text-xs sm:text-sm cursor-pointer"
                >
                  {submittingTrial ? 'Sending Request...' : 'Confirm Trial Meal Request'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
