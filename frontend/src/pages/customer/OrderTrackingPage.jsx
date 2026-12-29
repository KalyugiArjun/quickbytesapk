import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  Phone,
  MapPin,
  Bike,
  Receipt,
  RotateCcw,
  AlertOctagon,
  Store,
  Sparkles,
  MessageCircle
} from 'lucide-react';
import { buildCustomerToVendorWaLink } from '../../utils/whatsappLink';
import api from '../../services/api';
import OrderStatusStepper from '../../components/common/OrderStatusStepper';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import BottomNav from '../../components/common/BottomNav';
import { Skeleton } from '../../components/common/Skeleton';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';

const CANCEL_REASONS = [
  'Ordered by mistake',
  'Changed my mind',
  'Taking too long',
  'Wrong delivery address'
];

const STATUS_HEADLINES = {
  placed: 'Order received — waiting for stall confirmation',
  confirmed: 'Vendor confirmed your order — prep starts now',
  preparing: 'Freshly preparing your hot street food right now',
  ready: 'Your order is packed and ready!',
  out_for_delivery: 'Delivery partner is on the way with your order',
  delivered: 'Delivered! Enjoy your hot street food',
  cancelled: 'This order was cancelled'
};

const OrderTrackingPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const [order, setOrder] = useState(() => api.getCached(`/orders/${id}`)?.order || null);
  const [loading, setLoading] = useState(() => !api.getCached(`/orders/${id}`)?.order);
  const [cancelling, setCancelling] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState(CANCEL_REASONS[0]);

  const fetchOrder = async (forceRefresh = false) => {
    try {
      const res = await api.get(`/orders/${id}`, forceRefresh ? { forceRefresh: true } : undefined);
      if (res.data?.success) {
        setOrder(res.data.order);
      }
    } catch (err) {
      console.error('Failed to load order:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrder();
    const onLiveUpdate = (e) => {
      const updated = e.detail?.order;
      if (updated && updated._id === id) {
        setOrder(updated);
      } else {
        fetchOrder(true);
      }
    };
    window.addEventListener('tqb:order-update', onLiveUpdate);
    const interval = setInterval(() => fetchOrder(true), 25000);
    return () => {
      clearInterval(interval);
      window.removeEventListener('tqb:order-update', onLiveUpdate);
    };
  }, [id]);

  useEffect(() => {
    const nodes = document.querySelectorAll('.zsubpage .home-reveal');
    if (!nodes.length) return;
    if (typeof IntersectionObserver === 'undefined') {
      nodes.forEach((el) => el.classList.add('home-reveal--visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('home-reveal--visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.01, rootMargin: '0px 0px 80px 0px' }
    );

    nodes.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [loading, order?._id]);

  const handleConfirmCancelOrder = async () => {
    setCancelling(true);
    try {
      const res = await api.post(`/orders/${id}/cancel`, {
        reason: cancelReason || 'Customer requested cancellation from tracking page'
      });
      if (res.data?.success) {
        showToast('Order cancelled.', 'info');
        setOrder(res.data.order);
        setIsCancelModalOpen(false);
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not cancel order', 'error');
    } finally {
      setCancelling(false);
    }
  };

  const formatCur = (val) => `₹${Math.round(val || 0)}`;

  if (loading) {
    return (
      <div className="zsubpage">
        <div className="zprof-mobile-bar">
          <button
            type="button"
            className="zprof-back-btn"
            onClick={() => navigate('/orders')}
            aria-label="Back to orders"
          >
            <ChevronLeft size={20} />
          </button>
          <h1 className="zprof-mobile-title">
            Order <span className="zprof-title-accent">Status</span>
          </h1>
          <span className="zsubpage-count-pill">...</span>
        </div>
        <div className="container zsubpage-container">
          <Skeleton height="120px" borderRadius="18px" style={{ marginBottom: '16px' }} />
          <Skeleton height="220px" borderRadius="18px" />
        </div>
        <BottomNav />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="zsubpage">
        <div className="zprof-mobile-bar">
          <button
            type="button"
            className="zprof-back-btn"
            onClick={() => navigate('/orders')}
            aria-label="Back to orders"
          >
            <ChevronLeft size={20} />
          </button>
          <h1 className="zprof-mobile-title">
            Order <span className="zprof-title-accent">Status</span>
          </h1>
          <span className="zsubpage-count-pill">0</span>
        </div>
        <div className="container zsubpage-container">
          <div className="zsub-empty-card">
            <div className="zsub-empty-card__icon">
              <Receipt size={28} />
            </div>
            <h3 className="zsub-empty-card__title">Order not found</h3>
            <p className="zsub-empty-card__desc">
              We could not find details for this order ID. Check your full order history.
            </p>
            <Link to="/orders">
              <Button variant="primary">View My Orders</Button>
            </Link>
          </div>
        </div>
        <BottomNav />
      </div>
    );
  }

  const canCancel = ['placed', 'confirmed'].includes(order.orderStatus);
  const statusHeadline =
    STATUS_HEADLINES[order.orderStatus] || 'Tracking your street-food order';

  return (
    <div className="zsubpage zsub-fade-enter">
      {/* Unified Sticky Top Header */}
      <div className="zprof-mobile-bar">
        <button
          type="button"
          className="zprof-back-btn"
          onClick={() => navigate('/orders')}
          aria-label="Back to orders"
        >
          <ChevronLeft size={20} />
        </button>

        <h1 className="zprof-mobile-title">
          Order <span className="zprof-title-accent">#{order.orderNumber}</span>
        </h1>

        <Badge variant={order.orderStatus}>
          {order.orderStatus.replace('_', ' ')}
        </Badge>
      </div>

      <div className="container zsubpage-container home-stagger-grid">
        {/* Forest-Green Live Status Banner */}
        <div className="zsub-banner zsub-banner--pop">
          <div className="zsub-banner__row">
            <span className="zsub-banner__icon">
              <Sparkles size={16} />
            </span>
            <div className="zsub-banner__text">
              <strong>
                {order.orderStatus === 'ready' &&
                (order.deliveryType === 'pickup' || order.orderNotes?.includes('[SELF PICKUP]'))
                  ? 'Your order is packed & ready for self pickup!'
                  : statusHeadline}
              </strong>
              <span>
                {order.orderStatus === 'cancelled' && order.cancellationReason
                  ? `Reason: ${order.cancellationReason}${order.paymentStatus === 'refunded' ? ' • Wallet refunded' : ''}`
                  : `Placed on ${new Date(order.createdAt).toLocaleString()}`}
              </span>
            </div>
          </div>
        </div>

        {/* Live Stepper Card */}
        <div className="ztrack-card">
          <div className="ztrack-card__top">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#6B7280' }}>
                  Order #{order.orderNumber}
                </span>
                <Badge variant={order.orderStatus}>
                  {order.orderStatus.replace(/_/g, ' ')}
                </Badge>
              </div>
              <h2 className="ztrack-title">{order.restaurantId?.name || 'Local Street Stall'}</h2>
            </div>
            <div className="ztrack-actions">
              {canCancel && (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setIsCancelModalOpen(true)}
                  loading={cancelling}
                  icon={AlertOctagon}
                >
                  Cancel
                </Button>
              )}
              <Link to="/restaurants">
                <Button variant="outline" size="sm" icon={RotateCcw}>
                  Order Again
                </Button>
              </Link>
            </div>
          </div>

          <OrderStatusStepper currentStatus={order.orderStatus} />
        </div>

        <div className="ztrack-grid home-reveal">
          {/* Order Items & Bill Summary */}
          <div className="ztrack-card">
            <div className="ztrack-section-head">
              <Receipt size={17} color="#123524" />
              <h3>Order Summary ({order.items.length} items)</h3>
            </div>

            <div className="ztrack-items-list">
              {order.items.map((item, idx) => (
                <div key={idx} className="ztrack-item-row">
                  <div className="ztrack-item-row__left">
                    <img
                      src={
                        item.image ||
                        'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=200&q=80'
                      }
                      alt={item.name}
                    />
                    <div>
                      <strong>{item.name}</strong>
                      <span>Qty: {item.quantity}</span>
                    </div>
                  </div>
                  <span className="ztrack-item-row__price">
                    {formatCur(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="ztrack-bill">
              <div className="ztrack-bill__row">
                <span>Item Total</span>
                <span>{formatCur(order.subtotal)}</span>
              </div>
              <div className="ztrack-bill__row ztrack-bill__row--green">
                <span>Extra &amp; Hidden Charges</span>
                <span>₹0</span>
              </div>
              {order.tax > 0 && (
                <div className="ztrack-bill__row">
                  <span>GST &amp; Platform Tax (5%)</span>
                  <span>{formatCur(order.tax)}</span>
                </div>
              )}
              {order.discount > 0 && (
                <div className="ztrack-bill__row ztrack-bill__row--green">
                  <span>Coupon Discount ({order.appliedCoupon?.code})</span>
                  <span>-{formatCur(order.discount)}</span>
                </div>
              )}
              <div className="ztrack-bill__total">
                <span>Total ({order.paymentMethod})</span>
                <strong>{formatCur(order.totalAmount)}</strong>
              </div>
            </div>
          </div>

          {/* Vendor & Delivery Info Column */}
          <div className="ztrack-side-col">
            <div className="ztrack-card">
              <div className="ztrack-section-head">
                <Store size={17} color="#123524" />
                <h3>Street Food Vendor</h3>
              </div>
              <div className="ztrack-entity-row">
                <img
                  src={
                    order.restaurantId?.logo ||
                    order.restaurantId?.bannerImage ||
                    'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=200&q=80'
                  }
                  alt={order.restaurantId?.name || 'Vendor'}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <strong>{order.restaurantId?.name || 'TheQuickBites Partner Stall'}</strong>
                  <span>{order.restaurantId?.phone || 'Verified Street Stall'}</span>
                </div>
                {order.restaurantId?.phone && (
                  <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                    <a href={`tel:${order.restaurantId.phone}`} className="ztrack-call-btn">
                      <Phone size={14} /> Call
                    </a>
                    <a
                      href={buildCustomerToVendorWaLink(order)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ztrack-call-btn"
                      style={{
                        background: '#25D366',
                        borderColor: '#25D366',
                        color: '#FFFFFF'
                      }}
                    >
                      <MessageCircle size={14} /> WhatsApp
                    </a>
                  </div>
                )}
              </div>
            </div>

            <div className="ztrack-card">
              <div className="ztrack-section-head">
                <Bike size={17} color="#FF8A00" />
                <h3>Fulfillment &amp; Address</h3>
              </div>

              <div className="ztrack-driver-row">
                <div className="ztrack-driver-left">
                  <span className="ztrack-driver-avatar">
                    <Bike size={20} />
                  </span>
                  <div>
                    <strong>
                      {order.driverInfo?.name ||
                        (order.orderNotes?.includes('[SELF PICKUP]')
                          ? 'Self Pickup from Stall'
                          : 'Direct Stall Fulfillment')}
                    </strong>
                    <span>
                      {order.driverInfo?.vehicleNumber ||
                        `Payment: ${order.paymentMethod} (${order.paymentStatus || 'pending'})`}
                    </span>
                  </div>
                </div>

                {order.driverInfo?.phone && (
                  <a href={`tel:${order.driverInfo.phone}`} className="ztrack-call-btn">
                    <Phone size={14} /> Call
                  </a>
                )}
              </div>

              <div className="ztrack-address-box">
                <MapPin size={15} color="#123524" />
                <div>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: '#6B7280' }}>
                    {order.orderNotes?.includes('[SELF PICKUP]') ? 'Pickup Stall' : 'Delivery Location'}
                  </span>
                  <p>
                    {[
                      order.deliveryAddress?.street,
                      order.deliveryAddress?.city,
                      order.deliveryAddress?.zipCode
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Modal
        isOpen={isCancelModalOpen}
        onClose={() => !cancelling && setIsCancelModalOpen(false)}
        title="Cancel this order?"
        maxWidth="400px"
      >
        <div className="zprof-modal-form">
          <p className="zprof-modal-muted">
            Select a reason to cancel Order #{order?.orderNumber}. Any wallet payment will be
            refunded automatically.
          </p>
          <div className="zcheckout-notes-chips">
            {CANCEL_REASONS.map((r) => (
              <button
                key={r}
                type="button"
                className={`zcheckout-note-chip ${cancelReason === r ? 'zcheckout-note-chip--active' : ''}`}
                onClick={() => setCancelReason(r)}
              >
                {r}
              </button>
            ))}
          </div>
          <div className="qb-replace-modal__actions">
            <Button
              variant="outline"
              size="md"
              fullWidth
              disabled={cancelling}
              onClick={() => setIsCancelModalOpen(false)}
            >
              {t('keep')}
            </Button>
            <Button
              variant="danger"
              size="md"
              fullWidth
              loading={cancelling}
              onClick={handleConfirmCancelOrder}
            >
              {t('cancel')}
            </Button>
          </div>
        </div>
      </Modal>

      <BottomNav />
    </div>
  );
};

export default OrderTrackingPage;
