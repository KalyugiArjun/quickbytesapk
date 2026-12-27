import React, { useState, useEffect } from 'react';
import { Search, Eye, Download, MapPin, Phone } from 'lucide-react';
import api from '../../services/api';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import { Skeleton } from '../../components/common/Skeleton';
import { useToast } from '../../context/ToastContext';
import { downloadCsv } from '../../utils/exportCsv';

const AdminOrderManagement = () => {
  const { showToast } = useToast();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const query = statusFilter !== 'all' ? `?status=${statusFilter}` : '';
      const res = await api.get(`/orders/admin/all${query}`);
      if (res.data?.success) {
        setOrders(res.data.orders || []);
      }
    } catch (err) {
      console.error('Failed to load admin orders:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [statusFilter]);

  const handleUpdateOrderStatus = async (orderId, nextStatus) => {
    try {
      const res = await api.patch(`/orders/${orderId}/status`, { status: nextStatus });
      if (res.data?.success) {
        showToast(`Order marked ${nextStatus.replace(/_/g, ' ')}`, 'success');
        fetchOrders();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Status update blocked', 'error');
    }
  };

  const filteredOrders = orders.filter(
    (o) =>
      o.orderNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.customerId?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.restaurantId?.name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleExportCsv = () => {
    downloadCsv(
      'thequickbites-orders.csv',
      ['Order #', 'Customer', 'Vendor', 'Amount', 'Payment', 'Pay Status', 'Order Status', 'Date'],
      filteredOrders.map((o) => [
        o.orderNumber,
        o.customerId?.name || 'Customer',
        o.restaurantId?.name || 'Stall',
        o.totalAmount,
        o.paymentMethod,
        o.paymentStatus,
        o.orderStatus,
        new Date(o.createdAt).toLocaleString()
      ])
    );
  };

  const formatCur = (val) => `₹${Math.round(Number(val || 0)).toLocaleString('en-IN')}`;

  return (
    <div className="zadmin-wrap">
      <div className="zadmin-page-head">
        <div>
          <h1>All Platform Orders Monitor</h1>
          <p>Har vendor ke orders, payment method, aur live status yahan se manage aur export karein.</p>
        </div>

        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="zvendor-search-wrap" style={{ minWidth: '250px' }}>
            <Search size={16} color="#5C625E" />
            <input
              type="text"
              placeholder="Order #, Customer or Vendor..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="zadmin-select"
          >
            <option value="all">All Statuses</option>
            <option value="placed">Placed</option>
            <option value="confirmed">Confirmed</option>
            <option value="preparing">Preparing</option>
            <option value="out_for_delivery">Out for Delivery</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <Button variant="outline" size="sm" icon={Download} onClick={handleExportCsv}>
            Export CSV
          </Button>
        </div>
      </div>

      {loading ? (
        <Skeleton height="320px" borderRadius="18px" />
      ) : (
        <section className="zadmin-panel">
          <div className="zadmin-table-wrap">
            <table className="zadmin-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Customer</th>
                  <th>Vendor Stall</th>
                  <th>Amount</th>
                  <th>Payment</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="zadmin-empty-cell">
                      No orders match this filter.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => (
                    <tr key={order._id}>
                      <td>
                        <strong>#{order.orderNumber}</strong>
                        <small className="zadmin-muted-sub">
                          {new Date(order.createdAt).toLocaleString()}
                        </small>
                      </td>
                      <td>{order.customerId?.name || 'Customer'}</td>
                      <td>{order.restaurantId?.name || 'Local Stall'}</td>
                      <td>
                        <strong>{formatCur(order.totalAmount)}</strong>
                      </td>
                      <td>
                        <span>{order.paymentMethod}</span>
                        <small className="zadmin-muted-sub">{order.paymentStatus}</small>
                      </td>
                      <td>
                        <Badge variant={order.orderStatus}>
                          {order.orderStatus.replace(/_/g, ' ')}
                        </Badge>
                      </td>
                      <td>
                        <div className="zadmin-action-row">
                          <select
                            value={order.orderStatus}
                            onChange={(e) => handleUpdateOrderStatus(order._id, e.target.value)}
                            className="zadmin-select"
                          >
                            <option value="placed">Placed</option>
                            <option value="confirmed">Confirmed</option>
                            <option value="preparing">Preparing</option>
                            <option value="out_for_delivery">Out for Delivery</option>
                            <option value="delivered">Delivered</option>
                            <option value="cancelled">Cancelled</option>
                          </select>

                          <Button
                            variant="outline"
                            size="sm"
                            icon={Eye}
                            onClick={() => setSelectedOrder(order)}
                          >
                            View
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <Modal
        isOpen={!!selectedOrder}
        onClose={() => setSelectedOrder(null)}
        title={`Order #${selectedOrder?.orderNumber}`}
      >
        {selectedOrder && (
          <div className="zprof-modal-form">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="qb-field__label" style={{ margin: 0 }}>Order Status</span>
              <Badge variant={selectedOrder.orderStatus}>
                {selectedOrder.orderStatus.replace(/_/g, ' ')}
              </Badge>
            </div>

            <div className="zvendor-modal-box">
              <strong className="zvendor-modal-heading">Items</strong>
              {selectedOrder.items?.map((item, idx) => (
                <div key={idx} className="ztrack-bill__row">
                  <span>
                    {item.name} × {item.quantity}
                  </span>
                  <strong>{formatCur(item.price * item.quantity)}</strong>
                </div>
              ))}
              <div className="ztrack-bill__total">
                <span>Total ({selectedOrder.paymentMethod})</span>
                <strong>{formatCur(selectedOrder.totalAmount)}</strong>
              </div>
            </div>

            <div className="zvendor-modal-box">
              <strong className="zvendor-modal-heading">
                <MapPin size={14} /> Delivery Address
              </strong>
              <p className="zprof-addr-line">
                {[
                  selectedOrder.deliveryAddress?.street,
                  selectedOrder.deliveryAddress?.city,
                  selectedOrder.deliveryAddress?.zipCode
                ]
                  .filter(Boolean)
                  .join(', ')}
              </p>
              {selectedOrder.deliveryAddress?.phone && (
                <span className="zcheckout-addr-phone">
                  <Phone size={12} /> {selectedOrder.deliveryAddress.phone}
                </span>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default AdminOrderManagement;
