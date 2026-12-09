const { getDashboardAnalytics } = require('../services/analyticsService');
const { getTopologyStatus } = require('../config/db');

/**
 * GET /api/analytics/dashboard (Admin)
 * Returns live MongoDB aggregation metrics and charts data.
 */
const getDashboardStats = async (req, res, next) => {
  try {
    const [analytics, topology] = await Promise.all([
      getDashboardAnalytics(),
      getTopologyStatus()
    ]);

    res.json({
      success: true,
      topology,
      ...analytics
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getDashboardStats };
