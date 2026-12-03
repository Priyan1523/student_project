import React, { useState, useEffect, useCallback } from 'react';
import {
  X, User, Edit3, Camera, Bookmark, FolderHeart, MessageSquare, Sparkles,
  Bell, Shield, Plus, Trash2, Check, Clock, MapPin, Star, AlertCircle,
  RefreshCw, Award, Activity as ActivityIcon, Eye, EyeOff
} from 'lucide-react';
import { api } from '../services/api';

const INTEREST_CHOICES = [
  'Cafes',
  'Study Spots',
  'Budget Food',
  'Hostels & PGs',
  'Hidden Gems',
  'Street Food',
  'Quiet Hangouts',
  'Affordable Shopping',
];

const COLLECTION_PRESETS = [
  'Best Cafes',
  'Study Spots',
  'Budget-Friendly Places',
  'Weekend Hangouts',
  'Hidden Gems',
];

const AREA_OPTIONS = [
  'Khandwa Road',
  'Bhawarkua',
  'Vijay Nagar',
  'Rau',
  'Palasia',
  'Rajwada',
];

const MAX_AVATAR_BYTES = 500 * 1024;

export function ProfileModal({
  isOpen,
  onClose,
  currentUser,
  onProfileUpdated,
  onViewPlace,
  onSavedSync,
  initialTab = 'for_you',
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Profile & Stats
  const [profile, setProfile] = useState(currentUser || null);
  const [stats, setStats] = useState({});
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: '',
    username: '',
    bio: '',
    occupation_or_college: '',
    locality: '',
    interests: [],
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);

  // Social tabs data
  const [recommendations, setRecommendations] = useState([]);
  const [recBasis, setRecBasis] = useState('popular_nearby');
  const [myReviews, setMyReviews] = useState([]);
  const [editingReviewId, setEditingReviewId] = useState(null);
  const [reviewEditForm, setReviewEditForm] = useState({ rating: 5, comment: '' });
  const [deleteReviewTarget, setDeleteReviewTarget] = useState(null);

  const [savedPlaces, setSavedPlaces] = useState([]);
  const [collections, setCollections] = useState([]);
  const [newCollection, setNewCollection] = useState({ name: '', description: '' });
  const [editingCollectionId, setEditingCollectionId] = useState(null);
  const [editCollectionForm, setEditCollectionForm] = useState({ name: '', description: '' });
  const [deleteCollectionTarget, setDeleteCollectionTarget] = useState(null);

  const [contributions, setContributions] = useState({ stats: {}, data: { places: [], reviews: [], reports: [] } });
  const [suggestionForm, setSuggestionForm] = useState({
    name: '',
    category: 'food',
    area: AREA_OPTIONS[0],
    address: '',
    price: '',
    phone: '',
    description: '',
    photo: '',
  });
  const [submittingSuggestion, setSubmittingSuggestion] = useState(false);

  const [activityFeed, setActivityFeed] = useState([]);
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab, isOpen]);

  const loadAllProfileData = useCallback(async () => {
    if (!isOpen || !currentUser) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const [meRes, recRes, revRes, savedRes, colRes, contribRes, actRes, notifRes] = await Promise.all([
        api.getMyProfile(),
        api.getMyRecommendations(),
        api.getMyReviews(),
        api.getMySavedPlaces(),
        api.getMyCollections(),
        api.getMyContributions(),
        api.getMyActivity(),
        api.getMyNotifications(),
      ]);

      if (meRes.data) {
        setProfile(meRes.data);
        setStats(meRes.stats || {});
        setProfileForm({
          name: meRes.data.name || '',
          username: meRes.data.username || '',
          bio: meRes.data.bio || '',
          occupation_or_college: meRes.data.occupation_or_college || '',
          locality: meRes.data.locality || '',
          interests: Array.isArray(meRes.data.interests) ? meRes.data.interests : [],
        });
      }
      setRecommendations(recRes.data || []);
      setRecBasis(recRes.based_on || 'popular_nearby');
      setMyReviews(revRes.data || []);
      setSavedPlaces(savedRes.data || []);
      setCollections(colRes.data || []);
      setContributions({
        stats: contribRes.stats || {},
        data: contribRes.data || { places: [], reviews: [], reports: [] },
      });
      setActivityFeed(actRes.data || []);
      setNotifications(notifRes.data || []);
    } catch (err) {
      setErrorMsg(err.message || 'Unable to load profile information.');
    } finally {
      setLoading(false);
    }
  }, [isOpen, currentUser]);

  useEffect(() => {
    loadAllProfileData();
  }, [loadAllProfileData]);

  if (!isOpen || !currentUser) return null;

  const flashSuccess = (msg) => {
    setSuccessMsg(msg);
    setErrorMsg('');
    setTimeout(() => setSuccessMsg(''), 3500);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setErrorMsg('');
    try {
      const res = await api.updateMyProfile(profileForm);
      setProfile(res.data);
      setEditingProfile(false);
      if (onProfileUpdated) onProfileUpdated(res.data);
      flashSuccess('Profile updated successfully.');
      await loadAllProfileData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setErrorMsg('Please upload a PNG, JPEG, or WebP image.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setErrorMsg('Image file must be 500 KB or smaller.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      setAvatarBusy(true);
      setErrorMsg('');
      try {
        const res = await api.uploadMyAvatar(reader.result);
        setProfile(res.data);
        if (onProfileUpdated) onProfileUpdated(res.data);
        flashSuccess('Profile picture updated.');
      } catch (err) {
        setErrorMsg(err.message || 'Avatar upload failed.');
      } finally {
        setAvatarBusy(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveAvatar = async () => {
    setAvatarBusy(true);
    try {
      const res = await api.uploadMyAvatar(null);
      setProfile(res.data);
      if (onProfileUpdated) onProfileUpdated(res.data);
      flashSuccess('Profile picture removed.');
    } catch (err) {
      setErrorMsg(err.message || 'Could not remove avatar.');
    } finally {
      setAvatarBusy(false);
    }
  };

  const toggleInterest = (item) => {
    setProfileForm((prev) => {
      const exists = prev.interests.includes(item);
      return {
        ...prev,
        interests: exists ? prev.interests.filter((x) => x !== item) : [...prev.interests, item],
      };
    });
  };

  const handlePrivacyToggle = async (field, value) => {
    try {
      const nextPrivacy = { ...(profile?.privacy_settings || {}), [field]: value };
      const res = await api.updateMyProfile({ privacy_settings: nextPrivacy });
      setProfile(res.data);
      if (onProfileUpdated) onProfileUpdated(res.data);
      flashSuccess('Privacy preference saved.');
    } catch (err) {
      setErrorMsg(err.message || 'Could not update privacy settings.');
    }
  };

  const handleSaveReviewEdit = async (reviewId) => {
    try {
      await api.updateReview(reviewId, reviewEditForm);
      setEditingReviewId(null);
      flashSuccess('Review updated.');
      await loadAllProfileData();
    } catch (err) {
      setErrorMsg(err.message || 'Could not update review.');
    }
  };

  const handleConfirmDeleteReview = async () => {
    if (!deleteReviewTarget) return;
    try {
      await api.deleteReview(deleteReviewTarget.id);
      setDeleteReviewTarget(null);
      flashSuccess('Review deleted.');
      await loadAllProfileData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to delete review.');
      setDeleteReviewTarget(null);
    }
  };

  const handleRemoveSaved = async (placeId) => {
    try {
      await api.removeSavedPlace(placeId);
      setSavedPlaces((prev) => prev.filter((item) => item.listing_id !== placeId));
      if (onSavedSync) onSavedSync(placeId);
      flashSuccess('Removed from saved places.');
    } catch (err) {
      setErrorMsg(err.message || 'Could not remove saved place.');
    }
  };

  const handleCreateCollection = async (e) => {
    e.preventDefault();
    if (!newCollection.name.trim()) return;
    try {
      await api.createCollection(newCollection);
      setNewCollection({ name: '', description: '' });
      flashSuccess('Collection created.');
      await loadAllProfileData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to create collection.');
    }
  };

  const handleSaveCollectionEdit = async (collectionId) => {
    try {
      await api.updateCollection(collectionId, editCollectionForm);
      setEditingCollectionId(null);
      flashSuccess('Collection updated.');
      await loadAllProfileData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update collection.');
    }
  };

  const handleConfirmDeleteCollection = async () => {
    if (!deleteCollectionTarget) return;
    try {
      await api.deleteCollection(deleteCollectionTarget.id);
      setDeleteCollectionTarget(null);
      flashSuccess('Collection deleted.');
      await loadAllProfileData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to delete collection.');
      setDeleteCollectionTarget(null);
    }
  };

  const handleAddPlaceToCol = async (collectionId, placeId) => {
    if (!collectionId || !placeId) return;
    try {
      await api.addPlaceToCollection(collectionId, placeId);
      flashSuccess('Place added to collection.');
      await loadAllProfileData();
    } catch (err) {
      setErrorMsg(err.message || 'Could not add place to collection.');
    }
  };

  const handleRemovePlaceFromCol = async (collectionId, placeId) => {
    try {
      await api.removePlaceFromCollection(collectionId, placeId);
      flashSuccess('Removed from collection.');
      await loadAllProfileData();
    } catch (err) {
      setErrorMsg(err.message || 'Could not remove place.');
    }
  };

  const handleSubmitSuggestion = async (e) => {
    e.preventDefault();
    setSubmittingSuggestion(true);
    setErrorMsg('');
    try {
      const res = await api.submitPlaceSuggestion({
        ...suggestionForm,
        price: suggestionForm.price !== '' ? Number(suggestionForm.price) : 0,
      });
      setSuggestionForm({
        name: '',
        category: 'food',
        area: AREA_OPTIONS[0],
        address: '',
        price: '',
        phone: '',
        description: '',
        photo: '',
      });
      flashSuccess(res.message || 'Place suggestion submitted for approval.');
      await loadAllProfileData();
    } catch (err) {
      setErrorMsg(err.message || 'Could not submit place suggestion.');
    } finally {
      setSubmittingSuggestion(false);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      flashSuccess('All notifications marked read.');
    } catch {
      // ignore
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const privacy = profile?.privacy_settings || {
    profile_visibility: 'public',
    show_saved_places: true,
    show_activity: true,
  };

  const tabs = [
    { id: 'for_you', label: 'For You', icon: Sparkles },
    { id: 'reviews', label: `Reviews (${myReviews.length})`, icon: MessageSquare },
    { id: 'saved', label: `Saved (${savedPlaces.length})`, icon: Bookmark },
    { id: 'collections', label: `Collections (${collections.length})`, icon: FolderHeart },
    { id: 'contributions', label: 'Contribute', icon: Award },
    { id: 'activity_privacy', label: `Activity & Privacy${unreadCount > 0 ? ` (${unreadCount})` : ''}`, icon: Shield },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl bg-[#FAF8F5] rounded-3xl overflow-hidden shadow-2xl border border-stone-200 max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Profile Header */}
        <div className="bg-[#121417] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 flex-shrink-0">
          <div className="flex items-center gap-4">
            <div className="relative">
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.name}
                  className="w-16 h-16 rounded-2xl object-cover border-2 border-[#D2FC00]"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-stone-800 border-2 border-[#D2FC00] flex items-center justify-center text-2xl font-black text-[#D2FC00]">
                  {(profile?.name || profile?.username || 'U').charAt(0).toUpperCase()}
                </div>
              )}
              <label
                title="Upload profile picture (PNG/JPEG/WebP, max 500KB)"
                className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-xl bg-[#D2FC00] hover:bg-[#c5ec00] text-black flex items-center justify-center cursor-pointer shadow-md"
              >
                <Camera className="w-3.5 h-3.5" />
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleAvatarFileChange}
                  disabled={avatarBusy}
                  className="hidden"
                />
              </label>
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-extrabold font-display">{profile?.name || currentUser.name}</h2>
                <span className="text-xs font-mono text-[#D2FC00]">@{profile?.username || currentUser.username}</span>
                {profile?.is_verified && (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                    Verified
                  </span>
                )}
              </div>
              <p className="text-xs text-stone-300 mt-0.5">
                {[profile?.occupation_or_college, profile?.locality].filter(Boolean).join(' • ') ||
                  'Add your college/occupation and Indore locality in Edit Profile'}
              </p>
              <p className="text-[11px] text-stone-400 mt-0.5">
                Member since {profile?.created_at ? new Date(profile.created_at).toLocaleDateString('en-IN') : '2026'}
                {profile?.avatar_url && (
                  <button
                    type="button"
                    onClick={handleRemoveAvatar}
                    className="ml-3 text-rose-300 hover:underline cursor-pointer"
                  >
                    Remove photo
                  </button>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center">
            <button
              type="button"
              onClick={() => setEditingProfile((prev) => !prev)}
              className="px-3.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5 text-[#D2FC00]" />
              <span>{editingProfile ? 'Cancel Edit' : 'Edit Profile'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="bg-white border-b border-stone-200 px-4 py-2.5 flex items-center gap-1.5 overflow-x-auto flex-shrink-0">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#121417] text-[#D2FC00]'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {errorMsg && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Inline Edit Profile Drawer */}
          {editingProfile && (
            <form onSubmit={handleSaveProfile} className="bg-white rounded-3xl border border-stone-200 p-5 space-y-4">
              <h3 className="text-base font-extrabold text-stone-900">Edit Your Profile</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={profileForm.name}
                    onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1">Unique Username *</label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={30}
                    value={profileForm.username}
                    onChange={(e) => setProfileForm({ ...profileForm, username: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1">College / Occupation</label>
                  <input
                    type="text"
                    maxLength={100}
                    placeholder="e.g. B.Tech CSE, IET-DAVV"
                    value={profileForm.occupation_or_college}
                    onChange={(e) => setProfileForm({ ...profileForm, occupation_or_college: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1">City / Locality</label>
                  <input
                    type="text"
                    maxLength={80}
                    placeholder="e.g. Bhawarkua, Indore"
                    value={profileForm.locality}
                    onChange={(e) => setProfileForm({ ...profileForm, locality: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1">Short Bio (max 300 chars)</label>
                <textarea
                  rows="2"
                  maxLength={300}
                  placeholder="Tell fellow Indore students about your interests or favorite spots..."
                  value={profileForm.bio}
                  onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-stone-500 mb-2">Interests & Preferred Categories</label>
                <div className="flex flex-wrap gap-1.5">
                  {INTEREST_CHOICES.map((item) => {
                    const selected = profileForm.interests.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleInterest(item)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[#121417] text-[#D2FC00]'
                            : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingProfile(false)}
                  className="px-4 py-2 rounded-xl bg-stone-100 text-stone-800 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-5 py-2 rounded-xl bg-[#121417] text-white text-xs font-bold cursor-pointer"
                >
                  {savingProfile ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          )}

          {loading ? (
            <div className="bg-white rounded-3xl p-10 border border-stone-200 text-center">
              <RefreshCw className="w-6 h-6 text-stone-400 animate-spin mx-auto mb-2" />
              <p className="text-xs font-semibold text-stone-500">Loading your NearU profile...</p>
            </div>
          ) : (
            <>
              {/* TAB 1: Overview & Recommendations */}
              {activeTab === 'for_you' && (
                <div className="space-y-5">
                  {profile?.bio && (
                    <div className="bg-white rounded-2xl border border-stone-200 p-4 text-xs text-stone-700">
                      <span className="text-[10px] font-bold uppercase text-stone-400 block mb-1">Bio</span>
                      {profile.bio}
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="bg-white rounded-2xl border border-stone-200 p-4">
                      <span className="text-[10px] font-bold uppercase text-stone-400 block">Reviews Written</span>
                      <span className="text-2xl font-black text-stone-900">{stats.reviews_count ?? myReviews.length}</span>
                    </div>
                    <div className="bg-white rounded-2xl border border-stone-200 p-4">
                      <span className="text-[10px] font-bold uppercase text-stone-400 block">Saved Places</span>
                      <span className="text-2xl font-black text-stone-900">{stats.saved_count ?? savedPlaces.length}</span>
                    </div>
                    <div className="bg-white rounded-2xl border border-stone-200 p-4">
                      <span className="text-[10px] font-bold uppercase text-stone-400 block">Collections</span>
                      <span className="text-2xl font-black text-stone-900">{stats.collections_count ?? collections.length}</span>
                    </div>
                    <div className="bg-white rounded-2xl border border-stone-200 p-4">
                      <span className="text-[10px] font-bold uppercase text-stone-400 block">Places Suggested</span>
                      <span className="text-2xl font-black text-stone-900">{stats.places_submitted_count ?? 0}</span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-base font-extrabold text-stone-900 flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-emerald-600" />
                          <span>Recommended Places for You</span>
                        </h3>
                        <p className="text-xs text-stone-500">
                          {recBasis === 'interests_and_history'
                            ? 'Matched using your selected interests, locality, and saved/review history.'
                            : 'Popular high-rated places in Indore (add interests or save places to personalize further).'}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {recommendations.map((place) => (
                        <div
                          key={place.id}
                          onClick={() => {
                            onClose();
                            if (onViewPlace) onViewPlace(place);
                          }}
                          className="bg-white rounded-2xl border border-stone-200 p-4 hover:shadow-md transition-shadow cursor-pointer space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="px-2 py-0.5 rounded-md bg-[#121417] text-[#D2FC00] text-[10px] font-extrabold uppercase">
                              {place.recommendation_reason}
                            </span>
                            <span className="text-xs font-extrabold text-amber-600">{place.rating || '4.5'} ★</span>
                          </div>
                          <h4 className="text-sm font-extrabold text-stone-900">{place.name}</h4>
                          <p className="text-xs text-stone-500 flex items-center gap-1">
                            <MapPin className="w-3 h-3" /> {place.area} •{' '}
                            {place.price === 0 ? 'Free / Walk-in' : `₹${place.price.toLocaleString('en-IN')}/${place.price_period || 'visit'}`}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: My Reviews */}
              {activeTab === 'reviews' && (
                <div className="space-y-3">
                  {myReviews.length === 0 ? (
                    <div className="bg-white rounded-2xl p-8 border border-stone-200 text-center text-xs text-stone-500">
                      You have not written any place reviews yet.
                    </div>
                  ) : (
                    myReviews.map((rev) => (
                      <div key={rev.id} className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (rev.listing && onViewPlace) {
                                onClose();
                                onViewPlace(rev.listing);
                              }
                            }}
                            className="text-sm font-extrabold text-stone-900 hover:underline text-left cursor-pointer"
                          >
                            {rev.listing_name || `Place #${rev.listing_id}`}
                          </button>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-extrabold text-amber-600">{rev.rating} ★</span>
                            <span className="text-[11px] text-stone-400">
                              {rev.created_at ? new Date(rev.created_at).toLocaleDateString('en-IN') : ''}
                            </span>
                          </div>
                        </div>

                        {editingReviewId === rev.id ? (
                          <div className="space-y-2 pt-1">
                            <div className="flex items-center gap-2">
                              <label className="text-xs font-bold text-stone-600">Rating:</label>
                              <select
                                value={reviewEditForm.rating}
                                onChange={(e) => setReviewEditForm({ ...reviewEditForm, rating: Number(e.target.value) })}
                                className="px-2 py-1 rounded-lg bg-stone-50 border border-stone-200 text-xs"
                              >
                                {[5, 4, 3, 2, 1].map((n) => (
                                  <option key={n} value={n}>{n} Stars</option>
                                ))}
                              </select>
                            </div>
                            <textarea
                              rows="2"
                              value={reviewEditForm.comment}
                              onChange={(e) => setReviewEditForm({ ...reviewEditForm, comment: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingReviewId(null)}
                                className="px-3 py-1.5 rounded-lg bg-stone-100 text-xs font-bold cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveReviewEdit(rev.id)}
                                className="px-3 py-1.5 rounded-lg bg-[#121417] text-white text-xs font-bold cursor-pointer"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <p className="text-xs text-stone-700 leading-relaxed">{rev.comment}</p>
                            <div className="flex items-center justify-end gap-2 pt-1 border-t border-stone-100">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingReviewId(rev.id);
                                  setReviewEditForm({ rating: rev.rating, comment: rev.comment });
                                }}
                                className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-xs font-bold text-stone-800 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" /> Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteReviewTarget(rev)}
                                className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-xs font-bold text-rose-700 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" /> Delete
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* TAB 3: Saved Places */}
              {activeTab === 'saved' && (
                <div className="space-y-3">
                  {savedPlaces.length === 0 ? (
                    <div className="bg-white rounded-2xl p-8 border border-stone-200 text-center text-xs text-stone-500">
                      No saved places yet. Tap the heart icon on any listing to bookmark it.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {savedPlaces.map((item) => {
                        const place = item.listing;
                        return (
                          <div key={item.id} className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  if (onViewPlace) {
                                    onClose();
                                    onViewPlace(place);
                                  }
                                }}
                                className="text-left cursor-pointer"
                              >
                                <h4 className="text-sm font-extrabold text-stone-900 hover:underline">{place.name}</h4>
                                <p className="text-xs text-stone-500">{place.area} • {place.category}</p>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveSaved(place.id)}
                                className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                                title="Remove saved place"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {collections.length > 0 && (
                              <select
                                defaultValue=""
                                onChange={(e) => {
                                  if (e.target.value) {
                                    handleAddPlaceToCol(Number(e.target.value), place.id);
                                    e.target.value = '';
                                  }
                                }}
                                className="w-full px-2.5 py-1.5 rounded-xl bg-stone-50 border border-stone-200 text-xs font-semibold text-stone-700"
                              >
                                <option value="">+ Add to Collection...</option>
                                {collections.map((c) => (
                                  <option key={c.id} value={c.id}>{c.name}</option>
                                ))}
                              </select>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 4: My Collections */}
              {activeTab === 'collections' && (
                <div className="space-y-4">
                  <form onSubmit={handleCreateCollection} className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3">
                    <h4 className="text-sm font-extrabold text-stone-900">Create New Collection</h4>
                    <div className="flex flex-wrap gap-1.5">
                      {COLLECTION_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setNewCollection((prev) => ({ ...prev, name: preset }))}
                          className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-[11px] font-bold text-stone-700 cursor-pointer"
                        >
                          + {preset}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        required
                        placeholder="Collection name *"
                        value={newCollection.name}
                        onChange={(e) => setNewCollection({ ...newCollection, name: e.target.value })}
                        className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Short description (optional)"
                        value={newCollection.description}
                        onChange={(e) => setNewCollection({ ...newCollection, description: e.target.value })}
                        className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-xl bg-[#121417] text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-[#D2FC00]" />
                        <span>Create Collection</span>
                      </button>
                    </div>
                  </form>

                  {collections.length === 0 ? (
                    <div className="bg-white rounded-2xl p-8 border border-stone-200 text-center text-xs text-stone-500">
                      No collections yet. Create one above to organize your saved cafes, study spots, and hangouts.
                    </div>
                  ) : (
                    collections.map((col) => (
                      <div key={col.id} className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3">
                        {editingCollectionId === col.id ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={editCollectionForm.name}
                              onChange={(e) => setEditCollectionForm({ ...editCollectionForm, name: e.target.value })}
                              className="w-full px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-200 text-xs font-bold"
                            />
                            <input
                              type="text"
                              placeholder="Description"
                              value={editCollectionForm.description}
                              onChange={(e) => setEditCollectionForm({ ...editCollectionForm, description: e.target.value })}
                              className="w-full px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingCollectionId(null)}
                                className="px-3 py-1 rounded-lg bg-stone-100 text-xs font-bold cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveCollectionEdit(col.id)}
                                className="px-3 py-1 rounded-lg bg-[#121417] text-white text-xs font-bold cursor-pointer"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="text-sm font-extrabold text-stone-900">
                                {col.name} <span className="text-xs font-semibold text-stone-400">({col.place_count} places)</span>
                              </h4>
                              {col.description && <p className="text-xs text-stone-500 mt-0.5">{col.description}</p>}
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCollectionId(col.id);
                                  setEditCollectionForm({ name: col.name, description: col.description || '' });
                                }}
                                className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteCollectionTarget(col)}
                                className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )}

                        {savedPlaces.length > 0 && (
                          <select
                            defaultValue=""
                            onChange={(e) => {
                              if (e.target.value) {
                                handleAddPlaceToCol(col.id, Number(e.target.value));
                                e.target.value = '';
                              }
                            }}
                            className="px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-200 text-xs font-semibold text-stone-700"
                          >
                            <option value="">+ Add saved place to this collection...</option>
                            {savedPlaces.map((sp) => (
                              <option key={sp.listing_id} value={sp.listing_id}>{sp.listing?.name}</option>
                            ))}
                          </select>
                        )}

                        {Array.isArray(col.places) && col.places.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {col.places.map((p) => (
                              <div
                                key={p.id}
                                className="px-3 py-1.5 rounded-xl bg-stone-100 border border-stone-200 text-xs flex items-center gap-2"
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (onViewPlace) {
                                      onClose();
                                      onViewPlace(p);
                                    }
                                  }}
                                  className="font-bold text-stone-900 hover:underline cursor-pointer"
                                >
                                  {p.name}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemovePlaceFromCol(col.id, p.id)}
                                  className="text-stone-400 hover:text-rose-600 cursor-pointer"
                                  title="Remove from collection"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* TAB 5: Contributions & Suggest Place */}
              {activeTab === 'contributions' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="bg-white rounded-2xl border border-stone-200 p-3.5 text-xs">
                      <span className="text-[10px] font-bold uppercase text-stone-400 block">Places Added</span>
                      <span className="text-xl font-black text-stone-900">{contributions.stats.places_added || 0}</span>
                    </div>
                    <div className="bg-white rounded-2xl border border-stone-200 p-3.5 text-xs">
                      <span className="text-[10px] font-bold uppercase text-stone-400 block">Pending Review</span>
                      <span className="text-xl font-black text-amber-600">{contributions.stats.places_pending || 0}</span>
                    </div>
                    <div className="bg-white rounded-2xl border border-stone-200 p-3.5 text-xs">
                      <span className="text-[10px] font-bold uppercase text-stone-400 block">Reviews</span>
                      <span className="text-xl font-black text-stone-900">{contributions.stats.reviews_submitted || 0}</span>
                    </div>
                    <div className="bg-white rounded-2xl border border-stone-200 p-3.5 text-xs">
                      <span className="text-[10px] font-bold uppercase text-stone-400 block">Info Reports</span>
                      <span className="text-xl font-black text-stone-900">{contributions.stats.reports_submitted || 0}</span>
                    </div>
                  </div>

                  {/* Suggest New Place Form (Creates Pending Suggestion) */}
                  <form onSubmit={handleSubmitSuggestion} className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3">
                    <div>
                      <h4 className="text-sm font-extrabold text-stone-900">Suggest a New Place on NearU</h4>
                      <p className="text-[11px] text-stone-500">
                        Submissions enter verification as <strong>pending</strong> and are published after moderation approval.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        required
                        placeholder="Place name *"
                        value={suggestionForm.name}
                        onChange={(e) => setSuggestionForm({ ...suggestionForm, name: e.target.value })}
                        className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                      />
                      <select
                        value={suggestionForm.category}
                        onChange={(e) => setSuggestionForm({ ...suggestionForm, category: e.target.value })}
                        className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                      >
                        <option value="stays">Hostels / PGs / Rooms</option>
                        <option value="food">Cafes / Mess / Food</option>
                        <option value="essentials">Study Spots / Essentials</option>
                      </select>
                      <select
                        value={suggestionForm.area}
                        onChange={(e) => setSuggestionForm({ ...suggestionForm, area: e.target.value })}
                        className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                      >
                        {AREA_OPTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
                      </select>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        required
                        placeholder="Street address / landmark *"
                        value={suggestionForm.address}
                        onChange={(e) => setSuggestionForm({ ...suggestionForm, address: e.target.value })}
                        className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                      />
                      <input
                        type="number"
                        min="0"
                        placeholder="Approx price (₹, opt)"
                        value={suggestionForm.price}
                        onChange={(e) => setSuggestionForm({ ...suggestionForm, price: e.target.value })}
                        className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Contact phone (optional)"
                        value={suggestionForm.phone}
                        onChange={(e) => setSuggestionForm({ ...suggestionForm, phone: e.target.value })}
                        className="px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                      />
                    </div>
                    <textarea
                      required
                      rows="2"
                      placeholder="Describe why this place is useful for students/residents *"
                      value={suggestionForm.description}
                      onChange={(e) => setSuggestionForm({ ...suggestionForm, description: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={submittingSuggestion}
                      className="px-5 py-2 rounded-xl bg-[#121417] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {submittingSuggestion ? 'Submitting...' : 'Submit Place for Verification'}
                    </button>
                  </form>

                  {/* Submitted Places Status List */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-extrabold uppercase text-stone-500">Your Suggested &amp; Listed Places</h4>
                    {(contributions.data?.places || []).length === 0 ? (
                      <p className="text-xs text-stone-500">No places submitted yet.</p>
                    ) : (
                      contributions.data.places.map((p) => (
                        <div key={p.id} className="bg-white rounded-2xl border border-stone-200 p-3.5 flex items-center justify-between gap-2 text-xs">
                          <div>
                            <span className="font-extrabold text-stone-900">{p.name}</span>
                            <span className="text-stone-500 ml-2">{p.area} • {p.category}</span>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                              p.verification_status === 'pending'
                                ? 'bg-amber-100 text-amber-800'
                                : p.verification_status === 'rejected'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {p.verification_status}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* TAB 6: Activity, Notifications & Privacy Settings */}
              {activeTab === 'activity_privacy' && (
                <div className="space-y-5">
                  {/* Privacy Settings */}
                  <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3">
                    <h4 className="text-sm font-extrabold text-stone-900 flex items-center gap-1.5">
                      <Shield className="w-4 h-4 text-emerald-600" /> Privacy Preferences
                    </h4>
                    <div className="space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-stone-900 block">Profile Visibility</span>
                          <span className="text-stone-500">Control whether other users can view your public profile summary.</span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handlePrivacyToggle(
                              'profile_visibility',
                              privacy.profile_visibility === 'private' ? 'public' : 'private'
                            )
                          }
                          className={`px-3 py-1.5 rounded-xl font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                            privacy.profile_visibility === 'private'
                              ? 'bg-stone-800 text-white'
                              : 'bg-[#D2FC00] text-black'
                          }`}
                        >
                          {privacy.profile_visibility === 'private' ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          <span>{privacy.profile_visibility === 'private' ? 'Private' : 'Public'}</span>
                        </button>
                      </div>

                      <label className="flex items-center justify-between gap-2 pt-2 border-t border-stone-100 cursor-pointer">
                        <span className="font-bold text-stone-800">Show saved places count on public profile</span>
                        <input
                          type="checkbox"
                          checked={privacy.show_saved_places !== false}
                          onChange={(e) => handlePrivacyToggle('show_saved_places', e.target.checked)}
                        />
                      </label>

                      <label className="flex items-center justify-between gap-2 pt-2 border-t border-stone-100 cursor-pointer">
                        <span className="font-bold text-stone-800">Show activity feed on public profile</span>
                        <input
                          type="checkbox"
                          checked={privacy.show_activity !== false}
                          onChange={(e) => handlePrivacyToggle('show_activity', e.target.checked)}
                        />
                      </label>
                    </div>
                  </div>

                  {/* Notifications */}
                  <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-extrabold text-stone-900 flex items-center gap-1.5">
                        <Bell className="w-4 h-4" /> Notifications
                      </h4>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="text-xs font-bold text-stone-600 hover:text-black underline cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    {notifications.length === 0 ? (
                      <p className="text-xs text-stone-500">No notifications yet.</p>
                    ) : (
                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {notifications.map((n) => (
                          <div
                            key={n.id}
                            className={`p-3 rounded-xl border text-xs ${
                              n.is_read ? 'bg-stone-50 border-stone-200' : 'bg-[#D2FC00]/20 border-stone-300'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-extrabold text-stone-900">{n.title}</span>
                              <span className="text-[10px] text-stone-500">
                                {n.created_at ? new Date(n.created_at).toLocaleDateString('en-IN') : ''}
                              </span>
                            </div>
                            <p className="text-stone-700 mt-0.5">{n.message}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Real Activity Feed */}
                  <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3">
                    <h4 className="text-sm font-extrabold text-stone-900 flex items-center gap-1.5">
                      <ActivityIcon className="w-4 h-4" /> Recent Activity
                    </h4>
                    {activityFeed.length === 0 ? (
                      <p className="text-xs text-stone-500">Your recorded actions (saves, reviews, collections, suggestions) will appear here.</p>
                    ) : (
                      <div className="space-y-2 max-h-56 overflow-y-auto">
                        {activityFeed.map((act) => (
                          <div key={act.id} className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-stone-100 last:border-0">
                            <span className="text-stone-800 font-medium">{act.summary}</span>
                            <span className="text-[10px] text-stone-400 shrink-0">
                              {act.created_at ? new Date(act.created_at).toLocaleDateString('en-IN') : ''}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Delete Review Confirmation */}
      {deleteReviewTarget && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60"
          onClick={() => setDeleteReviewTarget(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-3xl p-6 border border-stone-200 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-base font-extrabold text-stone-900">Delete Review?</h4>
            <p className="text-xs text-stone-600">
              Permanently delete your review for <strong>{deleteReviewTarget.listing_name || 'this place'}</strong>?
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteReviewTarget(null)} className="px-4 py-2 rounded-xl bg-stone-100 text-xs font-bold cursor-pointer">
                Cancel
              </button>
              <button type="button" onClick={handleConfirmDeleteReview} className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer">
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Collection Confirmation */}
      {deleteCollectionTarget && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60"
          onClick={() => setDeleteCollectionTarget(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-3xl p-6 border border-stone-200 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-base font-extrabold text-stone-900">Delete Collection?</h4>
            <p className="text-xs text-stone-600">
              Delete collection <strong>{deleteCollectionTarget.name}</strong>? (Your saved places stay bookmarked.)
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteCollectionTarget(null)} className="px-4 py-2 rounded-xl bg-stone-100 text-xs font-bold cursor-pointer">
                Cancel
              </button>
              <button type="button" onClick={handleConfirmDeleteCollection} className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer">
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
