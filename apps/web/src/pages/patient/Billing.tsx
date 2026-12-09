import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, CreditCard, Receipt, ShieldCheck } from 'lucide-react';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { toast } from '@/store/toast';

type Invoice = {
  id: string;
  amount: number;
  status: string;
  paid_at: string | null;
  created_at: string;
  appointment?: { slot_start: string; reason?: string } | { slot_start: string; reason?: string }[] | null;
};

export default function PatientBilling() {
  const qc = useQueryClient();
  const [payingId, setPayingId] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Invoice | null>(null);

  const invoicesQ = useQuery({
    queryKey: ['invoices'],
    queryFn: () => api.get<{ invoices: Invoice[] }>('/payments/invoices'),
  });

  const pay = useMutation({
    mutationFn: async (invoiceId: string) => {
      setPayingId(invoiceId);
      const intent = await api.post<{
        mode: string;
        clientSecret: string;
        invoiceId: string;
      }>('/payments/intent', { invoiceId });
      const paymentIntentId = intent.clientSecret.split('_secret')[0];
      return api.post<{ message: string; invoiceId: string }>('/payments/confirm', {
        invoiceId: intent.invoiceId,
        paymentIntentId,
      });
    },
    onSuccess: () => {
      toast.success('Payment settled (Sandbox)', 'Invoice status updated to PAID.');
      qc.invalidateQueries({ queryKey: ['invoices'] });
    },
    onError: (err) => toast.error('Payment failed', err instanceof Error ? err.message : 'Error'),
    onSettled: () => setPayingId(null),
  });

  const invoices = invoicesQ.data?.invoices ?? [];
  const totalPaid = invoices.filter((i) => i.status === 'PAID').reduce((s, i) => s + i.amount, 0);
  const totalUnpaid = invoices.filter((i) => i.status === 'UNPAID').reduce((s, i) => s + i.amount, 0);

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Billing &amp; Invoices</h1>
          <p className="text-sm text-slate-500 mt-1">
            Automated invoices generated on consultation completion ·{' '}
            <span className="font-semibold text-primary-700">Sandbox Test Gateway</span>
          </p>
        </div>
        <span className="badge-teal self-start sm:self-auto">
          <ShieldCheck className="w-3.5 h-3.5" />
          Zero real charges
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card">
          <p className="text-xs font-mono uppercase tracking-wider text-slate-400">Outstanding</p>
          <p className="text-3xl font-bold font-mono text-amber-600 mt-2 tabular-nums">₹{totalUnpaid}</p>
        </div>
        <div className="card">
          <p className="text-xs font-mono uppercase tracking-wider text-slate-400">Total Paid</p>
          <p className="text-3xl font-bold font-mono text-emerald-700 mt-2 tabular-nums">₹{totalPaid}</p>
        </div>
        <div className="card">
          <p className="text-xs font-mono uppercase tracking-wider text-slate-400">Total Invoices</p>
          <p className="text-3xl font-bold font-mono text-slate-900 mt-2 tabular-nums">{invoices.length}</p>
        </div>
      </div>

      {invoicesQ.isLoading ? (
        <div className="card text-slate-400 text-sm">Loading invoices…</div>
      ) : invoices.length === 0 ? (
        <div className="card text-center py-14">
          <CreditCard className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-slate-600 font-medium">No invoices yet.</p>
          <p className="text-xs text-slate-400 mt-1">
            Invoices are created automatically when a doctor marks a consultation completed.
          </p>
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs font-mono uppercase tracking-wider text-slate-400 border-b border-slate-200">
                <th className="py-3 pr-4">Invoice Ref</th>
                <th className="py-3 pr-4">Consultation Date</th>
                <th className="py-3 pr-4">Amount</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 pr-4">Paid At</th>
                <th className="py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.map((inv) => {
                const appt = Array.isArray(inv.appointment) ? inv.appointment[0] : inv.appointment;
                return (
                  <tr key={inv.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 pr-4 font-mono text-xs font-semibold text-slate-700">
                      #{inv.id.slice(0, 8).toUpperCase()}
                    </td>
                    <td className="py-3.5 pr-4 text-slate-600">
                      {appt?.slot_start ? formatDateTime(appt.slot_start) : formatDateTime(inv.created_at)}
                    </td>
                    <td className="py-3.5 pr-4 font-mono font-bold text-slate-900">₹{inv.amount}</td>
                    <td className="py-3.5 pr-4">
                      <span
                        className={
                          inv.status === 'PAID'
                            ? 'badge-green'
                            : inv.status === 'UNPAID'
                              ? 'badge-yellow'
                              : 'badge-gray'
                        }
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-xs text-slate-500">
                      {inv.paid_at ? formatDateTime(inv.paid_at) : '—'}
                    </td>
                    <td className="py-3.5 text-right">
                      {inv.status === 'UNPAID' ? (
                        <button
                          type="button"
                          className="btn-primary text-xs py-1.5 px-3.5"
                          onClick={() => pay.mutate(inv.id)}
                          disabled={payingId === inv.id}
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          {payingId === inv.id ? 'Processing…' : 'Pay (test)'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn-secondary text-xs py-1.5 px-3"
                          onClick={() => setReceipt(inv)}
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          Receipt
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {receipt && (
        <div className="fixed inset-0 z-50 bg-obsidian-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card w-full max-w-md space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-700 font-semibold">
                <CheckCircle2 className="w-5 h-5" />
                Payment Receipt
              </div>
              <button type="button" className="btn-secondary text-xs py-1 px-2.5" onClick={() => setReceipt(null)}>
                Close
              </button>
            </div>
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Reference</span>
                <span className="font-mono font-semibold">#{receipt.id.slice(0, 8).toUpperCase()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Amount Paid</span>
                <span className="font-mono font-bold text-slate-900">₹{receipt.amount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Settled On</span>
                <span className="font-mono text-xs">{formatDateTime(receipt.paid_at)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Gateway</span>
                <span className="badge-green">Sandbox Test Verified</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
