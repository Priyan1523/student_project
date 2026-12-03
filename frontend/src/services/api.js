const rawBase = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) || '';
const cleanBase = rawBase.replace(/\/+$/, '').replace(/\/api\/v1$/i, '');
const API_BASE = `${cleanBase}/api/v1`;

/**
 * Helper to execute JSON requests
 */
async function request(endpoint, options = {}) {
  const token = localStorage.getItem('nearu_token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };

  try {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      const error = new Error(data.message || 'API request failed');
      error.status = res.status;
      error.data = data;
      throw error;
    }

    return data;
  } catch (err) {
    console.error(`[NearU API Error] ${endpoint}:`, err);
    throw err;
  }
}

export const api = {
  // Health
  checkHealth: () => request('/health'),

  // Destinations
  getDestinations: () => request('/destinations'),

  // Listings
  getListings: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        query.append(key, val);
      }
    });
    const qs = query.toString();
    return request(`/listings${qs ? `?${qs}` : ''}`);
  },

  getListingById: (id, coords = null) => {
    let qs = '';
    if (coords && coords.lat && coords.lng) {
      qs = `?lat=${coords.lat}&lng=${coords.lng}`;
    }
    return request(`/listings/${id}${qs}`);
  },

  compareListings: (listing_ids, coords = null) => request('/listings/compare', {
    method: 'POST',
    body: JSON.stringify({
      listing_ids,
      ...(coords && coords.lat && coords.lng ? { lat: coords.lat, lng: coords.lng } : {})
    })
  }),

  createListing: (data) => request('/listings', {
    method: 'POST',
    body: JSON.stringify(data)
  }),

  updateListing: (id, data) => request(`/listings/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data)
  }),

  // Reviews & Trust
  getListingReviews: (id) => request(`/listings/${id}/reviews`),

  addReview: (listingId, data) => request(`/listings/${listingId}/reviews`, {
    method: 'POST',
    body: JSON.stringify(data)
  }),

  updateReview: (reviewId, data) => request(`/reviews/${reviewId}`, {
    method: 'PATCH',
    body: JSON.stringify(data)
  }),

  upvoteReview: (reviewId) => request(`/reviews/${reviewId}/upvote`, {
    method: 'POST'
  }),

  submitReport: (data) => request('/reports', {
    method: 'POST',
    body: JSON.stringify(data)
  }),

  // Auth & Email OTP
  register: ({ email, password, name, user_type, role }) => request('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password, name, user_type, role })
  }),

  sendOtp: (email) => request('/auth/send-otp', {
    method: 'POST',
    body: JSON.stringify({ email })
  }),

  verifyOtp: (email, otp) => request('/auth/verify-otp', {
    method: 'POST',
    body: JSON.stringify({ email, otp })
  }),

  login: ({ email, password }) => request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  }),

  // Favorites
  getFavorites: () => request('/favorites'),

  toggleFavorite: (listing_id) => request('/favorites', {
    method: 'POST',
    body: JSON.stringify({ listing_id })
  }),

  // Budget Planner
  getBudget: () => request('/budget'),

  calculateBudget: (data) => request('/budget', {
    method: 'POST',
    body: JSON.stringify(data)
  }),

  // New-in-Indore Starter Kit
  getStarterKit: (locality = 'iet-davv') => request(`/starter-kit?locality=${encodeURIComponent(locality)}`),

  saveStarterChecklist: (data) => request('/starter-kit/checklist', {
    method: 'POST',
    body: JSON.stringify(data)
  }),

  // Roommate Matching
  getRoommateProfiles: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '' && val !== 'all') {
        query.append(key, val);
      }
    });
    const qs = query.toString();
    return request(`/roommates/profiles${qs ? `?${qs}` : ''}`);
  },

  saveRoommateProfile: (data) => request('/roommates/profiles', {
    method: 'POST',
    body: JSON.stringify(data)
  }),

  sendRoommateRequest: (data) => request('/roommates/requests', {
    method: 'POST',
    body: JSON.stringify(data)
  }),

  getRoommateRequests: () => request('/roommates/requests'),

  // Community & Local Q&A
  getCommunityPosts: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '' && val !== 'all') {
        query.append(key, val);
      }
    });
    const qs = query.toString();
    return request(`/community/posts${qs ? `?${qs}` : ''}`);
  },

  createCommunityPost: (data) => request('/community/posts', {
    method: 'POST',
    body: JSON.stringify(data)
  }),

  addCommunityComment: (postId, content) => request(`/community/posts/${postId}/comments`, {
    method: 'POST',
    body: JSON.stringify({ content })
  }),

  voteCommunityPost: (postId) => request(`/community/posts/${postId}/vote`, {
    method: 'POST'
  }),

  // Enquiries & Provider Dashboard
  createEnquiry: (data) => request('/enquiries', {
    method: 'POST',
    body: JSON.stringify(data)
  }),

  getProviderDashboard: () => request('/provider/dashboard'),

  updateEnquiryStatus: (enquiryId, status) => request(`/provider/enquiries/${enquiryId}`, {
    method: 'PATCH',
    body: JSON.stringify({ status })
  }),

  // Ask NearU AI Assistant
  askAssistant: (query) => request('/assistant/ask', {
    method: 'POST',
    body: JSON.stringify({ query })
  }),

  // Map POIs
  getNearbyPois: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/map/pois${query ? `?${query}` : ''}`);
  },

  // Hyperlocal Noticeboard
  getNotices: (params = {}) => {
    const query = new URLSearchParams(
      Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null))
    ).toString();
    return request(`/notices${query ? `?${query}` : ''}`);
  },
  createNotice: (data) => request('/notices', {
    method: 'POST',
    body: JSON.stringify(data)
  }),
  updateNotice: (noticeId, data) => request(`/notices/${noticeId}`, {
    method: 'PATCH',
    body: JSON.stringify(data)
  }),
  deleteNotice: (noticeId) => request(`/notices/${noticeId}`, {
    method: 'DELETE'
  }),
  toggleNoticeBookmark: (noticeId) => request(`/notices/${noticeId}/bookmark`, {
    method: 'POST'
  }),
  contactNoticeOwner: (noticeId, data) => request(`/notices/${noticeId}/contact`, {
    method: 'POST',
    body: JSON.stringify(data)
  }),
  reportNotice: (noticeId, reason) => request(`/notices/${noticeId}/report`, {
    method: 'POST',
    body: JSON.stringify({ reason })
  }),

  // Safety Companion
  getSafetyContacts: () => request('/safety/contacts'),
  addSafetyContact: (data) => request('/safety/contacts', {
    method: 'POST',
    body: JSON.stringify(data)
  }),
  deleteSafetyContact: (contactId) => request(`/safety/contacts/${contactId}`, {
    method: 'DELETE'
  }),
  getActiveSafetySession: () => request('/safety/sessions/active'),
  startSafetySession: (data) => request('/safety/sessions', {
    method: 'POST',
    body: JSON.stringify(data)
  }),
  updateSafetySession: (sessionId, data) => request(`/safety/sessions/${sessionId}`, {
    method: 'PATCH',
    body: JSON.stringify(data)
  }),
  triggerSafetySos: (data) => request('/safety/sos', {
    method: 'POST',
    body: JSON.stringify(data)
  }),
  getSharedSafetyStatus: (shareToken) => request(`/safety/share/${shareToken}`),
  getSafetyReports: (params = {}) => {
    const query = new URLSearchParams(
      Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null))
    ).toString();
    return request(`/safety/reports${query ? `?${query}` : ''}`);
  },
  createSafetyReport: (data) => request('/safety/reports', {
    method: 'POST',
    body: JSON.stringify(data)
  }),

  // Hidden Gems Discovery
  getHiddenGems: (params = {}) => {
    const query = new URLSearchParams(
      Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null))
    ).toString();
    return request(`/hidden-gems${query ? `?${query}` : ''}`);
  },
  suggestHiddenGem: (data) => request('/hidden-gems', {
    method: 'POST',
    body: JSON.stringify(data)
  }),
  toggleGemRecommend: (gemId) => request(`/hidden-gems/${gemId}/recommend`, {
    method: 'POST'
  }),

  // Live Crowd & Waiting-Time Indicator
  getListingCrowd: (listingId) => request(`/listings/${listingId}/crowd`),
  submitListingCrowd: (listingId, data) => request(`/listings/${listingId}/crowd`, {
    method: 'POST',
    body: JSON.stringify(data)
  }),

  // User Profile, Social Collections, Contributions, Activity, Notifications & Recommendations
  getMyProfile: () => request('/users/me'),
  updateMyProfile: (data) => request('/users/me', {
    method: 'PUT',
    body: JSON.stringify(data)
  }),
  uploadMyAvatar: (avatar_url) => request('/users/me/avatar', {
    method: 'POST',
    body: JSON.stringify({ avatar_url })
  }),
  getPublicProfile: (username) => request(`/users/profile/${encodeURIComponent(username)}`),

  getMyReviews: () => request('/users/me/reviews'),
  updateReview: (reviewId, data) => request(`/reviews/${reviewId}`, {
    method: 'PATCH',
    body: JSON.stringify(data)
  }),
  deleteReview: (reviewId) => request(`/reviews/${reviewId}`, {
    method: 'DELETE'
  }),

  getMySavedPlaces: () => request('/users/me/saved'),
  savePlace: (placeId) => request(`/users/me/saved/${placeId}`, {
    method: 'POST'
  }),
  removeSavedPlace: (placeId) => request(`/users/me/saved/${placeId}`, {
    method: 'DELETE'
  }),

  getMyCollections: () => request('/users/me/collections'),
  createCollection: (data) => request('/users/me/collections', {
    method: 'POST',
    body: JSON.stringify(data)
  }),
  updateCollection: (collectionId, data) => request(`/users/me/collections/${collectionId}`, {
    method: 'PATCH',
    body: JSON.stringify(data)
  }),
  deleteCollection: (collectionId) => request(`/users/me/collections/${collectionId}`, {
    method: 'DELETE'
  }),
  addPlaceToCollection: (collectionId, placeId) => request(`/users/me/collections/${collectionId}/places/${placeId}`, {
    method: 'POST'
  }),
  removePlaceFromCollection: (collectionId, placeId) => request(`/users/me/collections/${collectionId}/places/${placeId}`, {
    method: 'DELETE'
  }),

  getMyContributions: () => request('/users/me/contributions'),
  getMySuggestions: () => request('/users/me/suggestions'),
  submitPlaceSuggestion: (data) => request('/users/me/suggestions', {
    method: 'POST',
    body: JSON.stringify(data)
  }),
  decideSuggestion: (listingId, decision) => request(`/admin/suggestions/${listingId}`, {
    method: 'PATCH',
    body: JSON.stringify({ decision })
  }),

  getMyActivity: () => request('/users/me/activity'),
  getMyNotifications: () => request('/users/me/notifications'),
  markNotificationRead: (notifId) => request(`/users/me/notifications/${notifId}/read`, {
    method: 'PATCH'
  }),
  markAllNotificationsRead: () => request('/users/me/notifications/read-all', {
    method: 'POST'
  }),

  getMyRecommendations: () => request('/users/me/recommendations')
};
