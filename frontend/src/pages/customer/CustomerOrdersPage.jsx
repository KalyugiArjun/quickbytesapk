import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingBag, ArrowRight, RotateCcw, ChevronLeft, Clock, ReceiptText } from 'lucide-react';
import api from '../../services/api';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import BottomNav from '../../components/common/BottomNav';
import { Skeleton } from '../../components/common/Skeleton';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';

const CustomerOrdersPage = () => {
  const { t } = useLanguage();
  const [orders, setOrders] = useState(() => api.getCached('/orders/my-orders')?.orders || []);
  const [loading, setLoading] = useState(() => !api.getCached('/orders/my-orders'));
  const [filterTab, setFilterTab] = useState('all'); // 'all' | 'active' | 'delivered'
  const { addToCart, setIsCartOpen } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    const fetchMyOrders = async () => {
      try {
        const res = await api.get('/orders/my-orders');
        if (res.data.success) {
          setOrders(res.data.orders || []);
        }
      } catch (err) {
        console.error('Failed to load customer orders:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchMyOrders();
    window.addEventListener('tqb:order-update', fetchMyOrders);
    return () => window.removeEventListener('tqb:order-update', fetchMyOrders);
  }, []);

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
  }, [loading, filterTab, orders.length]);

  const handleReorder = (order) => {
    if (order.items && order.items.length > 0 && order.restaurantId) {
      order.items.forEach((item) => {
        addToCart(
          {
            _id: item.menuItemId || `${order._id}-${item.name}`,
            name: item.name,
            price: item.price,
            image: item.image,
            quantity: item.quantity || 1
          },
          order.restaurantId
        );
      });
      showToast('Items added to cart!', 'success');
      setIsCartOpen(true);
    }
  };

  const activeCount = orders.filter(
    (o) => !['delivered', 'cancelled'].includes(o.orderStatus)
  ).length;
  const deliveredCount = orders.filter((o) => o.orderStatus === 'delivered').length;

  const filteredOrders = orders.filter((o) => {
    if (filterTab === 'active') return !['delivered', 'cancelled'].includes(o.orderStatus);
    if (filterTab === 'delivered') return o.orderStatus === 'delivered';
    return true;
  });

  return (
    <div className="zsubpage zsub-fade-enter">
      <div className="zprof-mobile-bar">
        <button
          type="button"
          className="zprof-back-btn"
          onClick={() => navigate('/')}
          aria-label="Back to home"
        >
          <ChevronLeft size={20} />
        </button>
        <h1 className="zprof-mobile-title">
          {t('yourOrders')}
        </h1>
        <span className="zsubpage-count-pill">{orders.length}</span>
      </div>

      <div className="container zsubpage-container">
        {/* Unified Forest-Green Hero Banner (Matches Cart & Saved) */}
        <div className="zsub-banner zsub-banner--pop">
          <div className="zsub-banner__row">
            <span className="zsub-banner__icon">
              <ReceiptText size={16} />
            </span>
            <div className="zsub-banner__text">
              <strong>{t('liveTrackingPast')}</strong>
              <span>
                {activeCount > 0
                  ? `${activeCount} ${t('active')}`
                  : `${deliveredCount} ${t('delivered')}`}
              </span>
            </div>
            <span className="zsub-banner__badge">{orders.length}</span>
          </div>
        </div>

        {/* Segmented Pill Tabs */}
        <div className="zsubpage-tabs">
          {[
            { id: 'all', label: `${t('all')} (${orders.length})` },
            { id: 'active', label: `${t('active')} (${activeCount})` },
            { id: 'delivered', label: `${t('statusDelivered')} (${deliveredCount})` }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`zsubpage-tab ${filterTab === tab.id ? 'zsubpage-tab--active' : ''}`}
              onClick={() => setFilterTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="zorders-list">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} height="144px" borderRadius="18px" />
            ))}
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="zsub-empty-card home-reveal">
            <div className="zsub-empty-card__icon">
              <ShoppingBag size={28} />
            </div>
            <h3 className="zsub-empty-card__title">
              {t('noOrdersYet')}
            </h3>
            <p className="zsub-empty-card__desc">
              {t('noOrdersSub')}
            </p>
            <Button variant="primary" size="md" onClick={() => navigate('/restaurants')}>
              {t('exploreVendors')}
            </Button>
          </div>
        ) : (
          <div key={filterTab} className="zorders-list home-stagger-grid">
            {filteredOrders.map((order) => (
              <div key={order._id} className="zorder-card">
                <div className="zorder-card__top">
                  <img
                    src={order.restaurantId?.logo || '/vendors/vendor-1.jpg'}
                    alt={order.restaurantId?.name || 'Vendor'}
                    className="zorder-card__logo"
                    onError={(e) => {
                      e.currentTarget.src = '/vendors/vendor-1.jpg';
                    }}
                  />

                  <div className="zorder-card__head">
                    <div className="zorder-card__title-row">
                      <h3 className="zorder-card__vendor">
                        {order.restaurantId?.name || 'Local Street Vendor'}
                      </h3>
                      <Badge variant={order.orderStatus}>
                        {order.orderStatus.replace(/_/g, ' ')}
                      </Badge>
                    </div>
                    <div className="zorder-card__meta">
                      <span>#{order.orderNumber}</span>
                      <span>•</span>
                      <Clock size={11} />
                      <span>{new Date(order.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>

                <div className="zorder-card__items">
                  {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                </div>

                <div className="zorder-card__footer">
                  <div className="zorder-card__total-wrap">
                    <strong className="zorder-card__total">
                      ₹{Math.round(order.totalAmount || 0)}
                    </strong>
                    <span className="zorder-card__pay">
                      {order.paymentMethod} • {order.paymentStatus}
                    </span>
                  </div>

                  <div className="zorder-card__actions">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleReorder(order)}
                      icon={RotateCcw}
                    >
                      {t('reorder')}
                    </Button>
                    <Link to={`/orders/${order._id}`}>
                      <Button variant="primary" size="sm" icon={ArrowRight}>
                        {t('track')}
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <BottomNav />
    </div>
  );
};

export default CustomerOrdersPage;
