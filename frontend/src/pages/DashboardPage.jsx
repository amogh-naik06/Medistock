import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Pill,
  Boxes,
  IndianRupee,
  AlertTriangle,
  ShieldAlert,
  ClockAlert,
  TrendingUp,
  CalendarRange,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { dashboardService } from '../services';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatNumber, formatDate, formatDateTime, getErrorMessage } from '../utils/formatters';
import { getExpiryBadgeMeta } from '../utils/expiryHelpers';
import { useToast } from '../context/ToastContext';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import LoadingSpinner from '../components/common/LoadingSpinner';
import SalesAnalyticsChart from '../components/charts/SalesAnalyticsChart';
import CategoryDistributionChart from '../components/charts/CategoryDistributionChart';

export default function DashboardPage() {
  const { user, isAdmin } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await dashboardService.getStats();
      setData(res);
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to load dashboard data.');
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  if (loading) return <LoadingSpinner fullPage label="Loading live pharmacy metrics..." />;

  if (error || !data) {
    return (
      <div className="bg-white rounded-2xl border border-red-200 p-8 text-center">
        <p className="text-sm font-semibold text-red-700">{error || 'Unable to load dashboard.'}</p>
        <button
          type="button"
          onClick={fetchDashboard}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          <RefreshCw className="w-4 h-4" /> Retry
        </button>
      </div>
    );
  }

  const { summary, salesTrend, categoryDistribution, recentSales, recentPurchases, expiryAlerts } = data;

  return (
    <div className="space-y-6">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-xl font-bold text-slate-900">
              {isAdmin ? 'Administrator Dashboard' : 'Staff Operations Dashboard'}
            </h2>
            <span
              className={`px-2 py-0.5 text-[11px] font-bold uppercase rounded-full border ${
                isAdmin
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : 'bg-teal-50 text-teal-700 border-teal-200'
              }`}
            >
              {user?.role}
            </span>
          </div>
          <p className="text-sm text-slate-500">Live inventory, expiry risk, and billing metrics from MySQL</p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchDashboard}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <Link
            to="/pos"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-xl hover:bg-blue-700 shadow-sm"
          >
            New POS Sale <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Medicines"
          value={formatNumber(summary.total_medicines)}
          subtitle="Active catalog SKUs"
          icon={Pill}
          accent="blue"
        />
        <StatCard
          title="Sellable Stock Qty"
          value={formatNumber(summary.total_stock_quantity)}
          subtitle={`${formatNumber(summary.total_physical_quantity)} total physical units`}
          icon={Boxes}
          accent="teal"
        />
        <StatCard
          title="Inventory Value (Cost)"
          value={formatCurrency(summary.total_inventory_value)}
          subtitle={`Retail value: ${formatCurrency(summary.total_retail_value)}`}
          icon={IndianRupee}
          accent="navy"
        />
        <StatCard
          title="Low-Stock Medicines"
          value={formatNumber(summary.low_stock_medicines)}
          subtitle="At or below min threshold"
          icon={AlertTriangle}
          accent={summary.low_stock_medicines > 0 ? 'amber' : 'teal'}
        />
        <StatCard
          title="Expired Medicines"
          value={formatNumber(summary.expired_medicines)}
          subtitle={`${formatNumber(summary.expired_batches)} expired batch(es) blocked`}
          icon={ShieldAlert}
          accent={summary.expired_medicines > 0 ? 'red' : 'teal'}
        />
        <StatCard
          title="Expiring Within 30 Days"
          value={formatNumber(summary.expiring_30_days_medicines)}
          subtitle={`${formatNumber(summary.expiring_7_days_batches)} batch(es) critical <=7d`}
          icon={ClockAlert}
          accent={summary.expiring_30_days_medicines > 0 ? 'amber' : 'teal'}
        />
        <StatCard
          title="Today's Sales"
          value={formatCurrency(summary.today_sales)}
          subtitle={`${formatNumber(summary.today_orders)} invoice(s) today`}
          icon={TrendingUp}
          accent="blue"
        />
        <StatCard
          title="Monthly Sales"
          value={formatCurrency(summary.monthly_sales)}
          subtitle={`${formatNumber(summary.monthly_orders)} invoice(s) this month`}
          icon={CalendarRange}
          accent="teal"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Sales Analytics (Last 30 Days)</h3>
              <p className="text-xs text-slate-500">Daily revenue trend across completed invoices</p>
            </div>
            <Link to="/reports" className="text-xs font-semibold text-blue-600 hover:text-blue-700">
              Full Reports →
            </Link>
          </div>
          <SalesAnalyticsChart data={salesTrend} />
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-slate-900">Category Stock Distribution</h3>
            <p className="text-xs text-slate-500">Sellable units by therapeutic category</p>
          </div>
          <CategoryDistributionChart data={categoryDistribution} />
        </div>
      </div>

      {/* Expiry Alerts Panel + Recent Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Expiry Alerts Panel */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Expiry Alerts Panel</h3>
              <p className="text-xs text-slate-500">Expired & expiring within 30 days</p>
            </div>
            <Link to="/expiry" className="text-xs font-semibold text-blue-600 hover:text-blue-700">
              View All →
            </Link>
          </div>
          <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
            {expiryAlerts.length === 0 ? (
              <p className="p-6 text-sm text-slate-500 text-center">No batches expiring within 30 days.</p>
            ) : (
              expiryAlerts.map((b) => {
                const badge = getExpiryBadgeMeta(b.expiry_status, b.days_to_expiry);
                return (
                  <div key={b.id} className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{b.medicine_name}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Batch <span className="font-mono">{b.batch_number}</span> · {b.available_quantity} {b.unit} · Exp{' '}
                        {formatDate(b.expiry_date)}
                      </p>
                    </div>
                    <StatusBadge label={badge.shortLabel} className={badge.className} dotClass={badge.dotClass} />
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Recent Sales */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Recent Sales</h3>
              <p className="text-xs text-slate-500">Latest POS billing invoices</p>
            </div>
            <Link to="/sales" className="text-xs font-semibold text-blue-600 hover:text-blue-700">
              All Invoices →
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentSales.length === 0 ? (
              <p className="p-6 text-sm text-slate-500 text-center">No sales recorded yet.</p>
            ) : (
              recentSales.map((s) => (
                <div key={s.id} className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 font-mono">{s.invoice_number}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {s.customer_name} · {formatDateTime(s.sale_date)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-slate-900">{formatCurrency(s.total_amount)}</p>
                    <span className="text-[11px] font-medium text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full">
                      {s.payment_method}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Purchases */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Recent Purchases</h3>
              <p className="text-xs text-slate-500">Latest supplier stock receipts</p>
            </div>
            <Link to="/purchases" className="text-xs font-semibold text-blue-600 hover:text-blue-700">
              All Orders →
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentPurchases.length === 0 ? (
              <p className="p-6 text-sm text-slate-500 text-center">No purchases recorded yet.</p>
            ) : (
              recentPurchases.map((p) => (
                <div key={p.id} className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 font-mono">{p.purchase_number}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {p.supplier_name} · {formatDateTime(p.purchase_date)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-slate-900">{formatCurrency(p.total_amount)}</p>
                    <span className="text-[11px] font-medium text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">
                      {p.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
