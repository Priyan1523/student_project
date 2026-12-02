import React, { useState, useEffect } from 'react';
import { X, Scale, Check, AlertTriangle, ShieldCheck, Star, MapPin, Clock, Phone, Trash2, ArrowRight } from 'lucide-react';
import { api } from '../services/api';

export function ComparisonDrawer({ compareList, onRemoveCompare, onClearCompare, onViewDetails, onContact, userLocation }) {
  const [isOpen, setIsOpen] = useState(false);
  const [comparedData, setComparedData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isOpen && compareList.length >= 2) {
      setLoading(true);
      setError(null);
      const ids = compareList.map(item => item.id);
      api.compareListings(ids, userLocation)
        .then(res => {
          if (res.data) {
            setComparedData(res.data);
          }
        })
        .catch(err => {
          setError(err.message || 'Could not load comparison matrix from server.');
        })
        .finally(() => setLoading(false));
    }
  }, [isOpen, compareList, userLocation]);

  if (!compareList || compareList.length === 0) return null;

  const formatDate = (isoStr) => {
    if (!isoStr) return 'Not confirmed yet';
    try {
      const d = new Date(isoStr);
      return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch {
      return 'Recently';
    }
  };

  return (
    <>
      {/* Floating Bottom Compare Bar */}
      <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 w-[95%] max-w-3xl bg-[#121417] text-white rounded-2xl p-3.5 sm:px-5 shadow-2xl border border-stone-700 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-3 w-full sm:w-auto overflow-x-auto">
          <div className="w-9 h-9 rounded-xl bg-[#D2FC00] text-black flex items-center justify-center font-bold flex-shrink-0">
            <Scale className="w-4 h-4" />
          </div>
          <div className="flex-shrink-0">
            <p className="text-xs font-extrabold text-white">
              Compare Stays ({compareList.length}/4)
            </p>
            <p className="text-[11px] text-stone-400">
              {compareList.length < 2 ? 'Select at least 1 more PG/Hostel to compare' : 'Side-by-side rent, deposit & hidden fees'}
            </p>
          </div>

          <div className="flex items-center gap-1.5 ml-2">
            {compareList.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-1.5 bg-stone-800 border border-stone-700 px-2.5 py-1 rounded-xl text-xs font-semibold text-stone-200 whitespace-nowrap"
              >
                <span className="truncate max-w-[90px]">{item.name}</span>
                <button
                  onClick={() => onRemoveCompare(item.id)}
                  className="text-stone-400 hover:text-rose-400 cursor-pointer"
                  title="Remove"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <button
            onClick={onClearCompare}
            className="px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-bold cursor-pointer flex items-center gap-1"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
          <button
            disabled={compareList.length < 2}
            onClick={() => setIsOpen(true)}
            className="px-4 py-2 rounded-xl bg-[#D2FC00] text-black hover:bg-[#c2ea00] disabled:opacity-40 font-extrabold text-xs cursor-pointer flex items-center gap-1.5 shadow-md"
          >
            <span>Compare Now</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Full Comparison Matrix Modal */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="relative w-full max-w-6xl bg-[#FAF8F5] rounded-3xl overflow-hidden shadow-2xl border border-stone-300 max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-[#121417] text-white px-6 py-5 flex items-center justify-between border-b border-stone-800">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#D2FC00] text-black text-[10px] font-black uppercase tracking-wider mb-1">
                  Smart Cost & Rule Comparison
                </div>
                <h3 className="text-xl sm:text-2xl font-extrabold font-display">
                  Side-by-Side PG & Hostel Breakdown
                </h3>
                <p className="text-xs text-stone-400 mt-0.5">
                  Transparent comparison — unspecified electricity or deposit charges are never assumed to be zero.
                </p>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="w-9 h-9 rounded-full bg-stone-800 hover:bg-stone-700 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 sm:p-6 overflow-auto flex-1">
              {loading ? (
                <div className="py-16 text-center text-stone-600 font-bold text-sm">
                  Calculating real monthly & move-in costs...
                </div>
              ) : error ? (
                <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold">
                  {error}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] border-collapse bg-white rounded-2xl overflow-hidden border border-stone-200 shadow-xs text-left">
                    <thead>
                      <tr className="bg-stone-100 border-b border-stone-200">
                        <th className="p-4 w-48 text-xs font-extrabold uppercase tracking-wider text-stone-500 font-mono">
                          Feature / Metric
                        </th>
                        {(comparedData.length > 0 ? comparedData : compareList).map((item) => (
                          <th key={item.id} className="p-4 border-l border-stone-200 align-top">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <span className="inline-block px-2 py-0.5 rounded bg-stone-900 text-[#D2FC00] text-[10px] font-extrabold uppercase mb-1">
                                  {item.subcategory || item.category}
                                </span>
                                <h4 className="text-base font-extrabold font-display text-stone-900">
                                  {item.name}
                                </h4>
                                <p className="text-xs text-stone-500 font-medium">{item.area}</p>
                              </div>
                              <button
                                onClick={() => onRemoveCompare(item.id)}
                                className="text-stone-400 hover:text-rose-600 text-xs font-bold cursor-pointer"
                                title="Remove from comparison"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200 text-xs sm:text-sm">
                      {/* Monthly Base Rent */}
                      <tr>
                        <td className="p-3.5 font-bold text-stone-700 bg-stone-50/70">Base Monthly Rent</td>
                        {(comparedData.length > 0 ? comparedData : compareList).map((item) => (
                          <td key={item.id} className="p-3.5 border-l border-stone-200 font-extrabold text-base text-stone-900">
                            ₹{(item.price || 0).toLocaleString('en-IN')}{' '}
                            <span className="text-xs font-normal text-stone-500">/{item.price_period || 'month'}</span>
                          </td>
                        ))}
                      </tr>

                      {/* Security Deposit */}
                      <tr>
                        <td className="p-3.5 font-bold text-stone-700 bg-stone-50/70">Security Deposit</td>
                        {(comparedData.length > 0 ? comparedData : compareList).map((item) => {
                          const m = item.comparison_metrics;
                          const known = m ? m.security_deposit_known : item.security_deposit !== null && item.security_deposit !== undefined;
                          const label = m
                            ? m.security_deposit_display
                            : known
                            ? `₹${Number(item.security_deposit).toLocaleString('en-IN')}`
                            : 'Not specified (confirm with owner)';
                          return (
                            <td key={item.id} className="p-3.5 border-l border-stone-200">
                              <span className={known ? 'font-bold text-stone-900' : 'text-amber-700 font-semibold flex items-center gap-1'}>
                                {!known && <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />}
                                <span>{label}</span>
                              </span>
                            </td>
                          );
                        })}
                      </tr>

                      {/* Food / Mess Charges */}
                      <tr>
                        <td className="p-3.5 font-bold text-stone-700 bg-stone-50/70">Food / Mess Charges</td>
                        {(comparedData.length > 0 ? comparedData : compareList).map((item) => {
                          const m = item.comparison_metrics;
                          return (
                            <td key={item.id} className="p-3.5 border-l border-stone-200">
                              <span className={m?.food_included ? 'text-emerald-700 font-bold' : 'text-stone-700 font-medium'}>
                                {m ? m.food_display : (item.food_charges || 'Not specified')}
                              </span>
                            </td>
                          );
                        })}
                      </tr>

                      {/* Electricity & Extra Charges */}
                      <tr>
                        <td className="p-3.5 font-bold text-stone-700 bg-stone-50/70">Electricity & Sub-Meter</td>
                        {(comparedData.length > 0 ? comparedData : compareList).map((item) => {
                          const m = item.comparison_metrics;
                          return (
                            <td key={item.id} className="p-3.5 border-l border-stone-200 text-stone-700">
                              {m ? m.electricity_display : (item.electricity_charges || 'Not specified')}
                            </td>
                          );
                        })}
                      </tr>

                      {/* Estimated Real Monthly Cost */}
                      <tr className="bg-lime-50/70">
                        <td className="p-3.5 font-extrabold text-stone-900">
                          Est. Total Monthly Cost
                          <span className="block text-[10px] font-normal text-stone-500">Rent + Food + Est. Utilities</span>
                        </td>
                        {(comparedData.length > 0 ? comparedData : compareList).map((item) => {
                          const m = item.comparison_metrics;
                          const est = m ? m.estimated_monthly_total : item.price;
                          return (
                            <td key={item.id} className="p-3.5 border-l border-stone-200">
                              <div className="text-base font-black text-stone-900">
                                ₹{Number(est || 0).toLocaleString('en-IN')}/mo
                              </div>
                              {m?.has_unspecified_Variable_costs && (
                                <span className="text-[11px] text-amber-800 font-semibold block mt-0.5">
                                  + variable meter/other charges not specified
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>

                      {/* Initial Move-in Cost */}
                      <tr>
                        <td className="p-3.5 font-bold text-stone-700 bg-stone-50/70">
                          Initial Move-In Cost
                          <span className="block text-[10px] font-normal text-stone-500">1st Month + Deposit</span>
                        </td>
                        {(comparedData.length > 0 ? comparedData : compareList).map((item) => {
                          const m = item.comparison_metrics;
                          return (
                            <td key={item.id} className="p-3.5 border-l border-stone-200 font-bold text-stone-800">
                              {m?.initial_move_in_cost !== null && m?.initial_move_in_cost !== undefined
                                ? `₹${Number(m.initial_move_in_cost).toLocaleString('en-IN')}`
                                : m?.move_in_note || 'Confirm deposit with owner'}
                            </td>
                          );
                        })}
                      </tr>

                      {/* Curfew & Rules */}
                      <tr>
                        <td className="p-3.5 font-bold text-stone-700 bg-stone-50/70">Curfew & Entry Rules</td>
                        {(comparedData.length > 0 ? comparedData : compareList).map((item) => (
                          <td key={item.id} className="p-3.5 border-l border-stone-200 text-stone-700">
                            <div className="font-bold text-stone-900">{item.curfew_time || 'Not specified'}</div>
                            {Array.isArray(item.rules) && item.rules.length > 0 && (
                              <ul className="mt-1 space-y-0.5 text-[11px] text-stone-500 list-disc list-inside">
                                {item.rules.slice(0, 2).map((r, idx) => (
                                  <li key={idx}>{r}</li>
                                ))}
                              </ul>
                            )}
                          </td>
                        ))}
                      </tr>

                      {/* Verification Level & Availability Confirmation */}
                      <tr>
                        <td className="p-3.5 font-bold text-stone-700 bg-stone-50/70">Trust & Availability</td>
                        {(comparedData.length > 0 ? comparedData : compareList).map((item) => (
                          <td key={item.id} className="p-3.5 border-l border-stone-200">
                            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900 text-[11px] font-bold mb-1">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>{item.verification_label || item.verification_status}</span>
                            </div>
                            <div className="text-xs font-semibold text-stone-800">
                              {item.statusText}
                            </div>
                            <div className="text-[11px] text-stone-500 mt-0.5">
                              Confirmed: {formatDate(item.availability_confirmed_at)}
                            </div>
                          </td>
                        ))}
                      </tr>

                      {/* Resident Rating & Aspects */}
                      <tr>
                        <td className="p-3.5 font-bold text-stone-700 bg-stone-50/70">Resident Rating</td>
                        {(comparedData.length > 0 ? comparedData : compareList).map((item) => (
                          <td key={item.id} className="p-3.5 border-l border-stone-200">
                            <div className="flex items-center gap-1.5 font-bold text-stone-900">
                              <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                              <span>{item.rating || 'New'}</span>
                              <span className="text-xs text-stone-400">({item.review_count || 0} reviews)</span>
                            </div>
                            {item.aspect_ratings && (
                              <div className="mt-1.5 flex flex-wrap gap-1 text-[10px]">
                                {item.aspect_ratings.cleanliness && (
                                  <span className="px-1.5 py-0.5 bg-stone-100 rounded text-stone-700 font-semibold">
                                    Clean: {item.aspect_ratings.cleanliness}★
                                  </span>
                                )}
                                {item.aspect_ratings.food && (
                                  <span className="px-1.5 py-0.5 bg-stone-100 rounded text-stone-700 font-semibold">
                                    Food: {item.aspect_ratings.food}★
                                  </span>
                                )}
                                {item.aspect_ratings.safety && (
                                  <span className="px-1.5 py-0.5 bg-stone-100 rounded text-stone-700 font-semibold">
                                    Safety: {item.aspect_ratings.safety}★
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                        ))}
                      </tr>

                      {/* Key Amenities */}
                      <tr>
                        <td className="p-3.5 font-bold text-stone-700 bg-stone-50/70">Included Amenities</td>
                        {(comparedData.length > 0 ? comparedData : compareList).map((item) => (
                          <td key={item.id} className="p-3.5 border-l border-stone-200">
                            <div className="flex flex-wrap gap-1">
                              {(item.amenities || []).map((am, i) => (
                                <span key={i} className="px-2 py-0.5 rounded bg-stone-100 text-stone-700 text-[11px] font-medium">
                                  {am}
                                </span>
                              ))}
                            </div>
                          </td>
                        ))}
                      </tr>

                      {/* Actions */}
                      <tr>
                        <td className="p-3.5 font-bold text-stone-700 bg-stone-50/70">Direct Action</td>
                        {(comparedData.length > 0 ? comparedData : compareList).map((item) => (
                          <td key={item.id} className="p-3.5 border-l border-stone-200">
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => {
                                  setIsOpen(false);
                                  onViewDetails(item);
                                }}
                                className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold cursor-pointer"
                              >
                                Details
                              </button>
                              <button
                                onClick={() => {
                                  setIsOpen(false);
                                  onContact(item);
                                }}
                                className="px-3 py-1.5 rounded-xl bg-[#121417] hover:bg-black text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Phone className="w-3 h-3 text-[#D2FC00]" />
                                <span>Contact</span>
                              </button>
                            </div>
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
