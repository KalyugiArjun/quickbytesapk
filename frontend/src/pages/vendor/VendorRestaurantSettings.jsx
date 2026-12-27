import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  Store,
  MapPin,
  Clock,
  Bike,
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
  const navigate = useNavigate();

  const bannerInputRef = useRef(null);
  const logoInputRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [restaurantMeta, setRestaurantMeta] = useState(null);

  // Storefront & HomePage Dynamic Fields
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [cuisines, setCuisines] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [zipCode, setZipCode] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [bannerImage, setBannerImage] = useState('');
  const [logo, setLogo] = useState('');
  const [deliveryFee, setDeliveryFee] = useState('15');
  const [minOrderValue, setMinOrderValue] = useState('49');
  const [deliveryTimeMinutes, setDeliveryTimeMinutes] = useState('10');
  const [distanceKm, setDistanceKm] = useState('0.5');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [offerText, setOfferText] = useState('');
  const [openingHours, setOpeningHours] = useState('09:00 AM - 10:30 PM');
  const [announcement, setAnnouncement] = useState('');
  const [upiId, setUpiId] = useState('');
  const [supportsSelfPickup, setSupportsSelfPickup] = useState(true);
  const [hygieneVerified, setHygieneVerified] = useState(true);
  const [isPureVeg, setIsPureVeg] = useState(false);
  const [isOpen, setIsOpen] = useState(true);
  const [isFeatured, setIsFeatured] = useState(true);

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
          setDeliveryFee(String(r.deliveryFee ?? 15));
          setMinOrderValue(String(r.minOrderValue ?? 49));
          setDeliveryTimeMinutes(String(r.deliveryTimeMinutes ?? 10));
          setDistanceKm(String(r.distanceKm ?? 0.5));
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
            const st = [
              addr.road || addr.neighbourhood || addr.suburb,
              addr.suburb && addr.suburb !== addr.city ? addr.suburb : ''
            ]
              .filter(Boolean)
              .join(', ');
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
    if (!name.trim()) {
      showToast('Stall name is required.', 'warning');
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
        minOrderValue: Math.max(0, Number(minOrderValue) || 0),
        deliveryTimeMinutes: Math.max(1, Number(deliveryTimeMinutes) || 10),
        distanceKm: Math.max(0.05, Number(distanceKm) || 0.5),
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
        showToast('Stall updated! Changes are now live on Customer HomePage.', 'success');
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save stall settings', 'error');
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
    minOrderValue: Number(minOrderValue) || 0,
    deliveryTimeMinutes: Number(deliveryTimeMinutes) || 10,
    distanceKm: Number(distanceKm) || 0.5,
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
          Stall <span className="zprof-title-accent">Manager</span>
        </h1>
        <span className={`zsubpage-count-pill ${isOpen ? '' : 'zvendor-pill-closed'}`}>
          {isOpen ? 'OPEN' : 'OFF'}
        </span>
      </div>

      <form onSubmit={handleSaveSettings} className="container zsubpage-container home-stagger-grid">
        {/* Live HomePage Card Preview */}
        <section className="zvendor-section-card">
          <div className="zvendor-section-head">
            <div>
              <h3>Live HomePage Preview</h3>
              <p>Photo, offer, distance, time aur price yahan badalte hi HomePage par dikhega</p>
            </div>
          </div>
          <div className="zvendor-preview-wrap">
            <RestaurantCard restaurant={livePreviewRestaurant} />
          </div>
        </section>

        {/* Section 1: Photos */}
        <section className="zvendor-section-card">
          <div className="zvendor-head-title">
            <Camera size={18} color="#FF8A00" />
            <h3>Stall &amp; Owner Photos</h3>
          </div>

          <div className="zvendor-photo-grid">
            <div className="zvendor-photo-box">
              <label className="qb-field__label">HomePage Banner Photo</label>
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
                  <Camera size={14} /> Upload Photo
                </button>
              </div>
              <input
                type="text"
                value={bannerImage}
                onChange={(e) => setBannerImage(e.target.value)}
                placeholder="Or paste banner photo URL..."
                className="qb-field__input qb-field__input--plain"
              />
            </div>

            <div className="zvendor-photo-box">
              <label className="qb-field__label">Stall / Vendor Profile Photo</label>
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
                    Upload Stall Photo
                  </Button>
                  <small>Square 1:1 photo works best</small>
                </div>
              </div>
              <input
                type="text"
                value={logo}
                onChange={(e) => setLogo(e.target.value)}
                placeholder="Or paste logo photo URL..."
                className="qb-field__input qb-field__input--plain"
              />
            </div>
          </div>
        </section>

        {/* Section 2: Paisa, Distance, Time & HomePage Offer */}
        <section className="zvendor-section-card">
          <div className="zvendor-head-title">
            <IndianRupee size={18} color="#123524" />
            <h3>Paisa, Distance, Time &amp; Offer Badge</h3>
          </div>

          <div className="zvendor-grid-2">
            <div className="qb-field">
              <label className="qb-field__label">Delivery Fee (₹) — 0 for FREE</label>
              <input
                type="number"
                step="any"
                min={0}
                value={deliveryFee}
                onChange={(e) => setDeliveryFee(e.target.value)}
                className="qb-field__input qb-field__input--plain"
              />
            </div>

            <div className="qb-field">
              <label className="qb-field__label">Min Order Value (₹)</label>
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
                <Clock size={13} /> Delivery Time (mins)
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

            <div className="qb-field">
              <label className="qb-field__label">
                <Bike size={13} /> Distance:{' '}
                {Number(distanceKm) > 0
                  ? Number(distanceKm) < 1
                    ? `${Math.round(Number(distanceKm) * 1000)} m`
                    : `${Number(distanceKm).toFixed(2).replace(/\.?0+$/, '')} km`
                  : 'e.g. 0.5 km'}
              </label>
              <input
                type="number"
                step="any"
                min={0.01}
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                className="qb-field__input qb-field__input--plain"
              />
              <div className="zvendor-mini-pills">
                {[
                  { v: '0.3', l: '300m' },
                  { v: '0.5', l: '500m' },
                  { v: '0.8', l: '800m' },
                  { v: '1.0', l: '1 km' }
                ].map((d) => (
                  <button
                    key={d.v}
                    type="button"
                    className={`zvendor-mini-pill ${Number(distanceKm) === Number(d.v) ? 'active' : ''}`}
                    onClick={() => setDistanceKm(d.v)}
                  >
                    {d.l}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="qb-field">
            <label className="qb-field__label">
              <Tag size={13} /> HomePage Offer Badge Text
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
              <Clock size={13} /> Stall Opening &amp; Closing Timing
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
              <Megaphone size={13} /> Customer Notice / Live Announcement (Optional)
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
                  <Power size={14} /> Stall Status ({isOpen ? 'Open & Taking Orders' : 'Closed'})
                </strong>
                <small>Closed karne par HomePage par &quot;Currently Closed&quot; badge dikhega</small>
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
                  <Leaf size={14} /> 100% Pure Vegetarian Stall
                </strong>
                <small>HomePage &amp; VEG filter me Green Pure Veg badge show hoga</small>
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
                  <Sparkles size={14} /> Show in HomePage Spotlight Carousel
                </strong>
                <small>Featured karne par aapka stall top spotlight banner me aayega</small>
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
                  <Store size={14} /> Allow Self Pickup (Thele Se ₹0)
                </strong>
                <small>Customers stall se khud packed order le ja sakte hain</small>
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
                  <ShieldCheck size={14} /> Hygiene &amp; Fresh Batch Guarantee
                </strong>
                <small>Customer ko aapke stall par Hygiene badge dikhega</small>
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
              <h3>Stall Details, Location &amp; Payout UPI</h3>
            </div>

            <button
              type="button"
              className="zcheckout-gps-btn"
              onClick={handleDetectStallGPS}
              disabled={locating}
            >
              {locating ? <Loader2 size={13} className="qb-spin" /> : <Navigation size={13} />}
              <span>{locating ? 'Detecting...' : 'Detect GPS'}</span>
            </button>
          </div>

          <div className="zpartner-row-2">
            <div className="qb-field">
              <label className="qb-field__label">GPS Latitude</label>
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
              <label className="qb-field__label">GPS Longitude</label>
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

          <div className="qb-field">
            <label className="qb-field__label">Stall / Thela Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="qb-field__input qb-field__input--plain"
            />
          </div>

          <div className="qb-field">
            <label className="qb-field__label">Tagline / Specialty Pitch</label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="e.g. Garam Masala Maggi, Steamed Momos & Fulki"
              className="qb-field__input qb-field__input--plain"
            />
          </div>

          <div className="qb-field">
            <label className="qb-field__label">About Your Stall</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="zcheckout-custom-textarea"
            />
          </div>

          <div className="qb-field">
            <label className="qb-field__label">Categories Served (Tap chips or type)</label>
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
              <MapPin size={13} /> Stall Street / Chauraha / Landmark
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
              <label className="qb-field__label">City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="qb-field__input qb-field__input--plain"
              />
            </div>
            <div className="qb-field">
              <label className="qb-field__label">PIN Code</label>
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
              <label className="qb-field__label">State</label>
              <input
                type="text"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="qb-field__input qb-field__input--plain"
              />
            </div>
            <div className="qb-field">
              <label className="qb-field__label">Contact Phone</label>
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
              <Wallet size={13} /> Payout UPI ID (Auto-fills in Earnings Withdraw)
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

        <Button
          variant="primary"
          size="lg"
          type="submit"
          fullWidth
          loading={saving}
          icon={CheckCircle2}
        >
          Save &amp; Publish Live to HomePage
        </Button>
      </form>
    </div>
  );
};

export default VendorRestaurantSettings;
