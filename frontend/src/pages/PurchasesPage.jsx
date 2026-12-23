import { useState, useEffect, useCallback } from 'react';
import { Plus, Eye, Trash2, PackagePlus } from 'lucide-react';
import { purchaseService, supplierService, medicineService } from '../services';
import { useToast } from '../context/ToastContext';
import { useNotifications } from '../context/NotificationContext';
import { useDebounce } from '../hooks/useDebounce';
import { formatCurrency, formatDate, formatDateTime, getErrorMessage } from '../utils/formatters';
import SearchFilterBar from '../components/common/SearchFilterBar';
import DataTable from '../components/common/DataTable';
import Modal from '../components/common/Modal';
import LoadingSpinner from '../components/common/LoadingSpinner';

const EMPTY_ITEM = {
  medicine_id: '',
  batch_number: '',
  manufacturing_date: '',
  expiry_date: '',
  quantity: 10,
  purchase_price: '',
  selling_price: '',
};

export default function PurchasesPage() {
  const toast = useToast();
  const { refreshUnreadCount } = useNotifications();

  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [supplierFilter, setSupplierFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Create Purchase Order Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [poSupplierId, setPoSupplierId] = useState('');
  const [poTax, setPoTax] = useState(0);
  const [poDiscount, setPoDiscount] = useState(0);
  const [poNotes, setPoNotes] = useState('');
  const [poItems, setPoItems] = useState([{ ...EMPTY_ITEM }]);
  const [submitting, setSubmitting] = useState(false);

  // Detail Modal
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailPo, setDetailPo] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [poList, supList, medList] = await Promise.all([
        purchaseService.list({
          search: debouncedSearch,
          supplierId: supplierFilter,
          startDate,
          endDate,
        }),
        supplierService.list(),
        medicineService.list(),
      ]);
      setPurchases(poList);
      setSuppliers(supList);
      setMedicines(medList);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, supplierFilter, startDate, endDate, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setPoSupplierId(suppliers[0]?.id ? String(suppliers[0].id) : '');
    setPoTax(0);
    setPoDiscount(0);
    setPoNotes('');
    setPoItems([{ ...EMPTY_ITEM, medicine_id: medicines[0]?.id ? String(medicines[0].id) : '' }]);
    setCreateOpen(true);
  };

  const updateItemRow = (idx, field, value) => {
    setPoItems((prev) => prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item)));
  };

  const addItemRow = () => {
    setPoItems((prev) => [
      ...prev,
      { ...EMPTY_ITEM, medicine_id: medicines[0]?.id ? String(medicines[0].id) : '' },
    ]);
  };

  const removeItemRow = (idx) => {
    if (poItems.length === 1) return;
    setPoItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const poSubtotal = poItems.reduce(
    (sum, item) => sum + Number(item.quantity || 0) * Number(item.purchase_price || 0),
    0
  );
  const poGrandTotal = Math.max(0, poSubtotal + Number(poTax || 0) - Number(poDiscount || 0));

  const handleCreatePurchase = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const created = await purchaseService.create({
        supplier_id: Number(poSupplierId),
        tax_amount: Number(poTax || 0),
        discount_amount: Number(poDiscount || 0),
        notes: poNotes,
        items: poItems.map((it) => ({
          ...it,
          medicine_id: Number(it.medicine_id),
          quantity: Number(it.quantity),
          purchase_price: Number(it.purchase_price),
          selling_price: Number(it.selling_price),
        })),
      });
      toast.success(`Purchase ${created.purchase_number} saved & stock updated!`);
      setCreateOpen(false);
      await Promise.all([loadData(), refreshUnreadCount()]);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const openDetailModal = async (po) => {
    setDetailOpen(true);
    setDetailLoading(true);
    try {
      const full = await purchaseService.getById(po.id);
      setDetailPo(full);
    } catch (err) {
      toast.error(getErrorMessage(err));
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const columns = [
    {
      key: 'purchase_number',
      label: 'Purchase #',
      sortable: true,
      render: (r) => <span className="font-mono font-semibold text-slate-900">{r.purchase_number}</span>,
    },
    {
      key: 'purchase_date',
      label: 'Date',
      sortable: true,
      render: (r) => <span className="text-xs text-slate-600">{formatDateTime(r.purchase_date)}</span>,
    },
    { key: 'supplier_name', label: 'Supplier', sortable: true },
    { key: 'item_count', label: 'Lines', sortable: true },
    { key: 'total_units', label: 'Total Units', sortable: true },
    {
      key: 'total_amount',
      label: 'Total Cost',
      sortable: true,
      sortValue: (r) => Number(r.total_amount),
      render: (r) => <span className="font-bold text-slate-900">{formatCurrency(r.total_amount)}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => (
        <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-blue-50 text-blue-700 border border-blue-200">
          {r.status}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Details',
      render: (r) => (
        <button
          type="button"
          onClick={() => openDetailModal(r)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100"
        >
          <Eye className="w-3.5 h-3.5" /> View
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Purchase Orders & Stock Receiving</h2>
          <p className="text-sm text-slate-500">
            Receive supplier deliveries with batch numbers, expiry dates, and automatic inventory updates
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-xl hover:bg-blue-700 shadow-sm"
        >
          <PackagePlus className="w-4 h-4" /> New Purchase Order
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50/50">
          <SearchFilterBar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search PO number, supplier, or staff..."
          >
            <select
              value={supplierFilter}
              onChange={(e) => setSupplierFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            >
              <option value="">All Suppliers</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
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

        <DataTable columns={columns} data={purchases} loading={loading} emptyTitle="No purchase orders yet" />
      </div>

      {/* Create Purchase Order Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Purchase Order"
        subtitle="Stocks and batches are created/updated atomically inside a MySQL transaction"
        size="xl"
      >
        <form onSubmit={handleCreatePurchase} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Supplier *</label>
              <select
                required
                value={poSupplierId}
                onChange={(e) => setPoSupplierId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="">Select supplier</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tax Amount (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={poTax}
                onChange={(e) => setPoTax(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Discount Amount (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={poDiscount}
                onChange={(e) => setPoDiscount(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-slate-900">Purchase Line Items</h4>
              <button
                type="button"
                onClick={addItemRow}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100"
              >
                <Plus className="w-3.5 h-3.5" /> Add Item Row
              </button>
            </div>

            {poItems.map((item, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 relative"
              >
                <div className="lg:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Medicine *</label>
                  <select
                    required
                    value={item.medicine_id}
                    onChange={(e) => updateItemRow(idx, 'medicine_id', e.target.value)}
                    className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="">Select medicine</option>
                    {medicines.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.strength})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Batch Number *</label>
                  <input
                    type="text"
                    required
                    value={item.batch_number}
                    onChange={(e) => updateItemRow(idx, 'batch_number', e.target.value)}
                    placeholder="e.g., B-2026-01"
                    className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Quantity *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={item.quantity}
                    onChange={(e) => updateItemRow(idx, 'quantity', e.target.value)}
                    className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Mfg Date *</label>
                  <input
                    type="date"
                    required
                    value={item.manufacturing_date}
                    onChange={(e) => updateItemRow(idx, 'manufacturing_date', e.target.value)}
                    className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Expiry Date *</label>
                  <input
                    type="date"
                    required
                    value={item.expiry_date}
                    onChange={(e) => updateItemRow(idx, 'expiry_date', e.target.value)}
                    className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Unit Cost (₹) *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={item.purchase_price}
                    onChange={(e) => updateItemRow(idx, 'purchase_price', e.target.value)}
                    className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Selling Price (₹) *</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={item.selling_price}
                      onChange={(e) => updateItemRow(idx, 'selling_price', e.target.value)}
                      className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  {poItems.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeItemRow(idx)}
                      className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                      title="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center pt-2 border-t border-slate-200">
            <input
              type="text"
              value={poNotes}
              onChange={(e) => setPoNotes(e.target.value)}
              placeholder="Optional delivery / invoice notes..."
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <div className="text-right space-y-1 text-sm">
              <p className="text-slate-600">Subtotal: {formatCurrency(poSubtotal)}</p>
              <p className="text-lg font-bold text-slate-900">Grand Total: {formatCurrency(poGrandTotal)}</p>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? 'Saving Purchase...' : 'Receive Stock & Save Order'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Purchase Detail Modal */}
      <Modal
        isOpen={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={detailPo ? `Purchase Order ${detailPo.purchase_number}` : 'Purchase Order Details'}
        size="lg"
      >
        {detailLoading || !detailPo ? (
          <LoadingSpinner />
        ) : (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div>
                <p className="font-semibold uppercase text-slate-500">Supplier</p>
                <p className="font-bold text-slate-900 text-sm mt-0.5">{detailPo.supplier_name}</p>
                <p className="text-slate-600">{detailPo.supplier_contact} · {detailPo.supplier_phone}</p>
              </div>
              <div className="text-right">
                <p className="font-semibold uppercase text-slate-500">Order Info</p>
                <p className="font-semibold text-slate-900 mt-0.5">{formatDateTime(detailPo.purchase_date)}</p>
                <p className="text-slate-600">Recorded by: {detailPo.created_by}</p>
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                  <tr>
                    <th className="px-3 py-2.5">Medicine</th>
                    <th className="px-3 py-2.5">Batch #</th>
                    <th className="px-3 py-2.5">Expiry</th>
                    <th className="px-3 py-2.5 text-right">Qty</th>
                    <th className="px-3 py-2.5 text-right">Unit Cost</th>
                    <th className="px-3 py-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(detailPo.items || []).map((it) => (
                    <tr key={it.id}>
                      <td className="px-3 py-2.5 font-semibold text-slate-900">
                        {it.medicine_name} ({it.strength})
                      </td>
                      <td className="px-3 py-2.5 font-mono">{it.batch_number}</td>
                      <td className="px-3 py-2.5">{formatDate(it.expiry_date)}</td>
                      <td className="px-3 py-2.5 text-right">
                        {it.quantity} {it.unit}
                      </td>
                      <td className="px-3 py-2.5 text-right">{formatCurrency(it.unit_cost)}</td>
                      <td className="px-3 py-2.5 text-right font-semibold">{formatCurrency(it.total_cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end text-xs">
              <div className="w-64 space-y-1 pt-2 border-t border-slate-200">
                <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(detailPo.subtotal)}</span></div>
                <div className="flex justify-between"><span>Tax</span><span>+{formatCurrency(detailPo.tax_amount)}</span></div>
                <div className="flex justify-between"><span>Discount</span><span>-{formatCurrency(detailPo.discount_amount)}</span></div>
                <div className="flex justify-between text-base font-bold text-slate-900 pt-1 border-t border-slate-200">
                  <span>Total</span><span>{formatCurrency(detailPo.total_amount)}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
