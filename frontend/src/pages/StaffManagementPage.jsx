import { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Pencil,
  KeyRound,
  UserCheck,
  UserX,
  ShieldCheck,
  Activity,
} from 'lucide-react';
import { staffService } from '../services';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { formatDateTime, getErrorMessage } from '../utils/formatters';
import SearchFilterBar from '../components/common/SearchFilterBar';
import DataTable from '../components/common/DataTable';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';

const EMPTY_ADD_FORM = {
  name: '',
  email: '',
  phone: '',
  password: '',
};

const EMPTY_EDIT_FORM = {
  name: '',
  email: '',
  phone: '',
};

export default function StaffManagementPage() {
  const toast = useToast();

  const [tab, setTab] = useState('staff'); // 'staff' | 'logs'
  const [staffList, setStaffList] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState('');

  // Add Staff Modal
  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState(EMPTY_ADD_FORM);
  const [submitting, setSubmitting] = useState(false);

  // Edit Staff Modal
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_EDIT_FORM);

  // Reset Password Modal
  const [resetTarget, setResetTarget] = useState(null);
  const [newTempPassword, setNewTempPassword] = useState('');
  const [confirmTempPassword, setConfirmTempPassword] = useState('');

  // Status Toggle Confirm Dialog
  const [statusTarget, setStatusTarget] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [staffRows, logRows] = await Promise.all([
        staffService.list({ search: debouncedSearch, status: statusFilter }),
        staffService.getActivityLogs({ limit: 80 }),
      ]);
      setStaffList(staffRows);
      setLogs(logRows);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddStaff = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await staffService.create({
        name: addForm.name.trim(),
        email: addForm.email.trim(),
        phone: addForm.phone.trim() || null,
        password: addForm.password,
      });
      toast.success('Staff account created successfully.');
      setAddOpen(false);
      setAddForm(EMPTY_ADD_FORM);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (staff) => {
    setEditTarget(staff);
    setEditForm({
      name: staff.name,
      email: staff.email,
      phone: staff.phone || '',
    });
  };

  const handleEditStaff = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    setSubmitting(true);
    try {
      await staffService.update(editTarget.id, {
        name: editForm.name.trim(),
        email: editForm.email.trim(),
        phone: editForm.phone.trim() || null,
      });
      toast.success('Staff information updated.');
      setEditTarget(null);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const openResetModal = (staff) => {
    setResetTarget(staff);
    setNewTempPassword('');
    setConfirmTempPassword('');
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetTarget) return;
    if (newTempPassword !== confirmTempPassword) {
      toast.error('Temporary passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await staffService.resetPassword(resetTarget.id, newTempPassword);
      toast.success(`Password reset for ${resetTarget.name}.`);
      setResetTarget(null);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmStatusChange = async () => {
    if (!statusTarget) return;
    const nextStatus = statusTarget.status === 'active' ? 'inactive' : 'active';
    setSubmitting(true);
    try {
      await staffService.updateStatus(statusTarget.id, nextStatus);
      toast.success(
        `${statusTarget.name} has been ${nextStatus === 'active' ? 'activated' : 'deactivated'}.`
      );
      setStatusTarget(null);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const staffColumns = [
    {
      key: 'name',
      label: 'Staff Member',
      sortable: true,
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.name}</p>
          <p className="text-xs text-slate-500">{r.email}</p>
        </div>
      ),
    },
    {
      key: 'role',
      label: 'Role',
      render: (r) => (
        <span className="px-2.5 py-0.5 text-xs font-semibold uppercase rounded-full bg-teal-50 text-teal-700 border border-teal-200">
          {r.role}
        </span>
      ),
    },
    { key: 'phone', label: 'Phone', render: (r) => r.phone || '—' },
    {
      key: 'status',
      label: 'Account Status',
      sortable: true,
      render: (r) => {
        const isActive = r.status === 'active' && Boolean(r.is_active);
        return (
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-semibold rounded-full border ${
              isActive
                ? 'bg-teal-50 text-teal-700 border-teal-200'
                : 'bg-red-50 text-red-700 border-red-200'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-teal-600' : 'bg-red-600'}`}
            />
            {isActive ? 'Active' : 'Inactive'}
          </span>
        );
      },
    },
    {
      key: 'last_login',
      label: 'Last Login',
      render: (r) => (r.last_login ? formatDateTime(r.last_login) : 'Never'),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => {
        const isActive = r.status === 'active' && Boolean(r.is_active);
        return (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => openEditModal(r)}
              className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50"
              title="Edit staff info"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => openResetModal(r)}
              className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50"
              title="Reset password"
            >
              <KeyRound className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setStatusTarget(r)}
              className={`p-1.5 rounded-lg ${
                isActive
                  ? 'text-slate-500 hover:text-red-600 hover:bg-red-50'
                  : 'text-slate-500 hover:text-teal-600 hover:bg-teal-50'
              }`}
              title={isActive ? 'Deactivate staff account' : 'Activate staff account'}
            >
              {isActive ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
            </button>
          </div>
        );
      },
    },
  ];

  const logColumns = [
    {
      key: 'created_at',
      label: 'Timestamp',
      render: (r) => <span className="text-xs text-slate-600">{formatDateTime(r.created_at)}</span>,
    },
    {
      key: 'user_name',
      label: 'User',
      render: (r) => (
        <div>
          <span className="font-medium text-slate-900">{r.user_name || 'System'}</span>
          {r.user_role && (
            <span className="ml-2 px-1.5 py-0.5 text-[10px] uppercase font-semibold rounded bg-slate-100 text-slate-600">
              {r.user_role}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'action',
      label: 'Action',
      render: (r) => <span className="font-mono text-xs font-semibold text-blue-700">{r.action}</span>,
    },
    {
      key: 'entity_type',
      label: 'Target',
      render: (r) => (r.entity_type ? `${r.entity_type} #${r.entity_id || ''}` : '—'),
    },
    {
      key: 'details',
      label: 'Details',
      render: (r) => <span className="text-xs text-slate-500 break-all">{r.details || '—'}</span>,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Staff Management</h2>
          <p className="text-sm text-slate-500">
            Create and manage pharmacy staff accounts, status, password resets, and audit logs
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setTab(tab === 'staff' ? 'logs' : 'staff')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
          >
            {tab === 'staff' ? <Activity className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
            {tab === 'staff' ? 'View Activity Logs' : 'View Staff List'}
          </button>
          {tab === 'staff' && (
            <button
              type="button"
              onClick={() => {
                setAddForm(EMPTY_ADD_FORM);
                setAddOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-xl hover:bg-blue-700 shadow-sm"
            >
              <Plus className="w-4 h-4" /> Add Staff
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {tab === 'staff' ? (
          <>
            <div className="p-4 border-b border-slate-200 bg-slate-50/50">
              <SearchFilterBar
                searchValue={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search staff by name, email, or phone..."
              >
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  <option value="">All Statuses</option>
                  <option value="active">Active Only</option>
                  <option value="inactive">Inactive Only</option>
                </select>
              </SearchFilterBar>
            </div>
            <DataTable
              columns={staffColumns}
              data={staffList}
              loading={loading}
              emptyTitle="No staff accounts registered yet"
              emptyDescription="Click 'Add Staff' to create an account for your pharmacy team."
            />
          </>
        ) : (
          <DataTable columns={logColumns} data={logs} loading={loading} emptyTitle="No activity logs yet" />
        )}
      </div>

      {/* Add Staff Modal */}
      <Modal
        isOpen={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Staff Account"
        subtitle="Role is automatically assigned as Staff on the server"
        size="md"
      >
        <form onSubmit={handleAddStaff} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
            <input
              type="text"
              required
              minLength={2}
              value={addForm.name}
              onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
              placeholder="e.g., Priya Nair"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address *</label>
            <input
              type="email"
              required
              value={addForm.email}
              onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
              placeholder="staff@pharmacy.com"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
            <input
              type="text"
              value={addForm.phone}
              onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })}
              placeholder="+91-9876543210"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Temporary Password * (min 6 characters)
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={addForm.password}
              onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
              placeholder="Set initial temporary password"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? 'Creating...' : 'Create Staff Account'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Staff Modal */}
      <Modal
        isOpen={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={`Edit Staff: ${editTarget?.name || ''}`}
        subtitle="Update staff contact details (role remains Staff)"
        size="md"
      >
        <form onSubmit={handleEditStaff} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
            <input
              type="text"
              required
              minLength={2}
              value={editForm.name}
              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address *</label>
            <input
              type="email"
              required
              value={editForm.email}
              onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
            <input
              type="text"
              value={editForm.phone}
              onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setEditTarget(null)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Reset Staff Password Modal */}
      <Modal
        isOpen={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={`Reset Password: ${resetTarget?.name || ''}`}
        subtitle={resetTarget?.email}
        size="sm"
      >
        <form onSubmit={handleResetPassword} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              New Temporary Password * (min 6 characters)
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={newTempPassword}
              onChange={(e) => setNewTempPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm Password *</label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmTempPassword}
              onChange={(e) => setConfirmTempPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setResetTarget(null)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? 'Resetting...' : 'Reset Password'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Activate / Deactivate Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={handleConfirmStatusChange}
        loading={submitting}
        variant={statusTarget?.status === 'active' ? 'danger' : 'primary'}
        title={statusTarget?.status === 'active' ? 'Deactivate Staff Account' : 'Activate Staff Account'}
        message={
          statusTarget?.status === 'active'
            ? `Deactivate "${statusTarget?.name}"? They will immediately be blocked from signing in.`
            : `Reactivate "${statusTarget?.name}" so they can sign in again?`
        }
        confirmLabel={statusTarget?.status === 'active' ? 'Deactivate' : 'Activate'}
      />
    </div>
  );
}
