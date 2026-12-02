import React, { useState, useEffect } from 'react';
import { Wallet, Calculator, CheckCircle2, AlertCircle, ArrowRight, Sparkles, Home, Utensils, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';

export function BudgetPlannerSection({ onViewDetails, onContact }) {
  const [monthlyBudget, setMonthlyBudget] = useState(10000);
  const [rentEstimate, setRentEstimate] = useState(5500);
  const [foodEstimate, setFoodEstimate] = useState(2500);
  const [transportEstimate, setTransportEstimate] = useState(600);
  const [utilitiesEstimate, setUtilitiesEstimate] = useState(500);
  const [miscEstimate, setMiscEstimate] = useState(900);
  const [preferredLocality, setPreferredLocality] = useState('All');

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('combos'); // 'combos', 'stays', 'messes'

  const runCalculation = async () => {
    setLoading(true);
    try {
      const res = await api.calculateBudget({
        monthly_budget: monthlyBudget,
        rent_estimate: rentEstimate,
        food_estimate: foodEstimate,
        transport_estimate: transportEstimate,
        utilities_estimate: utilitiesEstimate,
        misc_estimate: miscEstimate,
        preferred_locality: preferredLocality
      });
      setResult(res);
    } catch (err) {
      console.error('Budget planner error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runCalculation();
  }, [monthlyBudget, rentEstimate, foodEstimate, transportEstimate, utilitiesEstimate, miscEstimate, preferredLocality]);

  const totalExpenses = rentEstimate + foodEstimate + transportEstimate + utilitiesEstimate + miscEstimate;
  const remaining = monthlyBudget - totalExpenses;
  const isShortfall = remaining < 0;

  return (
    <section id="budget" className="py-20 sm:py-24 bg-[#F5F2EB] relative border-t border-black/[0.05]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#121417] text-[#D2FC00] text-xs font-bold uppercase tracking-wider mb-3">
              <Calculator className="w-3.5 h-3.5" />
              <span>Indore Cost-of-Living Engine</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold font-display tracking-tight text-[#121417]">
              Student Budget Planner.
            </h2>
          </div>
          <p className="text-sm sm:text-base text-stone-600 max-w-md font-medium">
            Plan your monthly expenses, calculate first-month move-in deposit costs, and unlock real PG + Mess combos that fit your wallet.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Sliders & Inputs */}
          <div className="lg:col-span-5 bg-white rounded-3xl p-6 sm:p-7 border border-stone-200/90 shadow-sm space-y-5">
            <div className="flex items-center justify-between pb-4 border-b border-stone-100">
              <div>
                <h3 className="text-lg font-extrabold font-display text-stone-900">Your Monthly Allowance</h3>
                <p className="text-xs text-stone-500">Adjust sliders to match your target Indore lifestyle</p>
              </div>
              <select
                value={preferredLocality}
                onChange={(e) => setPreferredLocality(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-stone-100 border border-stone-200 text-xs font-bold text-stone-800 cursor-pointer"
              >
                <option value="All">All Indore Hubs</option>
                <option value="Khandwa Road">IET-DAVV / Khandwa Rd</option>
                <option value="Bhawarkua">Bhawarkua</option>
                <option value="Vijay Nagar">Vijay Nagar</option>
                <option value="Rau">Rau</option>
                <option value="Vallabh Nagar">SGSITS / Vallabh Nagar</option>
              </select>
            </div>

            {/* Total Monthly Budget */}
            <div className="bg-stone-900 text-white p-4 rounded-2xl">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-stone-400">Total Monthly Budget</span>
                <span className="text-xl font-black text-[#D2FC00]">₹{monthlyBudget.toLocaleString('en-IN')}</span>
              </div>
              <input
                type="range"
                min={5000}
                max={20000}
                step={500}
                value={monthlyBudget}
                onChange={(e) => setMonthlyBudget(Number(e.target.value))}
                className="w-full accent-[#D2FC00] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-stone-400 mt-1">
                <span>₹5,000 (Tight)</span>
                <span>₹10,000 (Standard)</span>
                <span>₹20,000 (Comfort)</span>
              </div>
            </div>

            {/* Breakdown Sliders */}
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs font-bold text-stone-800 mb-1">
                  <span>Max PG / Hostel Rent</span>
                  <span>₹{rentEstimate.toLocaleString('en-IN')}/mo</span>
                </div>
                <input
                  type="range"
                  min={3000}
                  max={12000}
                  step={250}
                  value={rentEstimate}
                  onChange={(e) => setRentEstimate(Number(e.target.value))}
                  className="w-full accent-stone-900 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold text-stone-800 mb-1">
                  <span>Mess / Tiffin Subscription</span>
                  <span>₹{foodEstimate.toLocaleString('en-IN')}/mo</span>
                </div>
                <input
                  type="range"
                  min={1500}
                  max={5000}
                  step={100}
                  value={foodEstimate}
                  onChange={(e) => setFoodEstimate(Number(e.target.value))}
                  className="w-full accent-stone-900 cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5 pt-1">
                <div className="bg-stone-50 p-2.5 rounded-xl border border-stone-200">
                  <label className="block text-[10px] font-bold uppercase text-stone-500">Local Transit</label>
                  <input
                    type="number"
                    value={transportEstimate}
                    onChange={(e) => setTransportEstimate(Math.max(0, Number(e.target.value)))}
                    className="w-full mt-1 font-extrabold text-sm text-stone-900 bg-transparent focus:outline-none"
                  />
                </div>
                <div className="bg-stone-50 p-2.5 rounded-xl border border-stone-200">
                  <label className="block text-[10px] font-bold uppercase text-stone-500">Utilities / Wi-Fi</label>
                  <input
                    type="number"
                    value={utilitiesEstimate}
                    onChange={(e) => setUtilitiesEstimate(Math.max(0, Number(e.target.value)))}
                    className="w-full mt-1 font-extrabold text-sm text-stone-900 bg-transparent focus:outline-none"
                  />
                </div>
                <div className="bg-stone-50 p-2.5 rounded-xl border border-stone-200">
                  <label className="block text-[10px] font-bold uppercase text-stone-500">Personal / Misc</label>
                  <input
                    type="number"
                    value={miscEstimate}
                    onChange={(e) => setMiscEstimate(Math.max(0, Number(e.target.value)))}
                    className="w-full mt-1 font-extrabold text-sm text-stone-900 bg-transparent focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Summary Card */}
            <div className={`p-4 rounded-2xl border ${isShortfall ? 'bg-rose-50 border-rose-200' : 'bg-emerald-50 border-emerald-200'}`}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-stone-700">Estimated Monthly Total:</span>
                <span className="text-base font-extrabold text-stone-900">₹{totalExpenses.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-700">
                  {isShortfall ? 'Monthly Shortfall:' : 'Monthly Savings Buffer:'}
                </span>
                <span className={`text-sm font-black ${isShortfall ? 'text-rose-700' : 'text-emerald-700'}`}>
                  {isShortfall ? `-₹${Math.abs(remaining).toLocaleString('en-IN')}` : `+₹${remaining.toLocaleString('en-IN')}`}
                </span>
              </div>
              <div className="mt-3 pt-2.5 border-t border-black/10 flex items-center justify-between text-xs text-stone-600">
                <span>Est. Day-1 Move-In Cash (Rent + Deposit):</span>
                <span className="font-extrabold text-stone-900">₹{(rentEstimate * 2).toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          {/* Right Column: Live Database Matches */}
          <div className="lg:col-span-7 space-y-5">
            {/* Tabs */}
            <div className="flex items-center gap-2 bg-white p-1.5 rounded-2xl border border-stone-200 w-fit">
              <button
                onClick={() => setActiveTab('combos')}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                  activeTab === 'combos' ? 'bg-[#121417] text-[#D2FC00]' : 'text-stone-600 hover:text-black'
                }`}
              >
                Stay + Mess Combos ({result?.recommended_combos?.length || 0})
              </button>
              <button
                onClick={() => setActiveTab('stays')}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                  activeTab === 'stays' ? 'bg-[#121417] text-[#D2FC00]' : 'text-stone-600 hover:text-black'
                }`}
              >
                Affordable Stays ({result?.affordable_stays?.length || 0})
              </button>
              <button
                onClick={() => setActiveTab('messes')}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                  activeTab === 'messes' ? 'bg-[#121417] text-[#D2FC00]' : 'text-stone-600 hover:text-black'
                }`}
              >
                Budget Messes ({result?.affordable_messes?.length || 0})
              </button>
            </div>

            {loading ? (
              <div className="bg-white rounded-3xl p-10 border border-stone-200 text-center text-sm font-bold text-stone-500">
                Matching real Indore listings to your ₹{monthlyBudget.toLocaleString('en-IN')} budget...
              </div>
            ) : activeTab === 'combos' ? (
              <div className="space-y-4">
                {(result?.recommended_combos || []).length === 0 ? (
                  <div className="bg-white rounded-3xl p-8 border border-stone-200 text-center">
                    <p className="text-sm font-bold text-stone-800">No combined Stay + Mess packages fit under ₹{monthlyBudget.toLocaleString('en-IN')}/mo.</p>
                    <p className="text-xs text-stone-500 mt-1">Try increasing your total monthly budget slider to ₹8,500+.</p>
                  </div>
                ) : (
                  result.recommended_combos.map((combo) => (
                    <div
                      key={combo.id}
                      className="bg-white rounded-3xl p-5 sm:p-6 border border-stone-200/90 shadow-xs hover:shadow-md transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-md bg-[#D2FC00] text-black text-[10px] font-black uppercase">
                            Verified Combo • {combo.area}
                          </span>
                          <span className="text-xs font-bold text-emerald-700">
                            Saves ₹{combo.monthly_savings.toLocaleString('en-IN')}/mo
                          </span>
                        </div>
                        <h4 className="text-lg font-extrabold font-display text-stone-900">{combo.title}</h4>
                        <p className="text-xs text-stone-600">
                          Stay + Food: <strong>₹{combo.monthly_stay_plus_food.toLocaleString('en-IN')}/mo</strong> · Est. All-In Monthly:{' '}
                          <strong>₹{combo.estimated_total_monthly.toLocaleString('en-IN')}/mo</strong> · Move-In Cash:{' '}
                          <strong>₹{combo.initial_move_in_cost.toLocaleString('en-IN')}</strong>
                        </p>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                          onClick={() => onViewDetails(combo.stay)}
                          className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-900 text-xs font-bold cursor-pointer"
                        >
                          Inspect Stay
                        </button>
                        {combo.mess && (
                          <button
                            onClick={() => onViewDetails(combo.mess)}
                            className="px-3.5 py-2 rounded-xl bg-[#121417] text-white text-xs font-bold cursor-pointer"
                          >
                            Inspect Mess
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : activeTab === 'stays' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(result?.affordable_stays || []).map((stay) => (
                  <div key={stay.id} className="bg-white rounded-2xl p-5 border border-stone-200 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-stone-100 text-stone-800">
                          {stay.area}
                        </span>
                        <span className="text-xs font-extrabold text-emerald-700">
                          ₹{stay.price.toLocaleString('en-IN')}/mo
                        </span>
                      </div>
                      <h4 className="text-base font-bold font-display text-stone-900">{stay.name}</h4>
                      <p className="text-xs text-stone-500 mt-1">
                        Deposit: {stay.security_deposit ? `₹${stay.security_deposit.toLocaleString('en-IN')}` : 'Ask owner'} · {stay.food_charges || 'Food extra'}
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-stone-100 flex justify-between items-center">
                      <span className="text-[11px] font-semibold text-stone-500">{stay.verification_label}</span>
                      <button
                        onClick={() => onViewDetails(stay)}
                        className="text-xs font-bold text-black hover:underline cursor-pointer"
                      >
                        View Details →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(result?.affordable_messes || []).map((mess) => (
                  <div key={mess.id} className="bg-white rounded-2xl p-5 border border-stone-200 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                          {mess.area}
                        </span>
                        <span className="text-xs font-extrabold text-stone-900">
                          ₹{mess.price.toLocaleString('en-IN')}/mo
                        </span>
                      </div>
                      <h4 className="text-base font-bold font-display text-stone-900">{mess.name}</h4>
                      <p className="text-xs text-stone-500 mt-1">{mess.menu_summary || mess.description}</p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-stone-100 flex justify-between items-center">
                      <span className="text-[11px] font-bold text-emerald-700">
                        {mess.trial_meal_available ? `Trial Meal ₹${mess.trial_meal_price || 70}` : 'Walk-in'}
                      </span>
                      <button
                        onClick={() => onViewDetails(mess)}
                        className="text-xs font-bold text-black hover:underline cursor-pointer"
                      >
                        Inspect Menu →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
