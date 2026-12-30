import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ChevronLeft,
  Store,
  MapPin,
  Clock,
  IndianRupee,
  Tag,
  Camera,
  Navigation,
  Loader2,
  Leaf,
  Sparkles,
  Power,
  CheckCircle2,
  Megaphone,
  ShieldCheck,
  Wallet
} from 'lucide-react';
import api from '../../services/api';
import Button from '../../components/common/Button';
import RestaurantCard from '../../components/common/RestaurantCard';
import { Skeleton } from '../../components/common/Skeleton';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { compressImageFile } from '../../utils/imageCompress';

const CUISINE_PRESETS = [
  'Maggi & Noodles',
  'Momos & Chinese',
  'Fulki & Chaat',
  'Samosa & Kachori',
  'Chai & Lassi',
  'Biryani & Pulao',
  'Desi Burger & Rolls',
  'Desi Sweets'
];

const OFFER_PRESETS = [
  'Free delivery on ₹199+',
  'Flat ₹20 OFF',
  '15% OFF Combo',
  'Fresh Evening Batch'
];

const HOURS_PRESETS = [
  '08:00 AM - 10:00 PM',
  '11:00 AM - 11:00 PM',
  '04:00 PM - 11:30 PM',
  'Open 24 Hours'
];

const VendorRestaurantSettings = () => {
  const { showToast } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isNewVendorSetup = searchParams.get('setup') === '1';

  const bannerInputRef = useRef(null);
  const logoInputRef = useRef(null);

  const cachedRest = api.getCached('/restaurants/vendor/me')?.restaurant;
  const [loading, setLoading] = useState(() => !cachedRest);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');
  const [locating, setLocating] = useState(false);
  const [showManualCoords, setShowManualCoords] = useState(false);
  const [restaurantMeta, setRestaurantMeta] = useState(() => cachedRest || null);

  // Storefront & HomePage Dynamic Fields
  const [name, setName] = useState(() => cachedRest?.name || '');
  const [tagline, setTagline] = useState(() => cachedRest?.tagline || '');
  const [description, setDescription] = useState(() => cachedRest?.description || '');
  const [cuisines, setCuisines] = useState(() => (cachedRest?.cuisineType ? cachedRest.cuisineType.join(', ') : ''));
  const [street, setStreet] = useState(() => cachedRest?.address?.street || '');
  const [city, setCity] = useState(() => cachedRest?.address?.city || '');
  const [stateName, setStateName] = useState(() => cachedRest?.address?.state || '');
  const [zipCode, setZipCode] = useState(() => cachedRest?.address?.zipCode || '');
  const [phone, setPhone] = useState(() => cachedRest?.phone || '');
  const [email, setEmail] = useState(() => cachedRest?.email || '');
  const [bannerImage, setBannerImage] = useState(() => cachedRest?.bannerImage || '');
  const [logo, setLogo] = useState(() => cachedRest?.logo || '');
  const [deliveryFee, setDeliveryFee] = useState(() => (cachedRest?.deliveryFee != null ? String(cachedRest.deliveryFee) : '0'));
  const [minOrderValue, setMinOrderValue] = useState(() => (cachedRest?.minOrderValue > 0 ? String(cachedRest.minOrderValue) : ''));
  const [deliveryTimeMinutes, setDeliveryTimeMinutes] = useState(() => (cachedRest?.deliveryTimeMinutes > 0 ? String(cachedRest.deliveryTimeMinutes) : ''));
  const [latitude, setLatitude] = useState(() => (cachedRest?.latitude != null ? String(cachedRest.latitude) : ''));
  const [longitude, setLongitude] = useState(() => (cachedRest?.longitude != null ? String(cachedRest.longitude) : ''));
  const [offerText, setOfferText] = useState(() => cachedRest?.offerText || '');
  const [openingHours, setOpeningHours] = useState(() => cachedRest?.openingHours || '09:00 AM - 10:30 PM');
  const [announcement, setAnnouncement] = useState(() => cachedRest?.announcement || '');
  const [upiId, setUpiId] = useState(() => cachedRest?.upiId || '');
  const [supportsSelfPickup, setSupportsSelfPickup] = useState(() => cachedRest?.supportsSelfPickup !== false);
  const [hygieneVerified, setHygieneVerified] = useState(() => cachedRest?.hygieneVerified !== false);
  const [isPureVeg, setIsPureVeg] = useState(() => Boolean(cachedRest?.isPureVeg));
  const [isOpen, setIsOpen] = useState(() => cachedRest?.isOpen !== false);
  const [isFeatured, setIsFeatured] = useState(() => cachedRest?.isFeatured !== false);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await api.get('/restaurants/vendor/me');
        if (res.data?.success && res.data.restaurant) {
          const r = res.data.restaurant;
          setRestaurantMeta(r);
          setName(r.name || '');
          setTagline(r.tagline || '');
          setDescription(r.description || '');
          setCuisines(r.cuisineType ? r.cuisineType.join(', ') : '');
          setStreet(r.address?.street || '');
          setCity(r.address?.city || '');
          setStateName(r.address?.state || '');
          setZipCode(r.address?.zipCode || '');
          setPhone(r.phone || '');
          setEmail(r.email || '');
          setBannerImage(r.bannerImage || '');
          setLogo(r.logo || '');
          setDeliveryFee(r.deliveryFee != null ? String(r.deliveryFee) : '0');
          setMinOrderValue(r.minOrderValue > 0 ? String(r.minOrderValue) : '');
          setDeliveryTimeMinutes(r.deliveryTimeMinutes > 0 ? String(r.deliveryTimeMinutes) : '');
          setLatitude(r.latitude != null ? String(r.latitude) : '');
          setLongitude(r.longitude != null ? String(r.longitude) : '');
          setOfferText(r.offerText || '');
          setOpeningHours(r.openingHours || '09:00 AM - 10:30 PM');
          setAnnouncement(r.announcement || '');
          setUpiId(r.upiId || '');
          setSupportsSelfPickup(r.supportsSelfPickup !== false);
          setHygieneVerified(r.hygieneVerified !== false);
          setIsPureVeg(Boolean(r.isPureVeg));
          setIsOpen(r.isOpen !== false);
          setIsFeatured(r.isFeatured !== false);
        }
      } catch (err) {
        console.error('Failed to load restaurant profile:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, []);

  const handleUploadPhoto = async (e, target) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file', 'warning');
      return;
    }

    try {
      const compressed = await compressImageFile(
        file,
        target === 'banner'
          ? { maxWidth: 900, maxHeight: 520, quality: 0.8 }
          : { maxWidth: 320, maxHeight: 320, quality: 0.82 }
      );
      if (target === 'banner') {
        setBannerImage(compressed);
      } else {
        setLogo(compressed);
      }
      showToast('Photo ready! Click Save Changes to publish live.', 'success');
    } catch {
      showToast('Could not process selected photo', 'error');
    }
  };

  const handleDetectStallGPS = () => {
    if (!navigator.geolocation || !window.isSecureContext) {
      showToast('GPS requires secure connection or location permission.', 'warning');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setLatitude(String(Number(pos.coords.latitude.toFixed(6))));
        setLongitude(String(Number(pos.coords.longitude.toFixed(6))));
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}&addressdetails=1`,
            { headers: { Accept: 'application/json' } }
          );
          if (res.ok) {
            const data = await res.json();
            const addr = data?.address || {};
            const streetParts = [
              addr.road || addr.neighbourhood || addr.suburb,
              addr.suburb && addr.suburb !== addr.city ? addr.suburb : ''
            ].filter(Boolean);
            const st = [...new Set(streetParts)].join(', ');
            if (st) setStreet(st);
            if (addr.city || addr.town) setCity(addr.city || addr.town);
            if (addr.state) setStateName(addr.state);
            if (addr.postcode) setZipCode(addr.postcode);
            showToast('Stall GPS address detected!', 'success');
          }
        } catch {
          showToast('Could not fetch GPS address details.', 'warning');
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        showToast('Location permission denied.', 'warning');
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  };

  const toggleCuisineChip = (label) => {
    const list = cuisines
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (list.includes(label)) {
      setCuisines(list.filter((s) => s !== label).join(', '));
    } else {
      setCuisines([...list, label].join(', '));
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaveMessage('');
    setSaveError('');
    if (!name.trim()) {
      setSaveError('Stall name is required.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        tagline: tagline.trim(),
        description: description.trim(),
        cuisineType: cuisines
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean),
        address: {
          street: street.trim(),
          city: city.trim(),
          state: stateName.trim(),
          zipCode: zipCode.trim()
        },
        phone: phone.trim(),
        email: email.trim(),
        bannerImage: bannerImage.trim(),
        logo: logo.trim(),
        deliveryFee: Math.max(0, Number(deliveryFee) || 0),
        minOrderValue: minOrderValue !== '' ? Math.max(0, Number(minOrderValue) || 0) : 0,
        deliveryTimeMinutes:
          deliveryTimeMinutes !== '' && Number(deliveryTimeMinutes) > 0
            ? Number(deliveryTimeMinutes)
            : null,
        ...(latitude !== '' && longitude !== '' && Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude))
          ? { latitude: Number(latitude), longitude: Number(longitude) }
          : {}),
        offerText: offerText.trim(),
        openingHours: openingHours.trim(),
        announcement: announcement.trim(),
        upiId: upiId.trim(),
        supportsSelfPickup,
        hygieneVerified,
        isPureVeg,
        isOpen,
        isFeatured
      };

      const res = await api.put('/restaurants/vendor/me', payload);
      if (res.data?.success) {
        setRestaurantMeta(res.data.restaurant);
        setSaveMessage('Stall details saved & published live!');
        if (isNewVendorSetup) {
          navigate('/vendor/dashboard', { replace: true });
        }
      }
    } catch (err) {
      setSaveError(err.response?.data?.message || 'Failed to save stall settings');
    } finally {
      setSaving(false);
    }
  };

  const livePreviewRestaurant = {
    ...(restaurantMeta || {}),
    _id: restaurantMeta?._id || 'preview',
    name: name || 'Your Street Stall',
    tagline,
    cuisineType: cuisines
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    bannerImage: bannerImage || '/vendors/vendor-1.jpg',
    logo: logo || '/vendors/vendor-1.jpg',
    deliveryFee: Number(deliveryFee) || 0,
    minOrderValue: minOrderValue !== '' ? Number(minOrderValue) || 0 : 0,
    deliveryTimeMinutes:
      deliveryTimeMinutes !== '' && Number(deliveryTimeMinutes) > 0
        ? Number(deliveryTimeMinutes)
        : null,
    offerText,
    isPureVeg,
    isOpen
  };

  if (loading) {
    return (
      <div className="zsubpage">
        <div className="zprof-mobile-bar">
          <button type="button" className="zprof-back-btn" onClick={() => navigate('/vendor/dashboard')}>
            <ChevronLeft size={20} />
          </button>
          <h1 className="zprof-mobile-title">
            Stall <span className="zprof-title-accent">Manager</span>
          </h1>
          <span className="zvendor-bar-slot" />
        </div>
        <div className="container zsubpage-container">
          <Skeleton height="240px" borderRadius="18px" />
          <Skeleton height="260px" borderRadius="18px" />
        </div>
      </div>
    );
  }

  return (
    <div className="zsubpage zsub-fade-enter zvendor-page">
      <input
        ref={bannerInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => handleUploadPhoto(e, 'banner')}
      />
      <input
        ref={logoInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => handleUploadPhoto(e, 'logo')}
      />

      <div className="zprof-mobile-bar">
        <button
          type="button"
          className="zprof-back-btn"
          onClick={() => navigate('/vendor/dashboard')}
          aria-label="Back to dashboard"
        >
          <ChevronLeft size={20} />
        </button>
        <h1 className="zprof-mobile-title">
          {t('stallManager')}
        </h1>
        <span className={`zsubpage-count-pill ${isOpen ? '' : 'zvendor-pill-closed'}`}>
          {isOpen ? t('open') : t('off')}
        </span>
      </div>

      <form onSubmit={handleSaveSettings} className="container zsubpage-container home-stagger-grid">
        {isNewVendorSetup && (
          <div
            style={{
              padding: '12px 14px',
              borderRadius: '14px',
              background: '#EBF7EE',
              border: '1px solid #BBF7D0',
              color: '#123524',
              fontSize: '13px',
              fontWeight: 600
            }}
          >
            🎉 Stall account created! Review or fill your basic stall details below (offer, timing, min order, UPI) and tap <strong>Save &amp; Go to Dashboard</strong>.
          </div>
        )}
        {/* Section 1: Photos */}
        <section className="zvendor-section-card">
          <div className="zvendor-head-title">
            <Camera size={18} color="#FF8A00" />
            <h3>{t('stallOwnerPhotos')}</h3>
          </div>

          <div className="zvendor-photo-grid">
            <div className="zvendor-photo-box">
              <label className="qb-field__label">{t('homeBannerPhoto')}</label>
              <div className="zvendor-banner-preview">
                <img
                  src={bannerImage || '/vendors/vendor-1.jpg'}
                  alt="Stall banner"
                  onError={(e) => {
                    e.currentTarget.src = '/vendors/vendor-1.jpg';
                  }}
                />
                <button
                  type="button"
                  className="zvendor-upload-btn"
                  onClick={() => bannerInputRef.current?.click()}
                >
                  <Camera size={14} /> {t('uploadPhoto')}
                </button>
              </div>
              <input
                type="text"
                value={bannerImage && !bannerImage.startsWith('data:') ? bannerImage : ''}
                onChange={(e) => setBannerImage(e.target.value)}
                placeholder={
                  bannerImage?.startsWith('data:')
                    ? 'Photo uploaded from device (tap Upload to change)'
                    : t('pastePhotoUrl')
                }
                className="qb-field__input qb-field__input--plain"
              />
            </div>

            <div className="zvendor-photo-box">
              <label className="qb-field__label">{t('stallProfilePhoto')}</label>
              <div className="zvendor-logo-row">
                <img
                  src={logo || '/vendors/vendor-1.jpg'}
                  alt="Stall logo"
                  className="zvendor-logo-thumb"
                  onError={(e) => {
                    e.currentTarget.src = '/vendors/vendor-1.jpg';
                  }}
                />
                <div className="zvendor-logo-actions">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={Camera}
                    onClick={() => logoInputRef.current?.click()}
                  >
                    {t('uploadStallPhoto')}
                  </Button>
                  <small>{t('squarePhotoHint')}</small>
                </div>
              </div>
              <input
                type="text"
                value={logo && !logo.startsWith('data:') ? logo : ''}
                onChange={(e) => setLogo(e.target.value)}
                placeholder={
                  logo?.startsWith('data:')
                    ? 'Photo uploaded from device (tap Upload to change)'
                    : t('pastePhotoUrl')
                }
                className="qb-field__input qb-field__input--plain"
              />
            </div>
          </div>
        </section>

        {/* Section 2: Paisa, Distance, Time & HomePage Offer */}
        <section className="zvendor-section-card">
          <div className="zvendor-head-title">
            <IndianRupee size={18} color="#123524" />
            <h3>{t('pricingDistanceOffer')}</h3>
          </div>

          <div className="zvendor-grid-2">
            <div className="qb-field">
              <label className="qb-field__label">{t('deliveryFeeLabel')}</label>
              <input
                type="number"
                step="any"
                min={0}
                value={deliveryFee}
                onChange={(e) => setDeliveryFee(e.target.value)}
                className="qb-field__input qb-field__input--plain"
              />
              <small style={{ fontSize: '11px', color: '#5C625E', marginTop: '4px', display: 'block' }}>
                Note: Checkout currently charges ₹0 extra fees (Zero Hidden Charges policy).
              </small>
            </div>

            <div className="qb-field">
              <label className="qb-field__label">{t('minOrderValue')}</label>
              <input
                type="number"
                step="any"
                min={0}
                value={minOrderValue}
                onChange={(e) => setMinOrderValue(e.target.value)}
                className="qb-field__input qb-field__input--plain"
              />
            </div>

            <div className="qb-field">
              <label className="qb-field__label">
                <Clock size={13} /> {t('deliveryTimeLabel')}
              </label>
              <input
                type="number"
                step="1"
                min={1}
                value={deliveryTimeMinutes}
                onChange={(e) => setDeliveryTimeMinutes(e.target.value)}
                className="qb-field__input qb-field__input--plain"
              />
              <div className="zvendor-mini-pills">
                {[8, 10, 15, 20].map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`zvendor-mini-pill ${Number(deliveryTimeMinutes) === m ? 'active' : ''}`}
                    onClick={() => setDeliveryTimeMinutes(String(m))}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 12px',
              borderRadius: '10px',
              background: '#EDF5F0',
              color: '#123524',
              fontSize: '12px',
              fontWeight: 500
            }}
          >
            <Navigation size={14} style={{ flexShrink: 0 }} />
            <span>
              Distance is calculated automatically from your stall GPS and the customer&apos;s live location.
            </span>
          </div>

          <div className="qb-field">
            <label className="qb-field__label">
              <Tag size={13} /> {t('offerBadgeLabel')}
            </label>
            <input
              type="text"
              value={offerText}
              onChange={(e) => setOfferText(e.target.value)}
              placeholder="e.g. Free delivery on ₹199+ (empty = auto fee badge)"
              className="qb-field__input qb-field__input--plain"
            />
            <div className="zcheckout-notes-chips">
              {OFFER_PRESETS.map((o) => (
                <button
                  key={o}
                  type="button"
                  className={`zcheckout-note-chip ${offerText === o ? 'zcheckout-note-chip--active' : ''}`}
                  onClick={() => setOfferText(offerText === o ? '' : o)}
                >
                  {o}
                </button>
              ))}
            </div>
          </div>

          <div className="qb-field">
            <label className="qb-field__label">
              <Clock size={13} /> {t('openingHoursLabel')}
            </label>
            <input
              type="text"
              value={openingHours}
              onChange={(e) => setOpeningHours(e.target.value)}
              placeholder="09:00 AM - 10:30 PM"
              className="qb-field__input qb-field__input--plain"
            />
            <div className="zcheckout-notes-chips">
              {HOURS_PRESETS.map((h) => (
                <button
                  key={h}
                  type="button"
                  className={`zcheckout-note-chip ${openingHours === h ? 'zcheckout-note-chip--active' : ''}`}
                  onClick={() => setOpeningHours(h)}
                >
                  {h}
                </button>
              ))}
            </div>
          </div>

          <div className="qb-field">
            <label className="qb-field__label">
              <Megaphone size={13} /> {t('announcementLabel')}
            </label>
            <input
              type="text"
              value={announcement}
              onChange={(e) => setAnnouncement(e.target.value)}
              placeholder="e.g. Aaj fresh paneer momos 5 PM se garam-garam milenge!"
              className="qb-field__input qb-field__input--plain"
            />
          </div>

          <div className="zvendor-switch-list">
            <button
              type="button"
              className="zprof-setting-row"
              onClick={() => setIsOpen(!isOpen)}
            >
              <div>
                <strong>
                  <Power size={14} /> {t('stallStatusLabel')} ({isOpen ? t('open') : t('closed')})
                </strong>
                <small>{isOpen ? t('stallStatusOpenSub') : t('stallStatusClosedSub')}</small>
              </div>
              <span className={`zprof-switch ${isOpen ? 'zprof-switch--on' : ''}`}>
                <span className="zprof-switch__thumb" />
              </span>
            </button>

            <button
              type="button"
              className="zprof-setting-row"
              onClick={() => setIsPureVeg(!isPureVeg)}
            >
              <div>
                <strong>
                  <Leaf size={14} /> {t('pureVegStallLabel')}
                </strong>
                <small>{t('pureVegStallSub')}</small>
              </div>
              <span className={`zprof-switch ${isPureVeg ? 'zprof-switch--on' : ''}`}>
                <span className="zprof-switch__thumb" />
              </span>
            </button>

            <button
              type="button"
              className="zprof-setting-row"
              onClick={() => setIsFeatured(!isFeatured)}
            >
              <div>
                <strong>
                  <Sparkles size={14} /> {t('featuredStallLabel')}
                </strong>
                <small>{t('featuredStallSub')}</small>
              </div>
              <span className={`zprof-switch ${isFeatured ? 'zprof-switch--on' : ''}`}>
                <span className="zprof-switch__thumb" />
              </span>
            </button>

            <button
              type="button"
              className="zprof-setting-row"
              onClick={() => setSupportsSelfPickup(!supportsSelfPickup)}
            >
              <div>
                <strong>
                  <Store size={14} /> {t('selfPickupLabel')}
                </strong>
                <small>{t('selfPickupSub')}</small>
              </div>
              <span className={`zprof-switch ${supportsSelfPickup ? 'zprof-switch--on' : ''}`}>
                <span className="zprof-switch__thumb" />
              </span>
            </button>

            <button
              type="button"
              className="zprof-setting-row"
              onClick={() => setHygieneVerified(!hygieneVerified)}
            >
              <div>
                <strong>
                  <ShieldCheck size={14} /> {t('hygieneLabel')}
                </strong>
                <small>{t('hygieneSub')}</small>
              </div>
              <span className={`zprof-switch ${hygieneVerified ? 'zprof-switch--on' : ''}`}>
                <span className="zprof-switch__thumb" />
              </span>
            </button>
          </div>
        </section>

        {/* Section 3: Identity, Categories, Address & Payout UPI */}
        <section className="zvendor-section-card">
          <div className="zvendor-section-head">
            <div className="zvendor-head-title">
              <Store size={18} color="#123524" />
              <h3>{t('stallDetailsLocation')}</h3>
            </div>

            <button
              type="button"
              className="zcheckout-gps-btn"
              onClick={handleDetectStallGPS}
              disabled={locating}
            >
              {locating ? <Loader2 size={13} className="qb-spin" /> : <Navigation size={13} />}
              <span>{locating ? t('detecting') : t('detectGps')}</span>
            </button>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              flexWrap: 'wrap',
              padding: '10px 12px',
              borderRadius: '10px',
              background: latitude && longitude ? '#EDF5F0' : '#FFF7EB',
              color: latitude && longitude ? '#123524' : '#9A4D00',
              fontSize: '12px',
              fontWeight: 600
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <CheckCircle2 size={14} />
              {latitude && longitude
                ? `GPS Saved (${Number(latitude).toFixed(4)}, ${Number(longitude).toFixed(4)})`
                : 'Tap "Detect GPS" above to save your stall location'}
            </span>
            <button
              type="button"
              onClick={() => setShowManualCoords((prev) => !prev)}
              style={{
                border: 'none',
                background: 'transparent',
                color: '#123524',
                fontSize: '12px',
                fontWeight: 600,
                textDecoration: 'underline',
                cursor: 'pointer'
              }}
            >
              {showManualCoords ? 'Hide' : 'Edit manually'}
            </button>
          </div>

          {showManualCoords && (
            <div className="zpartner-row-2">
              <div className="qb-field">
                <label className="qb-field__label">{t('gpsLatitude')}</label>
                <input
                  type="number"
                  step="any"
                  min={-90}
                  max={90}
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  placeholder="e.g. 26.8548"
                  className="qb-field__input qb-field__input--plain"
                />
              </div>
              <div className="qb-field">
                <label className="qb-field__label">{t('gpsLongitude')}</label>
                <input
                  type="number"
                  step="any"
                  min={-180}
                  max={180}
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  placeholder="e.g. 81.0017"
                  className="qb-field__input qb-field__input--plain"
                />
              </div>
            </div>
          )}

          <div className="qb-field">
            <label className="qb-field__label">{t('stallName')} *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="qb-field__input qb-field__input--plain"
            />
          </div>

          <div className="qb-field">
            <label className="qb-field__label">{t('taglineLabel')}</label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="e.g. Garam Masala Maggi, Steamed Momos & Fulki"
              className="qb-field__input qb-field__input--plain"
            />
          </div>

          <div className="qb-field">
            <label className="qb-field__label">{t('aboutStall')}</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="zcheckout-custom-textarea"
            />
          </div>

          <div className="qb-field">
            <label className="qb-field__label">{t('categoriesServed')}</label>
            <input
              type="text"
              value={cuisines}
              onChange={(e) => setCuisines(e.target.value)}
              placeholder="Maggi & Noodles, Momos & Chinese"
              className="qb-field__input qb-field__input--plain"
            />
            <div className="zcheckout-notes-chips">
              {CUISINE_PRESETS.map((c) => {
                const active = cuisines.toLowerCase().includes(c.toLowerCase());
                return (
                  <button
                    key={c}
                    type="button"
                    className={`zcheckout-note-chip ${active ? 'zcheckout-note-chip--active' : ''}`}
                    onClick={() => toggleCuisineChip(c)}
                  >
                    {active ? '✓ ' : '+ '}
                    {c}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="qb-field">
            <label className="qb-field__label">
              <MapPin size={13} /> {t('streetLandmark')}
            </label>
            <input
              type="text"
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              className="qb-field__input qb-field__input--plain"
            />
          </div>

          <div className="zpartner-row-2">
            <div className="qb-field">
              <label className="qb-field__label">{t('city')}</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="qb-field__input qb-field__input--plain"
              />
            </div>
            <div className="qb-field">
              <label className="qb-field__label">{t('pinCode')}</label>
              <input
                type="text"
                value={zipCode}
                onChange={(e) => setZipCode(e.target.value)}
                className="qb-field__input qb-field__input--plain"
              />
            </div>
          </div>

          <div className="zpartner-row-2">
            <div className="qb-field">
              <label className="qb-field__label">{t('state')}</label>
              <input
                type="text"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="qb-field__input qb-field__input--plain"
              />
            </div>
            <div className="qb-field">
              <label className="qb-field__label">{t('contactPhone')}</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="qb-field__input qb-field__input--plain"
              />
            </div>
          </div>

          <div className="qb-field">
            <label className="qb-field__label">
              <Wallet size={13} /> {t('payoutUpiLabel')}
            </label>
            <input
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="e.g. yourname@okaxis or mobile@paytm"
              className="qb-field__input qb-field__input--plain"
            />
          </div>
        </section>

        {/* Live HomePage Card Preview (Right above Save) */}
        <section className="zvendor-section-card">
          <div className="zvendor-section-head">
            <div>
              <h3>{t('livePreview')}</h3>
              <p>{t('liveSettingsPreviewSub')}</p>
            </div>
          </div>
          <div className="zvendor-preview-wrap">
            <RestaurantCard restaurant={livePreviewRestaurant} />
          </div>
        </section>

        {saveError && (
          <div style={{ padding: '10px 12px', borderRadius: '10px', background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', fontSize: '13px', fontWeight: 600 }}>
            {saveError}
          </div>
        )}
        {saveMessage && (
          <div style={{ padding: '10px 12px', borderRadius: '10px', background: '#EBF7EE', border: '1px solid #BBF7D0', color: '#15803D', fontSize: '13px', fontWeight: 600 }}>
            {saveMessage}
          </div>
        )}

        <Button
          variant="primary"
          size="lg"
          type="submit"
          fullWidth
          loading={saving}
          icon={CheckCircle2}
        >
          {isNewVendorSetup ? 'Save & Go to Dashboard' : t('savePublishLive')}
        </Button>
      </form>
    </div>
  );
};

export default VendorRestaurantSettings;
