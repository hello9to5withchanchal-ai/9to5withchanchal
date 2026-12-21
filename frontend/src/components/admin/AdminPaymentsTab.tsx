import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { apiDownload, apiRequest } from '../../api/client';
import { Payment } from '../../types';

interface PaymentsResponse {
  summary: {
    successful_count: number;
    pending_count: number;
    failed_count: number;
    refunded_count: number;
    total_revenue: number;
    refunded_amount: number;
  };
  session_revenue: { service_name: string; revenue: number }[];
  payments: Payment[];
}

export function AdminPaymentsTab() {
  const [data, setData] = useState<PaymentsResponse | null>(null);
  const [statusFilter, setStatusFilter] = useState('');

  const [busyId, setBusyId] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      await apiDownload('/api/admin/payments/export', '9to5withchanchal-payments.csv');
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Unable to export payments CSV.');
    } finally {
      setExporting(false);
    }
  };

  const loadPayments = async () => {
    const qs = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : '';
    const res = await apiRequest<PaymentsResponse>(`/api/admin/payments${qs}`);
    setData(res);
  };

  useEffect(() => {
    loadPayments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleApprove = async (paymentId: number) => {
    setBusyId(paymentId);
    try {
      await apiRequest(`/api/admin/payments/${paymentId}/approve`, { method: 'POST' });
      await loadPayments();
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (paymentId: number) => {
    const reason = window.prompt('Reason for rejecting (sent to candidate):', 'UPI payment not received in bank statement') || '';
    setBusyId(paymentId);
    try {
      await apiRequest(`/api/admin/payments/${paymentId}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      await loadPayments();
    } finally {
      setBusyId(null);
    }
  };

  const handleRefund = async (paymentId: number) => {
    const reason = window.prompt('Enter refund reason (optional):') || '';
    await apiRequest(`/api/admin/payments/${paymentId}/refund`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
    await loadPayments();
  };

  if (!data) {
    return <div className="py-8 text-center text-sm text-[var(--muted)]">Loading payments...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        <div className="rounded-2xl border border-[var(--border)] bg-white p-4">
          <div className="text-[11px] font-semibold text-[var(--muted)]">Total Revenue</div>
          <div className="mt-1 text-xl font-extrabold text-emerald-700">
            ₹{data.summary.total_revenue.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-white p-4">
          <div className="text-[11px] font-semibold text-[var(--muted)]">Successful</div>
          <div className="mt-1 text-xl font-extrabold text-[var(--purple)]">
            {data.summary.successful_count}
          </div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-white p-4">
          <div className="text-[11px] font-semibold text-[var(--muted)]">Pending</div>
          <div className="mt-1 text-xl font-extrabold text-amber-600">
            {data.summary.pending_count}
          </div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-white p-4">
          <div className="text-[11px] font-semibold text-[var(--muted)]">Failed</div>
          <div className="mt-1 text-xl font-extrabold text-red-600">
            {data.summary.failed_count}
          </div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-white p-4">
          <div className="text-[11px] font-semibold text-[var(--muted)]">Refunds</div>
          <div className="mt-1 text-xl font-extrabold text-[var(--purple)]">
            {data.summary.refunded_count} (₹{data.summary.refunded_amount})
          </div>
        </div>
      </div>

      {/* Session-wise Revenue */}
      {data.session_revenue.length > 0 && (
        <div className="rounded-2xl border border-[var(--border)] bg-white p-5">
          <h3 className="mb-3 text-sm font-bold text-[var(--purple)]">Session-wise Revenue</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {data.session_revenue.map((sr) => (
              <div
                key={sr.service_name}
                className="flex items-center justify-between rounded-xl bg-[var(--cream)] px-4 py-3 text-xs"
              >
                <span className="font-semibold text-[var(--purple)]">{sr.service_name}</span>
                <span className="font-extrabold text-emerald-700">₹{sr.revenue}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Transactions Table */}
      <div className="rounded-2xl border border-[var(--border)] bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-[var(--purple)]">
            Payment Transactions &amp; Approvals
          </h3>
          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-full border border-[var(--border)] bg-[var(--cream)] px-3 py-1.5 text-xs font-bold text-[var(--purple)]"
            >
              <option value="">All Payments</option>
              <option value="Success">Success</option>
              <option value="Pending">Pending</option>
              <option value="Failed">Failed</option>
              <option value="Refunded">Refunded</option>
            </select>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={exporting}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--purple)] px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
            >
              <Download size={13} /> {exporting ? 'Exporting...' : 'Export CSV'}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border)] bg-[var(--cream)] text-[11px] font-bold uppercase text-[var(--purple)]">
              <tr>
                <th className="px-4 py-3">Candidate</th>
                <th className="px-4 py-3">Transaction / Order ID</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {data.payments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[var(--muted)]">
                    No payment transactions recorded yet.
                  </td>
                </tr>
              ) : (
                data.payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3">
                      <div className="font-bold text-[var(--purple)]">
                        {p.candidate?.full_name}
                      </div>
                      <div className="text-[11px] text-[var(--muted)]">{p.candidate?.email}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded bg-[var(--lavender-light)] px-1.5 py-0.5 font-sans text-[10px] font-bold uppercase text-[var(--purple)]">
                          {p.gateway}
                        </span>
                        <span>{p.razorpay_payment_id || '—'}</span>
                      </div>
                      <div className="text-[var(--muted)]">{p.razorpay_order_id}</div>
                    </td>
                    <td className="px-4 py-3 font-bold text-[var(--purple)]">₹{p.amount_inr}</td>
                    <td className="px-4 py-3 text-[var(--muted)]">
                      {new Date(p.paid_at || p.created_at).toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                          p.status === 'Success'
                            ? 'bg-emerald-100 text-emerald-800'
                            : p.status === 'Pending'
                            ? 'bg-amber-100 text-amber-800'
                            : p.status === 'Refunded'
                            ? 'bg-purple-100 text-purple-800'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {p.status === 'Pending' && (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === p.id}
                            onClick={() => handleApprove(p.id)}
                            className="cursor-pointer rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {busyId === p.id ? '...' : 'Approve & Send Email'}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === p.id}
                            onClick={() => handleReject(p.id)}
                            className="cursor-pointer rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                      {p.status === 'Success' && (
                        <button
                          type="button"
                          onClick={() => handleRefund(p.id)}
                          className="cursor-pointer rounded-lg border border-[var(--border)] px-2.5 py-1 text-[11px] font-bold text-[var(--purple)] hover:bg-[var(--cream)]"
                        >
                          Mark Refunded
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
