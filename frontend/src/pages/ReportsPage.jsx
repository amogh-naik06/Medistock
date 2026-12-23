import { useState, useEffect, useCallback, useMemo } from 'react';
import { Download, BarChart3 } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { reportService } from '../services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { downloadReportCsv } from '../utils/csvExport';
import { formatCurrency, formatDate, formatNumber, getErrorMessage } from '../utils/formatters';
import { getExpiryBadgeMeta } from '../utils/expiryHelpers';
import StatCard from '../components/common/StatCard';
import DataTable from '../components/common/DataTable';
import StatusBadge from '../components/common/StatusBadge';
import LoadingSpinner from '../components/common/LoadingSpinner';

const ALL_REPORT_TABS = [
  { id: 'sales', label: 'Sales Reports', adminOnly: true },
  { id: 'purchases', label: 'Purchase Reports', adminOnly: true },
  { id: 'inventory', label: 'Current Inventory', adminOnly: false },
  { id: 'low-stock', label: 'Low Stock', adminOnly: false },
  { id: 'expired', label: 'Expired', adminOnly: false },
  { id: 'near-expiry', label: 'Near Expiry', adminOnly: false },
  { id: 'valuation', label: 'Inventory Valuation', adminOnly: true },
  { id: 'profit-loss', label: 'Profit & Loss', adminOnly: true },
];

export default function ReportsPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const visibleTabs = useMemo(
    () => ALL_REPORT_TABS.filter((t) => !t.adminOnly || isAdmin),
    [isAdmin]
  );

  const [activeTab, setActiveTab] = useState(isAdmin ? 'sales' : 'inventory');
  const [period, setPeriod] = useState('daily');
  const [nearDays, setNearDays] = useState('30');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [reportData, setReportData] = useState(null);
  const [exporting, setExporting] = useState(false);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      let res;
      if (activeTab === 'sales') {
        res = await reportService.getSales({ period, startDate, endDate });
      } else if (activeTab === 'purchases') {
        res = await reportService.getPurchases({ startDate, endDate });
      } else if (activeTab === 'inventory') {
        res = await reportService.getInventory();
      } else if (activeTab === 'low-stock') {
        res = await reportService.getLowStock();
      } else if (activeTab === 'expired') {
        res = await reportService.getExpired();
      } else if (activeTab === 'near-expiry') {
        res = await reportService.getNearExpiry({ days: nearDays });
      } else if (activeTab === 'valuation') {
        res = await reportService.getValuation();
      } else if (activeTab === 'profit-loss') {
        res = await reportService.getProfitLoss({ startDate, endDate });
      }
      setReportData(res);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [activeTab, period, nearDays, startDate, endDate, toast]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const endpointMap = {
        sales: '/reports/sales',
        purchases: '/reports/purchases',
        inventory: '/reports/inventory',
        'low-stock': '/reports/low-stock',
        expired: '/reports/expired',
        'near-expiry': '/reports/near-expiry',
        valuation: '/reports/valuation',
        'profit-loss': '/reports/profit-loss',
      };
      await downloadReportCsv(
        endpointMap[activeTab],
        { period, days: nearDays, startDate, endDate },
        `medistock-${activeTab}-report.csv`
      );
      toast.success('CSV report downloaded.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  const renderContent = () => {
    if (loading || !reportData) return <LoadingSpinner />;

    if (activeTab === 'sales') {
      const rows = reportData.grouped || [];
      const totals = reportData.totals || {};
      return (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <StatCard title="Invoices" value={formatNumber(totals.invoice_count)} accent="blue" />
            <StatCard title="Gross Sales" value={formatCurrency(totals.gross_sales)} accent="navy" />
            <StatCard title="Discounts Given" value={formatCurrency(totals.total_discount)} accent="amber" />
            <StatCard title="Net Revenue" value={formatCurrency(totals.net_revenue)} accent="teal" />
          </div>
          {rows.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={[...rows].reverse()}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="period_label" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip formatter={(v) => formatCurrency(v)} />
                  <Bar dataKey="net_revenue" name="Net Revenue" fill="#0284c7" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <DataTable
              keyField="period_key"
              data={rows}
              columns={[
                { key: 'period_label', label: 'Period', sortable: true },
                { key: 'invoice_count', label: 'Invoices', sortable: true },
                { key: 'gross_sales', label: 'Gross Sales', render: (r) => formatCurrency(r.gross_sales) },
                { key: 'total_discount', label: 'Discount', render: (r) => formatCurrency(r.total_discount) },
                { key: 'total_tax', label: 'Tax', render: (r) => formatCurrency(r.total_tax) },
                {
                  key: 'net_revenue',
                  label: 'Net Revenue',
                  render: (r) => <span className="font-bold text-slate-900">{formatCurrency(r.net_revenue)}</span>,
                },
              ]}
            />
          </div>
        </div>
      );
    }

    if (activeTab === 'purchases') {
      const rows = reportData.rows || [];
      const totals = reportData.totals || {};
      return (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard title="Purchase Orders" value={formatNumber(totals.purchase_count)} accent="blue" />
            <StatCard title="Total Tax" value={formatCurrency(totals.total_tax)} accent="navy" />
            <StatCard title="Total Spent" value={formatCurrency(totals.total_spent)} accent="teal" />
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <DataTable
              data={rows}
              columns={[
                { key: 'purchase_number', label: 'PO #', render: (r) => <span className="font-mono font-semibold">{r.purchase_number}</span> },
                { key: 'purchase_date', label: 'Date', render: (r) => formatDate(r.purchase_date) },
                { key: 'supplier_name', label: 'Supplier' },
                { key: 'total_units', label: 'Units' },
                { key: 'total_amount', label: 'Total Amount', render: (r) => <span className="font-bold">{formatCurrency(r.total_amount)}</span> },
                { key: 'status', label: 'Status' },
              ]}
            />
          </div>
        </div>
      );
    }

    if (activeTab === 'inventory') {
      return (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <DataTable
            data={reportData}
            columns={[
              { key: 'name', label: 'Medicine', sortable: true },
              { key: 'generic_name', label: 'Generic Name' },
              { key: 'category_name', label: 'Category', sortable: true },
              { key: 'sellable_stock', label: 'Sellable Qty', sortable: true, render: (r) => `${r.sellable_stock} ${r.unit}` },
              { key: 'expired_stock', label: 'Expired Qty', render: (r) => <span className="text-red-600 font-medium">{r.expired_stock}</span> },
              { key: 'min_stock_level', label: 'Min Level' },
            ]}
          />
        </div>
      );
    }

    if (activeTab === 'low-stock') {
      return (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <DataTable
            data={reportData}
            emptyTitle="All medicines are above minimum stock levels"
            columns={[
              { key: 'name', label: 'Medicine', sortable: true },
              { key: 'category_name', label: 'Category' },
              { key: 'sellable_stock', label: 'Current Sellable', render: (r) => <span className="font-bold text-amber-700">{r.sellable_stock} {r.unit}</span> },
              { key: 'min_stock_level', label: 'Min Threshold', render: (r) => `${r.min_stock_level} ${r.unit}` },
            ]}
          />
        </div>
      );
    }

    if (activeTab === 'expired' || activeTab === 'near-expiry') {
      return (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <DataTable
            data={reportData}
            columns={[
              { key: 'batch_number', label: 'Batch #', render: (r) => <span className="font-mono font-semibold">{r.batch_number}</span> },
              { key: 'medicine_name', label: 'Medicine', sortable: true },
              { key: 'supplier_name', label: 'Supplier' },
              { key: 'expiry_date', label: 'Expiry Date', render: (r) => formatDate(r.expiry_date) },
              { key: 'available_quantity', label: 'Remaining Qty', render: (r) => `${r.available_quantity} ${r.unit}` },
              {
                key: 'expiry_status',
                label: 'Status',
                render: (r) => {
                  const b = getExpiryBadgeMeta(r.expiry_status, r.days_to_expiry);
                  return <StatusBadge label={b.label} className={b.className} dotClass={b.dotClass} />;
                },
              },
            ]}
          />
        </div>
      );
    }

    if (activeTab === 'valuation') {
      const totals = reportData.totals || {};
      return (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <StatCard title="Cost Value" value={formatCurrency(totals.total_cost_value)} accent="navy" />
            <StatCard title="Retail Value" value={formatCurrency(totals.total_retail_value)} accent="blue" />
            <StatCard title="Potential Margin" value={formatCurrency(totals.total_potential_profit)} accent="teal" />
            <StatCard title="Expired Loss Value" value={formatCurrency(totals.total_expired_loss)} accent="red" />
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <DataTable
              keyField="medicine_id"
              data={reportData.rows || []}
              columns={[
                { key: 'medicine_name', label: 'Medicine', sortable: true },
                { key: 'category_name', label: 'Category' },
                { key: 'sellable_quantity', label: 'Sellable Qty', sortable: true },
                { key: 'cost_value', label: 'Cost Value', render: (r) => formatCurrency(r.cost_value) },
                { key: 'retail_value', label: 'Retail Value', render: (r) => formatCurrency(r.retail_value) },
                { key: 'potential_profit', label: 'Potential Profit', render: (r) => <span className="font-semibold text-teal-700">{formatCurrency(r.potential_profit)}</span> },
                { key: 'expired_loss_value', label: 'Expired Loss', render: (r) => <span className="text-red-600">{formatCurrency(r.expired_loss_value)}</span> },
              ]}
            />
          </div>
        </div>
      );
    }

    if (activeTab === 'profit-loss') {
      const s = reportData.summary || {};
      return (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title="Net Sales (Ex-Tax)" value={formatCurrency(s.net_sales_ex_tax)} accent="blue" />
            <StatCard title="Cost of Goods Sold" value={formatCurrency(s.total_cogs)} accent="navy" />
            <StatCard
              title="Gross Profit"
              value={formatCurrency(s.gross_profit)}
              subtitle={`Margin: ${s.gross_margin_percent}%`}
              accent="teal"
            />
            <StatCard
              title="Net After Expiry Loss"
              value={formatCurrency(s.net_profit_after_expiry_loss)}
              subtitle={`Expired stock loss: ${formatCurrency(s.expired_inventory_loss)}`}
              accent={s.net_profit_after_expiry_loss >= 0 ? 'teal' : 'red'}
            />
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <DataTable
              keyField="date"
              data={reportData.dailyBreakdown || []}
              columns={[
                { key: 'date', label: 'Date', sortable: true },
                { key: 'invoice_count', label: 'Invoices' },
                { key: 'units_sold', label: 'Units Sold' },
                { key: 'item_revenue', label: 'Item Revenue', render: (r) => formatCurrency(r.item_revenue) },
                { key: 'cogs', label: 'COGS', render: (r) => formatCurrency(r.cogs) },
                { key: 'gross_profit', label: 'Gross Profit', render: (r) => <span className="font-bold text-teal-700">{formatCurrency(r.gross_profit)}</span> },
              ]}
            />
          </div>
        </div>
      );
    }

    return null;
  };

  const supportsDateRange = ['sales', 'purchases', 'profit-loss'].includes(activeTab);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <BarChart3 className="w-6 h-6 text-blue-600" />
          <div>
            <h2 className="text-xl font-bold text-slate-900">Reports & Financial Analytics</h2>
            <p className="text-sm text-slate-500">Live MySQL reports with date filters and one-click CSV export</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={exporting}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-600 rounded-xl hover:bg-teal-700 shadow-sm disabled:opacity-50"
        >
          <Download className="w-4 h-4" />
          {exporting ? 'Exporting...' : 'Export CSV'}
        </button>
      </div>

      {/* Report Tabs + Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap gap-2">
          {visibleTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === t.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {(supportsDateRange || activeTab === 'near-expiry') && (
          <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-200">
            {activeTab === 'sales' && (
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
              >
                <option value="daily">Daily Breakdown</option>
                <option value="weekly">Weekly Breakdown</option>
                <option value="monthly">Monthly Breakdown</option>
              </select>
            )}
            {activeTab === 'near-expiry' && (
              <select
                value={nearDays}
                onChange={(e) => setNearDays(e.target.value)}
                className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
              >
                <option value="7">Within 7 Days</option>
                <option value="15">Within 15 Days</option>
                <option value="30">Within 30 Days</option>
              </select>
            )}
            {supportsDateRange && (
              <>
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <span>From:</span>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <span>To:</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                {(startDate || endDate) && (
                  <button
                    type="button"
                    onClick={() => {
                      setStartDate('');
                      setEndDate('');
                    }}
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    Clear Dates
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {renderContent()}
    </div>
  );
}
