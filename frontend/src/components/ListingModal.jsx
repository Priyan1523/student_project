import React, { useState, useEffect } from 'react';
import { X, Star, MapPin, Phone, ShieldCheck, Check, Clock, Info, Flag, ThumbsUp, MessageSquarePlus, Users, Sparkles, AlertCircle } from 'lucide-react';
import { api } from '../services/api';

const CROWD_OPTIONS = ['Low Crowd', 'Moderate Crowd', 'High Crowd'];

const formatTimeAgo = (isoDate) => {
  if (!isoDate) return '';
  const diffMins = Math.max(0, Math.round((Date.now() - new Date(isoDate).getTime()) / 60000));
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  return `${Math.round(diffMins / 60)}h ago`;
};

export function ListingModal({
  listing,
  onClose,
  onContact,
  onOpenReview,
  currentUser,
  onOpenAuth,
  onListingUpdated,
}) {
  const [reviews, setReviews] = useState([]);
  const [aspectAverages, setAspectAverages] = useState(null);
  const [reportSent, setReportSent] = useState(false);

  // Live Crowd & Wait Time State
  const [crowdSummary, setCrowdSummary] = useState(listing?.crowd_summary || null);
  const [recentCrowdReports, setRecentCrowdReports] = useState([]);
  const [crowdLoading, setCrowdLoading] = useState(false);
  const [crowdLevel, setCrowdLevel] = useState('Moderate Crowd');
  const [waitMinutes, setWaitMinutes] = useState('');
  const [crowdNote, setCrowdNote] = useState('');
  const [crowdSubmitting, setCrowdSubmitting] = useState(false);
  const [crowdError, setCrowdError] = useState('');
  const [crowdSuccess, setCrowdSuccess] = useState('');

  // Hidden Gem Recommendation State
  const [gemCount, setGemCount] = useState(listing?.recommendation_count || 0);
  const [gemRecommended, setGemRecommended] = useState(false);
  const [gemSubmitting, setGemSubmitting] = useState(false);

  useEffect(() => {
    if (listing && listing.id) {
      setReportSent(false);
      setCrowdSummary(listing.crowd_summary || null);
      setCrowdError('');
      setCrowdSuccess('');
      setWaitMinutes('');
      setCrowdNote('');
      setGemCount(listing.recommendation_count || 0);
      setGemRecommended(false);
      setCrowdLoading(true);

      api.getListingReviews(listing.id)
        .then((res) => {
          setReviews(res.data || []);
          setAspectAverages(res.aspect_averages || listing.aspect_ratings || null);
        })
        .catch(() => {
          setReviews([]);
        });

      api.getListingCrowd(listing.id)
        .then((res) => {
          if (res.summary) setCrowdSummary(res.summary);
          setRecentCrowdReports(res.recent_reports || []);
        })
        .catch(() => {})
        .finally(() => setCrowdLoading(false));
    }
  }, [listing]);

  const handleCrowdSubmit = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      setCrowdError('Please sign in first to submit a community crowd update.');
      return;
    }
    setCrowdSubmitting(true);
    setCrowdError('');
    setCrowdSuccess('');

    try {
      const payload = {
        crowd_level: crowdLevel,
        wait_time_minutes: waitMinutes !== '' ? Number(waitMinutes) : undefined,
        note: crowdNote.trim(),
      };
      const res = await api.submitListingCrowd(listing.id, payload);
      if (res.summary) setCrowdSummary(res.summary);
      if (res.data) setRecentCrowdReports((prev) => [res.data, ...prev].slice(0, 8));
      setCrowdSuccess(res.message || 'Crowd update recorded.');
      setWaitMinutes('');
      setCrowdNote('');
      if (onListingUpdated) onListingUpdated();
    } catch (err) {
      setCrowdError(err.message || 'Could not submit crowd update right now.');
    } finally {
      setCrowdSubmitting(false);
    }
  };

  const handleRecommendGem = async () => {
    if (!currentUser) {
      if (onOpenAuth) onOpenAuth();
      return;
    }
    setGemSubmitting(true);
    try {
      const res = await api.toggleGemRecommend(listing.id);
      setGemRecommended(Boolean(res.recommended));
      setGemCount(res.recommendation_count ?? gemCount);
      if (onListingUpdated) onListingUpdated();
    } catch (err) {
      console.error('Recommend failed:', err);
    } finally {
      setGemSubmitting(false);
    }
  };

  if (!listing) return null;

  const photos = Array.isArray(listing.photos) && listing.photos.length > 0
    ? listing.photos
    : (Array.isArray(listing.images) && listing.images.length > 0
      ? listing.images
      : ['https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80']);

  const amenities = Array.isArray(listing.amenities) ? listing.amenities : [];
  const rules = Array.isArray(listing.rules) ? listing.rules : [];

  const handleReportListing = async () => {
    try {
      await api.submitReport({
        target_type: 'listing',
        target_id: listing.id,
        reason: 'Inaccurate price or availability reported by student'
      });
      setReportSent(true);
    } catch (err) {
      console.error('Report failed:', err);
    }
  };

  const handleUpvoteReview = async (reviewId) => {
    try {
      const res = await api.upvoteReview(reviewId);
      setReviews((prev) =>
        prev.map((r) => (r.id === reviewId ? { ...r, upvotes: res.upvotes } : r))
      );
    } catch (err) {
      console.error('Upvote error:', err);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div 
        className="relative w-full max-w-3xl bg-white rounded-3xl overflow-hidden shadow-2xl border border-stone-200 max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Header with Close Button */}
        <div className="relative h-56 sm:h-64 bg-stone-900 overflow-hidden flex-shrink-0">
          <img 
            src={photos[0]} 
            alt={listing.name} 
            className="w-full h-full object-cover opacity-90"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent"></div>

          <button 
            onClick={onClose}
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/60 hover:bg-black text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="px-2.5 py-0.5 rounded-md bg-[#D2FC00] text-black text-xs font-black uppercase tracking-wider">
                  {listing.subcategory || listing.type || listing.category}
                </span>
                <span className="px-2.5 py-0.5 rounded-md bg-emerald-500 text-white text-[10px] font-bold flex items-center gap-1">
                  <Check className="w-3 h-3 stroke-[3]" /> {listing.verification_label || 'Verified'}
                </span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-extrabold font-display text-white">{listing.name}</h3>
              <p className="text-xs text-stone-300 flex items-center gap-1 mt-0.5">
                <MapPin className="w-3.5 h-3.5 text-[#D2FC00]" />
                <span>{listing.address || listing.locationText}</span>
              </p>
            </div>

            <div className="bg-white/95 backdrop-blur-sm px-3 py-1.5 rounded-xl flex items-center gap-1.5 shadow-md flex-shrink-0">
              <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
              <span className="text-sm font-extrabold text-stone-900">{listing.rating || 'New'}</span>
              <span className="text-[11px] text-stone-500">({reviews.length || listing.review_count || 0})</span>
            </div>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Key Quick Matrix */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-stone-50 p-3 rounded-2xl border border-stone-200">
              <span className="text-[10px] uppercase font-bold text-stone-400">Base Price / Rent</span>
              <p className="text-base font-extrabold text-stone-900 mt-0.5">
                {listing.price === 0 ? 'Walk-in' : `₹${listing.price.toLocaleString('en-IN')}`}
                <span className="text-xs font-normal text-stone-500">/{listing.price_period || 'month'}</span>
              </p>
            </div>

            <div className="bg-stone-50 p-3 rounded-2xl border border-stone-200">
              <span className="text-[10px] uppercase font-bold text-stone-400">Security Deposit</span>
              <p className="text-sm font-extrabold text-stone-900 mt-1">
                {listing.security_deposit !== null && listing.security_deposit !== undefined
                  ? `₹${Number(listing.security_deposit).toLocaleString('en-IN')}`
                  : 'Not specified'}
              </p>
            </div>

            <div className="bg-stone-50 p-3 rounded-2xl border border-stone-200">
              <span className="text-[10px] uppercase font-bold text-stone-400">Curfew / Timings</span>
              <p className="text-xs font-bold text-stone-900 mt-1 truncate">
                {listing.curfew_time || listing.meal_timings || 'Standard'}
              </p>
            </div>

            <div className="bg-stone-50 p-3 rounded-2xl border border-stone-200">
              <span className="text-[10px] uppercase font-bold text-stone-400">Availability</span>
              <p className="text-xs font-bold text-emerald-700 mt-1 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                <span>{listing.statusText || 'Available'}</span>
              </p>
            </div>
          </div>

          {/* Transparent Extra Charges Breakdown (for stays/messes) */}
          {(listing.electricity_charges || listing.food_charges || listing.other_charges || listing.menu_summary) && (
            <div className="bg-stone-50 rounded-2xl p-4 border border-stone-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {listing.electricity_charges && (
                <div>
                  <span className="text-[10px] font-bold uppercase text-stone-400 block">Electricity / Meter</span>
                  <span className="font-bold text-stone-800">{listing.electricity_charges}</span>
                </div>
              )}
              {listing.food_charges && (
                <div>
                  <span className="text-[10px] font-bold uppercase text-stone-400 block">Food / Mess Terms</span>
                  <span className="font-bold text-stone-800">{listing.food_charges}</span>
                </div>
              )}
              {listing.other_charges && (
                <div>
                  <span className="text-[10px] font-bold uppercase text-stone-400 block">Brokerage & Maintenance</span>
                  <span className="font-bold text-emerald-800">{listing.other_charges}</span>
                </div>
              )}
              {listing.menu_summary && (
                <div className="sm:col-span-2">
                  <span className="text-[10px] font-bold uppercase text-stone-400 block">Typical Menu</span>
                  <span className="font-semibold text-stone-800">{listing.menu_summary}</span>
                </div>
              )}
            </div>
          )}

          {/* Description */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-1.5 font-mono">
              About This Property
            </h4>
            <p className="text-sm text-stone-700 leading-relaxed">
              {listing.description}
            </p>
          </div>

          {/* Amenities Grid */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-2.5 font-mono">
              Included Amenities & Perks
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {amenities.map((amenity, i) => (
                <div key={i} className="flex items-center gap-2 px-3 py-2 rounded-xl bg-stone-100 text-stone-800 text-xs font-semibold">
                  <Check className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                  <span>{amenity}</span>
                </div>
              ))}
            </div>
          </div>

          {/* House Rules (if any) */}
          {rules.length > 0 && (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-2 font-mono">
                House Rules & Notice Period
              </h4>
              <div className="flex flex-wrap gap-2">
                {rules.map((r, i) => (
                  <span key={i} className="px-3 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
                    • {r}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Aspect Ratings & Verified Student Reviews */}
          <div className="pt-4 border-t border-stone-200">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500 font-mono">
                Student Aspect Ratings & Reviews ({reviews.length})
              </h4>
              {onOpenReview && (
                <button
                  onClick={() => onOpenReview(listing.id, listing.name)}
                  className="px-3 py-1.5 rounded-xl bg-[#121417] text-[#D2FC00] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  <span>Write Review</span>
                </button>
              )}
            </div>

            {aspectAverages && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-4">
                {[
                  { key: 'cleanliness', label: 'Cleanliness' },
                  { key: 'food', label: 'Food' },
                  { key: 'water', label: 'Water' },
                  { key: 'safety', label: 'Safety' },
                  { key: 'value', label: 'Value' }
                ].map((asp) => (
                  <div key={asp.key} className="bg-stone-50 p-2.5 rounded-xl border border-stone-200 text-center">
                    <span className="block text-[10px] font-bold uppercase text-stone-400">{asp.label}</span>
                    <span className="text-sm font-black text-stone-900">
                      {aspectAverages[asp.key] ? `${aspectAverages[asp.key]} ★` : '4.5 ★'}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-3">
              {reviews.map((rev) => (
                <div key={rev.id} className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200/80 text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-stone-900">{rev.author_name}</span>
                      {rev.visit_verified && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          Verified Visit
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-amber-600">{rev.rating} ★</span>
                      <button
                        onClick={() => handleUpvoteReview(rev.id)}
                        className="px-2 py-0.5 rounded bg-white border border-stone-200 text-stone-700 font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <ThumbsUp className="w-3 h-3" />
                        <span>{rev.upvotes}</span>
                      </button>
                    </div>
                  </div>
                  <p className="text-stone-700 leading-relaxed">{rev.comment}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Safety advice & Report */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-stone-500 pt-2 border-t border-stone-100">
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4 text-stone-400 flex-shrink-0" />
                <span>Never pay a booking token before physical inspection. Zero brokerage guaranteed.</span>
              </div>
              <button
                onClick={handleReportListing}
                disabled={reportSent}
                className="text-stone-400 hover:text-rose-600 font-semibold flex items-center gap-1 cursor-pointer self-start sm:self-auto"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>{reportSent ? 'Reported to Moderators ✓' : 'Report Outdated / Inaccurate Info'}</span>
              </button>
            </div>

          {/* Hidden Gem Highlights & Community Recommendation */}
          {listing.is_hidden_gem && (
            <div className="rounded-2xl bg-[#121417] text-white p-4 border border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#D2FC00] text-black text-[10px] font-black uppercase tracking-wider">
                    <Sparkles className="w-3 h-3" /> Hidden Gem
                  </span>
                  {listing.gem_category && (
                    <span className="text-xs font-bold text-stone-200">{listing.gem_category}</span>
                  )}
                  {listing.budget_note && (
                    <span className="text-[11px] font-medium text-emerald-300">• {listing.budget_note}</span>
                  )}
                </div>
                <p className="text-[11px] text-stone-400 mt-1">
                  Community-curated lesser-known spot around Indore.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRecommendGem}
                disabled={gemSubmitting}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                  gemRecommended
                    ? 'bg-[#D2FC00] text-black'
                    : 'bg-stone-800 hover:bg-stone-700 text-white border border-stone-700'
                }`}
              >
                <ThumbsUp className="w-3.5 h-3.5" />
                <span>{gemRecommended ? 'Recommended' : 'Recommend Gem'} ({gemCount})</span>
              </button>
            </div>
          )}

          {/* Community-Reported Live Crowd & Waiting-Time Indicator */}
          <div className="rounded-2xl bg-stone-50 border border-stone-200 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="text-xs sm:text-sm font-extrabold text-stone-900 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-stone-700" />
                  <span>Live Crowd &amp; Waiting Time</span>
                </h4>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  {crowdSummary?.source_label || 'Community-reported live information (not sensor data). Auto-expires after 90 min.'}
                </p>
              </div>
              {crowdSummary && crowdSummary.status !== 'insufficient_data' ? (
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold ${
                      crowdSummary.crowd_level === 'Low Crowd'
                        ? 'bg-emerald-100 text-emerald-800'
                        : crowdSummary.crowd_level === 'Moderate Crowd'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {crowdSummary.crowd_level}
                  </span>
                  {crowdSummary.estimated_wait_minutes !== null && crowdSummary.estimated_wait_minutes !== undefined && (
                    <span className="px-2 py-1 rounded-lg bg-white border border-stone-200 text-[11px] font-bold text-stone-800">
                      ~{crowdSummary.estimated_wait_minutes} min wait
                    </span>
                  )}
                  <span className="text-[10px] font-semibold text-stone-500">
                    {crowdSummary.confidence} confidence ({crowdSummary.report_count} {crowdSummary.report_count === 1 ? 'report' : 'reports'})
                    {crowdSummary.last_updated_at ? ` • ${formatTimeAgo(crowdSummary.last_updated_at)}` : ''}
                  </span>
                </div>
              ) : (
                <span className="px-2.5 py-1 rounded-lg bg-stone-200/70 text-stone-600 text-[11px] font-semibold">
                  {crowdLoading ? 'Checking recent reports...' : 'Insufficient recent data'}
                </span>
              )}
            </div>

            {recentCrowdReports.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {recentCrowdReports.slice(0, 3).map((rep) => (
                  <span
                    key={rep.id}
                    className="text-[10px] px-2 py-1 rounded-lg bg-white border border-stone-200 text-stone-600"
                  >
                    <strong>{rep.crowd_level}</strong>
                    {rep.wait_time_minutes !== null && rep.wait_time_minutes !== undefined ? ` (${rep.wait_time_minutes}m)` : ''}
                    {rep.note ? ` — "${rep.note}"` : ''} • {formatTimeAgo(rep.created_at)}
                  </span>
                ))}
              </div>
            )}

            <form onSubmit={handleCrowdSubmit} className="pt-2 border-t border-stone-200/80 space-y-2.5">
              {crowdError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-semibold flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    {crowdError}
                  </span>
                  {!currentUser && onOpenAuth && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAuth();
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#121417] text-white text-[10px] font-bold cursor-pointer shrink-0"
                    >
                      Sign In
                    </button>
                  )}
                </div>
              )}
              {crowdSuccess && (
                <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold">
                  {crowdSuccess}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {CROWD_OPTIONS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setCrowdLevel(lvl)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer transition-colors ${
                      crowdLevel === lvl
                        ? 'bg-[#121417] text-[#D2FC00]'
                        : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
                <input
                  type="number"
                  min="0"
                  max="180"
                  placeholder="Wait mins (opt)"
                  value={waitMinutes}
                  onChange={(e) => setWaitMinutes(e.target.value)}
                  className="w-28 px-2.5 py-1.5 rounded-xl bg-white border border-stone-200 text-[11px] text-stone-900 focus:outline-none"
                />
                <input
                  type="text"
                  maxLength={120}
                  placeholder="Short note (e.g. seating empty)"
                  value={crowdNote}
                  onChange={(e) => setCrowdNote(e.target.value)}
                  className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-xl bg-white border border-stone-200 text-[11px] text-stone-900 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={crowdSubmitting}
                  className="px-3.5 py-1.5 rounded-xl bg-[#121417] hover:bg-black text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                >
                  {crowdSubmitting ? 'Posting...' : 'Share Crowd Update'}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Modal Footer Actions */}
        <div className="p-4 sm:p-5 bg-stone-50 border-t border-stone-200 flex items-center justify-between gap-3 flex-shrink-0">
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-800 font-bold text-xs cursor-pointer"
          >
            Close
          </button>

          <button
            onClick={() => {
              onClose();
              onContact(listing);
            }}
            className="px-6 py-2.5 rounded-xl bg-[#121417] hover:bg-black text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-md hover:scale-105 transition-transform"
          >
            <Phone className="w-3.5 h-3.5 text-[#D2FC00]" />
            <span>Contact Landlord / Manager</span>
          </button>
        </div>

      </div>
    </div>
  );
}
