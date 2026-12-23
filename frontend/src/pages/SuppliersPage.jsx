import { useState, useEffect, useCallback } from 'react';
import { Plus, Pencil, Trash2, History } from 'lucide-react';
import { supplierService } from '../services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { formatCurrency, formatDateTime, getErrorMessage } from '../utils/formatters';
import SearchFilterBar from '../components/common/SearchFilterBar';
import DataTable from '../components/common/DataTable';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import LoadingSpinner from '../components/common/LoadingSpinner';

const EMPTY_FORM = { name: '', contact_person: '', phone: '', email: '', address: '' };

export default function SuppliersPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyData, setHistoryData] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    try {
      const list = await supplierService.list({ search: debouncedSearch });
      setSuppliers(list);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, toast]);

  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  };

  const openEdit = (sup) => {
    setEditing(sup);
    setForm({
      name: sup.name,
      contact_person: sup.contact_person,
      phone: sup.phone,
      email: sup.email || '',
      address: sup.address || '',
    });
    setFormOpen(true);
  };

  const openHistory = async (sup) => {
    setHistoryOpen(true);
    setHistoryLoading(true);
    try {
      const full = await supplierService.getById(sup.id);
      setHistoryData(full);
    } catch (err) {
      toast.error(getErrorMessage(err));
      setHistoryOpen(false);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await supplierService.update(editing.id, form);
        toast.success('Supplier updated.');
      } else {
        await supplierService.create(form);
        toast.success('Supplier added.');
      }
      setFormOpen(false);
      loadSuppliers();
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
      await supplierService.remove(deleteTarget.id);
      toast.success(`Deleted ${deleteTarget.name}.`);
      setDeleteTarget(null);
      loadSuppliers();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Supplier',
      sortable: true,
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.name}</p>
          <p className="text-xs text-slate-500">{r.address || 'No address'}</p>
        </div>
      ),
    },
    { key: 'contact_person', label: 'Contact Person', sortable: true },
    {
      key: 'phone',
      label: 'Contact Info',
      render: (r) => (
        <div className="text-xs">
          <p className="font-medium text-slate-800">{r.phone}</p>
          <p className="text-slate-500">{r.email || '—'}</p>
        </div>
      ),
    },
    { key: 'total_purchases', label: 'Orders', sortable: true },
    {
      key: 'total_purchase_value',
      label: 'Total Supplied',
      sortable: true,
      sortValue: (r) => Number(r.total_purchase_value),
      render: (r) => <span className="font-semibold text-slate-900">{formatCurrency(r.total_purchase_value)}</span>,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => openHistory(r)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50"
            title="Purchase history"
          >
            <History className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => openEdit(r)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-teal-600 hover:bg-teal-50"
            title="Edit supplier"
          >
            <Pencil className="w-4 h-4" />
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setDeleteTarget(r)}
              className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50"
              title="Delete supplier"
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
          <h2 className="text-xl font-bold text-slate-900">Supplier Management</h2>
          <p className="text-sm text-slate-500">Manage wholesale medicine distributors and view purchase records</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-xl hover:bg-blue-700 shadow-sm"
        >
          <Plus className="w-4 h-4" /> Add Supplier
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50/50">
          <SearchFilterBar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search supplier name, contact person, phone, or email..."
          />
        </div>
        <DataTable columns={columns} data={suppliers} loading={loading} emptyTitle="No suppliers found" />
      </div>

      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Supplier: ${editing.name}` : 'Add New Supplier'}
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Supplier Name *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Person *</label>
              <input
                type="text"
                required
                value={form.contact_person}
                onChange={(e) => setForm({ ...form, contact_person: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number *</label>
              <input
                type="text"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
            <textarea
              rows={2}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Supplier'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title={historyData ? `Purchase History: ${historyData.name}` : 'Supplier Purchase History'}
        size="lg"
      >
        {historyLoading || !historyData ? (
          <LoadingSpinner />
        ) : (
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                <tr>
                  <th className="px-3 py-2.5">PO #</th>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Items</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(historyData.purchases || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                      No purchases recorded from this supplier yet.
                    </td>
                  </tr>
                ) : (
                  historyData.purchases.map((p) => (
                    <tr key={p.id}>
                      <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">{p.purchase_number}</td>
                      <td className="px-3 py-2.5">{formatDateTime(p.purchase_date)}</td>
                      <td className="px-3 py-2.5">{p.item_count} line(s)</td>
                      <td className="px-3 py-2.5">{p.status}</td>
                      <td className="px-3 py-2.5 text-right font-semibold">{formatCurrency(p.total_amount)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Supplier"
        message={`Delete supplier "${deleteTarget?.name}"? Suppliers linked to existing batches or purchase orders cannot be deleted.`}
        confirmLabel="Delete Supplier"
      />
    </div>
  );
}
