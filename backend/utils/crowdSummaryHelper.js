const { CrowdReport } = require('../models');

const CROWD_WEIGHTS = {
  'Low Crowd': 1,
  'Moderate Crowd': 2,
  'High Crowd': 3,
};

function computeSummaryFromReports(reports) {
  if (!reports || reports.length === 0) {
    return {
      status: 'insufficient_data',
      crowd_level: null,
      estimated_wait_minutes: null,
      report_count: 0,
      confidence: 'none',
      last_updated_at: null,
      source_label: 'Community-reported (no recent updates)',
    };
  }

  // Sort newest first
  const sorted = [...reports].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  const lastUpdatedAt = sorted[0].created_at ? sorted[0].created_at.toISOString() : null;

  // Single report -> low confidence, insufficient for wait-time estimate
  if (sorted.length === 1) {
    return {
      status: 'limited_data',
      crowd_level: sorted[0].crowd_level,
      estimated_wait_minutes: null,
      report_count: 1,
      confidence: 'low',
      last_updated_at: lastUpdatedAt,
      source_label: 'Community-reported (limited data: 1 report)',
    };
  }

  // Calculate weighted average crowd score
  const avgScore = sorted.reduce((acc, r) => acc + (CROWD_WEIGHTS[r.crowd_level] || 2), 0) / sorted.length;
  let crowdLevel = 'Moderate Crowd';
  if (avgScore < 1.65) crowdLevel = 'Low Crowd';
  else if (avgScore >= 2.35) crowdLevel = 'High Crowd';

  const waitTimes = sorted
    .map((r) => r.wait_time_minutes)
    .filter((w) => w !== null && w !== undefined && !Number.isNaN(Number(w)));

  const estimatedWaitMinutes =
    waitTimes.length >= 2
      ? Math.round(waitTimes.reduce((acc, w) => acc + Number(w), 0) / waitTimes.length)
      : null;

  const confidence = sorted.length >= 4 ? 'high' : 'medium';

  return {
    status: 'active',
    crowd_level: crowdLevel,
    estimated_wait_minutes: estimatedWaitMinutes,
    report_count: sorted.length,
    confidence,
    last_updated_at: lastUpdatedAt,
    source_label: `Community-reported (${sorted.length} active reports)`,
  };
}

/**
 * Bulk-fetch active (non-expired) crowd summaries for multiple listing IDs.
 */
async function getCrowdSummariesByListingIds(listingIds) {
  const result = new Map();
  if (!listingIds || listingIds.length === 0) return result;

  const now = new Date();
  const activeReports = await CrowdReport.find({
    listing_id: { $in: listingIds },
    expires_at: { $gt: now },
  }).sort({ created_at: -1 });

  const grouped = new Map();
  for (const rep of activeReports) {
    if (!grouped.has(rep.listing_id)) grouped.set(rep.listing_id, []);
    grouped.get(rep.listing_id).push(rep);
  }

  for (const id of listingIds) {
    result.set(id, computeSummaryFromReports(grouped.get(id) || []));
  }
  return result;
}

module.exports = {
  computeSummaryFromReports,
  getCrowdSummariesByListingIds,
};
