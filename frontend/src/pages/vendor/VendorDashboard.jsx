import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  IndianRupee,
  ShoppingBag,
  Clock,
  Star,
  UtensilsCrossed,
  TrendingUp,
  Power,
  Sparkles,
  Store,
  Leaf,
  Edit3,
  ChevronRight,
  MapPin,
  LogOut,
  RefreshCw,
  Tag,
  Wallet,
  ClipboardList,
  Plus,
  Trash2
} from 'lucide-react';
import api from '../../services/api';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import RestaurantCard from '../../components/common/RestaurantCard';
import LanguageSwitcher from '../../components/common/LanguageSwitcher';
import { useLanguage } from '../../context/LanguageContext';
import { Skeleton } from '../../components/common/Skeleton';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { useLiveOrders } from '../../context/LiveOrderContext';
import { playSingleVendorAlertBurst } from '../../utils/soundAlerts';

const VendorDashboard = () => {
  const { showToast } = useToast();
  const { t } = useLanguage();
  const { logout } = useAuth();
  const { handleAcceptAndPrepare, handleRejectOrder } = useLiveOrders() || {};
  const navigate = useNavigate();

  const [analytics, setAnalytics] = useState(() => api.getCached('/analytics/vendor'));
  const [restaurant, setRestaurant] = useState(() => api.getCached('/restaurants/vendor/me')?.restaurant || null);
  const [orders, setOrders] = useState(() => api.getCached('/orders/vendor/orders')?.orders || []);
  const [coupons, setCoupons] = useState(() => api.getCached('/coupons/vendor/my')?.coupons || []);
  const [loading, setLoading] = useState(() => !api.getCached('/restaurants/vendor/me'));
  const [refreshing, setRefreshing] = useState(false);
  const [togglingField, setTogglingField] = useState('');

  // Stall Promo Coupon Modal
  const [isCouponModalOpen, setIsCouponModalOpen] = useState(false);
  const [cCode, setCCode] = useState('');
  const [cType, setCType] = useState('flat');
  const [cValue, setCValue] = useState('25');
  const [cMinOrder, setCMinOrder] = useState('99');
  const [savingCoupon, setSavingCoupon] = useState(false);

  const fetchDashboardData = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    const reqCfg = isManual ? { forceRefresh: true } : undefined;
    try {
      const [resAnalytics, resRest, resOrders, resCoupons] = await Promise.all([
        api.get('/analytics/vendor', reqCfg),
        api.get('/restaurants/vendor/me', reqCfg),
        api.get('/orders/vendor/orders', reqCfg),
        api.get('/coupons/vendor/my', reqCfg)
      ]);

      if (resAnalytics.data?.success) setAnalytics(resAnalytics.data);
      if (resRest.data?.success) setRestaurant(resRest.data.restaurant);
      if (resOrders.data?.success) setOrders(resOrders.data.orders || []);
      if (resCoupons.data?.success) setCoupons(resCoupons.data.coupons || []);
    } catch (err) {
      console.error('Failed to load vendor dashboard:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
    const onLiveUpdate = () => fetchDashboardData(false);
    window.addEventListener('tqb:order-update', onLiveUpdate);
    const timer = setInterval(() => fetchDashboardData(false), 30000);
    return () => {
      clearInterval(timer);
      window.removeEventListener('tqb:order-update', onLiveUpdate);
    };
  }, [fetchDashboardData]);

  const handleToggleSetting = async (field, label) => {
    if (!restaurant) return;
    setTogglingField(field);
    try {
      const nextVal = !restaurant[field];
      const res = await api.put('/restaurants/vendor/me', { [field]: nextVal });
      if (res.data?.success) {
        setRestaurant(res.data.restaurant);
        showToast(`${label} ${nextVal ? 'ON' : 'OFF'}`, nextVal ? 'success' : 'info');
      }
    } catch {
      showToast(`Failed to update ${label}`, 'error');
    } finally {
      setTogglingField('');
    }
  };

  const handleQuickStatusUpdate = async (orderId, newStatus) => {
    try {
      const res = await api.patch(`/orders/${orderId}/status`, { status: newStatus });
      if (res.data?.success) {
        showToast(`Order updated to ${newStatus.replace('_', ' ')}`, 'success');
        fetchDashboardData(false);
      }
    } catch {
      showToast('Failed to update status', 'error');
    }
  };

  const handleCreateCoupon = async (e) => {
    e.preventDefault();
    if (!cCode.trim() || !cValue) return;
    setSavingCoupon(true);
    try {
      const res = await api.post('/coupons/vendor', {
        code: cCode.trim().toUpperCase(),
        discountType: cType,
        discountValue: Number(cValue),
        minOrderValue: Number(cMinOrder) || 0
      });
      if (res.data?.success) {
        showToast(res.data.message || 'Stall promo code created!', 'success');
        setCCode('');
        setIsCouponModalOpen(false);
        fetchDashboardData(false);
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not create promo code', 'error');
    } finally {
      setSavingCoupon(false);
    }
  };

  const handleDeleteCoupon = async (id) => {
    try {
      const res = await api.delete(`/coupons/vendor/${id}`);
      if (res.data?.success) {
        setCoupons((prev) => prev.filter((c) => c._id !== id));
        showToast('Promo code deleted', 'info');
      }
    } catch {
      showToast('Could not delete promo code', 'error');
    }
  };

  if (loading) {
    return (
      <div className="zsubpage">
        <div className="zprof-mobile-bar">
          <span className="zvendor-bar-slot" />
          <span className="zprof-mobile-title">
            Vendor <span className="zprof-title-accent">Studio</span>
          </span>
          <span className="zvendor-bar-slot" />
        </div>
        <div className="container zsubpage-container">
          <Skeleton height="130px" borderRadius="18px" />
          <Skeleton height="180px" borderRadius="18px" />
        </div>
      </div>
    );
  }

  const activeOrders = orders.filter((o) => !['delivered', 'cancelled'].includes(o.orderStatus));
  const stats = analytics?.stats || {};
  const formatCur = (val) => `₹${Math.round(Number(val || 0)).toLocaleString('en-IN')}`;
  const dailyRev = analytics?.dailyRevenue || [];
  const maxDayRev = Math.max(1, ...dailyRev.map((d) => d.revenue || 0));

  return (
    <div className="zsubpage zsub-fade-enter zvendor-page">
      {/* Symmetric Mobile Sticky Top Header */}
      <div className="zprof-mobile-bar">
        <button
          type="button"
          className="zprof-back-btn"
          onClick={() => fetchDashboardData(true)}
          aria-label="Refresh dashboard"
        >
          <RefreshCw size={16} className={refreshing ? 'qb-spin' : ''} />
        </button>

        <h1 className="zprof-mobile-title">
          {t('vendorStudio')}
        </h1>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
          <LanguageSwitcher compact />
          <button
            type="button"
            className="zvendor-logout-pill"
            onClick={() => {
              logout();
              navigate('/login');
            }}
            aria-label="Log out"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>

      <div className="container zsubpage-container home-stagger-grid">
        {/* Hero Forest-Green Stall Status Banner */}
        <section className="zsub-banner zsub-banner--pop">
          <div className="zvendor-hero-top">
            <div className="zvendor-hero-id">
              <img
                src={restaurant?.logo || '/vendors/vendor-1.jpg'}
                alt={restaurant?.name}
                className="zvendor-hero-avatar"
                onError={(e) => {
                  e.currentTarget.src = '/vendors/vendor-1.jpg';
                }}
              />
              <div className="zvendor-hero-titles">
                <span className="zvendor-kicker">
                  <Sparkles size={11} /> {t('liveStallControl')}
                </span>
                <h2>{restaurant?.name || 'Your Street Food Stall'}</h2>
                <p>
                  <MapPin size={12} />
                  <span>{restaurant?.address?.street || 'Location not set'}</span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleToggleSetting('isOpen', 'Stall Status')}
              disabled={togglingField === 'isOpen'}
              className={`zvendor-status-toggle ${
                restaurant?.isOpen ? 'zvendor-status-toggle--open' : 'zvendor-status-toggle--closed'
              }`}
            >
              <Power size={14} />
              <span>{restaurant?.isOpen ? t('open') : t('closed')}</span>
            </button>
          </div>

          {/* 1-Tap Quick HomePage Visibility Switches */}
          <div className="zvendor-quick-switches">
            <button
              type="button"
              onClick={() => handleToggleSetting('isPureVeg', 'Pure Veg Tag')}
              disabled={togglingField === 'isPureVeg'}
              className={`zvendor-chip-toggle ${restaurant?.isPureVeg ? 'zvendor-chip-toggle--on' : ''}`}
            >
              <Leaf size={13} />
              <span>{t('veg')}: {restaurant?.isPureVeg ? t('on') : t('off')}</span>
            </button>

            <button
              type="button"
              onClick={() => handleToggleSetting('isFeatured', 'HomePage Spotlight')}
              disabled={togglingField === 'isFeatured'}
              className={`zvendor-chip-toggle ${restaurant?.isFeatured ? 'zvendor-chip-toggle--on' : ''}`}
            >
              <Sparkles size={13} />
              <span>{t('featured')}: {restaurant?.isFeatured ? t('on') : t('off')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playSingleVendorAlertBurst();
                showToast('Order alert ringtone active!', 'success');
              }}
              className="zvendor-chip-toggle zvendor-chip-toggle--on"
            >
              <span>{t('testRing')}</span>
            </button>

            <Link to="/vendor/settings" className="zvendor-edit-banner-btn">
              <Edit3 size={13} />
              <span>{t('editStall')}</span>
            </Link>
          </div>
        </section>

        {/* Quick Tools 2x3 Navigation Grid */}
        <section className="zvendor-tools-grid">
          <Link to="/vendor/orders" className="zvendor-tool-tile">
            <span className="zvendor-tool-icon zvendor-kpi-icon--orange">
              <ClipboardList size={18} />
            </span>
            <strong>{t('orders')}</strong>
            <small>{activeOrders.length} {t('active')}</small>
          </Link>

          <Link to="/vendor/menu" className="zvendor-tool-tile">
            <span className="zvendor-tool-icon zvendor-kpi-icon--green">
              <UtensilsCrossed size={18} />
            </span>
            <strong>{t('menu')}</strong>
            <small>{stats.totalMenuItems ?? 0} {t('dishes')}</small>
          </Link>

          <button
            type="button"
            className="zvendor-tool-tile"
            onClick={() => setIsCouponModalOpen(true)}
          >
            <span className="zvendor-tool-icon zvendor-kpi-icon--orange">
              <Tag size={18} />
            </span>
            <strong>{t('offers')}</strong>
            <small>{coupons.length} {t('codes')}</small>
          </button>

          <Link to="/vendor/earnings" className="zvendor-tool-tile">
            <span className="zvendor-tool-icon zvendor-kpi-icon--green">
              <Wallet size={18} />
            </span>
            <strong>{t('earnings')}</strong>
            <small>{formatCur(stats.availableBalance || 0)}</small>
          </Link>

          <Link to="/vendor/reviews" className="zvendor-tool-tile">
            <span className="zvendor-tool-icon zvendor-kpi-icon--orange">
              <Star size={18} />
            </span>
            <strong>{t('reviews')}</strong>
            <small>{restaurant?.rating || 4.8} ★</small>
          </Link>

          <Link to="/vendor/settings" className="zvendor-tool-tile">
            <span className="zvendor-tool-icon zvendor-kpi-icon--green">
              <Store size={18} />
            </span>
            <strong>{t('stallSetup')}</strong>
            <small>{t('photoAndPrice')}</small>
          </Link>
        </section>

        {/* Live KPI Grid (100% Real MongoDB Stats) */}
        <section className="zvendor-kpi-grid">
          <div className="zvendor-kpi-card">
            <div className="zvendor-kpi-top">
              <span className="zvendor-kpi-icon zvendor-kpi-icon--green">
                <IndianRupee size={17} />
              </span>
              <span className="zvendor-kpi-label">{t('netRevenue')}</span>
            </div>
            <strong className="zvendor-kpi-value">{formatCur(stats.netEarnings ?? stats.totalRevenue ?? 0)}</strong>
            <small>{t('gross')}: {formatCur(stats.totalRevenue || 0)}</small>
          </div>

          <div className="zvendor-kpi-card">
            <div className="zvendor-kpi-top">
              <span className="zvendor-kpi-icon zvendor-kpi-icon--orange">
                <ShoppingBag size={17} />
              </span>
              <span className="zvendor-kpi-label">{t('totalOrders')}</span>
            </div>
            <strong className="zvendor-kpi-value">{stats.totalOrders ?? orders.length}</strong>
            <small>{stats.completedOrdersCount ?? 0} {t('delivered')}</small>
          </div>
        </section>

        {/* Live HomePage Stall Preview */}
        <section className="zvendor-section-card">
          <div className="zvendor-section-head">
            <div>
              <h3>{t('livePreview')}</h3>
              <p>{t('previewSub')}</p>
            </div>
            <Link to="/vendor/settings" className="zvendor-pill-link">
              {t('customize')} <ChevronRight size={14} />
            </Link>
          </div>

          <div className="zvendor-preview-wrap">
            <RestaurantCard restaurant={restaurant} />
          </div>
        </section>

        {/* Active Kitchen Tickets */}
        <section className="zvendor-section-card">
          <div className="zvendor-section-head">
            <div className="zvendor-head-title">
              <Clock size={18} color="#FF8A00" />
              <h3>{t('liveKitchenTickets')} ({activeOrders.length})</h3>
            </div>
            <Link to="/vendor/orders" className="zvendor-pill-link">
              {t('allOrders')} <ChevronRight size={14} />
            </Link>
          </div>

          {activeOrders.length === 0 ? (
            <div className="zvendor-empty-inline">
              {t('noActiveTickets')}
            </div>
          ) : (
            <div className="zvendor-tickets-list">
              {activeOrders.slice(0, 5).map((order) => (
                <div key={order._id} className="zvendor-ticket-row">
                  <div className="zvendor-ticket-info">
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
                    <p className="zvendor-ticket-items">
                      {order.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}
                    </p>
                    <small className="zvendor-ticket-meta">
                      {order.customerId?.name || 'Customer'} • {formatCur(order.totalAmount)} ({order.paymentMethod})
                    </small>
                  </div>

                  <div className="zvendor-ticket-actions">
                    {order.orderStatus === 'placed' && (
                      <div style={{ display: 'flex', gap: '6px' }}>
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
                    )}
                    {order.orderStatus === 'confirmed' && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleQuickStatusUpdate(order._id, 'preparing')}
                      >
                        {t('startPrep')}
                      </Button>
                    )}
                    {order.orderStatus === 'preparing' && (
                      <Button
                        variant="success"
                        size="sm"
                        onClick={() => handleQuickStatusUpdate(order._id, 'out_for_delivery')}
                      >
                        {t('dispatch')}
                      </Button>
                    )}
                    {order.orderStatus === 'out_for_delivery' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleQuickStatusUpdate(order._id, 'delivered')}
                      >
                        {t('statusDelivered')}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Real 7-Day Revenue & Top Selling Dishes */}
        <div className="zvendor-two-col">
          <section className="zvendor-section-card">
            <div className="zvendor-head-title">
              <TrendingUp size={18} color="#123524" />
              <h3>{t('last7DaysSales')}</h3>
            </div>
            <div className="zvendor-bars-row">
              {dailyRev.map((d, i) => {
                const pct = d.revenue > 0 ? Math.max(14, Math.round((d.revenue / maxDayRev) * 100)) : 8;
                return (
                  <div key={i} className="zvendor-bar-col">
                    <span className="zvendor-bar-amt">{d.revenue > 0 ? `₹${d.revenue}` : '₹0'}</span>
                    <div className="zvendor-bar-track">
                      <div className="zvendor-bar-fill" style={{ height: `${pct}%` }} />
                    </div>
                    <span className="zvendor-bar-day">{d.day}</span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="zvendor-section-card">
            <div className="zvendor-head-title">
              <UtensilsCrossed size={18} color="#FF8A00" />
              <h3>{t('topSellingDishes')}</h3>
            </div>
            {!analytics?.popularDishes?.length ? (
              <div className="zvendor-empty-inline">
                {t('noTopDishes')}
              </div>
            ) : (
              <div className="zvendor-top-dishes">
                {analytics.popularDishes.map((dish, idx) => (
                  <div key={idx} className="zvendor-top-dish-row">
                    <div>
                      <strong>{dish.name}</strong>
                      <span>{dish.count} {t('platesSold')}</span>
                    </div>
                    <strong>{formatCur(dish.revenue)}</strong>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Stall Offers & Promo Codes Modal */}
      <Modal
        isOpen={isCouponModalOpen}
        onClose={() => setIsCouponModalOpen(false)}
        title={t('stallPromoCodes')}
      >
        <div className="zprof-modal-form">
          <form onSubmit={handleCreateCoupon} className="zvendor-modal-box">
            <strong className="zvendor-modal-heading">
              <Plus size={14} /> {t('createNewOffer')}
            </strong>

            <div className="qb-field">
              <label className="qb-field__label">{t('couponCode')} *</label>
              <input
                type="text"
                required
                value={cCode}
                onChange={(e) => setCCode(e.target.value.toUpperCase().replace(/\s+/g, ''))}
                placeholder="e.g. MOMO20 or CHAI25"
                className="qb-field__input qb-field__input--plain"
              />
            </div>

            <div className="zpartner-row-2">
              <div className="qb-field">
                <label className="qb-field__label">{t('discountType')}</label>
                <select
                  value={cType}
                  onChange={(e) => setCType(e.target.value)}
                  className="qb-field__input qb-field__input--plain"
                >
                  <option value="flat">{t('flatOff')}</option>
                  <option value="percentage">{t('percentOff')}</option>
                </select>
              </div>
              <div className="qb-field">
                <label className="qb-field__label">
                  {cType === 'flat' ? `${t('amountRupee')} *` : 'Percent (%) *'}
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={cValue}
                  onChange={(e) => setCValue(e.target.value)}
                  className="qb-field__input qb-field__input--plain"
                />
              </div>
            </div>

            <div className="qb-field">
              <label className="qb-field__label">{t('minOrderValue')}</label>
              <input
                type="number"
                min={0}
                value={cMinOrder}
                onChange={(e) => setCMinOrder(e.target.value)}
                className="qb-field__input qb-field__input--plain"
              />
            </div>

            <Button type="submit" variant="primary" fullWidth loading={savingCoupon}>
              {t('publishPromoLive')}
            </Button>
          </form>

          {coupons.length === 0 ? (
            <p className="zprof-modal-muted">{t('noCustomPromos')}</p>
          ) : (
            <div className="zvendor-top-dishes">
              {coupons.map((c) => (
                <div key={c._id} className="zvendor-top-dish-row">
                  <div>
                    <strong>{c.code}</strong>
                    <span>{c.description}</span>
                  </div>
                  <button
                    type="button"
                    className="zvendor-icon-btn zvendor-icon-btn--danger"
                    onClick={() => handleDeleteCoupon(c._id)}
                    aria-label="Delete promo"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};

export default VendorDashboard;
