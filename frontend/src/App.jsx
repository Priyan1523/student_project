import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { CategoryGrid } from './components/CategoryGrid';
import { TrustDifferentiator } from './components/TrustDifferentiator';
import { ProductSearchSection } from './components/ProductSearchSection';
import { MessDiscoverySection } from './components/MessDiscoverySection';
import { BudgetPlannerSection } from './components/BudgetPlannerSection';
import { RoommateMatcherSection } from './components/RoommateMatcherSection';
import { CommunitySection } from './components/CommunitySection';
import { StarterKitSection } from './components/StarterKitSection';
import { SmartDiscoverySection } from './components/SmartDiscoverySection';
import { AiAssistantSection } from './components/AiAssistantSection';
import { NoticeboardSection } from './components/NoticeboardSection';
import { SafetyCompanionSection } from './components/SafetyCompanionSection';
import { FinalCta } from './components/FinalCta';
import { Footer } from './components/Footer';

// Modals & Drawers
import { ListingModal } from './components/ListingModal';
import { ContactModal } from './components/ContactModal';
import { ListPlaceModal } from './components/ListPlaceModal';
import { SuggestGemModal } from './components/SuggestGemModal';
import { AuthModal } from './components/AuthModal';
import { AddReviewModal } from './components/AddReviewModal';
import { ComparisonDrawer } from './components/ComparisonDrawer';
import { ProviderDashboardModal } from './components/ProviderDashboardModal';
import { ProfileModal } from './components/ProfileModal';

import { MOCK_LISTINGS, POPULAR_DESTINATIONS } from './data/mockData';
import { api } from './services/api';

export default function App() {
  const [selectedDestination, setSelectedDestination] = useState('iet-davv');
  const [searchQuery, setSearchQuery] = useState('IET-DAVV');
  const [userLocation, setUserLocation] = useState(null); // { lat, lng }
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // Current logged in user
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('nearu_user') || 'null');
    } catch {
      return null;
    }
  });

  // Comparison list (up to 4 listings)
  const [compareList, setCompareList] = useState([]);

  // Favorites state (synced with backend when logged in + localStorage fallback)
  const [favoriteIds, setFavoriteIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('nearu_favorites') || '[]');
    } catch {
      return [];
    }
  });

  // Recently viewed listings
  const [recentlyViewed, setRecentlyViewed] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('nearu_recent') || '[]');
    } catch {
      return [];
    }
  });

  // Modal states
  const [detailListing, setDetailListing] = useState(null);
  const [contactListing, setContactListing] = useState(null);
  const [isListPlaceOpen, setIsListPlaceOpen] = useState(false);
  const [isSuggestGemOpen, setIsSuggestGemOpen] = useState(false);
  const [isProviderDashboardOpen, setIsProviderDashboardOpen] = useState(false);
  const [profileModal, setProfileModal] = useState({ isOpen: false, tab: 'for_you' });
  const [authModal, setAuthModal] = useState({ isOpen: false, mode: 'login' });
  const [reviewModal, setReviewModal] = useState({ isOpen: false, listingId: 1, listingName: 'Campus View PG' });

  // Safety Companion shared overlay + reports state
  const [safetyReports, setSafetyReports] = useState([]);
  const [sharedSafetyModal, setSharedSafetyModal] = useState(null);

  const loadSafetyReports = () => {
    api.getSafetyReports()
      .then((res) => setSafetyReports(res.data || []))
      .catch(() => {});
  };

  // Check health & sync favorites / safety overlay on mount / login
  useEffect(() => {
    api.checkHealth().catch(() => {});
    loadSafetyReports();
    const safetyToken = new URLSearchParams(window.location.search).get('safety_token');
    if (safetyToken) {
      api.getSharedSafetyStatus(safetyToken)
        .then((res) => setSharedSafetyModal({ token: safetyToken, status: res.data, disclaimer: res.disclaimer }))
        .catch((err) => setSharedSafetyModal({ token: safetyToken, error: err.message || 'Shared journey link is expired or inactive.' }));
    }
  }, []);

  useEffect(() => {
    if (currentUser) {
      api.getFavorites()
        .then((res) => {
          if (Array.isArray(res.data)) {
            const ids = res.data.map((f) => f.listing_id);
            setFavoriteIds(ids);
            localStorage.setItem('nearu_favorites', JSON.stringify(ids));
          }
        })
        .catch(() => {});
    }
  }, [currentUser]);

  const handleLogout = () => {
    localStorage.removeItem('nearu_token');
    localStorage.removeItem('nearu_user');
    setCurrentUser(null);
  };

  // Toggle favorite
  const handleToggleFavorite = async (listing) => {
    const id = listing.id;
    const exists = favoriteIds.includes(id);
    const updated = exists ? favoriteIds.filter((x) => x !== id) : [...favoriteIds, id];
    setFavoriteIds(updated);
    localStorage.setItem('nearu_favorites', JSON.stringify(updated));

    if (currentUser) {
      try {
        await api.toggleFavorite(id);
      } catch (err) {
        console.error('Could not sync favorite with server:', err);
      }
    }
  };

  // Toggle compare (max 4)
  const handleToggleCompare = (listing) => {
    setCompareList((prev) => {
      const exists = prev.some((item) => item.id === listing.id);
      if (exists) {
        return prev.filter((item) => item.id !== listing.id);
      }
      if (prev.length >= 4) {
        alert('You can compare up to 4 listings at a time.');
        return prev;
      }
      return [...prev, listing];
    });
  };

  // View details + record in recently viewed
  const handleViewDetails = (listing) => {
    if (!listing) return;
    setDetailListing(listing);
    setRecentlyViewed((prev) => {
      const filtered = prev.filter((item) => item.id !== listing.id);
      const next = [{ id: listing.id, name: listing.name, price: listing.price || 0, area: listing.area, photos: listing.photos, images: listing.images, address: listing.address, description: listing.description, amenities: listing.amenities, subcategory: listing.subcategory, category: listing.category, price_period: listing.price_period, security_deposit: listing.security_deposit, electricity_charges: listing.electricity_charges, food_charges: listing.food_charges, curfew_time: listing.curfew_time, verification_label: listing.verification_label, statusText: listing.statusText, phone: listing.phone, whatsapp: listing.whatsapp }, ...filtered].slice(0, 5);
      localStorage.setItem('nearu_recent', JSON.stringify(next));
      return next;
    });
  };

  // Search handler
  const handlePerformSearch = (query) => {
    setSearchQuery(query);
    const match = POPULAR_DESTINATIONS.find(d => 
      query.toLowerCase().includes(d.name.toLowerCase()) || 
      d.name.toLowerCase().includes(query.toLowerCase())
    );
    if (match) {
      setSelectedDestination(match.id);
    }
    const section = document.getElementById('stays');
    if (section) {
      section.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Nav scroll handler
  const handleNavigateSection = (target) => {
    const el = document.getElementById(target);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSelectListingById = async (id) => {
    try {
      const res = await api.getListingById(id);
      if (res.data) {
        handleViewDetails(res.data);
        return;
      }
    } catch {
      const found = MOCK_LISTINGS.find(item => item.id === id);
      if (found) handleViewDetails(found);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#121417] selection:bg-[#D2FC00] selection:text-black">
      {/* 1. Navbar */}
      <Navbar 
        currentUser={currentUser}
        onLogout={handleLogout}
        onOpenAuth={(mode) => setAuthModal({ isOpen: true, mode: mode || 'login' })}
        onOpenListPlace={() => setIsListPlaceOpen(true)}
        onOpenProviderDashboard={() => setIsProviderDashboardOpen(true)}
        onOpenProfile={(tab) => setProfileModal({ isOpen: true, tab: tab || 'for_you' })}
        onNavigateSection={handleNavigateSection}
      />

      <main>
        {/* 2. Hero Section */}
        <Hero 
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          selectedDestination={selectedDestination}
          setSelectedDestination={setSelectedDestination}
          onPerformSearch={handlePerformSearch}
          onSelectListing={handleSelectListingById}
        />

        {/* 3. Category Grid */}
        <CategoryGrid 
          onSelectCategory={(cat) => {
            if (cat === 'food') {
              handleNavigateSection('food');
            } else if (cat === 'essentials') {
              handleNavigateSection('essentials');
            } else {
              handleNavigateSection('stays');
            }
          }}
        />

        {/* 4. Trust Differentiator */}
        <TrustDifferentiator 
          onOpenAddReview={() => setReviewModal({ isOpen: true, listingId: 1, listingName: 'Campus View PG' })}
        />

        {/* 5. Live Stays & Map Search with Comparison & Favorites */}
        <ProductSearchSection 
          selectedDestination={selectedDestination}
          setSelectedDestination={setSelectedDestination}
          onViewDetails={handleViewDetails}
          onContact={(listing) => setContactListing(listing)}
          userLocation={userLocation}
          onUserLocationFound={(coords) => setUserLocation(coords)}
          compareList={compareList}
          onToggleCompare={handleToggleCompare}
          favoriteIds={favoriteIds}
          onToggleFavorite={handleToggleFavorite}
          recentlyViewed={recentlyViewed}
          refreshTrigger={refreshTrigger}
          safetyReports={safetyReports}
          onOpenSuggestGem={() => setIsSuggestGemOpen(true)}
        />

        {/* 6. Dedicated Mess & Tiffin Discovery (Feature D) */}
        <MessDiscoverySection
          onViewDetails={handleViewDetails}
          onContact={(listing) => setContactListing(listing)}
          currentUser={currentUser}
        />

        {/* 7. Student Budget & Cost-of-Living Planner (Feature B) */}
        <BudgetPlannerSection
          onViewDetails={handleViewDetails}
          onContact={(listing) => setContactListing(listing)}
        />

        {/* 8. Privacy-First Roommate Compatibility & Matching (Feature F) */}
        <RoommateMatcherSection
          currentUser={currentUser}
          onOpenAuth={(mode) => setAuthModal({ isOpen: true, mode: mode || 'login' })}
        />

        {/* 9. New-in-Indore Starter Kit & Survival Checklist (Feature C) */}
        <StarterKitSection
          currentUser={currentUser}
          selectedDestination={selectedDestination}
          onSelectDestination={(dest) => setSelectedDestination(dest)}
        />

        {/* 9b. Safety Companion (Trusted Contacts, Check-In Timer, SOS & Hazard Reports) */}
        <SafetyCompanionSection
          currentUser={currentUser}
          onOpenAuth={(mode) => setAuthModal({ isOpen: true, mode: mode || 'login' })}
          safetyReports={safetyReports}
          onReportsUpdated={loadSafetyReports}
        />

        {/* 10. Smart Vicinity Discovery */}
        <SmartDiscoverySection 
          selectedDestination={selectedDestination}
          setSelectedDestination={setSelectedDestination}
          onViewDetails={handleViewDetails}
        />

        {/* 11. Ask NearU — Grounded AI Local Assistant (Feature G) */}
        <AiAssistantSection 
          onExploreListings={() => handleNavigateSection('stays')}
          onViewDetails={handleViewDetails}
        />

        {/* 12. Student Community & Local Q&A Forum (Feature H) */}
        <CommunitySection
          currentUser={currentUser}
          onOpenAuth={(mode) => setAuthModal({ isOpen: true, mode: mode || 'login' })}
        />

        {/* 12b. Hyperlocal Noticeboard */}
        <NoticeboardSection
          currentUser={currentUser}
          userLocation={userLocation}
          onOpenAuth={(mode) => setAuthModal({ isOpen: true, mode: mode || 'login' })}
          onRequestUserLocation={() => {
            if (!navigator.geolocation) return;
            navigator.geolocation.getCurrentPosition((pos) => {
              setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
            });
          }}
        />

        {/* 13. Final CTA */}
        <FinalCta 
          onExploreIndore={() => handleNavigateSection('stays')}
          onListPlace={() => setIsListPlaceOpen(true)}
        />
      </main>

      {/* 14. Footer */}
      <Footer 
        onNavigateSection={handleNavigateSection}
        onOpenListPlace={() => setIsListPlaceOpen(true)}
        onOpenAuth={(mode) => setAuthModal({ isOpen: true, mode: mode || 'login' })}
      />

      {/* Side-by-Side Comparison Floating Bar & Modal (Feature A) */}
      <ComparisonDrawer
        compareList={compareList}
        onRemoveCompare={(id) => setCompareList((prev) => prev.filter((item) => item.id !== id))}
        onClearCompare={() => setCompareList([])}
        onViewDetails={handleViewDetails}
        onContact={(listing) => setContactListing(listing)}
        userLocation={userLocation}
      />

      {/* Modals */}
      <ListingModal 
        listing={detailListing}
        onClose={() => setDetailListing(null)}
        onContact={(listing) => setContactListing(listing)}
        currentUser={currentUser}
        onOpenAuth={(mode) => setAuthModal({ isOpen: true, mode: mode || 'login' })}
        onListingUpdated={() => setRefreshTrigger((prev) => prev + 1)}
        onOpenReview={(id, name) => {
          setDetailListing(null);
          setReviewModal({ isOpen: true, listingId: id, listingName: name });
        }}
      />

      <SuggestGemModal
        isOpen={isSuggestGemOpen}
        onClose={() => setIsSuggestGemOpen(false)}
        currentUser={currentUser}
        onOpenAuth={(mode) => setAuthModal({ isOpen: true, mode: mode || 'login' })}
        onGemCreated={(gem) => {
          setRefreshTrigger((prev) => prev + 1);
          handleViewDetails(gem);
        }}
      />

      {sharedSafetyModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setSharedSafetyModal(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl p-6 border border-stone-200 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-lg font-extrabold text-stone-900">Shared Safety Journey Status</h4>
            {sharedSafetyModal.error ? (
              <p className="text-xs font-semibold text-rose-700">{sharedSafetyModal.error}</p>
            ) : (
              <div className="space-y-2 text-xs text-stone-700">
                <p><strong>Traveler:</strong> {sharedSafetyModal.status.first_name}</p>
                <p><strong>Journey:</strong> {sharedSafetyModal.status.destination_label}</p>
                <p><strong>Status:</strong> <span className="uppercase font-bold">{sharedSafetyModal.status.status}</span></p>
                {sharedSafetyModal.status.last_latitude && sharedSafetyModal.status.last_longitude && (
                  <p>
                    <strong>Last Consented Pin:</strong> {sharedSafetyModal.status.last_latitude}, {sharedSafetyModal.status.last_longitude}
                  </p>
                )}
                {sharedSafetyModal.disclaimer && (
                  <p className="text-[11px] text-stone-500 pt-1 border-t border-stone-100">{sharedSafetyModal.disclaimer}</p>
                )}
              </div>
            )}
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setSharedSafetyModal(null)}
                className="px-4 py-2 rounded-xl bg-[#121417] text-white text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <ContactModal 
        listing={contactListing}
        onClose={() => setContactListing(null)}
      />

      <ListPlaceModal 
        isOpen={isListPlaceOpen}
        onClose={() => setIsListPlaceOpen(false)}
        onListingCreated={(newListing) => {
          setRefreshTrigger((prev) => prev + 1);
          handleViewDetails(newListing);
        }}
      />

      <ProviderDashboardModal
        isOpen={isProviderDashboardOpen}
        onClose={() => setIsProviderDashboardOpen(false)}
        currentUser={currentUser}
        onOpenListPlace={() => setIsListPlaceOpen(true)}
        onListingsUpdated={() => setRefreshTrigger((prev) => prev + 1)}
      />

      <ProfileModal
        isOpen={profileModal.isOpen}
        initialTab={profileModal.tab}
        onClose={() => setProfileModal({ isOpen: false, tab: 'for_you' })}
        currentUser={currentUser}
        onProfileUpdated={(updatedUser) => {
          setCurrentUser(updatedUser);
          localStorage.setItem('nearu_user', JSON.stringify(updatedUser));
        }}
        onViewPlace={handleViewDetails}
        onSavedSync={(removedId) => {
          setFavoriteIds((prev) => {
            const next = prev.filter((id) => id !== removedId);
            localStorage.setItem('nearu_favorites', JSON.stringify(next));
            return next;
          });
        }}
      />

      <AuthModal 
        isOpen={authModal.isOpen}
        initialMode={authModal.mode}
        onClose={() => setAuthModal({ isOpen: false, mode: 'login' })}
        onAuthSuccess={(user) => {
          setCurrentUser(user);
        }}
      />

      <AddReviewModal 
        isOpen={reviewModal.isOpen}
        targetListingId={reviewModal.listingId}
        targetListingName={reviewModal.listingName}
        onClose={() => setReviewModal({ ...reviewModal, isOpen: false })}
        onReviewSubmitted={() => {
          setRefreshTrigger((prev) => prev + 1);
        }}
      />
    </div>
  );
}
