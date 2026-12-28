import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  IndianRupee,
  Users,
  Store,
  ShoppingBag,
  UtensilsCrossed,
  RefreshCw,
  ArrowUpRight,
  Sliders,
  ShieldCheck
} from 'lucide-react';
import api from '../../services/api';
import Badge from '../../components/common/Badge';
import { Skeleton } from '../../components/common/Skeleton';
import { useToast } from '../../context/ToastContext';

const AdminDashboard = () => {
  const { showToast } = useToast();
  const [data, setData] = useState(() => api.getCached('/analytics/admin') || null);
  const [loading, setLoading] = useState(() => !api.getCached('/analytics/admin'));
  const [refreshing, setRefreshing] = useState(false);
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('ALL');

  const fetchAdminData = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const res = await api.get('/analytics/admin', manual ? { forceRefresh: true } : undefined);
      if (res.data?.success) {
        setData(res.data);
      }
    } catch (err) {
      console.error('Failed to load admin analytics:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchAdminData();
  }, [fetchAdminData]);

  const handleUpdateOrderStatus = async (orderId, newStatus) => {
    try {
      const res = await api.patch(`/orders/${orderId}/status`, { status: newStatus });
      if (res.data?.success) {
        showToast(`Order updated to ${newStatus.replace('_', ' ')}`, 'success');
        fetchAdminData(false);
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not update order status', 'error');
    }
  };

  if (loading) {
    return (
      <div className="zadmin-wrap">
        <Skeleton height="120px" borderRadius="20px" style={{ marginBottom: '20px' }} />
        <div className="zadmin-kpi-grid">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} height="110px" borderRadius="18px" />
          ))}
        </div>
      </div>
    );
  }

  const { metrics = {}, vendorEarningsBreakdown = [], recentOrders = [] } = data || {};
  const formatCur = (val) => `₹${Math.round(Number(val || 0)).toLocaleString('en-IN')}`;

  const filteredOrders = recentOrders.filter((o) => {
    if (selectedStatusFilter === 'ALL') return true;
    return o.orderStatus?.toUpperCase() === selectedStatusFilter;
  });

  return (
    <div className="zadmin-wrap">
      {/* Forest-Green Laptop Command Header */}
      <section className="zadmin-hero">
        <div>
          <span className="zadmin-kicker">
            <ShieldCheck size={13} /> MASTER ADMIN COMMAND CENTER • LAPTOP ONLY
          </span>
          <h1>TheQuickBites Platform Control</h1>
          <p>
            Vendors ki ranking, HomePage foods, users, earnings aur har live order par 100% control.
          </p>
        </div>

        <div className="zadmin-hero-actions">
          <button
            type="button"
            className="zadmin-btn-ghost"
            onClick={() => fetchAdminData(true)}
            disabled={refreshing}
          >
            <RefreshCw size={15} className={refreshing ? 'qb-spin' : ''} />
            <span>{refreshing ? 'Syncing...' : 'Refresh Live'}</span>
          </button>

          <Link to="/admin/restaurants" className="zadmin-btn-orange">
            <Store size={15} />
            <span>Manage Vendors</span>
          </Link>

          <Link to="/admin/food-management" className="zadmin-btn-white">
            <UtensilsCrossed size={15} />
            <span>HomePage Foods</span>
          </Link>

          <Link to="/admin/settings" className="zadmin-btn-white">
            <Sliders size={15} />
            <span>Site Controls</span>
          </Link>
        </div>
      </section>

      {/* 6 Real MongoDB KPIs */}
      <section className="zadmin-kpi-grid">
        <div className="zadmin-kpi-card">
          <div className="zadmin-kpi-top">
            <span className="zvendor-kpi-icon zvendor-kpi-icon--green">
              <Store size={18} />
            </span>
            <span>Listed Vendors</span>
          </div>
          <strong>{metrics.totalVendors ?? 0}</strong>
          <small>
            {metrics.approvedVendors ?? 0} live • {metrics.openVendors ?? 0} open now •{' '}
            {metrics.pendingVendors ?? 0} hidden
          </small>
        </div>

        <div className="zadmin-kpi-card">
          <div className="zadmin-kpi-top">
            <span className="zvendor-kpi-icon zvendor-kpi-icon--orange">
              <Users size={18} />
            </span>
            <span>Registered Users</span>
          </div>
          <strong>{metrics.totalUsers ?? 0}</strong>
          <small>{metrics.totalCustomers ?? 0} customers</small>
        </div>

        <div className="zadmin-kpi-card">
          <div className="zadmin-kpi-top">
            <span className="zvendor-kpi-icon zvendor-kpi-icon--green">
              <IndianRupee size={18} />
            </span>
            <span>Total Sales (GMV)</span>
          </div>
          <strong>{formatCur(metrics.grossMerchandiseValue)}</strong>
          <small>{metrics.completedOrdersCount ?? 0} delivered orders</small>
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
          <small>Your platform earnings</small>
        </div>

        <div className="zadmin-kpi-card">
          <div className="zadmin-kpi-top">
            <span className="zvendor-kpi-icon zvendor-kpi-icon--green">
              <ShoppingBag size={18} />
            </span>
            <span>Total Orders</span>
          </div>
          <strong>{metrics.totalOrders ?? 0}</strong>
          <small>{metrics.activeOrdersCount ?? 0} active right now</small>
        </div>

        <div className="zadmin-kpi-card">
          <div className="zadmin-kpi-top">
            <span className="zvendor-kpi-icon zvendor-kpi-icon--orange">
              <UtensilsCrossed size={18} />
            </span>
            <span>HomePage Dishes</span>
          </div>
          <strong>
            {metrics.homeDishes ?? 0} / {metrics.totalDishes ?? 0}
          </strong>
          <small>Visible on Customer HomePage</small>
        </div>
      </section>

      {/* Vendor-by-Vendor Revenue & Commission Breakdown */}
      <section className="zadmin-panel">
        <div className="zadmin-panel-head">
          <div>
            <h2>Vendor Revenue, Pricing &amp; Commission Breakdown</h2>
            <p>Har vendor ne kitne orders kiye, kitna kamaya aur platform ko kitna commission mila</p>
          </div>
          <Link to="/admin/restaurants" className="zvendor-pill-link">
            Priority &amp; Remove <ArrowUpRight size={14} />
          </Link>
        </div>

        <div className="zadmin-table-wrap">
          <table className="zadmin-table">
            <thead>
              <tr>
                <th>Priority</th>
                <th>Vendor Stall</th>
                <th>Status</th>
                <th>Orders</th>
                <th>Gross Sales</th>
                <th>Commission</th>
                <th>Vendor Net</th>
              </tr>
            </thead>
            <tbody>
              {vendorEarningsBreakdown.length === 0 ? (
                <tr>
                  <td colSpan={7} className="zadmin-empty-cell">
                    No vendors registered yet.
                  </td>
                </tr>
              ) : (
                vendorEarningsBreakdown.map((v) => (
                  <tr key={v._id}>
                    <td>
                      <span className="zadmin-prio-badge">#{v.priorityOrder}</span>
                    </td>
                    <td>
                      <div className="zadmin-vendor-cell">
                        <img
                          src={v.logo || '/vendors/vendor-1.jpg'}
                          alt={v.name}
                          onError={(e) => {
                            e.currentTarget.src = '/vendors/vendor-1.jpg';
                          }}
                        />
                        <strong>{v.name}</strong>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <Badge variant={v.isApproved ? 'success' : 'warning'}>
                          {v.isApproved ? 'Live' : 'Hidden'}
                        </Badge>
                        <Badge variant={v.isOpen ? 'success' : 'danger'}>
                          {v.isOpen ? 'Open' : 'Closed'}
                        </Badge>
                      </div>
                    </td>
                    <td>
                      <strong>{v.deliveredCount}</strong> / {v.orderCount}
                    </td>
                    <td>
                      <strong>{formatCur(v.grossRevenue)}</strong>
                    </td>
                    <td style={{ color: '#FF8A00', fontWeight: 800 }}>
                      {formatCur(v.commissionEarned)} ({v.commissionRate}%)
                    </td>
                    <td style={{ color: '#16A34A', fontWeight: 800 }}>
                      {formatCur(v.netEarnings)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Live Orders Table */}
      <section className="zadmin-panel">
        <div className="zadmin-panel-head">
          <div>
            <h2>Recent Platform Orders</h2>
            <p>Live status monitoring and direct override</p>
          </div>
          <div className="zadmin-filter-pills">
            {['ALL', 'PLACED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'].map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setSelectedStatusFilter(st)}
                  className={`zsubpage-tab ${
                    selectedStatusFilter === st ? 'zsubpage-tab--active' : ''
                  }`}
                >
                  {st.replace(/_/g, ' ')}
                </button>
              )
            )}
          </div>
        </div>

        <div className="zadmin-table-wrap">
          <table className="zadmin-table">
            <thead>
              <tr>
                <th>Order #</th>
                <th>Customer</th>
                <th>Vendor</th>
                <th>Amount</th>
                <th>Payment</th>
                <th>Status</th>
                <th>Override</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="zadmin-empty-cell">
                    No orders match this status.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((o) => (
                  <tr key={o._id}>
                    <td>
                      <strong>#{o.orderNumber}</strong>
                    </td>
                    <td>{o.customerId?.name || 'Customer'}</td>
                    <td>{o.restaurantId?.name || 'Stall'}</td>
                    <td>
                      <strong>{formatCur(o.totalAmount)}</strong>
                    </td>
                    <td>{o.paymentMethod}</td>
                    <td>
                      <Badge variant={o.orderStatus}>{o.orderStatus.replace(/_/g, ' ')}</Badge>
                    </td>
                    <td>
                      <select
                        value={o.orderStatus}
                        disabled={o.orderStatus === 'delivered' || o.orderStatus === 'cancelled'}
                        onChange={(e) => handleUpdateOrderStatus(o._id, e.target.value)}
                        className="zadmin-select"
                      >
                        <option value="placed">Placed</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="preparing">Preparing</option>
                        <option value="ready">Ready</option>
                        <option value="out_for_delivery">Out for Delivery</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

export default AdminDashboard;
