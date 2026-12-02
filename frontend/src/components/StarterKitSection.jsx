import React, { useState, useEffect } from 'react';
import { Compass, CheckSquare, Square, ShieldAlert, Bus, FileCheck, HelpCircle, PhoneCall, MapPin } from 'lucide-react';
import { api } from '../services/api';

export function StarterKitSection({ currentUser, selectedDestination, onSelectDestination }) {
  const [kitData, setKitData] = useState(null);
  const [completedItems, setCompletedItems] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('nearu_checklist') || '[]');
    } catch {
      return [];
    }
  });
  const [activeHub, setActiveHub] = useState(selectedDestination || 'iet-davv');

  useEffect(() => {
    if (selectedDestination) {
      setActiveHub(selectedDestination);
    }
  }, [selectedDestination]);

  useEffect(() => {
    api.getStarterKit(activeHub)
      .then((res) => {
        if (res.data) {
          setKitData(res.data);
          if (currentUser && Array.isArray(res.data.completed_items) && res.data.completed_items.length > 0) {
            setCompletedItems(res.data.completed_items);
          }
        }
      })
      .catch((err) => console.error('Starter kit load error:', err));
  }, [activeHub, currentUser]);

  const toggleItem = async (itemId) => {
    const next = completedItems.includes(itemId)
      ? completedItems.filter((id) => id !== itemId)
      : [...completedItems, itemId];

    setCompletedItems(next);
    localStorage.setItem('nearu_checklist', JSON.stringify(next));

    if (currentUser) {
      try {
        await api.saveStarterChecklist({
          completed_items: next,
          selected_locality: activeHub
        });
      } catch (err) {
        console.error('Failed to sync checklist to server:', err);
      }
    }
  };

  const checklists = kitData?.checklists || [];
  const localityGuide = kitData?.locality_guides?.[activeHub] || kitData?.locality_guides?.['iet-davv'];
  const emergencyContacts = kitData?.emergency_contacts || [];
  const faqs = kitData?.faqs || [];
  const progressPct = checklists.length > 0 ? Math.round((completedItems.length / checklists.length) * 100) : 0;

  return (
    <section id="essentials" className="py-20 sm:py-24 bg-[#FAF8F5] relative border-t border-black/[0.05]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#121417] text-[#D2FC00] text-xs font-bold uppercase tracking-wider mb-3">
              <Compass className="w-3.5 h-3.5" />
              <span>Indore Newcomer Handbook</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold font-display tracking-tight text-[#121417]">
              New-in-Indore Starter Kit.
            </h2>
          </div>
          <p className="text-sm sm:text-base text-stone-600 max-w-md font-medium">
            Interactive moving-in checklist, iBus student pass guide, locality cheat-sheets, and verified emergency helplines.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left 7 Cols: Interactive Moving-In Checklist */}
          <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-8 border border-stone-200/90 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-xl font-extrabold font-display text-stone-900">
                  Day-1 Moving & Documents Checklist
                </h3>
                <p className="text-xs text-stone-500">
                  Check off items as you pack and inspect your Indore PG
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-[#D2FC00] text-black text-xs font-black">
                {completedItems.length}/{checklists.length} Done ({progressPct}%)
              </span>
            </div>

            {/* Progress Bar */}
            <div className="w-full h-2.5 rounded-full bg-stone-100 overflow-hidden mb-6">
              <div
                className="h-full bg-[#121417] transition-all duration-300 rounded-full"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="space-y-3">
              {checklists.map((item) => {
                const isDone = completedItems.includes(item.id);
                return (
                  <div
                    key={item.id}
                    onClick={() => toggleItem(item.id)}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-start gap-3.5 ${
                      isDone
                        ? 'bg-emerald-50/60 border-emerald-200 text-stone-500'
                        : 'bg-stone-50/70 hover:bg-stone-100/80 border-stone-200 text-stone-900'
                    }`}
                  >
                    <button type="button" className="mt-0.5 text-stone-900 flex-shrink-0">
                      {isDone ? (
                        <CheckSquare className="w-5 h-5 text-emerald-600" />
                      ) : (
                        <Square className="w-5 h-5 text-stone-400" />
                      )}
                    </button>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-white border border-stone-200 text-stone-600">
                          {item.category}
                        </span>
                        <h4 className={`text-sm font-bold ${isDone ? 'line-through text-stone-500' : 'text-stone-900'}`}>
                          {item.title}
                        </h4>
                      </div>
                      <p className="text-xs text-stone-500 mt-1">{item.detail}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right 5 Cols: Locality Survival Guide + Emergency Contacts */}
          <div className="lg:col-span-5 space-y-6">
            {/* Locality Personalized Card */}
            <div className="bg-[#121417] text-white rounded-3xl p-6 sm:p-7 border border-stone-800 shadow-lg">
              <div className="flex items-center justify-between gap-2 mb-4">
                <span className="text-xs font-mono uppercase tracking-wider text-[#D2FC00] font-bold">
                  Locality Guide
                </span>
                <select
                  value={activeHub}
                  onChange={(e) => {
                    setActiveHub(e.target.value);
                    if (onSelectDestination) onSelectDestination(e.target.value);
                  }}
                  className="px-3 py-1 rounded-xl bg-stone-800 text-white border border-stone-700 text-xs font-bold cursor-pointer"
                >
                  <option value="iet-davv">IET-DAVV (Khandwa Rd)</option>
                  <option value="bhawarkua">Bhawarkua</option>
                  <option value="vijay-nagar">Vijay Nagar</option>
                  <option value="rau">Rau</option>
                  <option value="sgsits">SGSITS (Vallabh Nagar)</option>
                </select>
              </div>

              {localityGuide && (
                <div className="space-y-3.5 text-xs">
                  <h4 className="text-xl font-extrabold font-display text-white">
                    {localityGuide.name}
                  </h4>
                  <p className="text-stone-300 leading-relaxed">{localityGuide.vibe}</p>

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <div className="bg-stone-800/90 p-3 rounded-xl border border-stone-700">
                      <span className="text-[10px] uppercase text-stone-400 block">Typical PG Rent</span>
                      <span className="text-sm font-extrabold text-[#D2FC00]">{localityGuide.avg_rent}</span>
                    </div>
                    <div className="bg-stone-800/90 p-3 rounded-xl border border-stone-700">
                      <span className="text-[10px] uppercase text-stone-400 block">Monthly Mess</span>
                      <span className="text-sm font-extrabold text-white">{localityGuide.avg_mess}</span>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-stone-800/60 border border-stone-700/80 space-y-2">
                    <p>
                      <strong className="text-[#D2FC00]">iBus & Commute:</strong> {localityGuide.transport_tip}
                    </p>
                    <p>
                      <strong className="text-emerald-400">24x7 Medical:</strong> {localityGuide.medical_hub}
                    </p>
                    <p>
                      <strong className="text-amber-300">Books & Essentials:</strong> {localityGuide.shopping_spot}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Verified Emergency Helplines */}
            <div className="bg-white rounded-3xl p-6 border border-stone-200/90 shadow-xs">
              <h4 className="text-base font-extrabold font-display text-stone-900 flex items-center gap-2 mb-3">
                <PhoneCall className="w-4 h-4 text-rose-600" />
                <span>Verified Indore Emergency Numbers</span>
              </h4>
              <div className="space-y-2.5">
                {emergencyContacts.map((c, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl bg-stone-50 border border-stone-200/80 text-xs">
                    <div>
                      <div className="font-bold text-stone-900">{c.label}</div>
                      <div className="text-[11px] text-stone-500">{c.note}</div>
                    </div>
                    <a
                      href={`tel:${c.number}`}
                      className="px-3 py-1.5 rounded-lg bg-[#121417] text-[#D2FC00] font-black text-xs"
                    >
                      {c.number}
                    </a>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Fresher FAQs */}
        {faqs.length > 0 && (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-5">
            {faqs.map((faq, i) => (
              <div key={i} className="bg-white rounded-2xl p-5 border border-stone-200/90">
                <h5 className="text-sm font-extrabold text-stone-900 mb-2 flex items-start gap-2">
                  <span className="px-1.5 py-0.5 rounded bg-[#D2FC00] text-black text-[10px] font-black">Q</span>
                  <span>{faq.q}</span>
                </h5>
                <p className="text-xs text-stone-600 leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
