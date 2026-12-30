import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  CreditCard,
  Banknote,
  Wallet,
  QrCode,
  MapPin,
  Navigation,
  Loader2,
  CheckCircle2,
  Tag,
  Bike,
  Store,
  Plus,
  Minus,
  ShoppingBag,
  Phone,
  FileText,
  ArrowRight,
  X
} from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useLocationContext } from '../../context/LocationContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import api from '../../services/api';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import BottomNav from '../../components/common/BottomNav';
import { DietaryBadge } from '../../components/common/Badge';

const QUICK_NOTES = [
  'Call on arrival',
  'Extra teekha / spicy',
  'Pack green chutney separately',
  'Leave at gate'
];

const parseNominatimAddress = (data) => {
  const addr = data?.address || {};
  const streetParts = [
    addr.house_number,
    addr.road || addr.pedestrian || addr.neighbourhood || addr.suburb || addr.locality,
    addr.suburb && addr.suburb !== addr.road ? addr.suburb : ''
  ].filter(Boolean);

  const uniqueStreet = [...new Set(streetParts)].join(', ');
  const city =
    addr.city || addr.town || addr.village || addr.state_district || addr.county || '';
  const state = addr.state || '';
  const zipCode = addr.postcode || '';

  return {
    street: uniqueStreet || data?.display_name?.split(',').slice(0, 2).join(', ').trim() || '',
    city,
    state,
    zipCode
  };
};

const fetchIpFallbackLocation = async () => {
  const endpoints = ['https://ipwho.is/', 'https://ipapi.co/json/'];
  for (const url of endpoints) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const data = await res.json();
      if (data && data.success !== false && (data.city || data.region)) {
        return {
          street: [data.city, data.region].filter(Boolean).join(', '),
          city: data.city || '',
          state: data.region || '',
          zipCode: data.postal || ''
        };
      }
    } catch {
      // Try next fallback
    }
  }
  return null;
};

const CheckoutPage = () => {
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
    updateQuantity,
    clearCart,
    applyCoupon,
    removeCoupon
  } = useCart();
  const { user, setUser, isAuthenticated } = useAuth();
  const { currentLocation, updateLocation } = useLocationContext();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const idempotencyKeyRef = useRef(
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `qb-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  );
  const navigate = useNavigate();

  const savedAddresses = user?.addresses || [];
  const defaultIdx = Math.max(
    0,
    savedAddresses.findIndex((a) => a.isDefault)
  );
  const initialAddr = savedAddresses[defaultIdx] || null;

  // Delivery vs Self Pickup
  const [deliveryType, setDeliveryType] = useState('delivery');
  const [selectedAddressIdx, setSelectedAddressIdx] = useState(
    savedAddresses.length > 0 ? defaultIdx : -1
  );

  const fallbackCity =
    initialAddr?.city ||
    (currentLocation ? currentLocation.split(',')[0].trim() : '');

  // Auto-detected or saved base address
  const [street, setStreet] = useState(initialAddr?.street || '');
  const [city, setCity] = useState(fallbackCity);
  const [stateName, setStateName] = useState(initialAddr?.state || '');
  const [zipCode, setZipCode] = useState(initialAddr?.zipCode || '');
  const [phone, setPhone] = useState(user?.phone || '');
  // Optional user-entered custom location — if filled, delivery goes to THIS address!
  const [customAddress, setCustomAddress] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [locating, setLocating] = useState(false);
  const [locationSource, setLocationSource] = useState(
    initialAddr ? `${initialAddr.label || 'Saved'} Address` : ''
  );

  // Add Saved Address Modal
  const [isAddAddrModalOpen, setIsAddAddrModalOpen] = useState(false);
  const [newLabel, setNewLabel] = useState('Home');
  const [newStreet, setNewStreet] = useState('');
  const [newCity, setNewCity] = useState(fallbackCity || 'Lucknow');
  const [newState, setNewState] = useState('Uttar Pradesh');
  const [newZip, setNewZip] = useState('');
  const [savingAddr, setSavingAddr] = useState(false);

  // Payment method
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [upiId, setUpiId] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [loading, setLoading] = useState(false);
  const [orderError, setOrderError] = useState('');

  // Coupons
  const [availableCoupons, setAvailableCoupons] = useState([]);
  const [couponInput, setCouponInput] = useState('');
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [showAllCoupons, setShowAllCoupons] = useState(false);

  // Wallet Top-up Modal
  const walletBalance = Number(user?.walletBalance ?? 0);

  const applyDetectedFields = useCallback(
    (loc, sourceLabel = 'GPS Auto-Detected', announce = true) => {
      if (!loc) return;
      if (loc.street) setStreet(loc.street);
      if (loc.city) setCity(loc.city);
      if (loc.state) setStateName(loc.state);
      if (loc.zipCode) setZipCode(loc.zipCode);
      setSelectedAddressIdx(-1);
      setLocationSource(sourceLabel);

      const formattedLoc =
        [loc.street, loc.city].filter(Boolean).join(', ') +
        (loc.zipCode ? ` - ${loc.zipCode}` : '');
      if (formattedLoc) {
        updateLocation(formattedLoc);
      }
      if (announce) {
        showToast('Current GPS location detected!', 'success');
      }
    },
    [showToast, updateLocation]
  );

  const handleDetectLocation = useCallback(
    async ({ silent = false } = {}) => {
      setLocating(true);

      const finishWithIpFallback = async () => {
        const ipLoc = await fetchIpFallbackLocation();
        setLocating(false);
        if (ipLoc) {
          applyDetectedFields(ipLoc, 'Network Auto-Detected', !silent);
        } else if (!silent) {
          showToast('GPS detect nahi ho paya. Neeche apna address daal sakte hain.', 'warning');
        }
      };

      if (navigator.geolocation && window.isSecureContext) {
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            const { latitude, longitude } = pos.coords;
            try {
              const res = await fetch(
                `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&addressdetails=1`,
                { headers: { Accept: 'application/json' } }
              );
              if (res.ok) {
                const data = await res.json();
                const parsed = parseNominatimAddress(data);
                applyDetectedFields(parsed, 'GPS Auto-Detected', !silent);
              } else {
                await finishWithIpFallback();
                return;
              }
            } catch {
              await finishWithIpFallback();
              return;
            } finally {
              setLocating(false);
            }
          },
          () => {
            finishWithIpFallback();
          },
          { enableHighAccuracy: true, timeout: 7000 }
        );
        return;
      }

      await finishWithIpFallback();
    },
    [applyDetectedFields, showToast]
  );

  useEffect(() => {
    api
      .get('/coupons')
      .then((res) => {
        if (res.data?.success) {
          setAvailableCoupons(res.data.coupons || []);
        }
      })
      .catch(() => setAvailableCoupons([]));
  }, []);

  // Auto-detect GPS on mount if no saved address
  useEffect(() => {
    if (savedAddresses.length > 0 && !street) {
      const idx = Math.max(0, savedAddresses.findIndex((a) => a.isDefault));
      const picked = savedAddresses[idx] || savedAddresses[0];
      setSelectedAddressIdx(idx);
      setStreet(picked.street || '');
      setCity(picked.city || '');
      setStateName(picked.state || '');
      setZipCode(picked.zipCode || '');
      setLocationSource(`${picked.label || 'Saved'} Address`);
    } else if (savedAddresses.length === 0 && !street) {
      handleDetectLocation({ silent: true });
    }
    if (!phone && user?.phone) {
      setPhone(user.phone);
    }
  }, [savedAddresses.length, user?.phone]);

  const formatCur = (val) => `₹${Math.round(val || 0)}`;
  const effectiveDeliveryFee = 0;
  const finalTotal = Math.max(0, subtotal - discount);

  // If user enters optional customAddress, that takes priority over auto-detected/saved street!
  const effectiveStreet = customAddress.trim() ? customAddress.trim() : street.trim();

  const handleSelectSavedAddress = (addr, idx) => {
    setSelectedAddressIdx(idx);
    setStreet(addr.street || '');
    setCity(addr.city || '');
    setStateName(addr.state || '');
    setZipCode(addr.zipCode || '');
    setLocationSource(`${addr.label || 'Saved'} Address`);
  };

  const handleAddNewAddress = async (e) => {
    e.preventDefault();
    if (!newStreet.trim() || !newZip.trim()) {
      showToast('Please enter street address and PIN code', 'warning');
      return;
    }

    setSavingAddr(true);
    try {
      const res = await api.post('/auth/address', {
        label: newLabel,
        street: newStreet.trim(),
        city: newCity.trim() || 'Lucknow',
        state: newState.trim() || 'Uttar Pradesh',
        zipCode: newZip.trim(),
        isDefault: savedAddresses.length === 0
      });

      if (res.data?.success) {
        const updatedAddresses = res.data.addresses || [];
        if (setUser && user) {
          const updatedUser = { ...user, addresses: updatedAddresses };
          setUser(updatedUser);
          localStorage.setItem('quickbite_user', JSON.stringify(updatedUser));
        }
        const newestIdx = Math.max(0, updatedAddresses.length - 1);
        const newest = updatedAddresses[newestIdx];
        setSelectedAddressIdx(newestIdx);
        setStreet(newest?.street || newStreet.trim());
        setCity(newest?.city || newCity.trim());
        setStateName(newest?.state || newState.trim());
        setZipCode(newest?.zipCode || newZip.trim());
        setLocationSource(`${newLabel} Address`);
        setNewStreet('');
        setNewZip('');
        setIsAddAddrModalOpen(false);
        showToast('Delivery address saved & selected!', 'success');
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not save address', 'error');
    } finally {
      setSavingAddr(false);
    }
  };

  const handleApplyCouponSubmit = async (e) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setApplyingCoupon(true);
    try {
      const res = await applyCoupon(couponInput.trim());
      if (res?.success) {
        setCouponInput('');
        setShowAllCoupons(false);
      }
    } finally {
      setApplyingCoupon(false);
    }
  };

  const toggleQuickNote = (note) => {
    setOrderNotes((prev) => {
      if (prev.includes(note)) {
        return prev
          .split(',')
          .map((s) => s.trim())
          .filter((s) => s && s !== note)
          .join(', ');
      }
      return prev.trim() ? `${prev.trim()}, ${note}` : note;
    });
  };

  const handlePlaceOrder = async (e) => {
    e?.preventDefault();
    setOrderError('');

    if (!isAuthenticated) {
      const msg = 'Please log in to complete your order.';
      setOrderError(msg);
      showToast(msg, 'warning');
      navigate('/login');
      return;
    }

    if (
      deliveryType === 'delivery' &&
      (!effectiveStreet || !city.trim() || !zipCode.trim() || !phone.trim())
    ) {
      const msg = 'Please fill delivery address, city, PIN code & mobile number above.';
      setOrderError(msg);
      showToast(msg, 'warning');
      return;
    }

    if (deliveryType === 'pickup' && !phone.trim()) {
      const msg = 'Please enter your mobile number for pickup updates.';
      setOrderError(msg);
      showToast(msg, 'warning');
      return;
    }

    if (paymentMethod === 'UPI' && !upiId.trim()) {
      const msg = 'Please enter your UPI ID (e.g. name@okaxis) or select Cash on Delivery.';
      setOrderError(msg);
      showToast(msg, 'warning');
      return;
    }

    if (paymentMethod === 'CARD' && (!cardNumber.trim() || !cardExpiry.trim() || !cardCvv.trim())) {
      const msg = 'Please enter card details or select Cash on Delivery.';
      setOrderError(msg);
      showToast(msg, 'warning');
      return;
    }

    if (paymentMethod === 'WALLET' && walletBalance < finalTotal) {
      const msg = `Insufficient wallet balance (₹${walletBalance.toFixed(2)}). Please choose Cash on Delivery.`;
      setOrderError(msg);
      showToast(msg, 'error');
      return;
    }

    setLoading(true);
    try {
      const groupsToOrder =
        vendorGroups.length > 0
          ? vendorGroups
          : restaurant?._id
          ? [{ restaurantId: restaurant._id, restaurantName: restaurant.name, items, subtotal }]
          : [];

      if (groupsToOrder.length === 0 || groupsToOrder.some((g) => !g.restaurantId)) {
        const msg = 'Cart item is missing stall info. Please clear cart and add the dish again.';
        setOrderError(msg);
        showToast(msg, 'error');
        return;
      }

      const createdOrders = [];
      const baseIdem = idempotencyKeyRef.current;

      for (let gi = 0; gi < groupsToOrder.length; gi += 1) {
        const group = groupsToOrder[gi];
        const safeRestId = typeof group.restaurantId === 'object' ? group.restaurantId._id : String(group.restaurantId);
        const groupSubtotal = Number(group.subtotal || 0);
        const groupDiscount = gi === 0 ? discount : 0;
        const groupTotal = Math.max(0, groupSubtotal + (gi === 0 ? effectiveDeliveryFee : 0) + (gi === 0 ? tax : 0) - groupDiscount);

        const orderPayload = {
          restaurantId: safeRestId,
          items: group.items.map((i) => ({
            menuItemId: i._id,
            name: i.name,
            price: i.discountPrice || i.price,
            quantity: i.quantity,
            image: i.image,
            isVeg: i.isVeg,
            selectedAddOns: Array.isArray(i.selectedAddOns) ? i.selectedAddOns : [],
            specialInstructions: i.specialInstructions || ''
          })),
          subtotal: groupSubtotal,
          deliveryFee: gi === 0 ? effectiveDeliveryFee : 0,
          tax: gi === 0 ? tax : 0,
          discount: groupDiscount,
          totalAmount: groupTotal,
          appliedCoupon: gi === 0 && coupon ? { code: coupon.code } : null,
          deliveryType,
          deliveryAddress: {
            street:
              deliveryType === 'pickup'
                ? `Self Pickup: ${group.restaurantName}`
                : effectiveStreet,
            city: city.trim() || 'Lucknow',
            state: stateName.trim() || 'Uttar Pradesh',
            zipCode: zipCode.trim() || '226010',
            phone: phone.trim()
          },
          paymentMethod,
          idempotencyKey: `${baseIdem}-${safeRestId}`,
          orderNotes: `${deliveryType === 'pickup' ? '[SELF PICKUP] ' : ''}${orderNotes}`
        };

        const res = await api.post('/orders', orderPayload);
        if (res.data?.success && res.data.order) {
          createdOrders.push(res.data.order);
        }
      }

      if (createdOrders.length > 0) {
        idempotencyKeyRef.current =
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `qb-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        if (paymentMethod === 'WALLET') {
          try {
            const meRes = await api.get('/auth/me');
            if (meRes.data?.success && meRes.data.user) {
              setUser(meRes.data.user);
              localStorage.setItem('quickbite_user', JSON.stringify(meRes.data.user));
            }
          } catch {
            // Non-blocking refresh
          }
        }
        clearCart();
        if (createdOrders.length > 1) {
          showToast(`${createdOrders.length} orders placed across stalls!`, 'success');
          navigate('/orders');
        } else {
          showToast('Order placed! Waiting for stall acceptance.', 'success');
          navigate(`/orders/${createdOrders[0]._id}`);
        }
      }
    } catch (err) {
      const message =
        err.response?.data?.message ||
        'Order could not be placed. Please check your connection and try again.';
      setOrderError(message);
      showToast(message, 'error');
    } finally {
      setLoading(false);
    }
  };

  if (items.length === 0) {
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
            Check<span className="zprof-title-accent">out</span>
          </h1>
          <span className="zsubpage-count-pill">0</span>
        </div>

        <div className="container zsubpage-container">
          <div className="zsub-empty-card">
            <div className="zsub-empty-card__icon">
              <ShoppingBag size={28} />
            </div>
            <h3 className="zsub-empty-card__title">Your cart is empty</h3>
            <p className="zsub-empty-card__desc">
              Add hot Maggi, Momos, Fulki or Chai from nearby stalls to proceed with checkout.
            </p>
            <Button variant="primary" onClick={() => navigate('/restaurants')}>
              Explore Vendors
            </Button>
          </div>
        </div>
        <BottomNav />
      </div>
    );
  }

  const bestCoupon = availableCoupons[0];

  return (
    <div className="zsubpage zsub-fade-enter zcheckout-v3-page">
      {/* Unified Sticky Top Bar */}
      <div className="zprof-mobile-bar">
        <button
          type="button"
          className="zprof-back-btn"
          onClick={() => navigate(-1)}
          aria-label="Back"
        >
          <ChevronLeft size={20} />
        </button>

        <div className="zcheckout-topbar-center">
          <h1 className="zprof-mobile-title">
            Final <span className="zprof-title-accent">Checkout</span>
          </h1>
          <span className="zcheckout-topbar-sub">{restaurant?.name || 'Local Street Stall'}</span>
        </div>

        <span className="zsubpage-count-pill">{itemCount}</span>
      </div>

      <div className="container zsubpage-container">
        {/* Segmented Delivery vs Self Pickup Card */}
        <section className="zcheckout-hero-switch">
          <div className="zcheckout-seg-tabs">
            <button
              type="button"
              onClick={() => setDeliveryType('delivery')}
              className={`zcheckout-seg-btn ${deliveryType === 'delivery' ? 'zcheckout-seg-btn--active' : ''
                }`}
            >
              <Bike size={17} />
              <div>
                <strong>Home Delivery</strong>
                <span>~{restaurant?.deliveryTimeMinutes || 12} mins</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setDeliveryType('pickup')}
              className={`zcheckout-seg-btn ${deliveryType === 'pickup' ? 'zcheckout-seg-btn--active' : ''
                }`}
            >
              <Store size={17} />
              <div>
                <strong>Self Pickup (Thele Se)</strong>
                <span>₹0 delivery fee</span>
              </div>
            </button>
          </div>

          <p className="zcheckout-mode-hint">
            {deliveryType === 'pickup'
              ? 'Self Pickup ka matlab: aap khud vendor ke stall par jaakar packed order collect karenge — ₹0 delivery fee!'
              : `Rider aapke location par ~${restaurant?.deliveryTimeMinutes || 12} mins me garam khana deliver karega.`}
          </p>
        </section>

        <div className="zcheckout-layout">
          {/* Left Column: Address + Items */}
          <div className="zcheckout-main-col home-stagger-grid">
            {deliveryType === 'delivery' ? (
              <section className="zcheckout-card">
                <div className="zcheckout-card__head">
                  <div className="zcheckout-card__title">
                    <span className="zcheckout-icon-badge">
                      <MapPin size={16} />
                    </span>
                    <div>
                      <h3>Delivery Location</h3>
                      {locationSource && (
                        <span className="zcheckout-gps-badge">{locationSource}</span>
                      )}
                    </div>
                  </div>

                  <div className="zcheckout-head-actions">
                    <button
                      type="button"
                      className="zcheckout-gps-btn"
                      onClick={() => handleDetectLocation({ silent: false })}
                      disabled={locating}
                    >
                      {locating ? (
                        <Loader2 size={14} className="qb-spin" />
                      ) : (
                        <Navigation size={14} />
                      )}
                      <span>{locating ? 'Detecting...' : 'Detect GPS'}</span>
                    </button>

                    <button
                      type="button"
                      className="zcheckout-add-btn"
                      onClick={() => setIsAddAddrModalOpen(true)}
                    >
                      <Plus size={14} /> Save
                    </button>
                  </div>
                </div>

                {/* Saved Address Quick Pills */}
                {savedAddresses.length > 0 && (
                  <div className="zcheckout-saved-addrs">
                    {savedAddresses.map((addr, idx) => (
                      <button
                        key={addr._id || idx}
                        type="button"
                        onClick={() => handleSelectSavedAddress(addr, idx)}
                        className={`zcheckout-addr-chip ${selectedAddressIdx === idx ? 'zcheckout-addr-chip--active' : ''
                          }`}
                      >
                        <strong>{addr.label || 'Saved'}</strong>
                        <span>{addr.street}</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Detected / Base Location Display */}
                <div className="zcheckout-detected-box">
                  <div className="zcheckout-detected-box__head">
                    <span>Detected / Base Location</span>
                    {locating && <small>Fetching GPS...</small>}
                  </div>
                  <input
                    type="text"
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder={
                      locating
                        ? 'Detecting your current location...'
                        : 'Auto-detected street / area'
                    }
                    className="qb-field__input qb-field__input--plain"
                  />
                </div>

                {/* Always-Visible Optional Custom / Additional Address Box */}
                <div
                  className={`zcheckout-custom-loc-box ${customAddress.trim() ? 'zcheckout-custom-loc-box--active' : ''
                    }`}
                >
                  <div className="zcheckout-custom-loc-box__head">
                    <label htmlFor="custom-delivery-input">
                      Apna Custom / Additional Address Dalein <span>(Optional)</span>
                    </label>
                    {customAddress && (
                      <button
                        type="button"
                        className="zcheckout-clear-custom"
                        onClick={() => setCustomAddress('')}
                        aria-label="Clear custom address"
                      >
                        <X size={13} /> Clear
                      </button>
                    )}
                  </div>

                  <textarea
                    id="custom-delivery-input"
                    rows={2}
                    value={customAddress}
                    onChange={(e) => setCustomAddress(e.target.value)}
                    placeholder="Agar aap kisi aur exact location / flat / gali / landmark par delivery chahte hain toh yahan likhein..."
                    className="zcheckout-custom-textarea"
                  />

                  <p className="zcheckout-custom-hint">
                    {customAddress.trim()
                      ? `✓ Active: Delivery aapke bhare hue address "${customAddress.trim()}" par hogi.`
                      : 'Optional: Khali chhodenge toh upar wale detected GPS / saved location par delivery hogi.'}
                  </p>
                </div>

                {/* Compact City, PIN Code, & Mobile */}
                <div className="zpartner-row-2">
                  <div className="qb-field">
                    <label className="qb-field__label">City *</label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="City"
                      className="qb-field__input qb-field__input--plain"
                    />
                  </div>
                  <div className="qb-field">
                    <label className="qb-field__label">PIN Code *</label>
                    <input
                      type="text"
                      value={zipCode}
                      onChange={(e) => setZipCode(e.target.value)}
                      placeholder="PIN Code"
                      className="qb-field__input qb-field__input--plain"
                    />
                  </div>
                </div>

                <div className="qb-field">
                  <label className="qb-field__label">Mobile Number *</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="qb-field__input qb-field__input--plain"
                  />
                </div>

                {/* Quick Instructions */}
                <div className="zcheckout-notes-wrap">
                  <div className="zcheckout-notes-chips">
                    {QUICK_NOTES.map((note) => {
                      const active = orderNotes.includes(note);
                      return (
                        <button
                          key={note}
                          type="button"
                          className={`zcheckout-note-chip ${active ? 'zcheckout-note-chip--active' : ''
                            }`}
                          onClick={() => toggleQuickNote(note)}
                        >
                          {active ? '✓ ' : '+ '}
                          {note}
                        </button>
                      );
                    })}
                  </div>
                  <div className="zcheckout-note-input-wrap">
                    <FileText size={14} color="#5C625E" />
                    <input
                      type="text"
                      placeholder="Delivery ya cooking instructions (optional)..."
                      value={orderNotes}
                      onChange={(e) => setOrderNotes(e.target.value)}
                    />
                  </div>
                </div>
              </section>
            ) : (
              <section className="zcheckout-card zcheckout-pickup-box">
                <div className="zcheckout-card__title">
                  <span className="zcheckout-icon-badge zcheckout-icon-badge--green">
                    <Store size={16} />
                  </span>
                  <div>
                    <h3>Self Pickup Stall Details</h3>
                    <span className="zcheckout-gps-badge">
                      Ready in ~{restaurant?.deliveryTimeMinutes || 12} mins
                    </span>
                  </div>
                </div>
                <div className="zcheckout-pickup-stall">
                  <strong>{restaurant?.name || 'Local Street Food Stall'}</strong>
                  <span>
                    {restaurant?.address?.street || 'Verified nearby street food stall'}
                    {restaurant?.address?.city ? `, ${restaurant.address.city}` : ''}
                  </span>
                </div>
                <div className="qb-field">
                  <label className="qb-field__label">Contact Mobile for Pickup Alert *</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="qb-field__input qb-field__input--plain"
                  />
                </div>
              </section>
            )}

            {/* Order Items */}
            <section className="zcheckout-card">
              <div className="zcheckout-card__head">
                <div className="zcheckout-card__title">
                  <span className="zcheckout-icon-badge">
                    <ShoppingBag size={16} />
                  </span>
                  <div>
                    <h3>Your Items ({itemCount})</h3>
                    <span className="zcheckout-card-sub">{restaurant?.name}</span>
                  </div>
                </div>
              </div>

              <div className="zcheckout-v2-items">
                {items.map((item) => (
                  <div key={item._id} className="zcheckout-v2-item">
                    <div className="zcheckout-v2-item__left">
                      <DietaryBadge isVeg={item.isVeg !== false} />
                      <div>
                        <strong>{item.name}</strong>
                        <span>{formatCur(item.discountPrice || item.price)} each</span>
                      </div>
                    </div>

                    <div className="zcheckout-v2-item__right">
                      <div className="zcart-qty-pill">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item._id, item.quantity - 1)}
                          aria-label="Decrease"
                        >
                          <Minus size={12} />
                        </button>
                        <span>{item.quantity}</span>
                        <button
                          type="button"
                          className="zcart-qty-pill__add"
                          onClick={() => updateQuantity(item._id, item.quantity + 1)}
                          aria-label="Increase"
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                      <strong className="zcheckout-v2-item__price">
                        {formatCur((item.discountPrice || item.price) * item.quantity)}
                      </strong>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right Column: Offers, Payment, Bill & Place Order */}
          <div className="zcheckout-summary-col home-stagger-grid">
            {/* Offers & Promo Card */}
            <section className="zcheckout-card">
              <div className="zcheckout-card__head">
                <div className="zcheckout-card__title">
                  <span className="zcheckout-icon-badge zcheckout-icon-badge--orange">
                    <Tag size={15} />
                  </span>
                  <h3>Offers &amp; Coupons</h3>
                </div>
                {availableCoupons.length > 0 && !coupon && (
                  <button
                    type="button"
                    className="zcheckout-view-all-btn"
                    onClick={() => setShowAllCoupons(!showAllCoupons)}
                  >
                    {showAllCoupons ? 'Hide' : `View all (${availableCoupons.length})`}
                  </button>
                )}
              </div>

              {coupon ? (
                <div className="zcart-coupon-applied">
                  <div>
                    <strong>{coupon.code} Applied!</strong>
                    <span>You saved {formatCur(discount)} on this order</span>
                  </div>
                  <button
                    type="button"
                    className="zcart-coupon-remove"
                    onClick={removeCoupon}
                  >
                    <X size={14} /> Remove
                  </button>
                </div>
              ) : (
                <>
                  {bestCoupon && !showAllCoupons && (
                    <button
                      type="button"
                      className="zcheckout-coupon-pill"
                      onClick={() => applyCoupon(bestCoupon.code)}
                    >
                      <div>
                        <strong>{bestCoupon.code}</strong>
                        <span>{bestCoupon.title || bestCoupon.description}</span>
                      </div>
                      <span className="zcheckout-coupon-cta">APPLY</span>
                    </button>
                  )}

                  {showAllCoupons && (
                    <div className="zcheckout-coupons-list">
                      {availableCoupons.map((c) => (
                        <button
                          key={c._id || c.code}
                          type="button"
                          className="zcheckout-coupon-pill"
                          onClick={() => applyCoupon(c.code)}
                        >
                          <div>
                            <strong>{c.code}</strong>
                            <span>{c.title || c.description}</span>
                          </div>
                          <span className="zcheckout-coupon-cta">APPLY</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <form onSubmit={handleApplyCouponSubmit} className="zcart-coupon-form">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Have another promo code?"
                      className="zcart-coupon-input"
                    />
                    <button
                      type="submit"
                      disabled={applyingCoupon || !couponInput.trim()}
                      className="zcart-coupon-apply-btn"
                    >
                      {applyingCoupon ? '...' : 'Apply'}
                    </button>
                  </form>
                </>
              )}
            </section>

            {/* Payment Method Card */}
            <section className="zcheckout-card">
              <div className="zcheckout-card__head">
                <div className="zcheckout-card__title">
                  <span className="zcheckout-icon-badge zcheckout-icon-badge--green">
                    <Wallet size={15} />
                  </span>
                  <h3>Payment Method</h3>
                </div>
              </div>

              <div className="zcheckout-pay-grid">
                {[
                  { id: 'COD', title: 'Cash on Delivery', sub: 'Pay at doorstep', icon: Banknote },
                  { id: 'UPI', title: 'UPI / QR', sub: 'GPay • PhonePe • Paytm', icon: QrCode },
                  { id: 'CARD', title: 'Card', sub: 'Debit / Credit card', icon: CreditCard },
                  {
                    id: 'WALLET',
                    title: 'QB Wallet',
                    sub: `₹${walletBalance.toFixed(0)} avail.`,
                    icon: Wallet,
                    isWallet: true
                  }
                ].map((method) => {
                  const Icon = method.icon;
                  const active = paymentMethod === method.id;
                  return (
                    <button
                      key={method.id}
                      type="button"
                      onClick={() => setPaymentMethod(method.id)}
                      className={`zcheckout-pay-opt ${active ? 'zcheckout-pay-opt--active' : ''}`}
                    >
                      <div className="zcheckout-pay-opt__top">
                        <Icon size={18} />
                        {active && <span className="zcheckout-pay-dot" />}
                      </div>
                      <strong>{method.title}</strong>
                      <span className={method.isWallet ? 'zcheckout-wallet-val' : ''}>
                        {method.sub}
                      </span>
                    </button>
                  );
                })}
              </div>

              {paymentMethod === 'UPI' && (
                <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <label className="qb-field__label" style={{ margin: 0 }}>Enter UPI ID</label>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="e.g. name@okaxis / 9876543210@ybl"
                    className="qb-field__input qb-field__input--plain"
                  />
                  <small style={{ fontSize: '11.5px', color: '#5C625E' }}>
                    GPay / PhonePe / Paytm UPI accepted. Payment status remains <strong>pending</strong> until verified.
                  </small>
                </div>
              )}

              {paymentMethod === 'CARD' && (
                <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <label className="qb-field__label" style={{ margin: 0 }}>Card Details</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={19}
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value.replace(/[^\d\s]/g, ''))}
                    placeholder="1234 5678 9012 3456"
                    className="qb-field__input qb-field__input--plain"
                  />
                  <div className="zpartner-row-2">
                    <input
                      type="text"
                      maxLength={5}
                      value={cardExpiry}
                      onChange={(e) => setCardExpiry(e.target.value)}
                      placeholder="MM/YY"
                      className="qb-field__input qb-field__input--plain"
                    />
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={cardCvv}
                      onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, ''))}
                      placeholder="CVV"
                      className="qb-field__input qb-field__input--plain"
                    />
                  </div>
                  <small style={{ fontSize: '11.5px', color: '#5C625E' }}>
                    Card details are not stored on our server. Payment stays <strong>pending</strong> until gateway verification.
                  </small>
                </div>
              )}

              {paymentMethod === 'WALLET' && walletBalance < finalTotal && (
                <div className="zcheckout-wallet-warn">
                  <div>
                    <strong>Low Wallet Balance (₹{walletBalance.toFixed(2)})</strong>
                    <span>Need ₹{Math.ceil(finalTotal - walletBalance)} more to pay</span>
                  </div>
                  <Button variant="primary" size="sm" onClick={() => setPaymentMethod('COD')}>
                    Use COD
                  </Button>
                </div>
              )}
            </section>

            {/* Bill Receipt & Final Confirm Card */}
            <section className="zcheckout-card zcheckout-bill-card">
              <div className="zcheckout-card__head">
                <div className="zcheckout-card__title">
                  <h3>Bill Summary</h3>
                </div>
              </div>

              <div className="ztrack-bill zcheckout-bill-clean">
                <div className="ztrack-bill__row">
                  <span>Item Total</span>
                  <span>{formatCur(subtotal)}</span>
                </div>
                <div className="ztrack-bill__row">
                  <span>Extra &amp; Hidden Charges</span>
                  <span className="zcheckout-free-tag">₹0 (Zero Fees)</span>
                </div>
                {discount > 0 && (
                  <div className="ztrack-bill__row ztrack-bill__row--green">
                    <span>Promo Savings ({coupon?.code})</span>
                    <span>-{formatCur(discount)}</span>
                  </div>
                )}
                <div className="ztrack-bill__total">
                  <span>To Pay</span>
                  <strong>{formatCur(finalTotal)}</strong>
                </div>
              </div>

              {/* Delivery Destination Summary */}
              {deliveryType === 'delivery' && effectiveStreet && (
                <div className="zcheckout-dest-preview">
                  <MapPin size={14} color="#123524" />
                  <div>
                    <span>
                      {customAddress.trim()
                        ? 'Delivering to Custom Location:'
                        : 'Delivering to Detected / Saved Location:'}
                    </span>
                    <strong>
                      {[effectiveStreet, city, zipCode].filter(Boolean).join(', ')}
                    </strong>
                  </div>
                </div>
              )}

              {orderError && (
                <div
                  style={{
                    marginBottom: '12px',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: '#FEF2F2',
                    border: '1px solid #FECACA',
                    color: '#B91C1C',
                    fontSize: '12.5px',
                    fontWeight: 600
                  }}
                >
                  {orderError}
                </div>
              )}

              <button
                type="button"
                className="zcheckout-final-cta"
                onClick={handlePlaceOrder}
                disabled={loading}
              >
                <span>
                  {loading ? 'Placing Order...' : `Place Order • ${formatCur(finalTotal)}`}
                </span>
                <ArrowRight size={18} />
              </button>
            </section>
          </div>
        </div>
      </div>

      {/* Save Address Modal */}
      <Modal
        isOpen={isAddAddrModalOpen}
        onClose={() => setIsAddAddrModalOpen(false)}
        title="Save New Address"
      >
        <form onSubmit={handleAddNewAddress} className="zprof-modal-form">
          <div className="qb-field">
            <label className="qb-field__label">Address Label</label>
            <select
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              className="qb-field__input qb-field__input--plain"
            >
              <option value="Home">Home</option>
              <option value="Work">Work</option>
              <option value="Hostel / PG">Hostel / PG</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div className="qb-field">
            <label className="qb-field__label">Street / Landmark *</label>
            <input
              type="text"
              required
              value={newStreet}
              onChange={(e) => setNewStreet(e.target.value)}
              placeholder="House no., street, nearby landmark"
              className="qb-field__input qb-field__input--plain"
            />
          </div>
          <div className="zpartner-row-2">
            <div className="qb-field">
              <label className="qb-field__label">City *</label>
              <input
                type="text"
                required
                value={newCity}
                onChange={(e) => setNewCity(e.target.value)}
                className="qb-field__input qb-field__input--plain"
              />
            </div>
            <div className="qb-field">
              <label className="qb-field__label">PIN Code *</label>
              <input
                type="text"
                required
                placeholder="226010"
                value={newZip}
                onChange={(e) => setNewZip(e.target.value)}
                className="qb-field__input qb-field__input--plain"
              />
            </div>
          </div>
          <div className="qb-field">
            <label className="qb-field__label">State</label>
            <input
              type="text"
              value={newState}
              onChange={(e) => setNewState(e.target.value)}
              className="qb-field__input qb-field__input--plain"
            />
          </div>
          <Button variant="primary" type="submit" fullWidth loading={savingAddr}>
            Save &amp; Select Address
          </Button>
        </form>
      </Modal>

      <BottomNav />
    </div>
  );
};

export default CheckoutPage;
