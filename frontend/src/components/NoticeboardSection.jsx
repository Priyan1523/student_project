import React, { useState, useEffect, useCallback } from 'react';
import {
  ClipboardList, Plus, Search, MapPin, Bookmark, Flag, MessageSquare,
  Edit3, Trash2, Clock, AlertCircle, CheckCircle2, X, Navigation, RefreshCw
} from 'lucide-react';
import { api } from '../services/api';

const NOTICE_CATEGORIES = [
  'Lost & Found',
  'Room/PG Available',
  'Roommate Required',
  'Books and Study Material',
  'Buy/Sell',
  'Student Events',
  'Local Recommendations',
  'Urgent Community Updates',
];

const EXPIRY_OPTIONS = [
  { value: '24h', label: '24 Hours' },
  { value: '3d', label: '3 Days' },
  { value: '7d', label: '7 Days' },
];

const AREA_OPTIONS = [
  'Khandwa Road',
  'Bhawarkua',
  'Vijay Nagar',
  'Rau',
  'Palasia',
  'Rajwada',
];

const formatExpiryBadge = (expiresAt) => {
  if (!expiresAt) return 'Active';
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) return 'Expired';
  const hrs = Math.floor(diffMs / 3600000);
  if (hrs < 24) return `${Math.max(1, hrs)}h left`;
  return `${Math.ceil(hrs / 24)}d left`;
};

export function NoticeboardSection({ currentUser, userLocation, onOpenAuth, onRequestUserLocation }) {
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Filters
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedArea, setSelectedArea] = useState('');
  const [maxDistanceKm, setMaxDistanceKm] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);

  // Create / Edit Modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingNotice, setEditingNotice] = useState(null);
  const [formState, setFormState] = useState({
    title: '',
    description: '',
    category: NOTICE_CATEGORIES[0],
    location_name: AREA_OPTIONS[0],
    image_url: '',
    contact_note: '',
    expiry_option: '3d',
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Safe Contact Modal
  const [contactTarget, setContactTarget] = useState(null);
  const [contactMessage, setContactMessage] = useState('');
  const [contactReplyInfo, setContactReplyInfo] = useState('');
  const [contactSending, setContactSending] = useState(false);
  const [contactFeedback, setContactFeedback] = useState('');

  // Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Report Modal
  const [reportTarget, setReportTarget] = useState(null);
  const [reportReason, setReportReason] = useState('Misleading or outdated information');
  const [reportStatus, setReportStatus] = useState('');

  const loadNotices = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const params = {
        category: selectedCategory !== 'all' ? selectedCategory : undefined,
        area: selectedArea || undefined,
        search: searchQuery.trim() || undefined,
        bookmarked_only: bookmarkedOnly ? 'true' : undefined,
      };
      if (userLocation?.lat && userLocation?.lng) {
        params.lat = userLocation.lat;
        params.lng = userLocation.lng;
        if (maxDistanceKm) params.max_distance_km = maxDistanceKm;
      }
      const res = await api.getNotices(params);
      setNotices(res.data || []);
    } catch (err) {
      setErrorMsg(err.message || 'Unable to load hyperlocal notices.');
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, selectedArea, maxDistanceKm, searchQuery, bookmarkedOnly, userLocation]);

  useEffect(() => {
    loadNotices();
  }, [loadNotices]);

  const openCreateModal = () => {
    if (!currentUser) {
      if (onOpenAuth) onOpenAuth();
      return;
    }
    setEditingNotice(null);
    setFormState({
      title: '',
      description: '',
      category: NOTICE_CATEGORIES[0],
      location_name: AREA_OPTIONS[0],
      image_url: '',
      contact_note: '',
      expiry_option: '3d',
    });
    setFormError('');
    setEditorOpen(true);
  };

  const openEditModal = (notice) => {
    setEditingNotice(notice);
    setFormState({
      title: notice.title || '',
      description: notice.description || '',
      category: notice.category || NOTICE_CATEGORIES[0],
      location_name: notice.location_name || AREA_OPTIONS[0],
      image_url: Array.isArray(notice.images) && notice.images[0] ? notice.images[0] : '',
      contact_note: notice.contact_note || '',
      expiry_option: notice.expiry_option || '3d',
    });
    setFormError('');
    setEditorOpen(true);
  };

  const handleSaveNotice = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const payload = {
        title: formState.title.trim(),
        description: formState.description.trim(),
        category: formState.category,
        location_name: formState.location_name,
        images: formState.image_url.trim() ? [formState.image_url.trim()] : [],
        contact_note: formState.contact_note.trim(),
        expiry_option: formState.expiry_option,
        ...(userLocation?.lat && userLocation?.lng ? { latitude: userLocation.lat, longitude: userLocation.lng } : {}),
      };
      if (editingNotice) {
        await api.updateNotice(editingNotice.id, payload);
      } else {
        await api.createNotice(payload);
      }
      setEditorOpen(false);
      await loadNotices();
    } catch (err) {
      setFormError(err.message || 'Failed to publish notice.');
    } finally {
      setSaving(false);
    }
  };

  const handleBookmark = async (noticeId) => {
    if (!currentUser) {
      if (onOpenAuth) onOpenAuth();
      return;
    }
    try {
      const res = await api.toggleNoticeBookmark(noticeId);
      setNotices((prev) =>
        prev.map((n) =>
          n.id === noticeId
            ? { ...n, is_bookmarked: res.is_bookmarked, bookmark_count: res.bookmark_count }
            : n
        )
      );
    } catch (err) {
      setErrorMsg(err.message || 'Could not update bookmark.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteNotice(deleteTarget.id);
      setDeleteTarget(null);
      await loadNotices();
    } catch (err) {
      setErrorMsg(err.message || 'Delete failed.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleSendSafeContact = async (e) => {
    e.preventDefault();
    if (!contactTarget) return;
    setContactSending(true);
    setContactFeedback('');
    try {
      const res = await api.contactNoticeOwner(contactTarget.id, {
        message: contactMessage.trim(),
        contact_info: contactReplyInfo.trim(),
      });
      setContactFeedback(res.message || 'Relay inquiry recorded safely without exposing personal phone/email.');
      setContactMessage('');
      setContactReplyInfo('');
    } catch (err) {
      setContactFeedback(err.message || 'Could not send contact request.');
    } finally {
      setContactSending(false);
    }
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    if (!reportTarget) return;
    try {
      const res = await api.reportNotice(reportTarget.id, reportReason.trim());
      setReportStatus(res.message || 'Report submitted to moderators.');
    } catch (err) {
      setReportStatus(err.message || 'Could not submit report.');
    }
  };

  return (
    <section id="noticeboard" className="py-20 sm:py-24 bg-[#FAF8F5] border-t border-black/[0.05]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-stone-900 text-[#D2FC00] text-xs font-bold uppercase tracking-wider mb-3">
              <ClipboardList className="w-3.5 h-3.5" />
              <span>Hyperlocal Noticeboard</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold font-display tracking-tight text-[#121417]">
              Campus &amp; Locality Updates
            </h2>
            <p className="text-sm text-stone-600 mt-1 max-w-xl">
              Post lost items, spare rooms, books, events, or urgent student alerts around your Indore hub. Auto-expires cleanly.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!userLocation && onRequestUserLocation && (
              <button
                type="button"
                onClick={onRequestUserLocation}
                className="px-3.5 py-2.5 rounded-xl bg-white border border-stone-200 hover:bg-stone-100 text-stone-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Navigation className="w-3.5 h-3.5 text-emerald-600" />
                <span>Filter by My Distance</span>
              </button>
            )}
            <button
              type="button"
              onClick={openCreateModal}
              className="px-5 py-2.5 rounded-xl bg-[#121417] hover:bg-black text-white text-xs font-bold flex items-center gap-2 cursor-pointer shadow-sm"
            >
              <Plus className="w-4 h-4 text-[#D2FC00]" />
              <span>Post a Notice</span>
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-3xl border border-stone-200 p-4 sm:p-5 mb-6 space-y-3 shadow-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                selectedCategory === 'all' ? 'bg-[#121417] text-[#D2FC00]' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              All Notices
            </button>
            {NOTICE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                  selectedCategory === cat ? 'bg-[#121417] text-[#D2FC00]' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-stone-100">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search title, books, area..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-900 focus:outline-none focus:border-stone-900"
              />
            </div>

            <select
              value={selectedArea}
              onChange={(e) => setSelectedArea(e.target.value)}
              className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-semibold text-stone-700 focus:outline-none"
            >
              <option value="">All Indore Hubs</option>
              {AREA_OPTIONS.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>

            <select
              value={maxDistanceKm}
              onChange={(e) => setMaxDistanceKm(e.target.value)}
              disabled={!userLocation}
              title={!userLocation ? 'Enable GPS location first to filter by exact radius' : 'Filter by radius'}
              className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs font-semibold text-stone-700 focus:outline-none disabled:opacity-50"
            >
              <option value="">Distance: Any</option>
              <option value="2">Within 2 km</option>
              <option value="5">Within 5 km</option>
              <option value="10">Within 10 km</option>
            </select>

            {currentUser && (
              <button
                type="button"
                onClick={() => setBookmarkedOnly((prev) => !prev)}
                className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border cursor-pointer ${
                  bookmarkedOnly
                    ? 'bg-[#D2FC00] text-black border-black'
                    : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>Saved</span>
              </button>
            )}
          </div>
        </div>

        {/* Notices Grid */}
        {errorMsg && (
          <div className="mb-4 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-3xl p-10 border border-stone-200 text-center">
            <RefreshCw className="w-6 h-6 text-stone-400 animate-spin mx-auto mb-2" />
            <p className="text-xs font-semibold text-stone-500">Loading neighborhood notices...</p>
          </div>
        ) : notices.length === 0 ? (
          <div className="bg-white rounded-3xl p-10 border border-stone-200 text-center space-y-2">
            <p className="text-sm font-bold text-stone-900">No active notices match your filter</p>
            <p className="text-xs text-stone-500">Try clearing filters or post the first update for your locality.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {notices.map((notice) => {
              const isOwner = currentUser && notice.user_id === currentUser.id;
              const isUrgent = notice.category === 'Urgent Community Updates';
              return (
                <div
                  key={notice.id}
                  className="bg-white rounded-3xl border border-stone-200 p-5 flex flex-col justify-between gap-4 shadow-xs hover:shadow-md transition-shadow"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span
                        className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-lg ${
                          isUrgent ? 'bg-rose-600 text-white' : 'bg-[#121417] text-[#D2FC00]'
                        }`}
                      >
                        {notice.category}
                      </span>
                      <span className="text-[11px] font-bold text-stone-500 inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatExpiryBadge(notice.expires_at)}
                      </span>
                    </div>

                    {Array.isArray(notice.images) && notice.images[0] && (
                      <img
                        src={notice.images[0]}
                        alt={notice.title}
                        className="w-full h-36 object-cover rounded-2xl border border-stone-100"
                      />
                    )}

                    <div>
                      <h3 className="text-base font-extrabold text-stone-900 leading-snug">{notice.title}</h3>
                      <p className="text-xs text-stone-600 mt-1.5 leading-relaxed line-clamp-3">
                        {notice.description}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-stone-500 font-semibold">
                      <span className="inline-flex items-center gap-1 text-stone-700">
                        <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                        {notice.location_name}
                        {notice.distance_text ? ` (${notice.distance_text})` : ''}
                      </span>
                      <span>• By {notice.author_name || 'Student Member'}</span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleBookmark(notice.id)}
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 border cursor-pointer ${
                          notice.is_bookmarked
                            ? 'bg-[#D2FC00] text-black border-black'
                            : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                        }`}
                        title="Bookmark notice"
                      >
                        <Bookmark className="w-3 h-3" />
                        <span>{notice.bookmark_count || 0}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setReportTarget(notice);
                          setReportStatus('');
                        }}
                        className="p-1.5 rounded-xl bg-stone-50 border border-stone-200 text-stone-500 hover:text-rose-600 cursor-pointer"
                        title="Report notice"
                      >
                        <Flag className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {isOwner && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditModal(notice)}
                            className="p-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 cursor-pointer"
                            title="Edit notice"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(notice)}
                            className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                            title="Delete notice"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          if (!currentUser) {
                            if (onOpenAuth) onOpenAuth();
                            return;
                          }
                          setContactTarget(notice);
                          setContactFeedback('');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#121417] hover:bg-black text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <MessageSquare className="w-3 h-3 text-[#D2FC00]" />
                        <span>Safe Contact</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create / Edit Notice Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setEditorOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-3xl p-6 sm:p-7 border border-stone-200 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-extrabold font-display text-stone-900">
                {editingNotice ? 'Edit Notice' : 'Publish Hyperlocal Notice'}
              </h3>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="mb-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveNotice} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold text-stone-700 uppercase font-mono mb-1">Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Found Hostel Keys near Khandwa Gate"
                  value={formState.title}
                  onChange={(e) => setFormState({ ...formState, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200 text-xs sm:text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 uppercase font-mono mb-1">Category</label>
                  <select
                    value={formState.category}
                    onChange={(e) => setFormState({ ...formState, category: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                  >
                    {NOTICE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-stone-700 uppercase font-mono mb-1">Locality</label>
                  <select
                    value={formState.location_name}
                    onChange={(e) => setFormState({ ...formState, location_name: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                  >
                    {AREA_OPTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-stone-700 uppercase font-mono mb-1">Auto-Expiry</label>
                  <select
                    value={formState.expiry_option}
                    onChange={(e) => setFormState({ ...formState, expiry_option: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                  >
                    {EXPIRY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-stone-700 uppercase font-mono mb-1">Description *</label>
                <textarea
                  required
                  rows="3"
                  placeholder="Provide clear details, pickup timing, or room rent info..."
                  value={formState.description}
                  onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200 text-xs sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-stone-700 uppercase font-mono mb-1">Safe Contact Preference (No personal phone exposed publicly)</label>
                <input
                  type="text"
                  placeholder="e.g. Available via NearU relay after 6 PM"
                  value={formState.contact_note}
                  onChange={(e) => setFormState({ ...formState, contact_note: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-stone-700 uppercase font-mono mb-1">Image URL (Optional)</label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={formState.image_url}
                  onChange={(e) => setFormState({ ...formState, image_url: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="px-4 py-2 rounded-xl bg-stone-100 text-stone-800 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#121417] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingNotice ? 'Save Changes' : 'Publish Notice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Safe Contact Modal */}
      {contactTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setContactTarget(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl p-6 border border-stone-200 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-stone-900">Safe Owner Contact Relay</h3>
              <button
                type="button"
                onClick={() => setContactTarget(null)}
                className="w-7 h-7 rounded-full bg-stone-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-stone-600">
              Topic: <strong>{contactTarget.title}</strong>. Personal phone numbers and emails stay private until both parties consent.
            </p>
            {contactTarget.contact_note && (
              <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-700">
                Owner preference: {contactTarget.contact_note}
              </div>
            )}

            {contactFeedback ? (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{contactFeedback}</span>
              </div>
            ) : (
              <form onSubmit={handleSendSafeContact} className="space-y-3">
                <textarea
                  required
                  rows="3"
                  placeholder="Write a polite message regarding this notice..."
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="Your safe reply handle or hostel wing (e.g. Telegram @user / Block B)"
                  value={contactReplyInfo}
                  onChange={(e) => setContactReplyInfo(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                />
                <button
                  type="submit"
                  disabled={contactSending}
                  className="w-full py-2.5 rounded-xl bg-[#121417] text-white text-xs font-bold cursor-pointer"
                >
                  {contactSending ? 'Sending Safely...' : 'Send Relay Inquiry'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-3xl p-6 border border-stone-200 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-lg font-extrabold text-stone-900">Delete Notice?</h4>
            <p className="text-xs text-stone-600 leading-relaxed">
              This will permanently remove <strong>&ldquo;{deleteTarget.title}&rdquo;</strong> from the NearU hyperlocal noticeboard.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl bg-stone-100 text-stone-800 text-xs font-bold cursor-pointer"
              >
                Keep Notice
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {reportTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setReportTarget(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-3xl p-6 border border-stone-200 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-base font-extrabold text-stone-900">Report Notice</h4>
            {reportStatus ? (
              <p className="text-xs font-semibold text-emerald-700">{reportStatus}</p>
            ) : (
              <form onSubmit={handleSubmitReport} className="space-y-3">
                <input
                  type="text"
                  required
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setReportTarget(null)} className="px-3 py-1.5 rounded-xl bg-stone-100 text-xs font-bold cursor-pointer">
                    Cancel
                  </button>
                  <button type="submit" className="px-3.5 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer">
                    Submit Report
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
