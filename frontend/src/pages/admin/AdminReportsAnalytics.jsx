import React, { useState, useEffect } from 'react';
import { BarChart3, Download } from 'lucide-react';
import api from '../../services/api';
import Button from '../../components/common/Button';
import { Skeleton } from '../../components/common/Skeleton';
import { downloadCsv } from '../../utils/exportCsv';

const AdminReportsAnalytics = () => {
  const [data, setData] = useState(() => api.getCached('/analytics/admin') || null);
  const [loading, setLoading] = useState(() => !api.getCached('/analytics/admin'));

  useEffect(() => {
    api
      .get('/analytics/admin')
      .then((res) => {
        if (res.data?.success) setData(res.data);
      })
      .finally(() => setLoading(false));
  }, []);

  const formatCur = (val) => `₹${Math.round(Number(val || 0)).toLocaleString('en-IN')}`;
  const metrics = data?.metrics || {};
  const breakdown = data?.vendorEarningsBreakdown || [];
  const maxSales = Math.max(1, ...breakdown.map((v) => v.grossRevenue || 0));

  const handleDownloadReport = () => {
    downloadCsv(
      'thequickbites-analytics-report.csv',
      ['Vendor', 'Orders', 'Delivered', 'Gross Revenue', 'Commission Earned', 'Vendor Net'],
      breakdown.map((v) => [
        v.name,
        v.orderCount,
        v.deliveredCount,
        v.grossRevenue,
        v.commissionEarned,
        v.netEarnings
      ])
    );
  };

  return (
    <div className="zadmin-wrap">
      <div className="zadmin-page-head">
        <div>
          <h1>Platform Analytics &amp; Reports</h1>
          <p>Live sales performance across vendors, commissions, and active customer orders.</p>
        </div>

        <Button variant="primary" size="sm" icon={Download} onClick={handleDownloadReport}>
          Download CSV Report
        </Button>
      </div>

      {loading ? (
        <Skeleton height="260px" borderRadius="18px" />
      ) : (
        <>
          <section className="zadmin-kpi-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
            <div className="zadmin-kpi-card">
              <div className="zadmin-kpi-top"><span>Gross Sales (GMV)</span></div>
              <strong>{formatCur(metrics.grossMerchandiseValue)}</strong>
              <small>{metrics.completedOrdersCount || 0} completed orders</small>
            </div>
            <div className="zadmin-kpi-card">
              <div className="zadmin-kpi-top"><span>Platform Commission</span></div>
              <strong style={{ color: '#FF8A00' }}>{formatCur(metrics.platformCommissionEarned)}</strong>
              <small>Net platform profit</small>
            </div>
            <div className="zadmin-kpi-card">
              <div className="zadmin-kpi-top"><span>Vendors Live</span></div>
              <strong>{metrics.approvedVendors || 0} / {metrics.totalVendors || 0}</strong>
              <small>{metrics.openVendors || 0} open right now</small>
            </div>
            <div className="zadmin-kpi-card">
              <div className="zadmin-kpi-top"><span>Customers</span></div>
              <strong>{metrics.totalCustomers || 0}</strong>
              <small>{metrics.totalUsers || 0} total accounts</small>
            </div>
          </section>

          <section className="zadmin-panel">
            <div className="zvendor-head-title">
              <BarChart3 size={18} color="#123524" />
              <h3>Vendor Sales Comparison</h3>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {breakdown.map((v) => {
                const pct = Math.round(((v.grossRevenue || 0) / maxSales) * 100);
                return (
                  <div key={v._id} style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                      <strong>{v.name}</strong>
                      <span>
                        {formatCur(v.grossRevenue)} ({v.deliveredCount} orders)
                      </span>
                    </div>
                    <div style={{ height: '10px', borderRadius: '999px', background: '#FAF8F3', border: '1px solid #EAE6DC', overflow: 'hidden' }}>
                      <div
                        style={{
                          height: '100%',
                          width: `${Math.max(3, pct)}%`,
                          background: 'linear-gradient(90deg, #123524, #FF8A00)',
                          borderRadius: '999px'
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
};

export default AdminReportsAnalytics;
