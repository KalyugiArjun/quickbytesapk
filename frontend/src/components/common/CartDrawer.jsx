import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  Trash2,
  Plus,
  Minus,
  ShoppingBag,
  Sparkles,
  Tag,
  X,
  ArrowRight
} from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useLanguage } from '../../context/LanguageContext';
import api from '../../services/api';
import Button from './Button';

const CartDrawer = () => {
  const { t } = useLanguage();
  const {
    items,
    restaurant,
    vendorGroups = [],
    itemCount,
    subtotal,
    deliveryFee,
    tax,
    discount,
    coupon,
    total,
    isCartOpen,
    setIsCartOpen,
    updateQuantity,
    removeFromCart,
    clearCart,
    applyCoupon,
    removeCoupon
  } = useCart();

  const navigate = useNavigate();
  const [couponInput, setCouponInput] = useState('');
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [availableCoupons, setAvailableCoupons] = useState([]);

  useEffect(() => {
    if (!isCartOpen || availableCoupons.length > 0) return;
    api
      .get('/coupons')
      .then((res) => {
        if (res.data?.success) {
          setAvailableCoupons((res.data.coupons || []).slice(0, 3));
        }
      })
      .catch(() => {});
  }, [isCartOpen, availableCoupons.length]);

  if (!isCartOpen) return null;

  const handleProceedToCheckout = () => {
    setIsCartOpen(false);
    navigate('/checkout');
  };

  const handleApplyCouponSubmit = async (e) => {
    e?.preventDefault();
    const code = couponInput.trim();
    if (!code) return;
    setApplyingCoupon(true);
    try {
      const res = await applyCoupon(code);
      if (res?.success) {
        setCouponInput('');
      }
    } finally {
      setApplyingCoupon(false);
    }
  };

  const handleQuickApplyCoupon = async (code) => {
    setApplyingCoupon(true);
    try {
      await applyCoupon(code);
    } finally {
      setApplyingCoupon(false);
    }
  };

  const formatCur = (val) => `₹${Math.round(val || 0)}`;
  const savingsTarget = 199;
  const remainingForOffer = Math.max(0, Math.round(savingsTarget - subtotal));
  const progressPct = Math.min(100, Math.round((subtotal / savingsTarget) * 100));

  return (
    <div className="qb-drawer-overlay" onClick={() => setIsCartOpen(false)}>
      <div className="qb-drawer zcart-drawer zsub-fade-enter" onClick={(e) => e.stopPropagation()}>
        {/* Unified Sticky Header */}
        <div className="zprof-mobile-bar zcart-topbar">
          <button
            type="button"
            className="zprof-back-btn zcart-close"
            data-close-overlay="true"
            onClick={() => setIsCartOpen(false)}
            aria-label="Close cart"
          >
            <ChevronLeft size={20} />
          </button>

          <h1 className="zprof-mobile-title">
            {t('yourCart')}
          </h1>

          {items.length > 0 ? (
            <button type="button" className="zcart-clear-btn" onClick={clearCart}>
              {t('clear')}
            </button>
          ) : (
            <span className="zsubpage-count-pill">{itemCount}</span>
          )}
        </div>

        {/* Cart Body */}
        <div className="qb-drawer__list zcart-list">
          {/* Unified Forest-Green Hero Summary Strip */}
          <div className="zsub-banner zsub-banner--pop">
            <div className="zsub-banner__row">
              <span className="zsub-banner__icon">
                <Sparkles size={16} />
              </span>
              <div className="zsub-banner__text">
                <strong>
                  {items.length > 0
                    ? vendorGroups.length > 1
                      ? `${vendorGroups.length} Stalls in Cart`
                      : restaurant?.name || vendorGroups[0]?.restaurantName || 'Local Street Vendor'
                    : 'Fresh Street Food Cart'}
                </strong>
                <span>
                  {items.length > 0
                    ? coupon
                      ? `Promo ${coupon.code} applied — saving ${formatCur(discount)}!`
                      : deliveryFee === 0
                      ? 'Zero delivery fee on this stall • Apply promo below'
                      : remainingForOffer > 0
                      ? `Add ${formatCur(remainingForOffer)} more for combo deals • Pickup ₹0`
                      : `Delivery ${formatCur(deliveryFee)} • Or choose ₹0 Store Pickup at Checkout`
                    : 'Add hot Maggi, Momos, Fulki & Samosas from nearby stalls'}
                </span>
              </div>
              <span className="zsub-banner__badge">{itemCount}</span>
            </div>

            {items.length > 0 && (
              <div className="zcart-progress-track">
                <div className="zcart-progress-fill" style={{ width: `${progressPct}%` }} />
              </div>
            )}
          </div>

          {items.length === 0 ? (
            <div className="zsub-empty-card">
              <div className="zsub-empty-card__icon">
                <ShoppingBag size={28} />
              </div>
              <h3 className="zsub-empty-card__title">{t('cartEmpty')}</h3>
              <p className="zsub-empty-card__desc">
                {t('cartEmptySub')}
              </p>
              <Button
                variant="primary"
                size="md"
                onClick={() => {
                  setIsCartOpen(false);
                  navigate('/restaurants');
                }}
              >
                {t('exploreVendors')}
              </Button>
            </div>
          ) : (
            <>
              <div className="zcart-items-stack home-stagger-grid">
                {items.map((item) => (
                  <div key={item._id} className="zcart-item-card">
                    <div className="zcart-item-card__thumb">
                      <img
                        src={item.image}
                        alt={item.name}
                        onError={(e) => {
                          e.currentTarget.src =
                            'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=400&q=80';
                        }}
                      />
                    </div>

                    <div className="zcart-item-card__info">
                      <div className="zcart-item-card__top">
                        <div>
                          <h5 className="zcart-item-card__name">{item.name}</h5>
                          {vendorGroups.length > 1 && item.restaurantName && (
                            <span style={{ fontSize: '10.5px', fontWeight: 700, color: '#123524' }}>
                              {item.restaurantName}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          className="zcart-item-card__delete"
                          onClick={() => removeFromCart(item._id)}
                          aria-label={`Remove ${item.name}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>

                      <div className="zcart-item-card__bottom">
                        <span className="zcart-item-card__price">
                          {formatCur((item.discountPrice || item.price) * item.quantity)}
                        </span>

                        <div className="zcart-qty-pill">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item._id, item.quantity - 1)}
                            aria-label="Decrease quantity"
                          >
                            <Minus size={13} />
                          </button>
                          <span>{item.quantity}</span>
                          <button
                            type="button"
                            className="zcart-qty-pill__add"
                            onClick={() => updateQuantity(item._id, item.quantity + 1)}
                            aria-label="Increase quantity"
                          >
                            <Plus size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Coupon Apply Card inside Cart */}
              <div className="zcart-coupon-box">
                <div className="zcart-coupon-box__head">
                  <Tag size={14} color="#FF8A00" />
                  <span>{t('applyPromoCode')}</span>
                </div>

                {coupon ? (
                  <div className="zcart-coupon-applied">
                    <div>
                      <strong>{coupon.code}</strong>
                      <span>Saving {formatCur(discount)}</span>
                    </div>
                    <button
                      type="button"
                      className="zcart-coupon-remove"
                      onClick={removeCoupon}
                      aria-label={t('remove')}
                    >
                      <X size={14} /> {t('remove')}
                    </button>
                  </div>
                ) : (
                  <>
                    <form onSubmit={handleApplyCouponSubmit} className="zcart-coupon-form">
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                        placeholder={t('enterPromoCode')}
                        className="zcart-coupon-input"
                      />
                      <button
                        type="submit"
                        disabled={applyingCoupon || !couponInput.trim()}
                        className="zcart-coupon-apply-btn"
                      >
                        {applyingCoupon ? '...' : t('apply')}
                      </button>
                    </form>

                    {availableCoupons.length > 0 && (
                      <div className="zcart-coupon-chips">
                        {availableCoupons.map((c) => (
                          <button
                            key={c._id || c.code}
                            type="button"
                            className="zcart-coupon-chip"
                            onClick={() => handleQuickApplyCoupon(c.code)}
                            disabled={applyingCoupon}
                          >
                            <strong>{c.code}</strong>
                            {c.minOrderValue ? ` • Min ₹${c.minOrderValue}` : ''}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </div>

        {/* Bill Summary & Checkout CTA */}
        {items.length > 0 && (
          <div className="zcart-footer">
            <div className="zcart-bill-card">
              <div className="zcart-bill-row">
                <span>{t('itemTotal')}</span>
                <strong>{formatCur(subtotal)}</strong>
              </div>
              <div className="zcart-bill-row">
                <span>{t('extraCharges')}</span>
                <strong>₹0</strong>
              </div>
              {discount > 0 && (
                <div className="zcart-bill-row zcart-bill-row--discount">
                  <span>{t('promoDiscount')} ({coupon?.code})</span>
                  <strong>-{formatCur(discount)}</strong>
                </div>
              )}
              <div className="zcart-bill-divider" />
              <div className="zcart-bill-total">
                <span>{t('toPay')}</span>
                <strong>{formatCur(total)}</strong>
              </div>
            </div>

            <button type="button" className="zcart-checkout-btn" onClick={handleProceedToCheckout}>
              <span>{t('proceedToCheckout')} • {formatCur(total)}</span>
              <ArrowRight size={17} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default CartDrawer;
