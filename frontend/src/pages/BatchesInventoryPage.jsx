import { useState, useEffect, useCallback } from 'react';
import { Plus, SlidersHorizontal, Pencil, History } from 'lucide-react';
import { batchService, medicineService, supplierService } from '../services';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { formatCurrency, formatDate, formatDateInput, formatDateTime, getErrorMessage } from '../utils/formatters';
import { getExpiryBadgeMeta } from '../utils/expiryHelpers';
import SearchFilterBar from '../components/common/SearchFilterBar';
import DataTable from '../components/common/DataTable';
import StatusBadge from '../components/common/StatusBadge';
import Modal from '../components/common/Modal';

export default function BatchesInventoryPage() {
  const toast = useToast();

  const [tab, setTab] = useState('batches'); // 'batches' | 'movements'
  const [batches, setBatches] = useState([]);
  const [movements, setMovements] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [expiryFilter, setExpiryFilter] = useState('');
  const [onlyInStock, setOnlyInStock] = useState(false);

  // Batch Form Modal
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [editingBatch, setEditingBatch] = useState(null);
  const [batchForm, setBatchForm] = useState({
    medicine_id: '',
    supplier_id: '',
    batch_number: '',
    manufacturing_date: '',
    expiry_date: '',
    purchase_price: '',
    selling_price: '',
    quantity: '',
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  // Stock Adjustment Modal
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [adjustBatch, setAdjustBatch] = useState(null);
  const [adjustForm, setAdjustForm] = useState({
    adjustment_type: 'ADJUSTMENT_IN',
    quantity: 1,
    reason: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [batchList, movementList, medList, supList] = await Promise.all([
        batchService.list({
          search: debouncedSearch,
          expiryFilter,
          onlyInStock,
        }),
        batchService.listMovements({ limit: 150 }),
        medicineService.list(),
        supplierService.list(),
      ]);
      setBatches(batchList);
      setMovements(movementList);
      setMedicines(medList);
      setSuppliers(supList);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, expiryFilter, onlyInStock, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openAddBatch = () => {
    setEditingBatch(null);
    setBatchForm({
      medicine_id: medicines[0]?.id || '',
      supplier_id: suppliers[0]?.id || '',
      batch_number: '',
      manufacturing_date: '',
      expiry_date: '',
      purchase_price: '',
      selling_price: '',
      quantity: '',
      notes: '',
    });
    setBatchModalOpen(true);
  };

  const openEditBatch = (batch) => {
    setEditingBatch(batch);
    setBatchForm({
      medicine_id: batch.medicine_id,
      supplier_id: batch.supplier_id || '',
      batch_number: batch.batch_number,
      manufacturing_date: formatDateInput(batch.manufacturing_date),
      expiry_date: formatDateInput(batch.expiry_date),
      purchase_price: batch.purchase_price,
      selling_price: batch.selling_price,
      quantity: batch.available_quantity,
      notes: batch.notes || '',
    });
    setBatchModalOpen(true);
  };

  const openAdjustModal = (batch) => {
    setAdjustBatch(batch);
    setAdjustForm({
      adjustment_type: batch.expiry_status === 'EXPIRED' ? 'EXPIRED_WRITEOFF' : 'ADJUSTMENT_IN',
      quantity: batch.expiry_status === 'EXPIRED' ? batch.available_quantity : 1,
      reason: batch.expiry_status === 'EXPIRED' ? 'Expired stock write-off' : '',
    });
    setAdjustModalOpen(true);
  };

  const handleSaveBatch = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingBatch) {
        await batchService.update(editingBatch.id, batchForm);
        toast.success('Batch details updated.');
      } else {
        await batchService.create(batchForm);
        toast.success('New batch added to inventory.');
      }
      setBatchModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAdjustStock = async (e) => {
    e.preventDefault();
    if (!adjustBatch) return;
    setSaving(true);
    try {
      await batchService.adjustStock(adjustBatch.id, adjustForm);
      toast.success('Stock adjusted and movement logged.');
      setAdjustModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const batchColumns = [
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
            {r.generic_name} · {r.strength}
          </p>
        </div>
      ),
    },
    { key: 'supplier_name', label: 'Supplier', sortable: true },
    {
      key: 'expiry_date',
      label: 'Mfg / Expiry',
      sortable: true,
      render: (r) => (
        <div className="text-xs">
          <p className="text-slate-500">Mfg: {formatDate(r.manufacturing_date)}</p>
          <p className="font-semibold text-slate-900">Exp: {formatDate(r.expiry_date)}</p>
        </div>
      ),
    },
    {
      key: 'available_quantity',
      label: 'Available Qty',
      sortable: true,
      sortValue: (r) => Number(r.available_quantity),
      render: (r) => (
        <span className="font-semibold text-slate-900">
          {r.available_quantity} / {r.initial_quantity} {r.unit}
        </span>
      ),
    },
    {
      key: 'selling_price',
      label: 'Cost / Selling',
      render: (r) => (
        <div className="text-xs">
          <p className="text-slate-500">Buy: {formatCurrency(r.purchase_price)}</p>
          <p className="font-semibold text-slate-900">Sell: {formatCurrency(r.selling_price)}</p>
        </div>
      ),
    },
    {
      key: 'expiry_status',
      label: 'Expiry Status',
      sortable: true,
      render: (r) => {
        const badge = getExpiryBadgeMeta(r.expiry_status, r.days_to_expiry);
        return <StatusBadge label={badge.label} className={badge.className} dotClass={badge.dotClass} />;
      },
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => openAdjustModal(r)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50"
            title="Adjust stock"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => openEditBatch(r)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-teal-600 hover:bg-teal-50"
            title="Edit batch details"
          >
            <Pencil className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  const movementColumns = [
    {
      key: 'created_at',
      label: 'Timestamp',
      sortable: true,
      render: (r) => <span className="text-xs text-slate-600">{formatDateTime(r.created_at)}</span>,
    },
    {
      key: 'medicine_name',
      label: 'Medicine & Batch',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.medicine_name}</p>
          <p className="text-xs font-mono text-slate-500">{r.batch_number}</p>
        </div>
      ),
    },
    {
      key: 'movement_type',
      label: 'Type',
      render: (r) => (
        <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-slate-100 text-slate-700 border border-slate-200">
          {r.movement_type}
        </span>
      ),
    },
    {
      key: 'quantity_change',
      label: 'Delta',
      render: (r) => (
        <span className={`font-bold ${r.quantity_change >= 0 ? 'text-teal-600' : 'text-red-600'}`}>
          {r.quantity_change >= 0 ? `+${r.quantity_change}` : r.quantity_change} {r.unit}
        </span>
      ),
    },
    {
      key: 'new_quantity',
      label: 'Balance',
      render: (r) => (
        <span className="text-xs text-slate-600">
          {r.previous_quantity} → <strong className="text-slate-900">{r.new_quantity}</strong>
        </span>
      ),
    },
    { key: 'reason', label: 'Reason / Reference' },
    { key: 'user_name', label: 'User' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Batch & Stock Inventory</h2>
          <p className="text-sm text-slate-500">Batch-level FEFO tracking, manual adjustments, and movement ledger</p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setTab(tab === 'batches' ? 'movements' : 'batches')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
          >
            <History className="w-3.5 h-3.5" />
            {tab === 'batches' ? 'Stock Movement History' : 'View Batches'}
          </button>
          <button
            type="button"
            onClick={openAddBatch}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-xl hover:bg-blue-700 shadow-sm"
          >
            <Plus className="w-4 h-4" /> Add Batch
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {tab === 'batches' ? (
          <>
            <div className="p-4 border-b border-slate-200 bg-slate-50/50">
              <SearchFilterBar
                searchValue={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search batch number, medicine, or supplier..."
              >
                <select
                  value={expiryFilter}
                  onChange={(e) => setExpiryFilter(e.target.value)}
                  className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                >
                  <option value="">All Expiry Windows</option>
                  <option value="expired">Expired</option>
                  <option value="7">Expiring within 7 days</option>
                  <option value="15">Expiring within 15 days</option>
                  <option value="30">Expiring within 30 days</option>
                  <option value="safe">Safe (&gt; 30 days)</option>
                </select>
                <label className="inline-flex items-center gap-2 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyInStock}
                    onChange={(e) => setOnlyInStock(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  <span>In Stock Only</span>
                </label>
              </SearchFilterBar>
            </div>
            <DataTable columns={batchColumns} data={batches} loading={loading} emptyTitle="No batches found" />
          </>
        ) : (
          <DataTable
            columns={movementColumns}
            data={movements}
            loading={loading}
            emptyTitle="No stock movements logged"
          />
        )}
      </div>

      {/* Add / Edit Batch Modal */}
      <Modal
        isOpen={batchModalOpen}
        onClose={() => setBatchModalOpen(false)}
        title={editingBatch ? `Edit Batch ${editingBatch.batch_number}` : 'Add New Batch'}
        size="lg"
      >
        <form onSubmit={handleSaveBatch} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Medicine *</label>
              <select
                required
                disabled={Boolean(editingBatch)}
                value={batchForm.medicine_id}
                onChange={(e) => setBatchForm({ ...batchForm, medicine_id: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100"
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">Supplier</label>
              <select
                value={batchForm.supplier_id}
                onChange={(e) => setBatchForm({ ...batchForm, supplier_id: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="">Select supplier (optional)</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Batch Number *</label>
              <input
                type="text"
                required
                value={batchForm.batch_number}
                onChange={(e) => setBatchForm({ ...batchForm, batch_number: e.target.value })}
                placeholder="e.g., DL-2026-X1"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
            {!editingBatch && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Initial Quantity *</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={batchForm.quantity}
                  onChange={(e) => setBatchForm({ ...batchForm, quantity: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Manufacturing Date *</label>
              <input
                type="date"
                required
                value={batchForm.manufacturing_date}
                onChange={(e) => setBatchForm({ ...batchForm, manufacturing_date: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Expiry Date *</label>
              <input
                type="date"
                required
                value={batchForm.expiry_date}
                onChange={(e) => setBatchForm({ ...batchForm, expiry_date: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Purchase Price (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={batchForm.purchase_price}
                onChange={(e) => setBatchForm({ ...batchForm, purchase_price: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Selling Price (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={batchForm.selling_price}
                onChange={(e) => setBatchForm({ ...batchForm, selling_price: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
            <input
              type="text"
              value={batchForm.notes}
              onChange={(e) => setBatchForm({ ...batchForm, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setBatchModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingBatch ? 'Update Batch' : 'Add Batch'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Stock Adjustment Modal */}
      <Modal
        isOpen={adjustModalOpen}
        onClose={() => setAdjustModalOpen(false)}
        title={`Adjust Stock: ${adjustBatch?.medicine_name || ''}`}
        subtitle={
          adjustBatch
            ? `Batch ${adjustBatch.batch_number} · Current stock: ${adjustBatch.available_quantity} ${adjustBatch.unit}`
            : ''
        }
        size="sm"
      >
        <form onSubmit={handleAdjustStock} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Adjustment Type *</label>
            <select
              value={adjustForm.adjustment_type}
              onChange={(e) => setAdjustForm({ ...adjustForm, adjustment_type: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            >
              <option value="ADJUSTMENT_IN">Stock Addition (+)</option>
              <option value="ADJUSTMENT_OUT">Stock Deduction (-)</option>
              <option value="EXPIRED_WRITEOFF">Expired Write-off (-)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Quantity *</label>
            <input
              type="number"
              min="1"
              required
              value={adjustForm.quantity}
              onChange={(e) => setAdjustForm({ ...adjustForm, quantity: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Reason *</label>
            <textarea
              rows={2}
              required
              minLength={3}
              value={adjustForm.reason}
              onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
              placeholder="e.g., Physical audit count variance, damaged packaging, expired disposal..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAdjustModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? 'Applying...' : 'Confirm Adjustment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
