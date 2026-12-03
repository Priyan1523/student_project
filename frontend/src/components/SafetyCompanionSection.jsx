import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldAlert, PhoneCall, Users, Clock, MapPin, Navigation,
  Copy, Check, Trash2, AlertTriangle, CheckCircle2, Plus, Info, Lock
} from 'lucide-react';
import { api } from '../services/api';

const REPORT_CATEGORIES = [
  'Poorly Lit Area',
  'Suspicious Infrastructure',
  'Unsafe Walking Stretch',
  'Broken Streetlight',
  'Waterlogging / Hazard',
  'Late-Night Transport Shortage',
];

const AREA_OPTIONS = [
  'Khandwa Road',
  'Bhawarkua',
  'Vijay Nagar',
  'Rau',
  'Palasia',
  'Rajwada',
];

const DEFAULT_HELPLINES = [
  { label: 'All-India Emergency Helpline', number: '112' },
  { label: 'Women Helpline MP / Police', number: '1090' },
  { label: 'Ambulance / Medical Emergency', number: '108' },
  { label: 'Cyber Crime Helpline', number: '1930' },
];

export function SafetyCompanionSection({ currentUser, onOpenAuth, safetyReports = [], onReportsUpdated }) {
  const [contacts, setContacts] = useState([]);
  const [helplines, setHelplines] = useState(DEFAULT_HELPLINES);
  const [activeSession, setActiveSession] = useState(null);
  const [remainingSeconds, setRemainingSeconds] = useState(null);
  const [statusError, setStatusError] = useState('');

  // Contact form
  const [newContact, setNewContact] = useState({ name: '', phone: '', email: '', relationship: 'Friend' });
  const [contactSaving, setContactSaving] = useState(false);
  const [contactToDelete, setContactToDelete] = useState(null);

  // Journey & Location Share form
  const [destinationLabel, setDestinationLabel] = useState('');
  const [checkInMinutes, setCheckInMinutes] = useState('30');
  const [locationConsent, setLocationConsent] = useState(false);
  const [sharedCoords, setSharedCoords] = useState({ latitude: null, longitude: null });
  const [selectedContactIds, setSelectedContactIds] = useState([]);
  const [sessionBusy, setSessionBusy] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // SOS Confirmation & Result
  const [sosConfirmOpen, setSosConfirmOpen] = useState(false);
  const [sosNote, setSosNote] = useState('');
  const [sosBusy, setSosBusy] = useState(false);
  const [sosResult, setSosResult] = useState(null);

  // Community Safety Report Form
  const [reportForm, setReportForm] = useState({
    category: REPORT_CATEGORIES[0],
    area: AREA_OPTIONS[0],
    severity: 'moderate',
    description: '',
  });
  const [reportCoords, setReportCoords] = useState({ latitude: null, longitude: null });
  const [reportBusy, setReportBusy] = useState(false);
  const [reportMsg, setReportMsg] = useState('');

  const loadSafetyAccountState = useCallback(async () => {
    if (!currentUser) {
      setContacts([]);
      setActiveSession(null);
      return;
    }
    try {
      const [contactsRes, sessionRes] = await Promise.all([
        api.getSafetyContacts(),
        api.getActiveSafetySession(),
      ]);
      if (Array.isArray(contactsRes.helplines)) setHelplines(contactsRes.helplines);
      const list = contactsRes.data || [];
      setContacts(list);
      setSelectedContactIds((prev) => (prev.length === 0 ? list.map((c) => c.id) : prev));
      setActiveSession(sessionRes.data || null);
    } catch (err) {
      setStatusError(err.message || 'Unable to load safety settings.');
    }
  }, [currentUser]);

  useEffect(() => {
    loadSafetyAccountState();
  }, [loadSafetyAccountState]);

  // Countdown tick for active check-in timer
  useEffect(() => {
    if (!activeSession?.next_check_in_at || activeSession.status === 'completed') {
      setRemainingSeconds(null);
      return undefined;
    }
    const updateTick = () => {
      const diff = Math.floor((new Date(activeSession.next_check_in_at).getTime() - Date.now()) / 1000);
      setRemainingSeconds(diff);
    };
    updateTick();
    const timer = setInterval(updateTick, 1000);
    return () => clearInterval(timer);
  }, [activeSession]);

  const requestExplicitGps = (onCoords) => {
    if (!navigator.geolocation) {
      setStatusError('Geolocation is not supported by this browser.');
      return;
    }
    setStatusError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onCoords({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      () => {
        setStatusError('Location permission denied. Coordinates were not accessed or stored.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleToggleLocationConsent = (checked) => {
    setLocationConsent(checked);
    if (!checked) {
      setSharedCoords({ latitude: null, longitude: null });
      return;
    }
    requestExplicitGps(setSharedCoords);
  };

  const handleAddContact = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      if (onOpenAuth) onOpenAuth();
      return;
    }
    setContactSaving(true);
    setStatusError('');
    try {
      const res = await api.addSafetyContact(newContact);
      setContacts((prev) => [...prev, res.data]);
      setSelectedContactIds((prev) => [...prev, res.data.id]);
      setNewContact({ name: '', phone: '', email: '', relationship: 'Friend' });
    } catch (err) {
      setStatusError(err.message || 'Could not add emergency contact.');
    } finally {
      setContactSaving(false);
    }
  };

  const handleConfirmDeleteContact = async () => {
    if (!contactToDelete) return;
    try {
      await api.deleteSafetyContact(contactToDelete.id);
      setContacts((prev) => prev.filter((c) => c.id !== contactToDelete.id));
      setSelectedContactIds((prev) => prev.filter((id) => id !== contactToDelete.id));
      setContactToDelete(null);
    } catch (err) {
      setStatusError(err.message || 'Failed to delete contact.');
      setContactToDelete(null);
    }
  };

  const handleStartJourney = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      if (onOpenAuth) onOpenAuth();
      return;
    }
    setSessionBusy(true);
    setStatusError('');
    try {
      const res = await api.startSafetySession({
        destination_label: destinationLabel.trim() || 'Campus Commute',
        location_consent_given: locationConsent,
        latitude: locationConsent ? sharedCoords.latitude : null,
        longitude: locationConsent ? sharedCoords.longitude : null,
        check_in_minutes: Number(checkInMinutes),
        selected_contact_ids: selectedContactIds,
      });
      setActiveSession(res.data);
      setDestinationLabel('');
    } catch (err) {
      setStatusError(err.message || 'Failed to start check-in timer.');
    } finally {
      setSessionBusy(false);
    }
  };

  const handleSessionAction = async (action, overrideCoords = null) => {
    if (!activeSession) return;
    setSessionBusy(true);
    setStatusError('');
    try {
      const res = await api.updateSafetySession(activeSession.id, {
        action,
        check_in_minutes: Number(checkInMinutes) || 30,
        ...(overrideCoords || {}),
      });
      setActiveSession(action === 'complete' ? null : res.data);
    } catch (err) {
      setStatusError(err.message || 'Could not update journey status.');
    } finally {
      setSessionBusy(false);
    }
  };

  const handleTriggerSos = async () => {
    if (!currentUser) {
      setSosConfirmOpen(false);
      if (onOpenAuth) onOpenAuth();
      return;
    }
    setSosBusy(true);
    setStatusError('');
    try {
      const res = await api.triggerSafetySos({
        session_id: activeSession?.id || undefined,
        destination_label: activeSession?.destination_label || destinationLabel.trim() || 'Emergency SOS',
        location_consent_given: locationConsent,
        latitude: locationConsent ? sharedCoords.latitude : null,
        longitude: locationConsent ? sharedCoords.longitude : null,
        note: sosNote.trim(),
        selected_contact_ids: selectedContactIds,
      });
      setSosResult(res);
      if (res.session) setActiveSession(res.session);
      setSosConfirmOpen(false);
    } catch (err) {
      setStatusError(err.message || 'Could not record SOS alert.');
      setSosConfirmOpen(false);
    } finally {
      setSosBusy(false);
    }
  };

  const handleCopyShareLink = (token) => {
    if (!token) return;
    const url = `${window.location.origin}${window.location.pathname}?safety_token=${token}`;
    navigator.clipboard?.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleSubmitSafetyReport = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      if (onOpenAuth) onOpenAuth();
      return;
    }
    setReportBusy(true);
    setReportMsg('');
    try {
      const res = await api.createSafetyReport({
        ...reportForm,
        ...(reportCoords.latitude !== null ? reportCoords : {}),
      });
      setReportMsg(res.message || 'Community report added to map.');
      setReportForm({
        category: REPORT_CATEGORIES[0],
        area: AREA_OPTIONS[0],
        severity: 'moderate',
        description: '',
      });
      setReportCoords({ latitude: null, longitude: null });
      if (onReportsUpdated) onReportsUpdated();
    } catch (err) {
      setReportMsg(err.message || 'Failed to submit safety concern.');
    } finally {
      setReportBusy(false);
    }
  };

  const formatCountdown = (secs) => {
    if (secs === null) return '--:--';
    if (secs <= 0) return 'OVERDUE';
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <section id="safety" className="py-20 sm:py-24 bg-white border-t border-black/[0.05]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 space-y-8">

        {/* Header + Honest Disclaimer */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-bold uppercase tracking-wider mb-3">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Safety Companion</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold font-display tracking-tight text-[#121417]">
              Commute Safely &amp; Report Street Hazards
            </h2>
            <p className="text-sm text-stone-600 mt-1 max-w-2xl">
              Manage private emergency contacts, set explicit-consent check-in timers, generate shareable journey links, and view community-submitted locality concerns.
            </p>
          </div>

          {/* Emergency Helpline Strip */}
          <div className="flex flex-wrap gap-2">
            {helplines.map((h) => (
              <a
                key={h.number}
                href={`tel:${h.number}`}
                className="px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 border border-stone-200 text-xs font-bold text-stone-900 inline-flex items-center gap-1.5"
              >
                <PhoneCall className="w-3.5 h-3.5 text-rose-600" />
                <span>{h.number}</span>
                <span className="text-[10px] font-medium text-stone-500 hidden sm:inline">
                  ({(h.label || h.name || 'Helpline').split(' ')[0]})
                </span>
              </a>
            ))}
          </div>
        </div>

        {/* Strict Honesty Banner */}
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
          <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <span>
            <strong>Important Safety Notice:</strong> Community safety reports are user-submitted observations and are not officially verified by municipal authorities. NearU cannot certify any street or locality as completely safe. In immediate danger, call <strong>112</strong> directly.
          </span>
        </div>

        {statusError && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
            {statusError}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

          {/* Left Column: SOS + Check-In Timer + Trusted Contacts */}
          <div className="lg:col-span-7 space-y-6">

            {/* SOS & Check-In Journey Card */}
            <div className="rounded-3xl bg-[#121417] text-white p-6 space-y-5 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#D2FC00]">
                    Explicit-Consent Journey Protection
                  </span>
                  <h3 className="text-xl font-extrabold font-display mt-0.5">
                    Safety Check-In &amp; Emergency SOS
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSosConfirmOpen(true)}
                  className="px-5 py-3 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-md"
                >
                  <AlertTriangle className="w-4 h-4" />
                  <span>Emergency SOS</span>
                </button>
              </div>

              {/* Honest SOS Delivery Feedback */}
              {sosResult && (
                <div
                  className={`p-4 rounded-2xl border text-xs space-y-2 ${
                    sosResult.sos_delivered
                      ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-100'
                      : 'bg-amber-950/70 border-amber-400/50 text-amber-100'
                  }`}
                >
                  <p className="font-bold">{sosResult.message}</p>
                  {sosResult.share_token && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleCopyShareLink(sosResult.share_token)}
                        className="px-3 py-1.5 rounded-xl bg-white text-black text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedLink ? 'Share Link Copied' : 'Copy Shareable Status Link'}</span>
                      </button>
                      {contacts.slice(0, 2).map((c) => (
                        <a
                          key={c.id}
                          href={`tel:${c.phone}`}
                          className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <PhoneCall className="w-3 h-3" /> Call {c.name}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {!currentUser ? (
                <div className="p-4 rounded-2xl bg-stone-900 border border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-stone-300 flex items-center gap-2">
                    <Lock className="w-4 h-4 text-[#D2FC00] shrink-0" />
                    <span>Sign in to keep trusted contacts and location check-in timers private to your account.</span>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="px-4 py-2 rounded-xl bg-[#D2FC00] text-black text-xs font-extrabold cursor-pointer shrink-0"
                  >
                    Sign In
                  </button>
                </div>
              ) : activeSession ? (
                <div className="p-4 rounded-2xl bg-stone-900 border border-stone-700 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-emerald-400">
                        Active Check-In Session
                      </span>
                      <p className="text-sm font-extrabold text-white">{activeSession.destination_label}</p>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] uppercase text-stone-400 block">Time Remaining</span>
                      <span
                        className={`text-lg font-mono font-black ${
                          remainingSeconds !== null && remainingSeconds <= 0 ? 'text-rose-400' : 'text-[#D2FC00]'
                        }`}
                      >
                        {formatCountdown(remainingSeconds)}
                      </span>
                    </div>
                  </div>

                  {activeSession.location_consent_given && (
                    <p className="text-[11px] text-stone-400">
                      Consented pin: {activeSession.last_latitude ? `${activeSession.last_latitude}, ${activeSession.last_longitude}` : 'Link active without GPS pin'}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={sessionBusy}
                      onClick={() => handleSessionAction('check_in')}
                      className="px-3.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Clock className="w-3.5 h-3.5 text-[#D2FC00]" />
                      <span>I&apos;m Safe (Extend)</span>
                    </button>
                    <button
                      type="button"
                      disabled={sessionBusy}
                      onClick={() =>
                        requestExplicitGps((coords) => handleSessionAction('check_in', coords))
                      }
                      className="px-3.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Navigation className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Refresh GPS Pin</span>
                    </button>
                    {activeSession.share_token && (
                      <button
                        type="button"
                        onClick={() => handleCopyShareLink(activeSession.share_token)}
                        className="px-3.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedLink ? <Check className="w-3.5 h-3.5 text-[#D2FC00]" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedLink ? 'Copied!' : 'Copy Share Link'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={sessionBusy}
                      onClick={() => handleSessionAction('complete')}
                      className="px-3.5 py-2 rounded-xl bg-[#D2FC00] hover:bg-[#c2e800] text-black text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Mark Journey Completed</span>
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleStartJourney} className="space-y-3 bg-stone-900/70 p-4 rounded-2xl border border-stone-800">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      required
                      placeholder="Journey label (e.g. Library to Bhawarkua PG)"
                      value={destinationLabel}
                      onChange={(e) => setDestinationLabel(e.target.value)}
                      className="sm:col-span-2 px-3 py-2 rounded-xl bg-stone-800 border border-stone-700 text-xs text-white placeholder:text-stone-400 focus:outline-none"
                    />
                    <select
                      value={checkInMinutes}
                      onChange={(e) => setCheckInMinutes(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-stone-800 border border-stone-700 text-xs text-white focus:outline-none"
                    >
                      <option value="15">15 min check-in</option>
                      <option value="30">30 min check-in</option>
                      <option value="45">45 min check-in</option>
                      <option value="60">60 min check-in</option>
                    </select>
                  </div>

                  <label className="flex items-start gap-2 text-xs text-stone-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={locationConsent}
                      onChange={(e) => handleToggleLocationConsent(e.target.checked)}
                      className="mt-0.5 accent-[#D2FC00]"
                    />
                    <span>
                      I explicitly consent to attach my current GPS location to a private shareable link for selected trusted contacts
                      {sharedCoords.latitude ? ` (${sharedCoords.latitude.toFixed(3)}, ${sharedCoords.longitude.toFixed(3)})` : ''}.
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={sessionBusy}
                    className="px-5 py-2.5 rounded-xl bg-[#D2FC00] hover:bg-[#c2e800] text-black text-xs font-extrabold cursor-pointer"
                  >
                    {sessionBusy ? 'Starting Timer...' : 'Start Check-In Timer'}
                  </button>
                </form>
              )}
            </div>

            {/* Trusted Emergency Contacts */}
            <div className="rounded-3xl bg-[#FAF8F5] border border-stone-200 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-extrabold text-stone-900 flex items-center gap-2">
                    <Users className="w-4 h-4" /> Trusted Emergency Contacts
                  </h3>
                  <p className="text-xs text-stone-500">Stored privately in your account for SOS &amp; journey sharing.</p>
                </div>
                <span className="text-xs font-bold text-stone-500">{contacts.length} saved</span>
              </div>

              {currentUser && (
                <>
                  <form onSubmit={handleAddContact} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input
                      type="text"
                      required
                      placeholder="Name"
                      value={newContact.name}
                      onChange={(e) => setNewContact({ ...newContact, name: e.target.value })}
                      className="px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs"
                    />
                    <input
                      type="tel"
                      required
                      placeholder="Phone (+91...)"
                      value={newContact.phone}
                      onChange={(e) => setNewContact({ ...newContact, phone: e.target.value })}
                      className="px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs"
                    />
                    <input
                      type="email"
                      placeholder="Email (for SOS mail)"
                      value={newContact.email}
                      onChange={(e) => setNewContact({ ...newContact, email: e.target.value })}
                      className="px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={contactSaving}
                      className="px-3 py-2 rounded-xl bg-[#121417] text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#D2FC00]" />
                      <span>{contactSaving ? 'Adding...' : 'Add Contact'}</span>
                    </button>
                  </form>

                  {contacts.length === 0 ? (
                    <p className="text-xs text-stone-500">No trusted contacts added yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {contacts.map((contact) => {
                        const checked = selectedContactIds.includes(contact.id);
                        return (
                          <div
                            key={contact.id}
                            className="p-3 rounded-2xl bg-white border border-stone-200 flex items-center justify-between gap-2"
                          >
                            <label className="flex items-center gap-2.5 text-xs cursor-pointer">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) =>
                                  setSelectedContactIds((prev) =>
                                    e.target.checked ? [...prev, contact.id] : prev.filter((id) => id !== contact.id)
                                  )
                                }
                              />
                              <div>
                                <span className="font-extrabold text-stone-900">{contact.name}</span>
                                <span className="text-stone-500 ml-2">{contact.phone}{contact.email ? ` • ${contact.email}` : ''}</span>
                              </div>
                            </label>
                            <button
                              type="button"
                              onClick={() => setContactToDelete(contact)}
                              className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                              title="Remove contact"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Right Column: Community Safety Concerns + Map Sync */}
          <div className="lg:col-span-5 rounded-3xl bg-[#FAF8F5] border border-stone-200 p-6 space-y-4">
            <div>
              <h3 className="text-lg font-extrabold text-stone-900 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-amber-600" /> Community Safety Reports
              </h3>
              <p className="text-xs text-stone-500 mt-0.5">
                Community-submitted unverified concerns shown on the NearU Leaflet map above.
              </p>
            </div>

            <form onSubmit={handleSubmitSafetyReport} className="space-y-2.5 p-4 rounded-2xl bg-white border border-stone-200">
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={reportForm.category}
                  onChange={(e) => setReportForm({ ...reportForm, category: e.target.value })}
                  className="px-2.5 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                >
                  {REPORT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <select
                  value={reportForm.area}
                  onChange={(e) => setReportForm({ ...reportForm, area: e.target.value })}
                  className="px-2.5 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                >
                  {AREA_OPTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={reportForm.severity}
                  onChange={(e) => setReportForm({ ...reportForm, severity: e.target.value })}
                  className="px-2.5 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                >
                  <option value="low">Low Concern</option>
                  <option value="moderate">Moderate Concern</option>
                  <option value="high">High Caution</option>
                </select>
                <button
                  type="button"
                  onClick={() => requestExplicitGps(setReportCoords)}
                  className="px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-bold text-stone-800 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Navigation className="w-3 h-3 text-emerald-600" />
                  <span>{reportCoords.latitude ? 'GPS Pinned ✓' : 'Pin GPS (Optional)'}</span>
                </button>
              </div>

              <textarea
                required
                rows="2"
                placeholder="Describe street lighting, infrastructure hazard, or late-night concern..."
                value={reportForm.description}
                onChange={(e) => setReportForm({ ...reportForm, description: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
              />

              {reportMsg && <p className="text-xs font-semibold text-emerald-700">{reportMsg}</p>}

              <button
                type="submit"
                disabled={reportBusy}
                className="w-full py-2.5 rounded-xl bg-[#121417] hover:bg-black text-white text-xs font-bold cursor-pointer"
              >
                {reportBusy ? 'Submitting...' : 'Report Location Concern'}
              </button>
            </form>

            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {safetyReports.length === 0 ? (
                <p className="text-xs text-stone-500">No community reports in this area yet.</p>
              ) : (
                safetyReports.map((rep) => (
                  <div key={rep.id} className="p-3.5 rounded-2xl bg-white border border-stone-200 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-stone-900">{rep.category}</span>
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                        Community-Submitted • Unverified
                      </span>
                    </div>
                    <p className="text-[11px] font-semibold text-stone-500">{rep.area} • Severity: {rep.severity}</p>
                    <p className="text-stone-700 leading-relaxed">{rep.description}</p>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>
      </div>

      {/* SOS Confirmation Dialog */}
      {sosConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setSosConfirmOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl p-6 border border-stone-200 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-lg font-extrabold text-stone-900 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-600" /> Confirm Emergency SOS
            </h4>
            <p className="text-xs text-stone-600 leading-relaxed">
              This will create an emergency status link and attempt to email your selected trusted contacts if email delivery is active. It does <strong>not</strong> auto-dial police—always call <strong>112</strong> directly in immediate danger.
            </p>
            <input
              type="text"
              placeholder="Optional quick situation note..."
              value={sosNote}
              onChange={(e) => setSosNote(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSosConfirmOpen(false)}
                className="px-4 py-2 rounded-xl bg-stone-100 text-stone-800 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={sosBusy}
                onClick={handleTriggerSos}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                {sosBusy ? 'Triggering...' : 'Send / Generate SOS'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Trusted Contact Confirmation Dialog */}
      {contactToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setContactToDelete(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-3xl p-6 border border-stone-200 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-lg font-extrabold text-stone-900">Remove Trusted Contact?</h4>
            <p className="text-xs text-stone-600">
              Remove <strong>{contactToDelete.name}</strong> from your emergency contacts list?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setContactToDelete(null)}
                className="px-4 py-2 rounded-xl bg-stone-100 text-stone-800 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteContact}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
