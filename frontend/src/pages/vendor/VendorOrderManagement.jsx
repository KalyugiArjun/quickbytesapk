import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ShoppingBag, Eye, Phone, MapPin, MessageCircle } from 'lucide-react';
import { buildVendorToCustomerWaLink } from '../../utils/whatsappLink';
import api from '../../services/api';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import { Skeleton } from '../../components/common/Skeleton';
import { useToast } from '../../context/ToastContext';
import { useLiveOrders } from '../../context/LiveOrderContext';
import { useLanguage } from '../../context/LanguageContext';

const STATUS_TABS = [
  { key: 'all', labelKey: 'all' },
  { key: 'placed', labelKey: 'statusNew' },
  { key: 'confirmed', labelKey: 'statusConfirmed' },
  { key: 'preparing', labelKey: 'statusPreparing' },
  { key: 'ready', labelKey: 'statusReady' },
  { key: 'out_for_delivery', labelKey: 'statusDispatched' },
  { key: 'delivered', labelKey: 'statusDelivered' },
  { key: 'cancelled', labelKey: 'statusCancelled' }
];

const ALLOWED_NEXT_STATUSES = {
  placed: ['confirmed', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['ready', 'out_for_delivery', 'cancelled'],
  ready: ['out_for_delivery', 'delivered'],
  out_for_delivery: ['delivered'],
  delivered: [],
  cancelled: []
};

const STATUS_LABEL_KEYS = {
  placed: 'statusPlaced',
  confirmed: 'statusConfirmed',
  preparing: 'statusPreparing',
  ready: 'statusReady',
  out_for_delivery: 'statusOutForDelivery',
  delivered: 'statusDelivered',
  cancelled: 'statusCancelled'
};

const VendorOrderManagement = () => {
  const { showToast } = useToast();
  const { t } = useLanguage();
  const { handleAcceptAndPrepare, handleRejectOrder } = useLiveOrders() || {};
  const navigate = useNavigate();
  const [orders, setOrders] = useState(() => api.getCached('/orders/vendor/orders')?.orders || []);
  const [loading, setLoading] = useState(() => !api.getCached('/orders/vendor/orders'));
  const [activeTab, setActiveTab] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState(null);

  const fetchOrders = async (forceRefresh = false) => {
    try {
      const res = await api.get('/orders/vendor/orders', forceRefresh ? { forceRefresh: true } : undefined);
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
    const onLiveUpdate = () => fetchOrders(true);
    window.addEventListener('tqb:order-update', onLiveUpdate);
    return () => window.removeEventListener('tqb:order-update', onLiveUpdate);
  }, []);

  const handleUpdateStatus = async (orderId, newStatus) => {
    const prevOrders = orders;
    // Optimistic 0ms UI update
    setOrders((list) =>
      list.map((o) => (o._id === orderId ? { ...o, orderStatus: newStatus } : o))
    );
    if (selectedOrder && selectedOrder._id === orderId) {
      setSelectedOrder((prev) => (prev ? { ...prev, orderStatus: newStatus } : prev));
    }
    try {
      const res = await api.patch(`/orders/${orderId}/status`, { status: newStatus });
      if (res.data?.success) {
        showToast(`Order marked ${newStatus.replace(/_/g, ' ')}`, 'success');
        if (res.data.order) {
          setOrders((list) =>
            list.map((o) => (o._id === orderId ? { ...o, ...res.data.order } : o))
          );
          if (selectedOrder && selectedOrder._id === orderId) {
            setSelectedOrder(res.data.order);
          }
        }
      }
    } catch (err) {
      // Revert optimistic update on failure
      setOrders(prevOrders);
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
          {t('orderPipeline')}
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
              {t(tab.labelKey)}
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
            <h3 className="zsub-empty-card__title">{t('noOrdersFilter')}</h3>
            <p className="zsub-empty-card__desc">
              {t('noOrdersFilterSub')}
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
                        {t('reject')}
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleAcceptAndPrepare && handleAcceptAndPrepare(order)}
                      >
                        {t('accept')}
                      </Button>
                    </div>
                  ) : (ALLOWED_NEXT_STATUSES[order.orderStatus] || []).length === 0 ? (
                    <span
                      style={{
                        flex: 1,
                        fontSize: '12px',
                        fontWeight: 600,
                        color: order.orderStatus === 'delivered' ? '#16A34A' : '#DC2626'
                      }}
                    >
                      {t(STATUS_LABEL_KEYS[order.orderStatus] || 'status')}
                    </span>
                  ) : (
                    <select
                      value={order.orderStatus}
                      onChange={(e) => handleUpdateStatus(order._id, e.target.value)}
                      className="zvendor-status-select"
                    >
                      <option value={order.orderStatus}>
                        {t(STATUS_LABEL_KEYS[order.orderStatus] || 'status')}
                      </option>
                      {(ALLOWED_NEXT_STATUSES[order.orderStatus] || []).map((nextKey) => (
                        <option key={nextKey} value={nextKey}>
                          → {t(STATUS_LABEL_KEYS[nextKey] || nextKey)}
                        </option>
                      ))}
                    </select>
                  )}

                  <Button
                    variant="outline"
                    size="sm"
                    icon={Eye}
                    onClick={() => setSelectedOrder(order)}
                  >
                    {t('details')}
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
              <span className="qb-field__label" style={{ margin: 0 }}>{t('status')}</span>
              <Badge variant={selectedOrder.orderStatus}>
                {selectedOrder.orderStatus.replace('_', ' ')}
              </Badge>
            </div>

            <div className="zvendor-modal-box">
              <strong className="zvendor-modal-heading">{t('itemsOrdered')}</strong>
              {selectedOrder.items.map((item, idx) => (
                <div key={idx} className="ztrack-bill__row">
                  <span>
                    {item.name} × {item.quantity}
                  </span>
                  <strong>{formatCur(item.price * item.quantity)}</strong>
                </div>
              ))}
              <div className="ztrack-bill__total">
                <span>{t('toPay')} ({selectedOrder.paymentMethod})</span>
                <strong>{formatCur(selectedOrder.totalAmount)}</strong>
              </div>
            </div>

            <div className="zvendor-modal-box">
              <strong className="zvendor-modal-heading">
                <MapPin size={14} /> {t('deliveryPickupAddr')}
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
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '6px' }}>
                  <a href={`tel:${selectedOrder.deliveryAddress.phone}`} className="ztrack-call-btn">
                    <Phone size={13} /> {selectedOrder.deliveryAddress.phone}
                  </a>
                  <a
                    href={buildVendorToCustomerWaLink(selectedOrder)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ztrack-call-btn"
                    style={{
                      background: '#25D366',
                      borderColor: '#25D366',
                      color: '#FFFFFF'
                    }}
                  >
                    <MessageCircle size={13} /> WhatsApp
                  </a>
                </div>
              )}
              {selectedOrder.orderNotes && (
                <p style={{ margin: '6px 0 0 0', fontSize: '12px', color: '#B45309', fontWeight: 600 }}>
                  Note: &quot;{selectedOrder.orderNotes}&quot;
                </p>
              )}
              {selectedOrder.orderStatus === 'cancelled' && selectedOrder.cancellationReason && (
                <p style={{ margin: '6px 0 0 0', fontSize: '12px', color: '#DC2626', fontWeight: 600 }}>
                  Cancellation Reason: &quot;{selectedOrder.cancellationReason}&quot;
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
