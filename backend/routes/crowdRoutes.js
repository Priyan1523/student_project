const express = require('express');
const { Listing, CrowdReport, getNextSequence } = require('../models');
const { jwtRequired } = require('../middleware/auth');
const { computeSummaryFromReports } = require('../utils/crowdSummaryHelper');
const { parseOptionalNumber } = require('../utils/queryHelpers');

const router = express.Router();

const REPORT_TTL_MINUTES = 90;
const USER_COOLDOWN_MINUTES = 30;

router.get('/listings/:listingId/crowd', async (req, res, next) => {
  try {
    const listingId = parseInt(req.params.listingId, 10);
    const listing = Number.isNaN(listingId) ? null : await Listing.findOne({ id: listingId, is_active: true });
    if (!listing) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Listing not found' });
    }

    const now = new Date();
    const activeReports = await CrowdReport.find({
      listing_id: listing.id,
      expires_at: { $gt: now },
    }).sort({ created_at: -1 });

    const summary = computeSummaryFromReports(activeReports);

    return res.status(200).json({
      success: true,
      listing_id: listing.id,
      summary,
      recent_reports: activeReports.slice(0, 5).map((r) => r.toDict()),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/listings/:listingId/crowd', jwtRequired, async (req, res, next) => {
  try {
    const listingId = parseInt(req.params.listingId, 10);
    const listing = Number.isNaN(listingId) ? null : await Listing.findOne({ id: listingId, is_active: true });
    if (!listing) {
      return res.status(404).json({ success: false, error: 'Not Found', message: 'Listing not found' });
    }

    const body = req.body || {};
    const crowdLevel = String(body.crowd_level || '').trim();
    if (!CrowdReport.CROWD_LEVELS.includes(crowdLevel)) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: `crowd_level must be one of: ${CrowdReport.CROWD_LEVELS.join(', ')}`,
      });
    }

    let waitTimeMinutes = parseOptionalNumber(body.wait_time_minutes);
    if (waitTimeMinutes !== null) {
      waitTimeMinutes = Math.round(waitTimeMinutes);
      if (waitTimeMinutes < 0 || waitTimeMinutes > 180) {
        return res.status(400).json({
          success: false,
          error: 'Bad Request',
          message: 'wait_time_minutes must be between 0 and 180',
        });
      }
    }

    // Spam / rate-limit: one submission per user per location per 30 minutes
    const cooldownCutoff = new Date(Date.now() - USER_COOLDOWN_MINUTES * 60 * 1000);
    const recentByUser = await CrowdReport.findOne({
      listing_id: listing.id,
      user_id: req.currentUser.id,
      created_at: { $gt: cooldownCutoff },
    }).sort({ created_at: -1 });

    if (recentByUser) {
      const elapsedMin = Math.floor((Date.now() - recentByUser.created_at.getTime()) / 60000);
      const waitMins = Math.max(1, USER_COOLDOWN_MINUTES - elapsedMin);
      return res.status(429).json({
        success: false,
        error: 'Too Many Requests',
        message: `You already submitted a crowd update for this place. Please wait ${waitMins} minute(s) before submitting again.`,
      });
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + REPORT_TTL_MINUTES * 60 * 1000);
    const id = await getNextSequence('crowd_report');

    const report = new CrowdReport({
      id,
      listing_id: listing.id,
      user_id: req.currentUser.id,
      crowd_level: crowdLevel,
      wait_time_minutes: waitTimeMinutes,
      note: body.note ? String(body.note).trim().slice(0, 160) : null,
      created_at: now,
      expires_at: expiresAt,
    });
    await report.save();

    const activeReports = await CrowdReport.find({
      listing_id: listing.id,
      expires_at: { $gt: now },
    }).sort({ created_at: -1 });

    const summary = computeSummaryFromReports(activeReports);

    return res.status(201).json({
      success: true,
      message: 'Community crowd update recorded (expires in 90 minutes).',
      summary,
      data: report.toDict(),
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
