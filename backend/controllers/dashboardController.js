const reportModel = require('../models/reportModel');
const asyncHandler = require('../utils/asyncHandler');

const getDashboardData = asyncHandler(async (req, res) => {
  const data = await reportModel.getDashboardStats();
  res.json({ success: true, data });
});

module.exports = {
  getDashboardData,
};
