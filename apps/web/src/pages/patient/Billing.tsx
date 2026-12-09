import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

type Invoice = {
  id: string;
  amount: number;
  status: string;
  paid_at: string | null;
  created_at: string;
  appointment?: { slot_start: string } | { slot_start: string }[];
};

export default function PatientBilling() {
  const qc = useQueryClient();

  const invoicesQ = useQuery({
    queryKey: ['invoices'],
    queryFn: () => api.get<{ invoices: Invoice[] }>('/payments/invoices'),
  });

  const pay = useMutation({
    mutationFn: async (invoiceId: string) => {
      const intent = await api.post<{ mode: string; clientSecret: string; paymentIntentId?: string; invoiceId: string }>(
        '/payments/intent',
        { invoiceId },
      );
      // Sandbox mode completes immediately; Stripe test mode would show Elements here.
      const confirmBody = {
        invoiceId: intent.invoiceId,
        paymentIntentId: intent.mode === 'sandbox_test'
          ? intent.clientSecret.split('_secret')[0]
          : intent.clientSecret.split('_secret')[0],
      };
      return api.post<{ message: string }>('/payments/confirm', confirmBody);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoices'] });
    },
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl">Billing</h1>
        <p className="text-sm text-slate-500 mt-1">
          Consultation invoices · payments run in <strong>test mode</strong>.
        </p>
      </div>

      {pay.isError && (
        <p className="text-sm text-red-600" role="alert">
          {pay.error instanceof Error ? pay.error.message : 'Payment failed'}
        </p>
      )}

      {invoicesQ.isLoading ? (
        <p className="text-slate-400 text-sm">Loading invoices…</p>
      ) : (invoicesQ.data?.invoices ?? []).length === 0 ? (
        <div className="card text-center py-10">
          <p className="text-slate-500">No invoices yet. Invoices are created when a consultation is completed.</p>
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-100">
                <th className="py-2">Invoice</th>
                <th className="py-2">Consultation</th>
                <th className="py-2">Amount</th>
                <th className="py-2">Status</th>
                <th className="py-2"></th>
              </tr>
            </thead>
            <tbody>
              {(invoicesQ.data?.invoices ?? []).map((inv) => {
                const appt = Array.isArray(inv.appointment) ? inv.appointment[0] : inv.appointment;
                return (
                  <tr key={inv.id} className="border-b border-slate-50">
                    <td className="py-2 font-mono text-xs">{inv.id.slice(0, 8).toUpperCase()}</td>
                    <td className="py-2">
                      {appt?.slot_start ? new Date(appt.slot_start).toLocaleString() : '—'}
                    </td>
                    <td className="py-2 font-semibold">₹{inv.amount}</td>
                    <td className="py-2">
                      <span className={inv.status === 'PAID' ? 'badge-green' : inv.status === 'UNPAID' ? 'badge-yellow' : 'badge-gray'}>
                        {inv.status}
                      </span>
                    </td>
                    <td className="py-2 text-right">
                      {inv.status === 'UNPAID' && (
                        <button
                          className="btn-primary text-sm"
                          onClick={() => pay.mutate(inv.id)}
                          disabled={pay.isPending}
                        >
                          {pay.isPending ? 'Processing…' : 'Pay (test)'}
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
    </div>
  );
}
