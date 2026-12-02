import React, { useState, useEffect } from 'react';
import { X, Building2, CheckCircle2, RefreshCw, PlusCircle, Phone, Clock, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';

export function ProviderDashboardModal({ isOpen, onClose, currentUser, onOpenListPlace, onListingsUpdated }) {
  const [listings, setListings] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('listings'); // 'listings' | 'enquiries'
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});

  const loadDashboard = async () => {
    if (!currentUser) return;
    setLoading(true);
    try {
      const res = await api.getProviderDashboard();
      setListings(res.listings || []);
      setEnquiries(res.enquiries || []);
    } catch (err) {
      console.error('Provider dashboard error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && currentUser) {
      loadDashboard();
    }
  }, [isOpen, currentUser]);

  if (!isOpen) return null;

  const handleConfirmAvailability = async (listingId) => {
    try {
      await api.updateListing(listingId, { confirm_availability: true });
      loadDashboard();
      if (onListingsUpdated) onListingsUpdated();
    } catch (err) {
      alert(err.message || 'Could not confirm availability');
    }
  };

  const handleStartEdit = (item) => {
    setEditingId(item.id);
    setEditForm({
      price: item.price,
      security_deposit: item.security_deposit ?? '',
      available_units: item.available_units ?? '',
      electricity_charges: item.electricity_charges || '',
      food_charges: item.food_charges || '',
      menu_summary: item.menu_summary || ''
    });
  };

  const handleSaveEdit = async (listingId) => {
    try {
      await api.updateListing(listingId, {
        price: Number(editForm.price),
        security_deposit: editForm.security_deposit !== '' ? Number(editForm.security_deposit) : null,
        available_units: editForm.available_units !== '' ? Number(editForm.available_units) : null,
        electricity_charges: editForm.electricity_charges,
        food_charges: editForm.food_charges,
        menu_summary: editForm.menu_summary,
        confirm_availability: true
      });
      setEditingId(null);
      loadDashboard();
      if (onListingsUpdated) onListingsUpdated();
    } catch (err) {
      alert(err.message || 'Failed to update listing');
    }
  };

  const handleEnquiryStatus = async (enqId, status) => {
    try {
      await api.updateEnquiryStatus(enqId, status);
      loadDashboard();
    } catch (err) {
      console.error('Status update failed:', err);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl bg-[#FAF8F5] rounded-3xl overflow-hidden shadow-2xl border border-stone-300 max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="bg-[#121417] text-white px-6 py-5 flex items-center justify-between">
          <div>
            <span className="px-2.5 py-0.5 rounded bg-[#D2FC00] text-black text-[10px] font-black uppercase">
              Provider & Owner Hub
            </span>
            <h3 className="text-xl sm:text-2xl font-extrabold font-display mt-1">
              Manage Your Indore Properties & Enquiries
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                onClose();
                onOpenListPlace();
              }}
              className="px-3.5 py-2 rounded-xl bg-[#D2FC00] text-black text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Add New Listing</span>
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-stone-800 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-navigation */}
        <div className="px-6 pt-4 bg-white border-b border-stone-200 flex items-center gap-3">
          <button
            onClick={() => setActiveTab('listings')}
            className={`pb-3 text-xs sm:text-sm font-extrabold border-b-2 transition-all cursor-pointer ${
              activeTab === 'listings' ? 'border-black text-black' : 'border-transparent text-stone-500'
            }`}
          >
            My Listings ({listings.length})
          </button>
          <button
            onClick={() => setActiveTab('enquiries')}
            className={`pb-3 text-xs sm:text-sm font-extrabold border-b-2 transition-all cursor-pointer ${
              activeTab === 'enquiries' ? 'border-black text-black' : 'border-transparent text-stone-500'
            }`}
          >
            Student Enquiries & Trial Bookings ({enquiries.length})
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {loading ? (
            <div className="py-12 text-center text-sm font-bold text-stone-500">
              Loading provider dashboard...
            </div>
          ) : activeTab === 'listings' ? (
            listings.length === 0 ? (
              <div className="bg-white rounded-2xl p-8 border border-stone-200 text-center space-y-3">
                <p className="text-sm font-bold text-stone-800">You haven't linked or submitted any listings yet.</p>
                <button
                  onClick={() => {
                    onClose();
                    onOpenListPlace();
                  }}
                  className="px-4 py-2 rounded-xl bg-[#121417] text-[#D2FC00] text-xs font-extrabold cursor-pointer"
                >
                  Submit Your First PG / Mess
                </button>
              </div>
            ) : (
              listings.map((item) => (
                <div key={item.id} className="bg-white rounded-2xl p-5 border border-stone-200 shadow-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-stone-900 text-[#D2FC00] text-[10px] font-bold uppercase">
                          {item.subcategory || item.category}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[10px] font-bold">
                          {item.verification_label}
                        </span>
                      </div>
                      <h4 className="text-lg font-extrabold font-display text-stone-900 mt-1">{item.name}</h4>
                      <p className="text-xs text-stone-500">
                        {item.address} · Price: ₹{item.price.toLocaleString('en-IN')}/{item.price_period} · Beds/Slots:{' '}
                        <strong>{item.available_units ?? 'Unspecified'}</strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleConfirmAvailability(item.id)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Confirm Available Today</span>
                      </button>
                      <button
                        onClick={() => (editingId === item.id ? setEditingId(null) : handleStartEdit(item))}
                        className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold cursor-pointer"
                      >
                        {editingId === item.id ? 'Cancel' : 'Edit Price / Beds'}
                      </button>
                    </div>
                  </div>

                  {editingId === item.id && (
                    <div className="mt-4 pt-4 border-t border-stone-100 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <label className="block font-bold text-stone-600 mb-1">Monthly Rent / Price (₹)</label>
                        <input
                          type="number"
                          value={editForm.price}
                          onChange={(e) => setEditForm({ ...editForm, price: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-200"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-stone-600 mb-1">Security Deposit (₹)</label>
                        <input
                          type="number"
                          value={editForm.security_deposit}
                          onChange={(e) => setEditForm({ ...editForm, security_deposit: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-200"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-stone-600 mb-1">Available Beds / Slots</label>
                        <input
                          type="number"
                          value={editForm.available_units}
                          onChange={(e) => setEditForm({ ...editForm, available_units: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-200"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-stone-600 mb-1">Electricity Terms</label>
                        <input
                          type="text"
                          value={editForm.electricity_charges}
                          onChange={(e) => setEditForm({ ...editForm, electricity_charges: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-200"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-stone-600 mb-1">Food / Mess Terms</label>
                        <input
                          type="text"
                          value={editForm.food_charges}
                          onChange={(e) => setEditForm({ ...editForm, food_charges: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-200"
                        />
                      </div>
                      <div className="flex items-end">
                        <button
                          onClick={() => handleSaveEdit(item.id)}
                          className="w-full py-2 rounded-xl bg-[#121417] text-[#D2FC00] font-extrabold cursor-pointer"
                        >
                          Save Changes
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )
          ) : enquiries.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 border border-stone-200 text-center text-sm font-bold text-stone-500">
              No student enquiries yet.
            </div>
          ) : (
            enquiries.map((enq) => (
              <div key={enq.id} className="bg-white rounded-2xl p-4 border border-stone-200 flex items-center justify-between gap-4 text-xs">
                <div>
                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold uppercase text-[10px]">
                    {enq.enquiry_type} · {enq.listing_name}
                  </span>
                  <h5 className="text-sm font-extrabold text-stone-900 mt-1">
                    {enq.name} ({enq.phone})
                  </h5>
                  <p className="text-stone-600 mt-0.5">{enq.message}</p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={`tel:${enq.phone}`}
                    className="px-3 py-1.5 rounded-xl bg-[#121417] text-[#D2FC00] font-bold"
                  >
                    Call Student
                  </a>
                  {enq.status !== 'replied' && (
                    <button
                      onClick={() => handleEnquiryStatus(enq.id, 'replied')}
                      className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-900 font-bold cursor-pointer"
                    >
                      Mark Replied
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
