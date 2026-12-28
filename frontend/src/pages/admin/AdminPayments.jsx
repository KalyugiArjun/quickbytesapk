import React, { useState, useEffect, useCallback } from 'react';
import { IndianRupee, Download, CheckCircle2, XCircle, Clock, BookOpen } from 'lucide-react';
import api from '../../services/api';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import { Skeleton } from '../../components/common/Skeleton';
import { useToast } from '../../context/ToastContext';
import { downloadCsv } from '../../utils/exportCsv';

const AdminPayments = () => {
  const { showToast } = useToast();
  const [data, setData] = useState(() => api.getCached('/analytics/admin') || null);
  const [orders, setOrders] = useState(() => api.getCached('/orders/admin/all')?.orders || []);
  const [payouts, setPayouts] = useState(() => api.getCached('/admin/payouts')?.payouts || []);
  const [ledger, setLedger] = useState(() => api.getCached('/admin/ledger')?.entries || []);
  const [loading, setLoading] = useState(() => !api.getCached('/analytics/admin'));
  const [updatingKey, setUpdatingKey] = useState('');

  const loadAll = useCallback(async (forceRefresh = false) => {
    const cfg = forceRefresh ? { forceRefresh: true } : undefined;
    try {
      const [resA, resO, resP, resL] = await Promise.all([
        api.get('/analytics/admin', cfg),
        api.get('/orders/admin/all', cfg),
        api.get('/admin/payouts', cfg),
        api.get('/admin/ledger', cfg)
      ]);
      if (resA.data?.success) setData(resA.data);
      if (resO.data?.success) setOrders(resO.data.orders || []);
      if (resP.data?.success) setPayouts(resP.data.payouts || []);
      if (resL.data?.success) setLedger(resL.data.entries || []);
    } catch {
      showToast('Failed to load payments data', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handlePayoutAction = async (payout, nextStatus) => {
    const key = `${payout.restaurantId}:${payout.payoutId}`;
    setUpdatingKey(key);
    try {
      const res = await api.patch(
        `/admin/payouts/${payout.restaurantId}/${payout.payoutId}`,
        { status: nextStatus }
      );
      if (res.data?.success) {
        showToast(res.data.message || `Payout marked ${nextStatus}`, 'success');
        loadAll(true);
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not update payout', 'error');
    } finally {
      setUpdatingKey('');
    }
  };

  const formatCur = (val) => `₹${Math.round(Number(val || 0)).toLocaleString('en-IN')}`;
  const metrics = data?.metrics || {};
  const breakdown = data?.vendorEarningsBreakdown || [];
  const pendingPayoutCount = payouts.filter((p) => p.status === 'Pending' || p.status === 'Processing').length;

  const handleExportLedger = () => {
    if (ledger.length > 0) {
      downloadCsv(
        'thequickbites-financial-ledger.csv',
        ['Date', 'Stall', 'Type', 'Order/Payout', 'Gross', 'Commission', 'Net Amount', 'Note'],
        ledger.map((e) => [
          new Date(e.createdAt).toLocaleString(),
          e.restaurantId?.name || 'Stall',
          e.type,
          e.orderNumber ? `#${e.orderNumber}` : e.payoutId || '',
          e.grossFoodAmount || 0,
          e.platformCommission || 0,
          e.netAmount || 0,
          e.note || ''
        ])
      );
      return;
    }
    downloadCsv(
      'thequickbites-payments-ledger.csv',
      ['Order #', 'Vendor', 'Payment Method', 'Payment Status', 'Order Status', 'Amount'],
      orders.map((o) => [
        o.orderNumber,
        o.restaurantId?.name || 'Stall',
        o.paymentMethod,
        o.paymentStatus,
        o.orderStatus,
        o.totalAmount
      ])
    );
  };

  return (
    <div className="zadmin-wrap">
      <div className="zadmin-page-head">
        <div>
          <h1>Platform Payments, Payouts &amp; Commission Ledger</h1>
          <p>Approve vendor withdrawal requests, inspect immutable ledger entries, and reconcile GMV.</p>
        </div>

        <Button variant="outline" size="sm" icon={Download} onClick={handleExportLedger}>
          Export Ledger CSV
        </Button>
      </div>

      {loading ? (
        <Skeleton height="280px" borderRadius="18px" />
      ) : (
        <>
          <section className="zadmin-kpi-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
            <div className="zadmin-kpi-card">
              <div className="zadmin-kpi-top">
                <span className="zvendor-kpi-icon zvendor-kpi-icon--green">
                  <IndianRupee size={18} />
                </span>
                <span>Total Delivered GMV</span>
              </div>
              <strong>{formatCur(metrics.grossMerchandiseValue)}</strong>
              <small>{metrics.completedOrdersCount || 0} completed orders</small>
            </div>

            <div className="zadmin-kpi-card">
              <div className="zadmin-kpi-top">
                <span className="zvendor-kpi-icon zvendor-kpi-icon--orange">
                  <IndianRupee size={18} />
                </span>
                <span>Platform Commission</span>
              </div>
              <strong style={{ color: '#FF8A00' }}>
                {formatCur(metrics.platformCommissionEarned)}
              </strong>
              <small>Admin platform share</small>
            </div>

            <div className="zadmin-kpi-card">
              <div className="zadmin-kpi-top">
                <span className="zvendor-kpi-icon zvendor-kpi-icon--orange">
                  <Clock size={18} />
                </span>
                <span>Pending Payouts</span>
              </div>
              <strong>{pendingPayoutCount}</strong>
              <small>{payouts.length} total requests</small>
            </div>

            <div className="zadmin-kpi-card">
              <div className="zadmin-kpi-top">
                <span className="zvendor-kpi-icon zvendor-kpi-icon--green">
                  <BookOpen size={18} />
                </span>
                <span>Ledger Entries</span>
              </div>
              <strong>{ledger.length}</strong>
              <small>Immutable MongoDB records</small>
            </div>
          </section>

          {/* Vendor Payout Approval Queue */}
          <section className="zadmin-panel">
            <div className="zadmin-panel-head">
              <div>
                <h2>Vendor Payout Requests ({payouts.length})</h2>
                <p>Mark payouts Processing / Completed after UPI transfer, or Reject to restore vendor balance.</p>
              </div>
            </div>
            <div className="zadmin-table-wrap">
              <table className="zadmin-table">
                <thead>
                  <tr>
                    <th>Payout ID</th>
                    <th>Vendor Stall</th>
                    <th>UPI / Account</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {payouts.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="zadmin-empty-cell">
                        No vendor payout requests yet.
                      </td>
                    </tr>
                  ) : (
                    payouts.map((p) => {
                      const rowKey = `${p.restaurantId}:${p.payoutId}`;
                      const isLocked = p.status === 'Completed' || p.status === 'Rejected' || p.status === 'Settled';
                      return (
                        <tr key={rowKey}>
                          <td>
                            <strong>#{p.payoutId}</strong>
                            <small className="zadmin-muted-sub" style={{ display: 'block' }}>
                              {new Date(p.createdAt).toLocaleDateString()}
                            </small>
                          </td>
                          <td>
                            <strong>{p.restaurantName}</strong>
                            <small className="zadmin-muted-sub" style={{ display: 'block' }}>
                              {p.ownerName}
                            </small>
                          </td>
                          <td>{p.accountLabel}</td>
                          <td><strong>{formatCur(p.amount)}</strong></td>
                          <td>
                            <Badge
                              variant={
                                p.status === 'Completed' || p.status === 'Settled'
                                  ? 'success'
                                  : p.status === 'Rejected'
                                  ? 'danger'
                                  : 'warning'
                              }
                            >
                              {p.status}
                            </Badge>
                          </td>
                          <td>
                            {isLocked ? (
                              <span style={{ fontSize: '12px', color: '#5C625E', fontWeight: 600 }}>Final</span>
                            ) : (
                              <div className="zadmin-action-row">
                                {p.status === 'Pending' && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={updatingKey === rowKey}
                                    onClick={() => handlePayoutAction(p, 'Processing')}
                                  >
                                    Processing
                                  </Button>
                                )}
                                <Button
                                  variant="primary"
                                  size="sm"
                                  icon={CheckCircle2}
                                  disabled={updatingKey === rowKey}
                                  onClick={() => handlePayoutAction(p, 'Completed')}
                                >
                                  Complete
                                </Button>
                                <Button
                                  variant="danger"
                                  size="sm"
                                  icon={XCircle}
                                  disabled={updatingKey === rowKey}
                                  onClick={() => handlePayoutAction(p, 'Rejected')}
                                >
                                  Reject
                                </Button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Vendor Settlement Breakdown */}
          <section className="zadmin-panel">
            <div className="zadmin-panel-head">
              <div>
                <h2>Vendor Settlement Breakdown</h2>
                <p>Gross sales vs commission vs vendor net payable</p>
              </div>
            </div>
            <div className="zadmin-table-wrap">
              <table className="zadmin-table">
                <thead>
                  <tr>
                    <th>Vendor Stall</th>
                    <th>Delivered Orders</th>
                    <th>Gross Revenue</th>
                    <th>Commission %</th>
                    <th>Admin Cut</th>
                    <th>Vendor Net</th>
                  </tr>
                </thead>
                <tbody>
                  {breakdown.map((v) => (
                    <tr key={v._id}>
                      <td><strong>{v.name}</strong></td>
                      <td>{v.deliveredCount}</td>
                      <td><strong>{formatCur(v.grossRevenue)}</strong></td>
                      <td>{v.commissionRate}%</td>
                      <td style={{ color: '#FF8A00', fontWeight: 800 }}>
                        {formatCur(v.commissionEarned)}
                      </td>
                      <td style={{ color: '#16A34A', fontWeight: 800 }}>
                        {formatCur(v.netEarnings)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Immutable Financial Ledger */}
          <section className="zadmin-panel">
            <div className="zadmin-panel-head">
              <div>
                <h2>Immutable Financial Ledger ({ledger.length})</h2>
                <p>Append-only audit trail of delivered order credits, payout debits, and rejection adjustments</p>
              </div>
            </div>
            <div className="zadmin-table-wrap">
              <table className="zadmin-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Vendor</th>
                    <th>Type</th>
                    <th>Ref</th>
                    <th>Gross</th>
                    <th>Fee</th>
                    <th>Net Entry</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="zadmin-empty-cell">
                        No ledger entries recorded yet. Delivered orders and payouts log here automatically.
                      </td>
                    </tr>
                  ) : (
                    ledger.map((entry) => (
                      <tr key={entry._id}>
                        <td>{new Date(entry.createdAt).toLocaleString()}</td>
                        <td><strong>{entry.restaurantId?.name || 'Stall'}</strong></td>
                        <td>
                          <Badge
                            variant={
                              entry.type === 'order_credit'
                                ? 'success'
                                : entry.type === 'payout_debit'
                                ? 'warning'
                                : 'info'
                            }
                          >
                            {entry.type.replace(/_/g, ' ')}
                          </Badge>
                        </td>
                        <td>{entry.orderNumber ? `#${entry.orderNumber}` : entry.payoutId || '-'}</td>
                        <td>{formatCur(entry.grossFoodAmount)}</td>
                        <td>{formatCur(entry.platformCommission)}</td>
                        <td
                          style={{
                            color: entry.netAmount >= 0 ? '#16A34A' : '#DC2626',
                            fontWeight: 800
                          }}
                        >
                          {entry.netAmount >= 0 ? '+' : ''}
                          {formatCur(entry.netAmount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Recent Transactions */}
          <section className="zadmin-panel">
            <div className="zadmin-panel-head">
              <div>
                <h2>Recent Transactions</h2>
              </div>
            </div>
            <div className="zadmin-table-wrap">
              <table className="zadmin-table">
                <thead>
                  <tr>
                    <th>Order #</th>
                    <th>Vendor</th>
                    <th>Method</th>
                    <th>Pay Status</th>
                    <th>Order Status</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.slice(0, 20).map((o) => (
                    <tr key={o._id}>
                      <td><strong>#{o.orderNumber}</strong></td>
                      <td>{o.restaurantId?.name || 'Stall'}</td>
                      <td>{o.paymentMethod}</td>
                      <td>
                        <Badge variant={o.paymentStatus === 'paid' ? 'success' : 'warning'}>
                          {o.paymentStatus}
                        </Badge>
                      </td>
                      <td>
                        <Badge variant={o.orderStatus}>
                          {o.orderStatus.replace(/_/g, ' ')}
                        </Badge>
                      </td>
                      <td><strong>{formatCur(o.totalAmount)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};

export default AdminPayments;
