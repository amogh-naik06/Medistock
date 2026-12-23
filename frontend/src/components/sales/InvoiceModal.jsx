import { Printer } from 'lucide-react';
import Modal from '../common/Modal';
import { formatCurrency, formatDate, formatDateTime } from '../../utils/formatters';

export default function InvoiceModal({ isOpen, onClose, invoice }) {
  if (!invoice) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Invoice ${invoice.invoice_number}`}
      size="lg"
      footer={
        <div className="flex items-center gap-2.5 no-print">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
          >
            <Printer className="w-4 h-4" /> Print Invoice
          </button>
        </div>
      }
    >
      <div id="printable-invoice" className="space-y-5 text-sm text-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">MediStock Pharmacy</h2>
            <p className="text-xs text-slate-500 mt-0.5">Medicine Inventory & Billing Invoice</p>
          </div>
          <div className="sm:text-right">
            <p className="font-mono font-bold text-base text-slate-900">{invoice.invoice_number}</p>
            <p className="text-xs text-slate-500">Date: {formatDateTime(invoice.sale_date)}</p>
            <p className="text-xs text-slate-500">Payment: {invoice.payment_method}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
          <div>
            <p className="font-semibold uppercase text-slate-500">Billed To</p>
            <p className="font-bold text-slate-900 text-sm mt-0.5">{invoice.customer_name}</p>
            {invoice.customer_phone && <p className="text-slate-600">{invoice.customer_phone}</p>}
            {invoice.customer_address && <p className="text-slate-500">{invoice.customer_address}</p>}
          </div>
          <div className="sm:text-right">
            <p className="font-semibold uppercase text-slate-500">Prepared By</p>
            <p className="font-semibold text-slate-900 text-sm mt-0.5">{invoice.billed_by}</p>
            {invoice.notes && <p className="text-slate-500 mt-1">Note: {invoice.notes}</p>}
          </div>
        </div>

        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="px-3 py-2.5">Medicine</th>
                <th className="px-3 py-2.5">Batch (FEFO)</th>
                <th className="px-3 py-2.5">Expiry</th>
                <th className="px-3 py-2.5 text-right">Qty</th>
                <th className="px-3 py-2.5 text-right">Unit Price</th>
                <th className="px-3 py-2.5 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(invoice.items || []).map((item) => (
                <tr key={item.id}>
                  <td className="px-3 py-2.5 font-semibold text-slate-900">
                    {item.medicine_name}
                    <span className="block font-normal text-slate-500">{item.strength}</span>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-slate-700">{item.batch_number}</td>
                  <td className="px-3 py-2.5 text-slate-600">{formatDate(item.expiry_date)}</td>
                  <td className="px-3 py-2.5 text-right font-semibold">
                    {item.quantity} {item.unit}
                  </td>
                  <td className="px-3 py-2.5 text-right">{formatCurrency(item.unit_price)}</td>
                  <td className="px-3 py-2.5 text-right font-semibold text-slate-900">
                    {formatCurrency(item.total_price)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end">
          <div className="w-full sm:w-72 space-y-1.5 text-xs border-t border-slate-200 pt-3">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>{formatCurrency(invoice.subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Discount ({invoice.discount_percent}%)</span>
              <span>-{formatCurrency(invoice.discount_amount)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Tax ({invoice.tax_percent}%)</span>
              <span>+{formatCurrency(invoice.tax_amount)}</span>
            </div>
            <div className="flex justify-between text-base font-bold text-slate-900 border-t border-slate-200 pt-2">
              <span>Grand Total</span>
              <span>{formatCurrency(invoice.total_amount)}</span>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
