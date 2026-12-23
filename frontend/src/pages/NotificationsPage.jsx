import { useState, useEffect, useCallback } from 'react';
import { Bell, CheckCheck, Check, ShieldAlert, ClockAlert, AlertTriangle, PackagePlus, Info } from 'lucide-react';
import { notificationService } from '../services';
import { useNotifications } from '../context/NotificationContext';
import { useToast } from '../context/ToastContext';
import { formatDateTime, getErrorMessage } from '../utils/formatters';
import LoadingSpinner from '../components/common/LoadingSpinner';
import EmptyState from '../components/common/EmptyState';

const CATEGORY_TABS = [
  { id: '', label: 'All Alerts' },
  { id: 'EXPIRED', label: 'Expired' },
  { id: 'EXPIRY_7', label: 'Critical <=7d' },
  { id: 'EXPIRY_15', label: 'Warning <=15d' },
  { id: 'EXPIRY_30', label: 'Notice <=30d' },
  { id: 'LOW_STOCK', label: 'Low Stock' },
  { id: 'PURCHASE', label: 'Purchases' },
  { id: 'SYSTEM', label: 'System' },
];

function getNotificationIcon(type) {
  switch (type) {
    case 'EXPIRED':
      return <ShieldAlert className="w-5 h-5 text-red-600" />;
    case 'EXPIRY_7':
    case 'EXPIRY_15':
    case 'EXPIRY_30':
      return <ClockAlert className="w-5 h-5 text-amber-600" />;
    case 'LOW_STOCK':
      return <AlertTriangle className="w-5 h-5 text-amber-600" />;
    case 'PURCHASE':
      return <PackagePlus className="w-5 h-5 text-blue-600" />;
    default:
      return <Info className="w-5 h-5 text-teal-600" />;
  }
}

export default function NotificationsPage() {
  const toast = useToast();
  const { setUnreadCount } = useNotifications();

  const [notifications, setNotifications] = useState([]);
  const [typeFilter, setTypeFilter] = useState('');
  const [readFilter, setReadFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await notificationService.list({ type: typeFilter, isRead: readFilter });
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [typeFilter, readFilter, setUnreadCount, toast]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkAsRead = async (id) => {
    try {
      const res = await notificationService.markAsRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)));
      setUnreadCount(res.unreadCount);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const res = await notificationService.markAllAsRead(typeFilter);
      toast.success(`Marked ${res.markedCount} notification(s) as read.`);
      setUnreadCount(res.unreadCount);
      loadNotifications();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Notification Centre</h2>
          <p className="text-sm text-slate-500">
            Expiry warnings, expired medicine alerts, low-stock notices, and purchase updates
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <select
            value={readFilter}
            onChange={(e) => setReadFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-xl"
          >
            <option value="">All Status</option>
            <option value="0">Unread Only</option>
            <option value="1">Read Only</option>
          </select>
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 rounded-xl hover:bg-blue-700"
          >
            <CheckCheck className="w-4 h-4" /> Mark All Read
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50/60 flex flex-wrap gap-2">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTypeFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                typeFilter === tab.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-slate-600 border border-slate-300 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="No notifications in this category"
            description="Automated daily expiry checks and stock updates will appear here."
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 sm:px-5 flex items-start justify-between gap-4 transition-colors ${
                  n.is_read ? 'bg-white' : 'bg-blue-50/40'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="p-2 rounded-xl bg-white border border-slate-200 shrink-0">
                    {getNotificationIcon(n.type)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-slate-900">{n.title}</span>
                      {!n.is_read && (
                        <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-blue-600 text-white rounded-full">
                          Unread
                        </span>
                      )}
                      <span className="px-2 py-0.5 text-[10px] font-semibold bg-slate-100 text-slate-600 rounded-full border border-slate-200">
                        {n.type}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 mt-1">{n.message}</p>
                    <p className="text-xs text-slate-400 mt-1.5">{formatDateTime(n.created_at)}</p>
                  </div>
                </div>

                {!n.is_read && (
                  <button
                    type="button"
                    onClick={() => handleMarkAsRead(n.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 shrink-0"
                  >
                    <Check className="w-3.5 h-3.5 text-teal-600" /> Mark Read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
