import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ShoppingBag, Eye, Phone, MapPin } from 'lucide-react';
import api from '../../services/api';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import { Skeleton } from '../../components/common/Skeleton';
import { useToast } from '../../context/ToastContext';
import { useLiveOrders } from '../../context/LiveOrderContext';

const STATUS_TABS = [
  { key: 'all', label: 'All' },
  { key: 'placed', label: 'New' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Ready' },
  { key: 'out_for_delivery', label: 'Dispatched' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'cancelled', label: 'Cancelled' }
];

const VendorOrderManagement = () => {
  const { showToast } = useToast();
  const { handleAcceptAndPrepare, handleRejectOrder } = useLiveOrders() || {};
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState(null);

  const fetchOrders = async () => {
    try {
      const res = await api.get('/orders/vendor/orders');
      if (res.data?.success) {
        setOrders(res.data.orders || []);
      }
    } catch (err) {
      console.error('Failed to load orders:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
    const onLiveUpdate = () => fetchOrders();
    window.addEventListener('tqb:order-update', onLiveUpdate);
    return () => window.removeEventListener('tqb:order-update', onLiveUpdate);
  }, []);

  const handleUpdateStatus = async (orderId, newStatus) => {
    try {
      const res = await api.patch(`/orders/${orderId}/status`, { status: newStatus });
      if (res.data?.success) {
        showToast(`Order marked ${newStatus.replace('_', ' ')}`, 'success');
        fetchOrders();
        if (selectedOrder && selectedOrder._id === orderId) {
          setSelectedOrder(res.data.order);
        }
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update status', 'error');
    }
  };

  const filteredOrders = orders.filter((o) => {
    if (activeTab === 'all') return true;
    return o.orderStatus === activeTab;
  });

  const formatCur = (val) => `₹${Math.round(Number(val || 0))}`;

  return (
    <div className="zsubpage zsub-fade-enter zvendor-page">
      <div className="zprof-mobile-bar">
        <button
          type="button"
          className="zprof-back-btn"
          onClick={() => navigate('/vendor/dashboard')}
          aria-label="Back"
        >
          <ChevronLeft size={20} />
        </button>
        <h1 className="zprof-mobile-title">
          Order <span className="zprof-title-accent">Pipeline</span>
        </h1>
        <span className="zsubpage-count-pill">{orders.length}</span>
      </div>

      <div className="container zsubpage-container home-stagger-grid">
        {/* Status Filter Pills */}
        <div className="zsubpage-tabs">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`zsubpage-tab ${activeTab === tab.key ? 'zsubpage-tab--active' : ''}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} height="110px" borderRadius="18px" />
            ))}
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="zsub-empty-card">
            <div className="zsub-empty-card__icon">
              <ShoppingBag size={28} />
            </div>
            <h3 className="zsub-empty-card__title">No orders in this filter</h3>
            <p className="zsub-empty-card__desc">
              Customer orders matching this stage will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="zvendor-orders-list">
            {filteredOrders.map((order) => (
              <div key={order._id} className="zvendor-section-card zvendor-order-card">
                <div className="zvendor-order-card__top">
                  <div className="zvendor-ticket-top">
                    <strong>#{order.orderNumber}</strong>
                    <Badge variant={order.orderStatus}>{order.orderStatus.replace('_', ' ')}</Badge>
                    <span>
                      {new Date(order.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </span>
                  </div>
                  <strong className="zvendor-order-amt">{formatCur(order.totalAmount)}</strong>
                </div>

                <p className="zvendor-ticket-items">
                  {order.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}
                </p>

                <small className="zvendor-ticket-meta">
                  {order.customerId?.name || 'Customer'} •{' '}
                  {order.customerId?.phone || order.deliveryAddress?.phone} • {order.paymentMethod}
                </small>

                <div className="zvendor-order-actions">
                  {order.orderStatus === 'placed' ? (
                    <div style={{ display: 'flex', gap: '8px', flex: 1 }}>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => handleRejectOrder && handleRejectOrder(order)}
                      >
                        Reject
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleAcceptAndPrepare && handleAcceptAndPrepare(order)}
                      >
                        Accept
                      </Button>
                    </div>
                  ) : (
                    <select
                      value={order.orderStatus}
                      onChange={(e) => handleUpdateStatus(order._id, e.target.value)}
                      className="zvendor-status-select"
                    >
                      <option value="placed">Placed</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="preparing">Preparing</option>
                      <option value="ready">Ready</option>
                      <option value="out_for_delivery">Out for Delivery</option>
                      <option value="delivered">Delivered</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  )}

                  <Button
                    variant="outline"
                    size="sm"
                    icon={Eye}
                    onClick={() => setSelectedOrder(order)}
                  >
                    Details
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Order Details Modal */}
      <Modal
        isOpen={!!selectedOrder}
        onClose={() => setSelectedOrder(null)}
        title={`Order #${selectedOrder?.orderNumber}`}
      >
        {selectedOrder && (
          <div className="zprof-modal-form">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="qb-field__label" style={{ margin: 0 }}>Status</span>
              <Badge variant={selectedOrder.orderStatus}>
                {selectedOrder.orderStatus.replace('_', ' ')}
              </Badge>
            </div>

            <div className="zvendor-modal-box">
              <strong className="zvendor-modal-heading">Items Ordered</strong>
              {selectedOrder.items.map((item, idx) => (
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
                <MapPin size={14} /> Delivery / Pickup Address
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
                <a href={`tel:${selectedOrder.deliveryAddress.phone}`} className="ztrack-call-btn" style={{ alignSelf: 'flex-start', marginTop: '6px' }}>
                  <Phone size={13} /> {selectedOrder.deliveryAddress.phone}
                </a>
              )}
              {selectedOrder.orderNotes && (
                <p style={{ margin: '6px 0 0 0', fontSize: '12px', color: '#B45309', fontWeight: 600 }}>
                  Note: &quot;{selectedOrder.orderNotes}&quot;
                </p>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default VendorOrderManagement;
