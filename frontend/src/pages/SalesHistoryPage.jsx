import { useState, useEffect, useCallback } from 'react';
import { Eye, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { saleService } from '../services';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { formatCurrency, formatDateTime, getErrorMessage } from '../utils/formatters';
import SearchFilterBar from '../components/common/SearchFilterBar';
import DataTable from '../components/common/DataTable';
import InvoiceModal from '../components/sales/InvoiceModal';

export default function SalesHistoryPage() {
  const toast = useToast();
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [paymentMethod, setPaymentMethod] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  const loadSales = useCallback(async () => {
    setLoading(true);
    try {
      const list = await saleService.list({
        search: debouncedSearch,
        paymentMethod,
        startDate,
        endDate,
      });
      setSales(list);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, paymentMethod, startDate, endDate, toast]);

  useEffect(() => {
    loadSales();
  }, [loadSales]);

  const openInvoice = async (saleId) => {
    try {
      const full = await saleService.getById(saleId);
      setSelectedInvoice(full);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const columns = [
    {
      key: 'invoice_number',
      label: 'Invoice #',
      sortable: true,
      render: (r) => <span className="font-mono font-semibold text-slate-900">{r.invoice_number}</span>,
    },
    {
      key: 'sale_date',
      label: 'Date & Time',
      sortable: true,
      render: (r) => <span className="text-xs text-slate-600">{formatDateTime(r.sale_date)}</span>,
    },
    {
      key: 'customer_name',
      label: 'Customer',
      sortable: true,
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.customer_name}</p>
          {r.customer_phone && <p className="text-xs text-slate-500">{r.customer_phone}</p>}
        </div>
      ),
    },
    { key: 'total_units', label: 'Units', sortable: true },
    {
      key: 'payment_method',
      label: 'Payment',
      render: (r) => (
        <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-teal-50 text-teal-700 border border-teal-200">
          {r.payment_method}
        </span>
      ),
    },
    {
      key: 'total_amount',
      label: 'Total',
      sortable: true,
      sortValue: (r) => Number(r.total_amount),
      render: (r) => <span className="font-bold text-slate-900">{formatCurrency(r.total_amount)}</span>,
    },
    { key: 'billed_by', label: 'Billed By' },
    {
      key: 'actions',
      label: 'Invoice',
      render: (r) => (
        <button
          type="button"
          onClick={() => openInvoice(r.id)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100"
        >
          <Eye className="w-3.5 h-3.5" /> View / Print
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Sales & Invoice History</h2>
          <p className="text-sm text-slate-500">View completed transactions, FEFO batch breakdowns, and print invoices</p>
        </div>
        <Link
          to="/pos"
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-xl hover:bg-blue-700 shadow-sm"
        >
          <Plus className="w-4 h-4" /> New POS Sale
        </Link>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50/50">
          <SearchFilterBar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search invoice #, customer name, phone, or staff..."
          >
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            >
              <option value="">All Payments</option>
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="CARD">Card</option>
              <option value="INSURANCE">Insurance</option>
            </select>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              aria-label="Start date"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              aria-label="End date"
            />
          </SearchFilterBar>
        </div>

        <DataTable columns={columns} data={sales} loading={loading} emptyTitle="No sales invoices found" />
      </div>

      <InvoiceModal
        isOpen={Boolean(selectedInvoice)}
        onClose={() => setSelectedInvoice(null)}
        invoice={selectedInvoice}
      />
    </div>
  );
}
