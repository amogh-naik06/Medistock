import { useState, useEffect, useCallback } from 'react';
import { ShieldAlert, ClockAlert, PlayCircle, AlertTriangle } from 'lucide-react';
import { expiryService } from '../services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useNotifications } from '../context/NotificationContext';
import { formatCurrency, formatDate, getErrorMessage } from '../utils/formatters';
import { getExpiryBadgeMeta } from '../utils/expiryHelpers';
import StatCard from '../components/common/StatCard';
import DataTable from '../components/common/DataTable';
import StatusBadge from '../components/common/StatusBadge';

export default function ExpiryMonitorPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const { refreshUnreadCount } = useNotifications();

  const [data, setData] = useState({ counts: {}, batches: [] });
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [runningCheck, setRunningCheck] = useState(false);

  const loadMonitor = useCallback(async () => {
    setLoading(true);
    try {
      const res = await expiryService.getMonitor();
      setData(res);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadMonitor();
  }, [loadMonitor]);

  const handleRunExpiryCheck = async () => {
    setRunningCheck(true);
    try {
      const res = await expiryService.checkNow();
      const d = res.data;
      toast.success(
        `Scan complete: ${d.newExpiryNotifications} expiry alert(s) and ${d.newLowStockNotifications} low-stock alert(s) created.`
      );
      await Promise.all([loadMonitor(), refreshUnreadCount()]);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setRunningCheck(false);
    }
  };

  const filteredBatches = (data.batches || []).filter((b) => {
    if (filter === 'all') return true;
    return b.expiry_status === filter;
  });

  const columns = [
    {
      key: 'batch_number',
      label: 'Batch #',
      sortable: true,
      render: (r) => <span className="font-mono font-semibold text-slate-900">{r.batch_number}</span>,
    },
    {
      key: 'medicine_name',
      label: 'Medicine',
      sortable: true,
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.medicine_name}</p>
          <p className="text-xs text-slate-500">
            {r.generic_name} · {r.category_name}
          </p>
        </div>
      ),
    },
    { key: 'supplier_name', label: 'Supplier' },
    {
      key: 'expiry_date',
      label: 'Expiry Date',
      sortable: true,
      render: (r) => <span className="font-medium text-slate-900">{formatDate(r.expiry_date)}</span>,
    },
    {
      key: 'available_quantity',
      label: 'Remaining Stock',
      sortable: true,
      render: (r) => `${r.available_quantity} ${r.unit}`,
    },
    {
      key: 'cost_value',
      label: 'At-Risk Cost Value',
      sortable: true,
      sortValue: (r) => Number(r.cost_value),
      render: (r) => <span className="font-semibold text-slate-900">{formatCurrency(r.cost_value)}</span>,
    },
    {
      key: 'expiry_status',
      label: 'Alert Tier',
      render: (r) => {
        const badge = getExpiryBadgeMeta(r.expiry_status, r.days_to_expiry);
        return <StatusBadge label={badge.label} className={badge.className} dotClass={badge.dotClass} />;
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Expiry Monitoring & Automation</h2>
          <p className="text-sm text-slate-500">
            Automated daily cron runs at 8:00 AM · Expired batches are blocked from POS sales
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={handleRunExpiryCheck}
            disabled={runningCheck}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-xl hover:bg-blue-700 shadow-sm disabled:opacity-50"
          >
            <PlayCircle className="w-4 h-4" />
            {runningCheck ? 'Running Check...' : 'Run Expiry Check Now'}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Already Expired"
          value={data.counts.expired || 0}
          subtitle="Blocked from billing"
          icon={ShieldAlert}
          accent="red"
        />
        <StatCard
          title="Critical (1–7 Days)"
          value={data.counts.critical_7 || 0}
          subtitle="Immediate FEFO / return priority"
          icon={AlertTriangle}
          accent="red"
        />
        <StatCard
          title="Warning (8–15 Days)"
          value={data.counts.warning_15 || 0}
          subtitle="High priority clearance"
          icon={ClockAlert}
          accent="amber"
        />
        <StatCard
          title="Notice (16–30 Days)"
          value={data.counts.notice_30 || 0}
          subtitle="Upcoming 30-day expiry"
          icon={ClockAlert}
          accent="blue"
        />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50/60 flex flex-wrap items-center gap-2">
          {[
            { id: 'all', label: 'All Flagged Batches' },
            { id: 'EXPIRED', label: 'Expired' },
            { id: 'CRITICAL_7', label: 'Within 7 Days' },
            { id: 'WARNING_15', label: '8–15 Days' },
            { id: 'NOTICE_30', label: '16–30 Days' },
          ].map((tabItem) => (
            <button
              key={tabItem.id}
              type="button"
              onClick={() => setFilter(tabItem.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                filter === tabItem.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-slate-600 border border-slate-300 hover:bg-slate-100'
              }`}
            >
              {tabItem.label}
            </button>
          ))}
        </div>

        <DataTable
          columns={columns}
          data={filteredBatches}
          loading={loading}
          emptyTitle="No batches in this expiry tier"
          emptyDescription="All remaining inventory in this category is outside the 30-day risk window."
        />
      </div>
    </div>
  );
}
