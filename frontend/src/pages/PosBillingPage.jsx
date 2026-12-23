import { useState, useEffect, useCallback } from 'react';
import { Search, Plus, Trash2, ShoppingCart, UserPlus, CheckCircle2, AlertTriangle } from 'lucide-react';
import { medicineService, customerService, saleService } from '../services';
import { useToast } from '../context/ToastContext';
import { useNotifications } from '../context/NotificationContext';
import { useDebounce } from '../hooks/useDebounce';
import { formatCurrency, formatDate, getErrorMessage } from '../utils/formatters';
import LoadingSpinner from '../components/common/LoadingSpinner';
import Modal from '../components/common/Modal';
import InvoiceModal from '../components/sales/InvoiceModal';

export default function PosBillingPage() {
  const toast = useToast();
  const { refreshUnreadCount } = useNotifications();

  const [medicines, setMedicines] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);

  // Cart items: { medicine, quantity, fefoPreview }
  const [cart, setCart] = useState([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [discountPercent, setDiscountPercent] = useState(0);
  const [taxPercent, setTaxPercent] = useState(5);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Quick Add Customer modal
  const [custModalOpen, setCustModalOpen] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ name: '', phone: '', email: '', address: '' });

  // Completed Invoice Modal
  const [completedInvoice, setCompletedInvoice] = useState(null);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const [medList, custList] = await Promise.all([
        medicineService.list({ search: debouncedSearch }),
        customerService.list(),
      ]);
      setMedicines(medList);
      setCustomers(custList);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, toast]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const fetchFefoPreview = async (medicineId, quantity) => {
    try {
      return await saleService.previewFefo(medicineId, quantity);
    } catch {
      return null;
    }
  };

  const addToCart = async (med) => {
    if (Number(med.sellable_stock) <= 0) {
      toast.error(`${med.name} has no sellable non-expired stock available.`);
      return;
    }

    const existing = cart.find((c) => c.medicine.id === med.id);
    const nextQty = existing ? existing.quantity + 1 : 1;

    if (nextQty > Number(med.sellable_stock)) {
      toast.warning(`Maximum sellable stock for ${med.name} is ${med.sellable_stock} ${med.unit}.`);
      return;
    }

    const preview = await fetchFefoPreview(med.id, nextQty);
    setCart((prev) => {
      if (existing) {
        return prev.map((c) =>
          c.medicine.id === med.id ? { ...c, quantity: nextQty, fefoPreview: preview } : c
        );
      }
      return [...prev, { medicine: med, quantity: nextQty, fefoPreview: preview }];
    });
  };

  const updateCartQty = async (medicineId, rawQty) => {
    const qty = Math.max(1, parseInt(rawQty, 10) || 1);
    const item = cart.find((c) => c.medicine.id === medicineId);
    if (!item) return;

    if (qty > Number(item.medicine.sellable_stock)) {
      toast.warning(
        `Only ${item.medicine.sellable_stock} ${item.medicine.unit} of ${item.medicine.name} available.`
      );
      return;
    }

    const preview = await fetchFefoPreview(medicineId, qty);
    setCart((prev) =>
      prev.map((c) => (c.medicine.id === medicineId ? { ...c, quantity: qty, fefoPreview: preview } : c))
    );
  };

  const removeFromCart = (medicineId) => {
    setCart((prev) => prev.filter((c) => c.medicine.id !== medicineId));
  };

  const getCartLineTotal = (item) => {
    if (item.fefoPreview?.allocations?.length) {
      return item.fefoPreview.allocations.reduce((sum, a) => sum + Number(a.line_total), 0);
    }
    return item.quantity * Number(item.medicine.min_selling_price || 0);
  };

  const subtotal = cart.reduce((sum, item) => sum + getCartLineTotal(item), 0);
  const discountAmount = (subtotal * Number(discountPercent || 0)) / 100;
  const taxableBase = Math.max(0, subtotal - discountAmount);
  const taxAmount = (taxableBase * Number(taxPercent || 0)) / 100;
  const grandTotal = taxableBase + taxAmount;

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (cart.length === 0) {
      toast.warning('Add at least one medicine to the billing cart.');
      return;
    }

    setSubmitting(true);
    try {
      const createdSale = await saleService.create({
        customer_id: selectedCustomerId ? Number(selectedCustomerId) : null,
        discount_percent: Number(discountPercent || 0),
        tax_percent: Number(taxPercent || 0),
        payment_method: paymentMethod,
        notes,
        items: cart.map((c) => ({
          medicine_id: c.medicine.id,
          quantity: c.quantity,
        })),
      });

      toast.success(`Invoice ${createdSale.invoice_number} completed!`);
      setCompletedInvoice(createdSale);
      setCart([]);
      setDiscountPercent(0);
      setNotes('');
      await Promise.all([loadCatalog(), refreshUnreadCount()]);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateCustomer = async (e) => {
    e.preventDefault();
    try {
      const created = await customerService.create(newCustomer);
      toast.success(`Customer ${created.name} added.`);
      setCustomers((prev) => [created, ...prev]);
      setSelectedCustomerId(String(created.id));
      setNewCustomer({ name: '', phone: '', email: '', address: '' });
      setCustModalOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Point of Sale (POS) Billing</h2>
        <p className="text-sm text-slate-500">
          Automatic FEFO (First Expiry, First Out) batch selection · Expired batches are strictly excluded
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Medicine Picker */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 bg-slate-50/60">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search medicine by name, generic name, or brand..."
                className="w-full pl-9 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
          </div>

          {loading ? (
            <LoadingSpinner />
          ) : (
            <div className="divide-y divide-slate-100 max-h-[620px] overflow-y-auto">
              {medicines.length === 0 ? (
                <p className="p-8 text-center text-sm text-slate-500">No medicines found.</p>
              ) : (
                medicines.map((med) => {
                  const outOfStock = Number(med.sellable_stock) <= 0;
                  return (
                    <div
                      key={med.id}
                      className="px-4 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-sm text-slate-900 truncate">{med.name}</p>
                          {Boolean(med.requires_prescription) && (
                            <span className="px-1.5 py-0.5 text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 rounded">
                              Rx
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">
                          {med.generic_name} · {med.strength} · {med.brand}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 mt-1 text-xs">
                          <span className={`font-semibold ${outOfStock ? 'text-red-600' : 'text-teal-700'}`}>
                            Sellable: {med.sellable_stock} {med.unit}
                          </span>
                          {med.nearest_expiry_date && (
                            <span className="text-slate-500">
                              Next Exp: {formatDate(med.nearest_expiry_date)}
                            </span>
                          )}
                          {Number(med.expired_stock) > 0 && (
                            <span className="inline-flex items-center gap-1 text-red-600">
                              <AlertTriangle className="w-3 h-3" /> {med.expired_stock} expired blocked
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <p className="text-sm font-bold text-slate-900">
                            {med.min_selling_price ? formatCurrency(med.min_selling_price) : '—'}
                          </p>
                          <p className="text-[11px] text-slate-500">per {med.unit}</p>
                        </div>
                        <button
                          type="button"
                          disabled={outOfStock}
                          onClick={() => addToCart(med)}
                          className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-blue-600 rounded-xl hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Right: Cart & Billing */}
        <form
          onSubmit={handleCheckout}
          className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <ShoppingCart className="w-5 h-5 text-blue-600" />
              <h3 className="text-base font-semibold text-slate-900">Current Bill ({cart.length})</h3>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-xs font-medium text-red-600 hover:underline"
              >
                Clear Cart
              </button>
            )}
          </div>

          {/* Customer Selector */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700">Customer</label>
              <button
                type="button"
                onClick={() => setCustModalOpen(true)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                <UserPlus className="w-3.5 h-3.5" /> Quick Add
              </button>
            </div>
            <select
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-blue-500"
            >
              <option value="">Walk-in Customer</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.phone})
                </option>
              ))}
            </select>
          </div>

          {/* Cart Items */}
          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {cart.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl">
                <p className="text-sm text-slate-500">Select medicines from the left to build an invoice.</p>
              </div>
            ) : (
              cart.map((item) => {
                const lineTotal = getCartLineTotal(item);
                return (
                  <div key={item.medicine.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{item.medicine.name}</p>
                        <p className="text-[11px] text-slate-500">
                          Max available: {item.medicine.sellable_stock} {item.medicine.unit}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.medicine.id)}
                        className="text-slate-400 hover:text-red-600 p-1"
                        title="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <label className="text-xs text-slate-600">Qty:</label>
                        <input
                          type="number"
                          min="1"
                          max={item.medicine.sellable_stock}
                          value={item.quantity}
                          onChange={(e) => updateCartQty(item.medicine.id, e.target.value)}
                          className="w-20 px-2.5 py-1 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                      <span className="text-sm font-bold text-slate-900">{formatCurrency(lineTotal)}</span>
                    </div>

                    {/* FEFO Allocation Preview */}
                    {item.fefoPreview?.allocations?.length > 0 && (
                      <div className="pt-1.5 border-t border-slate-200/80 space-y-1">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-teal-700">
                          FEFO Batch Allocation:
                        </p>
                        {item.fefoPreview.allocations.map((alloc) => (
                          <div key={alloc.batch_id} className="flex justify-between text-[11px] text-slate-600">
                            <span className="font-mono">
                              {alloc.batch_number} (Exp {formatDate(alloc.expiry_date)})
                            </span>
                            <span>
                              {alloc.allocated_quantity} × {formatCurrency(alloc.unit_price)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Discount, Tax, Payment */}
          <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-200">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Discount (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={discountPercent}
                onChange={(e) => setDiscountPercent(e.target.value)}
                className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tax / GST (%)</label>
              <input
                type="number"
                min="0"
                max="50"
                step="0.5"
                value={taxPercent}
                onChange={(e) => setTaxPercent(e.target.value)}
                className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Payment</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
                <option value="INSURANCE">Insurance</option>
              </select>
            </div>
          </div>

          <div>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional prescription / billing note..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          {/* Totals Summary */}
          <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-1.5 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Discount ({discountPercent || 0}%)</span>
              <span>-{formatCurrency(discountAmount)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Tax ({taxPercent || 0}%)</span>
              <span>+{formatCurrency(taxAmount)}</span>
            </div>
            <div className="flex justify-between text-lg font-bold text-slate-900 border-t border-slate-200 pt-2">
              <span>Payable Total</span>
              <span>{formatCurrency(grandTotal)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || cart.length === 0}
            className="w-full py-3 px-4 inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl shadow-sm transition-colors disabled:bg-slate-300 disabled:cursor-not-allowed"
          >
            <CheckCircle2 className="w-4 h-4" />
            {submitting ? 'Processing Transaction...' : 'Complete Sale & Generate Invoice'}
          </button>
        </form>
      </div>

      {/* Quick Add Customer Modal */}
      <Modal
        isOpen={custModalOpen}
        onClose={() => setCustModalOpen(false)}
        title="Add New Customer"
        size="sm"
      >
        <form onSubmit={handleCreateCustomer} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
            <input
              type="text"
              required
              value={newCustomer.name}
              onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number *</label>
            <input
              type="text"
              required
              value={newCustomer.phone}
              onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
            <input
              type="email"
              value={newCustomer.email}
              onChange={(e) => setNewCustomer({ ...newCustomer, email: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
            <input
              type="text"
              value={newCustomer.address}
              onChange={(e) => setNewCustomer({ ...newCustomer, address: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCustModalOpen(false)}
              className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
            >
              Save Customer
            </button>
          </div>
        </form>
      </Modal>

      <InvoiceModal
        isOpen={Boolean(completedInvoice)}
        onClose={() => setCompletedInvoice(null)}
        invoice={completedInvoice}
      />
    </div>
  );
}
