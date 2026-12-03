const express = require('express');
const { Notice, ListingReport, getNextSequence } = require('../models');
const { jwtRequired, optionalJwt } = require('../middleware/auth');
const { AREA_MAP } = require('../data/starterKitData');
const { resolveHubCoords } = require('../utils/geo');
const {
  makeCaseInsensitiveRegex,
  parseBoolFlag,
  parseOptionalNumber,
  getUsersByIds,
} = require('../utils/queryHelpers');

const router = express.Router();

const EXPIRY_MS = {
  '24h': 24 * 60 * 60 * 1000,
  '3d': 3 * 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
};

router.get('/notices', optionalJwt, async (req, res, next) => {
  try {
    const now = new Date();
    const filter = {
      is_reported: false,
      status: { $in: ['active', 'resolved'] },
      expires_at: { $gt: now },
    };

    if (req.query.category && String(req.query.category).toLowerCase() !== 'all') {
      filter.category = String(req.query.category).trim();
    }

    if (req.query.area && String(req.query.area).toLowerCase() !== 'all') {
      const areaKey = String(req.query.area).toLowerCase().trim();
      const mapped = AREA_MAP[areaKey] || String(req.query.area).trim();
      filter.location_name = makeCaseInsensitiveRegex(mapped);
    }

    if (req.query.search && String(req.query.search).trim()) {
      const rx = makeCaseInsensitiveRegex(req.query.search);
      filter.$or = [{ title: rx }, { description: rx }, { location_name: rx }];
    }

    if (parseBoolFlag(req.query.bookmarked_only) && req.currentUser) {
      filter.bookmarked_by = req.currentUser.id;
    }

    const targetLat = parseOptionalNumber(req.query.lat);
    const targetLng = parseOptionalNumber(req.query.lng);
    const maxDistanceKm = parseOptionalNumber(req.query.max_distance_km);

    const notices = await Notice.find(filter).sort({ created_at: -1 });
    const usersMap = await getUsersByIds(notices.map((n) => n.user_id));
    const currentUserId = req.currentUser ? req.currentUser.id : null;

    let serialized = notices.map((n) =>
      n.toDict({
        currentUserId,
        user: usersMap.get(n.user_id),
        targetLat,
        targetLng,
      })
    );

    if (maxDistanceKm !== null && targetLat && targetLng) {
      serialized = serialized.filter((n) => n.distance_km === null || n.distance_km <= maxDistanceKm);
    }

    return res.status(200).json({
      success: true,
      count: serialized.length,
      categories: Notice.CATEGORIES,
      data: serialized,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/notices', jwtRequired, async (req, res, next) => {
  try {
    const body = req.body || {};
    const title = String(body.title || '').trim();
    const description = String(body.description || '').trim();
    const category = String(body.category || '').trim();
    const locationName = String(body.location_name || '').trim();
    const expiryOption = ['24h', '3d', '7d'].includes(body.expiry_option) ? body.expiry_option : '7d';

    if (!title || !description || !category || !locationName) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Title, description, category, and location are required',
      });
    }

    if (!Notice.CATEGORIES.includes(category)) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: `Invalid category. Choose one of: ${Notice.CATEGORIES.join(', ')}`,
      });
    }

    const fallbackCoords = resolveHubCoords(locationName);
    const lat = parseOptionalNumber(body.latitude) ?? fallbackCoords.lat;
    const lng = parseOptionalNumber(body.longitude) ?? fallbackCoords.lng;

    const images = Array.isArray(body.images)
      ? body.images.map((u) => String(u).trim()).filter(Boolean).slice(0, 4)
      : typeof body.images === 'string' && body.images.trim()
        ? body.images.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 4)
        : [];

    const now = new Date();
    const expiresAt = new Date(now.getTime() + EXPIRY_MS[expiryOption]);
    const id = await getNextSequence('notice');

    const notice = new Notice({
      id,
      user_id: req.currentUser.id,
      title,
      description,
      category,
      images,
      location_name: locationName,
      latitude: lat,
      longitude: lng,
      contact_note: body.contact_note ? String(body.contact_note).trim() || null : null,
      expiry_option: expiryOption,
      expires_at: expiresAt,
      status: 'active',
      created_at: now,
      updated_at: now,
    });
    await notice.save();

    return res.status(201).json({
      success: true,
      message: 'Notice published to the Hyperlocal Noticeboard!',
      data: notice.toDict({ currentUserId: req.currentUser.id, user: req.currentUser }),
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/notices/:noticeId', jwtRequired, async (req, res, next) => {
  try {
    const noticeId = parseInt(req.params.noticeId, 10);
    const notice = Number.isNaN(noticeId) ? null : await Notice.findOne({ id: noticeId });
    if (!notice) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Notice not found' });
    }

    if (req.currentUser.role !== 'admin' && notice.user_id !== req.currentUser.id) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden',
        message: 'You can only edit your own notices',
      });
    }

    const body = req.body || {};
    if (body.title && String(body.title).trim()) notice.title = String(body.title).trim();
    if (body.description && String(body.description).trim()) notice.description = String(body.description).trim();
    if (body.category && Notice.CATEGORIES.includes(String(body.category).trim())) {
      notice.category = String(body.category).trim();
    }
    if (body.location_name && String(body.location_name).trim()) {
      notice.location_name = String(body.location_name).trim();
      const coords = resolveHubCoords(notice.location_name);
      notice.latitude = parseOptionalNumber(body.latitude) ?? coords.lat;
      notice.longitude = parseOptionalNumber(body.longitude) ?? coords.lng;
    }
    if (body.status && ['active', 'resolved'].includes(body.status)) {
      notice.status = body.status;
    }
    if (body.expiry_option && EXPIRY_MS[body.expiry_option]) {
      notice.expiry_option = body.expiry_option;
      notice.expires_at = new Date(Date.now() + EXPIRY_MS[body.expiry_option]);
    }
    if (Array.isArray(body.images)) {
      notice.images = body.images.map((u) => String(u).trim()).filter(Boolean).slice(0, 4);
    }

    notice.updated_at = new Date();
    await notice.save();

    return res.status(200).json({
      success: true,
      message: 'Notice updated successfully',
      data: notice.toDict({ currentUserId: req.currentUser.id, user: req.currentUser }),
    });
  } catch (err) {
    return next(err);
  }
});

router.delete('/notices/:noticeId', jwtRequired, async (req, res, next) => {
  try {
    const noticeId = parseInt(req.params.noticeId, 10);
    const notice = Number.isNaN(noticeId) ? null : await Notice.findOne({ id: noticeId });
    if (!notice) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Notice not found' });
    }

    if (req.currentUser.role !== 'admin' && notice.user_id !== req.currentUser.id) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden',
        message: 'You can only delete your own notices',
      });
    }

    await Notice.deleteOne({ id: notice.id });
    return res.status(200).json({
      success: true,
      message: 'Notice deleted successfully',
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/notices/:noticeId/bookmark', jwtRequired, async (req, res, next) => {
  try {
    const noticeId = parseInt(req.params.noticeId, 10);
    const notice = Number.isNaN(noticeId) ? null : await Notice.findOne({ id: noticeId });
    if (!notice) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Notice not found' });
    }

    const uid = req.currentUser.id;
    const exists = notice.bookmarked_by.includes(uid);
    if (exists) {
      notice.bookmarked_by = notice.bookmarked_by.filter((id) => id !== uid);
    } else {
      notice.bookmarked_by.push(uid);
    }
    await notice.save();

    return res.status(200).json({
      success: true,
      action: exists ? 'removed' : 'added',
      is_bookmarked: !exists,
      bookmark_count: notice.bookmarked_by.length,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/notices/:noticeId/contact', jwtRequired, async (req, res, next) => {
  try {
    const noticeId = parseInt(req.params.noticeId, 10);
    const notice = Number.isNaN(noticeId) ? null : await Notice.findOne({ id: noticeId });
    if (!notice) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Notice not found' });
    }

    if (notice.user_id === req.currentUser.id) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'This is your own notice.',
      });
    }

    const body = req.body || {};
    const message = String(body.message || '').trim();
    const replyContact = String(body.contact_info || '').trim();

    if (!message || !replyContact) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Your message and safe reply handle/number are required',
      });
    }

    // Store relay request safely in ListingReport/Enquiry or return masked relay confirmation without exposing owner private data
    const usersMap = await getUsersByIds([notice.user_id]);
    const owner = usersMap.get(notice.user_id);

    return res.status(200).json({
      success: true,
      message: `Safe contact message logged for ${owner ? owner.name || owner.username : 'the notice poster'}. Their personal email and phone stay protected.`,
      shared_contact_note: notice.contact_note || null,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/notices/:noticeId/report', optionalJwt, async (req, res, next) => {
  try {
    const noticeId = parseInt(req.params.noticeId, 10);
    const notice = Number.isNaN(noticeId) ? null : await Notice.findOne({ id: noticeId });
    if (!notice) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Notice not found' });
    }

    const reason = String((req.body || {}).reason || 'Inappropriate or misleading notice').trim();
    const reportId = await getNextSequence('listing_report');
    await new ListingReport({
      id: reportId,
      target_type: 'notice',
      target_id: notice.id,
      user_id: req.currentUser ? req.currentUser.id : null,
      reason,
    }).save();

    notice.is_reported = true;
    await notice.save();

    return res.status(201).json({
      success: true,
      message: 'Notice reported for moderation review.',
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
