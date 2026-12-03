import React, { useState } from 'react';
import { X, Sparkles, AlertCircle, MapPin, Navigation } from 'lucide-react';
import { api } from '../services/api';

const GEM_CATEGORIES = [
  'Hidden Cafes',
  'Budget Food Spots',
  'Quiet Study Places',
  'Affordable Shopping',
  'Local Street Food',
  'Peaceful Hangout Spots',
  'Student-Friendly Places',
];

const AREA_OPTIONS = [
  'Khandwa Road',
  'Bhawarkua',
  'Vijay Nagar',
  'Rau',
  'Palasia',
  'Rajwada',
];

export function SuggestGemModal({ isOpen, onClose, currentUser, onOpenAuth, onGemCreated }) {
  const [formData, setFormData] = useState({
    name: '',
    gem_category: GEM_CATEGORIES[0],
    area: AREA_OPTIONS[0],
    address: '',
    budget_note: '',
    price: '',
    description: '',
    photo: '',
  });
  const [coords, setCoords] = useState({ latitude: null, longitude: null });
  const [locating, setLocating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedGem, setSubmittedGem] = useState(null);

  if (!isOpen) return null;

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setErrorMsg('Browser geolocation is unavailable.');
      return;
    }
    setLocating(true);
    setErrorMsg('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        });
        setLocating(false);
      },
      () => {
        setErrorMsg('Location access declined. You can still submit using the hub area.');
        setLocating(false);
      },
      { timeout: 8000 }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      setErrorMsg('Please log in to suggest a hidden gem.');
      return;
    }

    setLoading(true);
    setErrorMsg('');

    try {
      const payload = {
        name: formData.name.trim(),
        gem_category: formData.gem_category,
        area: formData.area,
        address: formData.address.trim(),
        budget_note: formData.budget_note.trim(),
        price: formData.price !== '' ? Number(formData.price) : undefined,
        description: formData.description.trim(),
        photo: formData.photo.trim() || undefined,
        ...(coords.latitude !== null && coords.longitude !== null ? coords : {}),
      };
      const res = await api.suggestHiddenGem(payload);
      setSubmittedGem(res.data);
      if (onGemCreated && res.data) {
        onGemCreated(res.data);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Could not submit hidden gem. Please check details and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetAndClose = () => {
    setSubmittedGem(null);
    setErrorMsg('');
    setCoords({ latitude: null, longitude: null });
    setFormData({
      name: '',
      gem_category: GEM_CATEGORIES[0],
      area: AREA_OPTIONS[0],
      address: '',
      budget_note: '',
      price: '',
      description: '',
      photo: '',
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={handleResetAndClose}
    >
      <div
        className="relative w-full max-w-lg bg-white rounded-3xl overflow-hidden shadow-2xl border border-stone-200 p-6 sm:p-8 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={handleResetAndClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 flex items-center justify-center cursor-pointer transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {submittedGem ? (
          <div className="text-center py-6 space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto text-2xl font-bold">
              ✓
            </div>
            <h3 className="text-2xl font-extrabold font-display text-stone-900">
              Hidden Gem Added!
            </h3>
            <p className="text-xs sm:text-sm text-stone-600 max-w-sm mx-auto leading-relaxed">
              <span className="font-bold text-stone-900">{submittedGem.name}</span> is now discoverable in Hidden Gems & on the NearU Leaflet map.
            </p>
            <button
              type="button"
              onClick={handleResetAndClose}
              className="mt-2 px-6 py-2.5 rounded-xl bg-[#121417] text-white font-bold text-xs cursor-pointer hover:bg-black"
            >
              Back to Discovery
            </button>
          </div>
        ) : (
          <div>
            <div className="mb-5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#D2FC00] text-black text-[11px] font-extrabold uppercase tracking-wider">
                <Sparkles className="w-3 h-3" /> Community Discovery
              </span>
              <h3 className="text-2xl font-extrabold font-display text-stone-900 mt-2">
                Suggest a Hidden Gem
              </h3>
              <p className="text-xs text-stone-500 mt-1">
                Share a lesser-known cafe, quiet study spot, budget food joint, or student-friendly hangout in Indore.
              </p>
            </div>

            {!currentUser && (
              <div className="mb-4 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3">
                <p className="text-xs font-semibold text-amber-900">
                  Log in as a student or resident to prevent spam and publish gems.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    if (onOpenAuth) onOpenAuth();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#121417] text-white text-xs font-bold shrink-0 cursor-pointer"
                >
                  Sign In
                </button>
              </div>
            )}

            {errorMsg && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold text-stone-700 uppercase tracking-wider mb-1 font-mono">
                  Place Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Banyan Tree Reading Lawn"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200 text-xs sm:text-sm text-stone-900 focus:outline-none focus:border-stone-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 uppercase tracking-wider mb-1 font-mono">
                    Gem Category *
                  </label>
                  <select
                    value={formData.gem_category}
                    onChange={(e) => setFormData({ ...formData, gem_category: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-stone-50 border border-stone-200 text-xs sm:text-sm text-stone-900 focus:outline-none"
                  >
                    {GEM_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-stone-700 uppercase tracking-wider mb-1 font-mono">
                    Locality / Hub *
                  </label>
                  <select
                    value={formData.area}
                    onChange={(e) => setFormData({ ...formData, area: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-stone-50 border border-stone-200 text-xs sm:text-sm text-stone-900 focus:outline-none"
                  >
                    {AREA_OPTIONS.map((area) => (
                      <option key={area} value={area}>{area}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-stone-700 uppercase tracking-wider mb-1 font-mono">
                  Address / Landmark
                </label>
                <input
                  type="text"
                  placeholder="e.g. Lane behind Tower Square, Bhawarkua"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200 text-xs sm:text-sm text-stone-900 focus:outline-none focus:border-stone-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 uppercase tracking-wider mb-1 font-mono">
                    Approx. Budget Note
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Under ₹120 per person"
                    value={formData.budget_note}
                    onChange={(e) => setFormData({ ...formData, budget_note: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200 text-xs sm:text-sm text-stone-900 focus:outline-none focus:border-stone-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 uppercase tracking-wider mb-1 font-mono">
                    Typical Spend (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 120 (0 if free)"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200 text-xs sm:text-sm text-stone-900 focus:outline-none focus:border-stone-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-stone-700 uppercase tracking-wider mb-1 font-mono">
                  Why Students Love It *
                </label>
                <textarea
                  required
                  rows="3"
                  placeholder="Mention quiet seating, plugs, food quality, timings, or student discounts..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200 text-xs sm:text-sm text-stone-900 focus:outline-none focus:border-stone-900"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-stone-700 uppercase tracking-wider mb-1 font-mono">
                  Photo URL (Optional)
                </label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={formData.photo}
                  onChange={(e) => setFormData({ ...formData, photo: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200 text-xs sm:text-sm text-stone-900 focus:outline-none focus:border-stone-900"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleUseLocation}
                  disabled={locating}
                  className="px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5 text-emerald-600" />
                  <span>
                    {coords.latitude !== null
                      ? `Pinned (${coords.latitude.toFixed(3)}, ${coords.longitude.toFixed(3)})`
                      : locating
                        ? 'Detecting GPS...'
                        : 'Pin My Exact Location'}
                  </span>
                </button>
                <span className="text-[11px] text-stone-400 inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> Duplicate spots auto-checked
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleResetAndClose}
                  className="px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || !currentUser}
                  className="px-6 py-2.5 rounded-xl bg-[#121417] hover:bg-black text-white font-bold text-xs cursor-pointer disabled:opacity-50"
                >
                  {loading ? 'Submitting...' : 'Publish Hidden Gem'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
