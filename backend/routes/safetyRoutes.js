const crypto = require('crypto');
const express = require('express');
const {
  TrustedContact,
  SafetySession,
  SafetyReport,
  getNextSequence,
} = require('../models');
const { jwtRequired } = require('../middleware/auth');
const { sendSafetySosEmail } = require('../services/emailService');
const { parseOptionalNumber, getUsersByIds } = require('../utils/queryHelpers');
const { resolveHubCoords } = require('../utils/geo');

const router = express.Router();

const EMERGENCY_HELPLINES = [
  { label: 'All-India Police / Emergency', number: '112', note: '24x7 PCR Van Response' },
  { label: 'Women Helpline (MP Police Urja Desk)', number: '1090', note: '24x7 Women & Student Safety' },
  { label: 'Ambulance & Medical Emergency', number: '108', note: 'Emergency Medical Dispatch' },
  { label: 'Cyber Crime / Fraud Helpline', number: '1930', note: 'UPI & Online Fraud' },
];

// ==============================================================================
// Trusted Emergency Contacts
// ==============================================================================

router.get('/safety/contacts', jwtRequired, async (req, res, next) => {
  try {
    const contacts = await TrustedContact.find({ user_id: req.currentUser.id }).sort({ created_at: -1 });
    return res.status(200).json({
      success: true,
      count: contacts.length,
      helplines: EMERGENCY_HELPLINES,
      data: contacts.map((c) => c.toDict()),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/safety/contacts', jwtRequired, async (req, res, next) => {
  try {
    const body = req.body || {};
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').trim();
    const email = body.email ? String(body.email).trim().toLowerCase() : null;
    const relationship = String(body.relationship || 'Trusted Contact').trim();

    if (!name || !phone) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Contact name and phone number are required',
      });
    }

    const existingCount = await TrustedContact.countDocuments({ user_id: req.currentUser.id });
    if (existingCount >= 5) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'You can save up to 5 trusted contacts.',
      });
    }

    const id = await getNextSequence('trusted_contact');
    const contact = new TrustedContact({
      id,
      user_id: req.currentUser.id,
      name,
      relationship,
      phone,
      email: email || null,
    });
    await contact.save();

    return res.status(201).json({
      success: true,
      message: 'Trusted contact saved securely.',
      data: contact.toDict(),
    });
  } catch (err) {
    return next(err);
  }
});

router.delete('/safety/contacts/:contactId', jwtRequired, async (req, res, next) => {
  try {
    const contactId = parseInt(req.params.contactId, 10);
    const contact = Number.isNaN(contactId) ? null : await TrustedContact.findOne({ id: contactId });
    if (!contact) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Contact not found' });
    }
    if (contact.user_id !== req.currentUser.id) {
      return res.status(403).json({ success: false, error: 'Forbidden', message: 'Not authorized' });
    }

    await TrustedContact.deleteOne({ id: contact.id });
    return res.status(200).json({ success: true, message: 'Trusted contact removed.' });
  } catch (err) {
    return next(err);
  }
});

// ==============================================================================
// Safety Check-In Timer & Consented Live Location Sharing
// ==============================================================================

router.get('/safety/sessions/active', jwtRequired, async (req, res, next) => {
  try {
    const session = await SafetySession.findOne({
      user_id: req.currentUser.id,
      status: { $in: ['active', 'sos_triggered'] },
    }).sort({ started_at: -1 });

    return res.status(200).json({
      success: true,
      helplines: EMERGENCY_HELPLINES,
      data: session ? session.toDict({ includeShareToken: true }) : null,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/safety/sessions', jwtRequired, async (req, res, next) => {
  try {
    const body = req.body || {};
    const destinationLabel = String(body.destination_label || '').trim();
    const consentGiven = Boolean(body.location_consent_given);
    const checkInMinutes = Math.min(Math.max(parseInt(body.check_in_minutes || '30', 10) || 30, 5), 240);
    const selectedContactIds = Array.isArray(body.selected_contact_ids)
      ? body.selected_contact_ids.map(Number).filter((n) => !Number.isNaN(n))
      : [];

    if (!destinationLabel) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Destination or route label is required',
      });
    }

    // Complete any stale active sessions for this user first
    await SafetySession.updateMany(
      { user_id: req.currentUser.id, status: 'active' },
      { $set: { status: 'completed', completed_at: new Date(), updated_at: new Date() } }
    );

    const lat = consentGiven ? parseOptionalNumber(body.latitude) : null;
    const lng = consentGiven ? parseOptionalNumber(body.longitude) : null;
    const now = new Date();
    const nextCheckIn = new Date(now.getTime() + checkInMinutes * 60 * 1000);
    const id = await getNextSequence('safety_session');
    const shareToken = crypto.randomBytes(16).toString('hex');

    const session = new SafetySession({
      id,
      user_id: req.currentUser.id,
      share_token: shareToken,
      status: 'active',
      destination_label: destinationLabel,
      location_consent_given: consentGiven,
      last_latitude: lat,
      last_longitude: lng,
      check_in_minutes: checkInMinutes,
      next_check_in_at: nextCheckIn,
      selected_contact_ids: selectedContactIds,
      started_at: now,
      updated_at: now,
    });
    await session.save();

    return res.status(201).json({
      success: true,
      message: consentGiven
        ? 'Safety check-in session started with consented location sharing.'
        : 'Safety check-in timer started (location sharing off).',
      data: session.toDict({ includeShareToken: true }),
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/safety/sessions/:sessionId', jwtRequired, async (req, res, next) => {
  try {
    const sessionId = parseInt(req.params.sessionId, 10);
    const session = Number.isNaN(sessionId) ? null : await SafetySession.findOne({ id: sessionId });
    if (!session) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Safety session not found' });
    }
    if (session.user_id !== req.currentUser.id) {
      return res.status(403).json({ success: false, error: 'Forbidden', message: 'Not authorized' });
    }

    const body = req.body || {};
    const now = new Date();

    if (body.action === 'complete' || body.status === 'completed') {
      session.status = 'completed';
      session.completed_at = now;
    } else if (body.action === 'check_in') {
      const mins = session.check_in_minutes || 30;
      session.next_check_in_at = new Date(now.getTime() + mins * 60 * 1000);
      if (session.status === 'sos_triggered') {
        session.status = 'active';
      }
    }

    if (session.location_consent_given && body.latitude !== undefined && body.longitude !== undefined) {
      const lat = parseOptionalNumber(body.latitude);
      const lng = parseOptionalNumber(body.longitude);
      if (lat !== null && lng !== null) {
        session.last_latitude = lat;
        session.last_longitude = lng;
      }
    }

    session.updated_at = now;
    await session.save();

    return res.status(200).json({
      success: true,
      message:
        session.status === 'completed'
          ? 'Journey marked as completed. Live share link deactivated.'
          : 'Safety session updated.',
      data: session.toDict({ includeShareToken: true }),
    });
  } catch (err) {
    return next(err);
  }
});

// ==============================================================================
// Emergency SOS (Honest Delivery Reporting — Never Simulates Fake Dispatch)
// ==============================================================================

router.post('/safety/sos', jwtRequired, async (req, res, next) => {
  try {
    const body = req.body || {};
    const consentGiven = Boolean(body.location_consent_given);
    const lat = consentGiven ? parseOptionalNumber(body.latitude) : null;
    const lng = consentGiven ? parseOptionalNumber(body.longitude) : null;
    const note = String(body.note || 'Emergency SOS alert triggered').trim();

    let session = null;
    if (body.session_id) {
      session = await SafetySession.findOne({ id: parseInt(body.session_id, 10), user_id: req.currentUser.id });
    }
    if (!session) {
      const id = await getNextSequence('safety_session');
      session = new SafetySession({
        id,
        user_id: req.currentUser.id,
        share_token: crypto.randomBytes(16).toString('hex'),
        destination_label: String(body.destination_label || 'Emergency SOS Location').trim(),
        location_consent_given: consentGiven,
        last_latitude: lat,
        last_longitude: lng,
        check_in_minutes: 30,
        next_check_in_at: new Date(Date.now() + 30 * 60 * 1000),
      });
    }

    session.status = 'sos_triggered';
    session.sos_note = note;
    if (consentGiven && lat !== null && lng !== null) {
      session.location_consent_given = true;
      session.last_latitude = lat;
      session.last_longitude = lng;
    }
    session.updated_at = new Date();
    await session.save();

    const selectedIds = Array.isArray(body.selected_contact_ids)
      ? body.selected_contact_ids.map(Number).filter((n) => !Number.isNaN(n))
      : session.selected_contact_ids;

    const contacts = selectedIds.length > 0
      ? await TrustedContact.find({ user_id: req.currentUser.id, id: { $in: selectedIds } })
      : await TrustedContact.find({ user_id: req.currentUser.id });

    const mapLink =
      session.location_consent_given && session.last_latitude !== null && session.last_longitude !== null
        ? `https://www.openstreetmap.org/?mlat=${session.last_latitude}&mlon=${session.last_longitude}#map=17/${session.last_latitude}/${session.last_longitude}`
        : null;

    const originHeader = req.headers.origin || '';
    const shareUrl = originHeader ? `${originHeader}/?safety_token=${session.share_token}` : null;

    const senderName = req.currentUser.name || req.currentUser.username;
    const emailDeliveries = [];
    let emailsDeliveredCount = 0;

    for (const c of contacts) {
      if (c.email) {
        const result = await sendSafetySosEmail({
          toEmail: c.email,
          contactName: c.name,
          senderName,
          destinationLabel: session.destination_label,
          mapLink,
          shareUrl,
          note,
        });
        emailDeliveries.push({ contact: c.name, email_masked: c.email.replace(/(^.).+(@.*$)/, '$1***$2'), ...result });
        if (result.delivered) emailsDeliveredCount += 1;
      }
    }

    const sosDelivered = emailsDeliveredCount > 0;
    const message = sosDelivered
      ? `SOS email dispatched to ${emailsDeliveredCount} trusted contact(s). Use direct phone/SMS/WhatsApp buttons below for immediate voice contact.`
      : 'No automated email/SMS was delivered (SMTP is not configured or contacts have no email). Use direct call (112/1090) or your own SMS/WhatsApp app immediately.';

    return res.status(200).json({
      success: true,
      sos_delivered: sosDelivered,
      emails_delivered_count: emailsDeliveredCount,
      delivery_results: emailDeliveries,
      message,
      map_link: mapLink,
      share_token: session.share_token,
      helplines: EMERGENCY_HELPLINES,
      contacts: contacts.map((c) => c.toDict()),
      session: session.toDict({ includeShareToken: true }),
    });
  } catch (err) {
    return next(err);
  }
});

// Public Read-Only Shared Safety Status Endpoint (honors completion & explicit consent)
router.get('/safety/share/:shareToken', async (req, res, next) => {
  try {
    const token = String(req.params.shareToken || '').trim();
    const session = await SafetySession.findOne({ share_token: token });
    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Not Found',
        message: 'Safety share link not found or expired.',
      });
    }

    const usersMap = await getUsersByIds([session.user_id]);
    const user = usersMap.get(session.user_id);
    const isActive = session.status === 'active' || session.status === 'sos_triggered';

    return res.status(200).json({
      success: true,
      data: {
        first_name: user ? (user.name || user.username).split(' ')[0] : 'NearU User',
        status: session.status,
        is_sharing_active: isActive && Boolean(session.location_consent_given),
        destination_label: session.destination_label,
        last_latitude: isActive && session.location_consent_given ? session.last_latitude : null,
        last_longitude: isActive && session.location_consent_given ? session.last_longitude : null,
        next_check_in_at: session.next_check_in_at ? session.next_check_in_at.toISOString() : null,
        completed_at: session.completed_at ? session.completed_at.toISOString() : null,
        updated_at: session.updated_at ? session.updated_at.toISOString() : null,
      },
    });
  } catch (err) {
    return next(err);
  }
});

// ==============================================================================
// Community-Submitted Safety Concerns (Map Overlay & List)
// ==============================================================================

router.get('/safety/reports', async (req, res, next) => {
  try {
    const reports = await SafetyReport.find({}).sort({ created_at: -1 }).limit(100);
    return res.status(200).json({
      success: true,
      disclaimer: 'Community-submitted safety observations only. NearU does not guarantee area safety.',
      categories: SafetyReport.CATEGORIES,
      count: reports.length,
      data: reports.map((r) => r.toDict()),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/safety/reports', jwtRequired, async (req, res, next) => {
  try {
    const body = req.body || {};
    const category = String(body.category || '').trim();
    const description = String(body.description || '').trim();
    const area = String(body.area || 'Khandwa Road').trim();
    const severity = ['low', 'medium', 'high'].includes(body.severity) ? body.severity : 'medium';

    if (!category || !description || !SafetyReport.CATEGORIES.includes(category)) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Valid category and description are required',
      });
    }

    const fallback = resolveHubCoords(area);
    const lat = parseOptionalNumber(body.latitude) ?? fallback.lat;
    const lng = parseOptionalNumber(body.longitude) ?? fallback.lng;

    const id = await getNextSequence('safety_report');
    const report = new SafetyReport({
      id,
      user_id: req.currentUser.id,
      category,
      description,
      area,
      latitude: lat,
      longitude: lng,
      severity,
      source_type: 'community_submitted',
      is_verified: false,
    });
    await report.save();

    return res.status(201).json({
      success: true,
      message: 'Community safety concern submitted and marked on the map.',
      data: report.toDict(),
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
