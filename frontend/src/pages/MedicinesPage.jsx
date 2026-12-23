import { useState, useEffect, useCallback } from 'react';
import { Plus, Eye, Pencil, Trash2, Tag } from 'lucide-react';
import { medicineService, categoryService } from '../services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { formatCurrency, formatDate, formatNumber, getErrorMessage } from '../utils/formatters';
import { getExpiryBadgeMeta, getStockStatusMeta } from '../utils/expiryHelpers';
import SearchFilterBar from '../components/common/SearchFilterBar';
import DataTable from '../components/common/DataTable';
import StatusBadge from '../components/common/StatusBadge';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import LoadingSpinner from '../components/common/LoadingSpinner';

const EMPTY_FORM = {
  name: '',
  generic_name: '',
  brand: '',
  category_id: '',
  description: '',
  dosage_form: 'Tablet',
  strength: '',
  unit: 'Strip',
  min_stock_level: 20,
  requires_prescription: false,
};

const DOSAGE_FORMS = ['Tablet', 'Capsule', 'Syrup', 'Injection', 'Inhaler', 'Cream', 'Drops', 'Powder', 'Solution'];
const UNITS = ['Strip', 'Bottle', 'Vial', 'Tube', 'Canister', 'Box', 'Sachet', 'Piece'];

export default function MedicinesPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [medicines, setMedicines] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [stockFilter, setStockFilter] = useState('');
  const [rxFilter, setRxFilter] = useState('');

  // Form Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingMed, setEditingMed] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  // Detail Modal
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailMed, setDetailMed] = useState(null);

  // Delete Confirm
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Quick Category Modal (Admin)
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [medList, catList] = await Promise.all([
        medicineService.list({
          search: debouncedSearch,
          categoryId: categoryFilter,
          stockStatus: stockFilter,
          prescription: rxFilter,
        }),
        categoryService.list(),
      ]);
      setMedicines(medList);
      setCategories(catList);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, categoryFilter, stockFilter, rxFilter, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingMed(null);
    setForm({ ...EMPTY_FORM, category_id: categories[0]?.id || '' });
    setFormOpen(true);
  };

  const openEditModal = (med) => {
    setEditingMed(med);
    setForm({
      name: med.name,
      generic_name: med.generic_name,
      brand: med.brand,
      category_id: med.category_id,
      description: med.description || '',
      dosage_form: med.dosage_form,
      strength: med.strength,
      unit: med.unit,
      min_stock_level: med.min_stock_level,
      requires_prescription: Boolean(med.requires_prescription),
    });
    setFormOpen(true);
  };

  const openDetailModal = async (med) => {
    setDetailOpen(true);
    setDetailLoading(true);
    try {
      const full = await medicineService.getById(med.id);
      setDetailMed(full);
    } catch (err) {
      toast.error(getErrorMessage(err));
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSaveMedicine = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingMed) {
        await medicineService.update(editingMed.id, form);
        toast.success('Medicine updated successfully.');
      } else {
        await medicineService.create(form);
        toast.success('Medicine added to catalog.');
      }
      setFormOpen(false);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await medicineService.remove(deleteTarget.id);
      toast.success(`Deleted ${deleteTarget.name}.`);
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    try {
      await categoryService.create({ name: newCatName, description: newCatDesc });
      toast.success('Category added.');
      setNewCatName('');
      setNewCatDesc('');
      setCatModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Medicine',
      sortable: true,
      render: (row) => (
        <div>
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-900">{row.name}</span>
            {Boolean(row.requires_prescription) && (
              <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase bg-blue-50 text-blue-700 border border-blue-200 rounded">
                Rx
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500">
            {row.generic_name} · {row.strength} · {row.dosage_form}
          </p>
        </div>
      ),
    },
    { key: 'brand', label: 'Brand', sortable: true },
    { key: 'category_name', label: 'Category', sortable: true },
    {
      key: 'sellable_stock',
      label: 'Sellable Stock',
      sortable: true,
      sortValue: (r) => Number(r.sellable_stock),
      render: (row) => (
        <div>
          <span className="font-semibold text-slate-900">
            {formatNumber(row.sellable_stock)} {row.unit}
          </span>
          {Number(row.expired_stock) > 0 && (
            <span className="block text-[11px] text-red-600 font-medium">
              +{formatNumber(row.expired_stock)} expired blocked
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'min_stock_level',
      label: 'Min Level',
      sortable: true,
      render: (row) => `${row.min_stock_level} ${row.unit}`,
    },
    {
      key: 'status',
      label: 'Stock Status',
      render: (row) => {
        const meta = getStockStatusMeta(row.sellable_stock, row.min_stock_level);
        return <StatusBadge label={meta.label} className={meta.className} />;
      },
    },
    {
      key: 'nearest_expiry_date',
      label: 'Next Expiry',
      sortable: true,
      render: (row) => (row.nearest_expiry_date ? formatDate(row.nearest_expiry_date) : '—'),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => openDetailModal(row)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50"
            title="View details & batches"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => openEditModal(row)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-teal-600 hover:bg-teal-50"
            title="Edit medicine"
          >
            <Pencil className="w-4 h-4" />
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setDeleteTarget(row)}
              className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50"
              title="Delete medicine"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Medicines Catalog</h2>
          <p className="text-sm text-slate-500">Manage formulations, reorder thresholds, and batch availability</p>
        </div>
        <div className="flex items-center gap-2.5">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setCatModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
            >
              <Tag className="w-3.5 h-3.5" /> Add Category
            </button>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-xl hover:bg-blue-700 shadow-sm"
          >
            <Plus className="w-4 h-4" /> Add Medicine
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50/50">
          <SearchFilterBar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search by medicine name, generic, brand, or strength..."
          >
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
            >
              <option value="">All Stock Status</option>
              <option value="healthy">In Stock</option>
              <option value="low">Low Stock</option>
              <option value="out">Out of Stock</option>
              <option value="low_or_out">Low or Out</option>
            </select>

            <select
              value={rxFilter}
              onChange={(e) => setRxFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
            >
              <option value="">All Rx Types</option>
              <option value="1">Prescription Required (Rx)</option>
              <option value="0">OTC (No Rx)</option>
            </select>
          </SearchFilterBar>
        </div>

        <DataTable
          columns={columns}
          data={medicines}
          loading={loading}
          emptyTitle="No medicines match your criteria"
          emptyDescription="Add a new medicine or clear your search filters."
        />
      </div>

      {/* Add / Edit Medicine Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingMed ? `Edit Medicine: ${editingMed.name}` : 'Add New Medicine'}
        size="lg"
      >
        <form onSubmit={handleSaveMedicine} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Medicine Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Dolo 650"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Generic Name *</label>
              <input
                type="text"
                required
                value={form.generic_name}
                onChange={(e) => setForm({ ...form, generic_name: e.target.value })}
                placeholder="e.g., Paracetamol"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Brand / Manufacturer *</label>
              <input
                type="text"
                required
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                placeholder="e.g., Micro Labs"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category *</label>
              <select
                required
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
              >
                <option value="">Select category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Dosage Form *</label>
              <select
                required
                value={form.dosage_form}
                onChange={(e) => setForm({ ...form, dosage_form: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
              >
                {DOSAGE_FORMS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Strength *</label>
              <input
                type="text"
                required
                value={form.strength}
                onChange={(e) => setForm({ ...form, strength: e.target.value })}
                placeholder="e.g., 650mg or 100ml"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Unit of Measurement *</label>
              <select
                required
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Minimum Stock Level *</label>
              <input
                type="number"
                min="0"
                required
                value={form.min_stock_level}
                onChange={(e) => setForm({ ...form, min_stock_level: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Therapeutic indication or storage notes..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.requires_prescription}
              onChange={(e) => setForm({ ...form, requires_prescription: e.target.checked })}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>Requires valid medical prescription (Rx)</span>
          </label>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingMed ? 'Save Changes' : 'Create Medicine'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Medicine Details & Batches Modal */}
      <Modal
        isOpen={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={detailMed ? `${detailMed.name} (${detailMed.strength})` : 'Medicine Details'}
        subtitle={detailMed ? `${detailMed.generic_name} · ${detailMed.brand} · ${detailMed.category_name}` : ''}
        size="xl"
      >
        {detailLoading || !detailMed ? (
          <LoadingSpinner />
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-[11px] font-semibold uppercase text-slate-500">Sellable Stock</p>
                <p className="text-lg font-bold text-slate-900 mt-0.5">
                  {detailMed.sellable_stock} {detailMed.unit}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-[11px] font-semibold uppercase text-slate-500">Expired Blocked</p>
                <p className="text-lg font-bold text-red-600 mt-0.5">
                  {detailMed.expired_stock} {detailMed.unit}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-[11px] font-semibold uppercase text-slate-500">Min Threshold</p>
                <p className="text-lg font-bold text-slate-900 mt-0.5">
                  {detailMed.min_stock_level} {detailMed.unit}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-[11px] font-semibold uppercase text-slate-500">Form & Rx</p>
                <p className="text-sm font-semibold text-slate-900 mt-1">
                  {detailMed.dosage_form} · {detailMed.requires_prescription ? 'Rx Required' : 'OTC'}
                </p>
              </div>
            </div>

            {detailMed.description && (
              <p className="text-sm text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200">
                {detailMed.description}
              </p>
            )}

            <div>
              <h4 className="text-sm font-semibold text-slate-900 mb-2">Associated Batches (FEFO Order)</h4>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                    <tr>
                      <th className="px-3 py-2.5">Batch #</th>
                      <th className="px-3 py-2.5">Expiry Date</th>
                      <th className="px-3 py-2.5">Available</th>
                      <th className="px-3 py-2.5">Cost</th>
                      <th className="px-3 py-2.5">Selling</th>
                      <th className="px-3 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detailMed.batches.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-3 py-6 text-center text-slate-500">
                          No batches recorded for this medicine yet.
                        </td>
                      </tr>
                    ) : (
                      detailMed.batches.map((b) => {
                        const badge = getExpiryBadgeMeta(b.expiry_status, b.days_to_expiry);
                        return (
                          <tr key={b.id}>
                            <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">{b.batch_number}</td>
                            <td className="px-3 py-2.5">{formatDate(b.expiry_date)}</td>
                            <td className="px-3 py-2.5 font-semibold">
                              {b.available_quantity} / {b.initial_quantity}
                            </td>
                            <td className="px-3 py-2.5">{formatCurrency(b.purchase_price)}</td>
                            <td className="px-3 py-2.5">{formatCurrency(b.selling_price)}</td>
                            <td className="px-3 py-2.5">
                              <StatusBadge label={badge.label} className={badge.className} dotClass={badge.dotClass} />
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Quick Category Modal */}
      <Modal
        isOpen={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title="Add Medicine Category"
        size="sm"
      >
        <form onSubmit={handleCreateCategory} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Category Name *</label>
            <input
              type="text"
              required
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="e.g., Dermatology"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <input
              type="text"
              value={newCatDesc}
              onChange={(e) => setNewCatDesc(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCatModalOpen(false)}
              className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
            >
              Create
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirm */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Medicine"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? Medicines with existing batches, purchases, or sales history are protected from deletion.`}
        confirmLabel="Delete Medicine"
      />
    </div>
  );
}
