const notificationModel = require('../models/notificationModel');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const listNotifications = asyncHandler(async (req, res) => {
  const { type = '', isRead = '', limit = 100 } = req.query;
  const [notifications, unreadCount] = await Promise.all([
    notificationModel.findAll({ type, isRead, limit }),
    notificationModel.getUnreadCount(),
  ]);

  res.json({
    success: true,
    data: {
      unreadCount,
      notifications,
    },
  });
});

const getUnreadCount = asyncHandler(async (req, res) => {
  const unreadCount = await notificationModel.getUnreadCount();
  res.json({ success: true, data: { unreadCount } });
});

const markAsRead = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const updated = await notificationModel.markAsRead(id);
  if (!updated) {
    throw new AppError('Notification not found.', 404);
  }
  const unreadCount = await notificationModel.getUnreadCount();
  res.json({ success: true, data: { unreadCount } });
});

const markAllAsRead = asyncHandler(async (req, res) => {
  const { type = '' } = req.body || {};
  const count = await notificationModel.markAllAsRead(type);
  const unreadCount = await notificationModel.getUnreadCount();
  res.json({ success: true, data: { markedCount: count, unreadCount } });
});

module.exports = {
  listNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
};
