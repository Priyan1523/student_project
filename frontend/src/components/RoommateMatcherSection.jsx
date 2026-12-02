import React, { useState, useEffect } from 'react';
import { Users, Sparkles, ShieldCheck, Send, PlusCircle, Check, X, Moon, Sun, Utensils, MapPin } from 'lucide-react';
import { api } from '../services/api';

export function RoommateMatcherSection({ currentUser, onOpenAuth }) {
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [localityFilter, setLocalityFilter] = useState('all');
  const [foodFilter, setFoodFilter] = useState('all');
  const [sleepFilter, setSleepFilter] = useState('all');

  // Create/Edit Profile Modal
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({
    preferred_locality: 'Khandwa Road',
    budget_min: 4500,
    budget_max: 6500,
    move_in_date: 'Immediate',
    accommodation_type: 'PG / 2-Sharing Flat',
    sleep_schedule: 'Night Owl',
    cleanliness: 'Very Neat',
    food_preference: 'Pure Veg',
    smoking_drinking: 'Strictly No',
    study_habit: 'Late Night Coding & Exam Prep',
    gender_preference: 'Same Gender',
    college_or_company: 'IET-DAVV',
    bio: ''
  });
  const [savingProfile, setSavingProfile] = useState(false);

  // Interest Request Modal
  const [requestTarget, setRequestTarget] = useState(null);
  const [requestMsg, setRequestMsg] = useState('');
  const [requestContact, setRequestContact] = useState('');
  const [requestStatus, setRequestStatus] = useState('');

  const loadProfiles = async () => {
    setLoading(true);
    try {
      const res = await api.getRoommateProfiles({
        locality: localityFilter,
        food_preference: foodFilter,
        sleep_schedule: sleepFilter
      });
      setProfiles(res.data || []);
    } catch (err) {
      console.error('Error loading roommate profiles:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfiles();
  }, [localityFilter, foodFilter, sleepFilter]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api.saveRoommateProfile(profileForm);
      setIsProfileModalOpen(false);
      loadProfiles();
    } catch (err) {
      alert(err.message || 'Failed to save profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSendInterest = async (e) => {
    e.preventDefault();
    if (!requestTarget) return;
    try {
      const res = await api.sendRoommateRequest({
        profile_id: requestTarget.id,
        message: requestMsg,
        contact_note: requestContact
      });
      setRequestStatus(res.message || 'Interest sent!');
      setTimeout(() => {
        setRequestTarget(null);
        setRequestStatus('');
        setRequestMsg('');
      }, 1500);
    } catch (err) {
      setRequestStatus(err.message || 'Could not send request');
    }
  };

  return (
    <section id="roommates" className="py-20 sm:py-24 bg-[#F5F2EB] relative border-t border-black/[0.05]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#121417] text-[#D2FC00] text-xs font-bold uppercase tracking-wider mb-3">
              <Users className="w-3.5 h-3.5" />
              <span>Privacy-First Compatibility</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold font-display tracking-tight text-[#121417]">
              Find a Compatible Roommate.
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <p className="text-xs sm:text-sm text-stone-600 max-w-xs font-medium">
              Match by sleep schedule, Pure Veg/Jain habits, and locality without exposing your phone number publicly.
            </p>
            <button
              onClick={() => {
                if (!currentUser) {
                  onOpenAuth('login');
                } else {
                  setIsProfileModalOpen(true);
                }
              }}
              className="px-4 py-2.5 rounded-2xl bg-[#121417] hover:bg-black text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer shadow-sm"
            >
              <PlusCircle className="w-4 h-4 text-[#D2FC00]" />
              <span>{currentUser ? 'Post / Edit My Roommate Card' : 'Login to Post Profile'}</span>
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-3xl p-4 sm:p-5 border border-stone-200/90 shadow-xs mb-8 flex flex-wrap items-center gap-3">
          <span className="text-xs font-bold text-stone-500">Filter Compatibility:</span>

          <select
            value={localityFilter}
            onChange={(e) => setLocalityFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-stone-100 border border-stone-200 text-xs font-bold text-stone-800 cursor-pointer"
          >
            <option value="all">Locality: All Indore</option>
            <option value="Khandwa Road">Khandwa Road (DAVV)</option>
            <option value="Bhawarkua">Bhawarkua</option>
            <option value="Vijay Nagar">Vijay Nagar</option>
            <option value="Rau">Rau</option>
            <option value="Vallabh Nagar">Vallabh Nagar (SGSITS)</option>
          </select>

          <select
            value={foodFilter}
            onChange={(e) => setFoodFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-stone-100 border border-stone-200 text-xs font-bold text-stone-800 cursor-pointer"
          >
            <option value="all">Diet: Any</option>
            <option value="Pure Veg">Pure Veg</option>
            <option value="Jain">Jain</option>
          </select>

          <select
            value={sleepFilter}
            onChange={(e) => setSleepFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-stone-100 border border-stone-200 text-xs font-bold text-stone-800 cursor-pointer"
          >
            <option value="all">Routine: Any</option>
            <option value="Early Bird">Early Bird</option>
            <option value="Night Owl">Night Owl</option>
            <option value="Flexible">Flexible</option>
          </select>
        </div>

        {/* Cards */}
        {loading ? (
          <div className="bg-white rounded-3xl p-10 border border-stone-200 text-center text-sm font-bold text-stone-500">
            Calculating roommate compatibility scores...
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {profiles.map((p) => (
              <div
                key={p.id}
                className="bg-white rounded-3xl p-6 border border-stone-200/90 shadow-xs hover:shadow-xl transition-all flex flex-col justify-between"
              >
                <div>
                  {/* Top Compatibility & Locality */}
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className="px-2.5 py-1 rounded-full bg-[#D2FC00] text-black text-xs font-black">
                      {p.compatibility_score}% Match
                    </span>
                    <span className="text-xs font-bold text-stone-600 bg-stone-100 px-2.5 py-1 rounded-lg flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-stone-500" />
                      <span>{p.preferred_locality}</span>
                    </span>
                  </div>

                  {/* User Identity */}
                  <div className="mb-3">
                    <div className="flex items-center gap-2">
                      <h3 className="text-xl font-extrabold font-display text-stone-900">
                        {p.display_name}
                      </h3>
                      {p.is_user_verified && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-black">
                          <Check className="w-3 h-3 stroke-[3]" /> Verified ID
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-stone-500">
                      {p.college_or_company} · Move-in: {p.move_in_date}
                    </p>
                  </div>

                  {/* Budget Box */}
                  <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200/80 mb-4 flex items-center justify-between text-xs">
                    <span className="font-bold text-stone-500">Target Share Budget:</span>
                    <span className="font-black text-sm text-stone-900">
                      ₹{Number(p.budget_min).toLocaleString('en-IN')} – ₹{Number(p.budget_max).toLocaleString('en-IN')}/mo
                    </span>
                  </div>

                  {/* Lifestyle Pills */}
                  <div className="flex flex-wrap gap-1.5 mb-4 text-[11px] font-bold">
                    <span className="px-2.5 py-1 rounded-lg bg-stone-100 text-stone-800">
                      {p.sleep_schedule}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-900">
                      {p.food_preference}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-stone-100 text-stone-800">
                      {p.cleanliness}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-stone-100 text-stone-800">
                      {p.smoking_drinking}
                    </span>
                  </div>

                  <p className="text-xs text-stone-600 leading-relaxed mb-4">
                    “{p.bio}”
                  </p>

                  {/* Compatibility Explanation */}
                  {Array.isArray(p.compatibility_reasons) && p.compatibility_reasons.length > 0 && (
                    <div className="p-2.5 rounded-xl bg-lime-50 border border-lime-200 text-[11px] text-stone-800 mb-4">
                      <strong className="font-extrabold">Why you match:</strong> {p.compatibility_reasons.join(' • ')}
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-stone-100 flex items-center justify-between">
                  <span className="text-[11px] text-stone-400 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Phone hidden for privacy</span>
                  </span>
                  <button
                    onClick={() => {
                      if (!currentUser) {
                        onOpenAuth('login');
                      } else {
                        setRequestTarget(p);
                        setRequestStatus('');
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-[#121417] hover:bg-black text-white text-xs font-bold cursor-pointer flex items-center gap-1.5"
                  >
                    <Send className="w-3 h-3 text-[#D2FC00]" />
                    <span>Connect</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create/Edit Roommate Profile Modal */}
      {isProfileModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setIsProfileModalOpen(false)}
        >
          <div
            className="relative w-full max-w-lg bg-white rounded-3xl p-6 sm:p-7 border border-stone-200 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setIsProfileModalOpen(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <h3 className="text-xl font-extrabold font-display text-stone-900 mb-1">
              Your Roommate Compatibility Card
            </h3>
            <p className="text-xs text-stone-500 mb-4">
              Your email and phone number are never shown publicly. You decide which requests to accept.
            </p>

            <form onSubmit={handleSaveProfile} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase text-stone-600 mb-1">Target Locality</label>
                  <select
                    value={profileForm.preferred_locality}
                    onChange={(e) => setProfileForm({ ...profileForm, preferred_locality: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
                  >
                    <option value="Khandwa Road">Khandwa Road (DAVV)</option>
                    <option value="Bhawarkua">Bhawarkua</option>
                    <option value="Vijay Nagar">Vijay Nagar</option>
                    <option value="Rau">Rau</option>
                    <option value="Vallabh Nagar">Vallabh Nagar (SGSITS)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold uppercase text-stone-600 mb-1">College / Company</label>
                  <input
                    type="text"
                    required
                    value={profileForm.college_or_company}
                    onChange={(e) => setProfileForm({ ...profileForm, college_or_company: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase text-stone-600 mb-1">Min Budget (₹)</label>
                  <input
                    type="number"
                    value={profileForm.budget_min}
                    onChange={(e) => setProfileForm({ ...profileForm, budget_min: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase text-stone-600 mb-1">Max Budget (₹)</label>
                  <input
                    type="number"
                    value={profileForm.budget_max}
                    onChange={(e) => setProfileForm({ ...profileForm, budget_max: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-bold uppercase text-stone-600 mb-1">Sleep Schedule</label>
                  <select
                    value={profileForm.sleep_schedule}
                    onChange={(e) => setProfileForm({ ...profileForm, sleep_schedule: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl bg-stone-50 border border-stone-200"
                  >
                    <option value="Early Bird">Early Bird</option>
                    <option value="Night Owl">Night Owl</option>
                    <option value="Flexible">Flexible</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold uppercase text-stone-600 mb-1">Diet</label>
                  <select
                    value={profileForm.food_preference}
                    onChange={(e) => setProfileForm({ ...profileForm, food_preference: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl bg-stone-50 border border-stone-200"
                  >
                    <option value="Pure Veg">Pure Veg</option>
                    <option value="Jain">Jain</option>
                    <option value="Eggetarian">Eggetarian</option>
                    <option value="Any">Any</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold uppercase text-stone-600 mb-1">Cleanliness</label>
                  <select
                    value={profileForm.cleanliness}
                    onChange={(e) => setProfileForm({ ...profileForm, cleanliness: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl bg-stone-50 border border-stone-200"
                  >
                    <option value="Very Neat">Very Neat</option>
                    <option value="Neat & Organized">Organized</option>
                    <option value="Chill">Chill</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold uppercase text-stone-600 mb-1">Short Bio & Study Vibe</label>
                <textarea
                  rows={3}
                  required
                  value={profileForm.bio}
                  onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                  placeholder="Tell potential roommates about your study routine, move-in date, and flat preferences..."
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
                />
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className="w-full py-3 rounded-xl bg-[#121417] text-[#D2FC00] font-extrabold text-xs sm:text-sm cursor-pointer"
              >
                {savingProfile ? 'Saving Profile...' : 'Publish Roommate Profile'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Send Interest Request Modal */}
      {requestTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setRequestTarget(null)}
        >
          <div
            className="relative w-full max-w-md bg-white rounded-3xl p-6 border border-stone-200 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setRequestTarget(null)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <h3 className="text-lg font-extrabold font-display text-stone-900">
              Send Roommate Request to {requestTarget.display_name}
            </h3>
            <p className="text-xs text-stone-500 mt-0.5 mb-4">
              Introduce yourself and share how they can reach you if interested.
            </p>

            {requestStatus && (
              <div className="mb-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
                {requestStatus}
              </div>
            )}

            <form onSubmit={handleSendInterest} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold uppercase text-stone-600 mb-1">Your Intro Message</label>
                <textarea
                  rows={3}
                  required
                  value={requestMsg}
                  onChange={(e) => setRequestMsg(e.target.value)}
                  placeholder="Hey! Also joining IET-DAVV this semester and looking for a 2-sharing PG on Khandwa Road..."
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
                />
              </div>
              <div>
                <label className="block font-bold uppercase text-stone-600 mb-1">Your Instagram / WhatsApp (Shared Privately)</label>
                <input
                  type="text"
                  value={requestContact}
                  onChange={(e) => setRequestContact(e.target.value)}
                  placeholder="e.g. @yourhandle or 98XXXXXXXX"
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#121417] text-[#D2FC00] font-extrabold cursor-pointer"
              >
                Send Private Interest Request
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
