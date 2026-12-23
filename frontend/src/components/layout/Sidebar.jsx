import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Pill,
  Boxes,
  ClockAlert,
  ShoppingCart,
  ReceiptText,
  Truck,
  PackagePlus,
  Users,
  Bell,
  BarChart3,
  UserCog,
  X,
  Activity,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';

export default function Sidebar({ isOpen, onClose }) {
  const { isAdmin } = useAuth();
  const { unreadCount } = useNotifications();

  const navGroups = [
    {
      title: 'Overview',
      items: [
        { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
        { to: '/pos', label: 'POS Billing', icon: ShoppingCart },
      ],
    },
    {
      title: 'Inventory & Expiry',
      items: [
        { to: '/medicines', label: 'Medicines', icon: Pill },
        { to: '/batches', label: 'Batches & Stock', icon: Boxes },
        { to: '/expiry', label: 'Expiry Monitor', icon: ClockAlert },
      ],
    },
    {
      title: 'Transactions & Partners',
      items: [
        { to: '/sales', label: 'Sales History', icon: ReceiptText },
        { to: '/purchases', label: 'Purchases', icon: PackagePlus },
        { to: '/suppliers', label: 'Suppliers', icon: Truck },
        { to: '/customers', label: 'Customers', icon: Users },
      ],
    },
    {
      title: 'Intelligence & System',
      items: [
        { to: '/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
        { to: '/reports', label: isAdmin ? 'Reports & P&L' : 'Inventory Reports', icon: BarChart3 },
        ...(isAdmin ? [{ to: '/staff', label: 'Staff Management', icon: UserCog }] : []),
      ],
    },
  ];

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <span className="text-base font-bold text-slate-900 tracking-tight block leading-none">
                MediStock
              </span>
              <span className="text-[11px] font-medium text-teal-600 tracking-wide">
                PHARMACY SUITE
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {navGroups.map((group) => (
            <div key={group.title}>
              <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {group.title}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={onClose}
                      className={({ isActive }) =>
                        `flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-blue-50 text-blue-700 border border-blue-100'
                            : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                        }`
                      }
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      {item.badge > 0 && (
                        <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-red-600 text-white">
                          {item.badge > 99 ? '99+' : item.badge}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-200 bg-slate-50/70">
          <div className="text-xs text-slate-500">
            <p className="font-semibold text-slate-700">FEFO & 8:00 AM Cron</p>
            <p className="mt-0.5">Automated expiry monitoring active</p>
          </div>
        </div>
      </aside>
    </>
  );
}
