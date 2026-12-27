import React, { useState, useEffect } from 'react';
import { IndianRupee, Download } from 'lucide-react';
import api from '../../services/api';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import { Skeleton } from '../../components/common/Skeleton';
import { downloadCsv } from '../../utils/exportCsv';

const AdminPayments = () => {
  const [data, setData] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get('/analytics/admin'), api.get('/orders/admin/all')])
      .then(([resA, resO]) => {
        if (resA.data?.success) setData(resA.data);
        if (resO.data?.success) setOrders(resO.data.orders || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const formatCur = (val) => `₹${Math.round(Number(val || 0)).toLocaleString('en-IN')}`;
  const metrics = data?.metrics || {};
  const breakdown = data?.vendorEarningsBreakdown || [];

  const handleExportLedger = () => {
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
          <h1>Platform Payments &amp; Commission Ledger</h1>
          <p>Har order aur har vendor ke gross revenue, commission cut aur payout ka hisab.</p>
        </div>

        <Button variant="outline" size="sm" icon={Download} onClick={handleExportLedger}>
          Export Ledger CSV
        </Button>
      </div>

      {loading ? (
        <Skeleton height="280px" borderRadius="18px" />
      ) : (
        <>
          <section className="zadmin-kpi-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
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
                <span>Platform Commission Earned</span>
              </div>
              <strong style={{ color: '#FF8A00' }}>
                {formatCur(metrics.platformCommissionEarned)}
              </strong>
              <small>Admin platform share</small>
            </div>

            <div className="zadmin-kpi-card">
              <div className="zadmin-kpi-top">
                <span className="zvendor-kpi-icon zvendor-kpi-icon--green">
                  <IndianRupee size={18} />
                </span>
                <span>Total Transactions</span>
              </div>
              <strong>{orders.length}</strong>
              <small>Across all payment modes</small>
            </div>
          </section>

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
