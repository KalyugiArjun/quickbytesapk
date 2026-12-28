import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Store,
  User,
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  MapPin,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Camera,
  Navigation,
  Loader2,
  Leaf,
  Clock
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Button from '../../components/common/Button';
import { compressImageFile } from '../../utils/imageCompress';

const CUISINE_PRESETS = [
  'Maggi & Noodles',
  'Momos & Chinese',
  'Fulki & Chaat',
  'Samosa & Kachori',
  'Chai & Lassi',
  'Burger & Rolls',
  'Biryani & Pulao',
  'Desi Sweets'
];

const HOURS_PRESETS = [
  '09:00 AM - 10:00 PM',
  '11:00 AM - 11:00 PM',
  '04:00 PM - 11:00 PM'
];

const VendorRegisterPage = () => {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [step, setStep] = useState(1); // Step 1: Owner Account, Step 2: Stall + Auto-GPS + Photo

  // Step 1: Owner details
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Step 2: Stall details
  const [restaurantName, setRestaurantName] = useState('');
  const [cuisineType, setCuisineType] = useState('Maggi & Noodles, Momos & Chinese');
  const [stallPhoto, setStallPhoto] = useState('');
  const [isPureVeg, setIsPureVeg] = useState(true);
  const [openingHours, setOpeningHours] = useState('09:00 AM - 10:00 PM');

  // Auto-GPS Location
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [zipCode, setZipCode] = useState('');
  const [latitude, setLatitude] = useState(null);
  const [longitude, setLongitude] = useState(null);
  const [locating, setLocating] = useState(false);
  const [gpsStatus, setGpsStatus] = useState('idle'); // 'idle' | 'ready' | 'error'
  const [gpsMessage, setGpsMessage] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const detectStallLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('error');
      setGpsMessage('GPS unavailable on this device. Enter your stall address below.');
      return;
    }

    setLocating(true);
    setGpsMessage('Detecting your stall GPS location...');

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setLatitude(lat);
        setLongitude(lng);
        setGpsStatus('ready');
        setGpsMessage(`GPS Saved: ${lat}, ${lng}`);

        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&addressdetails=1`,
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
            if (addr.city || addr.town || addr.village) {
              setCity(addr.city || addr.town || addr.village);
            }
            if (addr.state) setStateName(addr.state);
            if (addr.postcode) setZipCode(addr.postcode);
          }
        } catch {
          // Coordinates still saved even if reverse-geocode fails
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        setGpsStatus('error');
        setGpsMessage('Location permission denied. Tap Retry GPS or enter address manually.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, []);

  // Automatically fetch stall GPS when entering Step 2
  useEffect(() => {
    if (step === 2 && gpsStatus === 'idle') {
      detectStallLocation();
    }
  }, [step, gpsStatus, detectStallLocation]);

  const toggleCuisine = (item) => {
    const parts = cuisineType
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.includes(item)) {
      setCuisineType(parts.filter((s) => s !== item).join(', '));
    } else {
      setCuisineType([...parts, item].join(', '));
    }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file', 'warning');
      return;
    }
    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 900,
        maxHeight: 600,
        quality: 0.78
      });
      setStallPhoto(compressed);
      showToast('Stall photo added!', 'success');
    } catch {
      showToast('Could not process image. Try another photo.', 'error');
    }
  };

  const handleNextStep = (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!name.trim() || !email.trim() || !phone.trim() || password.length < 6) {
      setErrorMsg('Please fill all owner details (password min 6 characters).');
      return;
    }
    setStep(2);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!restaurantName.trim() || !street.trim() || !city.trim()) {
      setErrorMsg('Please enter your stall name and address.');
      return;
    }

    setLoading(true);
    const res = await register({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      password,
      role: 'vendor',
      restaurantName: restaurantName.trim(),
      cuisineType,
      street: street.trim(),
      city: city.trim(),
      state: stateName.trim() || 'Uttar Pradesh',
      zipCode: zipCode.trim(),
      latitude,
      longitude,
      bannerImage: stallPhoto || undefined,
      logo: stallPhoto || undefined,
      isPureVeg,
      openingHours: openingHours.trim() || '09:00 AM - 10:00 PM'
    });
    setLoading(false);

    if (res?.success) {
      navigate('/vendor/dashboard');
    } else if (res?.message) {
      setErrorMsg(res.message);
    }
  };

  return (
    <div className="zlogin-page">
      <div className="zlogin-shell zpartner-shell">
        <div className="zpartner-hero">
          <div className="zpartner-hero__top">
            <button
              type="button"
              className="zpartner-back"
              onClick={() => (step === 2 ? setStep(1) : navigate('/register'))}
            >
              <ArrowLeft size={16} />
              <span>{step === 2 ? 'Back' : 'Customer App'}</span>
            </button>

            <span className="zpartner-badge">PARTNER PORTAL</span>
          </div>

          <img
            src="/thequickbites-logo.png"
            alt="TheQuickBites Partner"
            className="zpartner-logo"
          />
          <h1 className="zpartner-title">Grow Your Street Food Stall</h1>
          <p className="zpartner-sub">
            2 easy steps — register your thela, auto-detect GPS &amp; go live!
          </p>

          <div className="zpartner-steps">
            <div className={`zpartner-step ${step >= 1 ? 'zpartner-step--active' : ''}`}>
              <CheckCircle2 size={14} />
              <span>1. Owner Account</span>
            </div>
            <div className="zpartner-step__line" />
            <div className={`zpartner-step ${step === 2 ? 'zpartner-step--active' : ''}`}>
              <Store size={14} />
              <span>2. Stall &amp; GPS</span>
            </div>
          </div>
        </div>

        <div className="zlogin-body zlogin-body--arch">
          {errorMsg && <div className="zlogin-error">{errorMsg}</div>}

          {step === 1 ? (
            <form onSubmit={handleNextStep} className="zlogin-form">
              <div className="zlogin-input-wrap">
                <User size={16} className="zlogin-input-icon" />
                <input
                  type="text"
                  required
                  className="zlogin-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Owner full name (e.g. Raju Yadav)"
                />
              </div>

              <div className="zlogin-input-wrap">
                <Mail size={16} className="zlogin-input-icon" />
                <input
                  type="email"
                  required
                  className="zlogin-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Owner email address"
                />
              </div>

              <div className="zlogin-input-wrap">
                <Phone size={16} className="zlogin-input-icon" />
                <input
                  type="tel"
                  required
                  className="zlogin-input"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Mobile number (+91 98765 43210)"
                />
              </div>

              <div className="zlogin-input-wrap">
                <Lock size={16} className="zlogin-input-icon" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  className="zlogin-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create password (min 6 chars)"
                />
                <button
                  type="button"
                  className="zlogin-eye-btn"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              <Button type="submit" variant="primary" size="lg" fullWidth>
                <span>Next: Stall Details &amp; Location</span>
                <ArrowRight size={17} />
              </Button>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="zlogin-form">
              {/* Stall Photo Upload Card */}
              <div
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
                }}
                style={{
                  width: '100%',
                  border: '1.5px dashed #C7D2CC',
                  borderRadius: '14px',
                  padding: stallPhoto ? '8px' : '14px',
                  background: '#FAF8F3',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  cursor: 'pointer',
                  textAlign: 'left'
                }}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  style={{ display: 'none' }}
                />
                {stallPhoto ? (
                  <img
                    src={stallPhoto}
                    alt="Stall preview"
                    style={{ width: '64px', height: '64px', borderRadius: '10px', objectFit: 'cover', flexShrink: 0 }}
                  />
                ) : (
                  <div
                    style={{
                      width: '52px',
                      height: '52px',
                      borderRadius: '12px',
                      background: '#EBF7EE',
                      color: '#123524',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    <Camera size={22} />
                  </div>
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <strong style={{ display: 'block', fontSize: '13px', color: '#1C1C1C' }}>
                    {stallPhoto ? 'Stall Photo Added (Tap to change)' : 'Upload Stall / Thela Photo'}
                  </strong>
                  <small style={{ display: 'block', fontSize: '11.5px', color: '#6B7280' }}>
                    Camera ya Gallery se clear photo chunein
                  </small>
                </div>
              </div>

              {/* Stall Name */}
              <div className="zlogin-input-wrap">
                <Store size={16} className="zlogin-input-icon" />
                <input
                  type="text"
                  required
                  className="zlogin-input"
                  value={restaurantName}
                  onChange={(e) => setRestaurantName(e.target.value)}
                  placeholder="Stall / Thela Name (e.g. Raju Maggi Corner)"
                />
              </div>

              {/* Categories Chips */}
              <div style={{ width: '100%', textAlign: 'left' }}>
                <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#4B5563', marginBottom: '6px' }}>
                  Categories (Tap to select)
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {CUISINE_PRESETS.map((c) => {
                    const active = cuisineType.toLowerCase().includes(c.toLowerCase());
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => toggleCuisine(c)}
                        style={{
                          border: active ? '1px solid #123524' : '1px solid #E5E0D5',
                          background: active ? '#123524' : '#FAF8F3',
                          color: active ? '#FFFFFF' : '#374151',
                          fontSize: '11.5px',
                          fontWeight: 700,
                          padding: '5px 10px',
                          borderRadius: '999px',
                          cursor: 'pointer'
                        }}
                      >
                        {active ? '✓ ' : '+ '}
                        {c}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Pure Veg Switch */}
              <button
                type="button"
                onClick={() => setIsPureVeg(!isPureVeg)}
                style={{
                  width: '100%',
                  border: '1px solid #E5E0D5',
                  borderRadius: '12px',
                  padding: '10px 12px',
                  background: isPureVeg ? '#EBF7EE' : '#FAF8F3',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  cursor: 'pointer'
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 700, color: '#123524' }}>
                  <Leaf size={16} /> 100% Pure Veg Stall
                </span>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 800,
                    padding: '3px 9px',
                    borderRadius: '999px',
                    background: isPureVeg ? '#16A34A' : '#D1D5DB',
                    color: '#FFFFFF'
                  }}
                >
                  {isPureVeg ? 'ON' : 'OFF'}
                </span>
              </button>

              {/* Opening Hours */}
              <div className="zlogin-input-wrap">
                <Clock size={16} className="zlogin-input-icon" />
                <input
                  type="text"
                  className="zlogin-input"
                  value={openingHours}
                  onChange={(e) => setOpeningHours(e.target.value)}
                  placeholder="Opening Hours (e.g. 09:00 AM - 10:00 PM)"
                />
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', width: '100%', marginTop: '-4px' }}>
                {HOURS_PRESETS.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setOpeningHours(h)}
                    style={{
                      border: '1px solid #E5E0D5',
                      background: openingHours === h ? '#FFF4E8' : '#FFFFFF',
                      color: openingHours === h ? '#C2410C' : '#4B5563',
                      fontSize: '10.5px',
                      fontWeight: 700,
                      padding: '4px 8px',
                      borderRadius: '999px',
                      cursor: 'pointer'
                    }}
                  >
                    {h}
                  </button>
                ))}
              </div>

              {/* Auto-GPS Status Bar + Refresh Button */}
              <div
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  padding: '9px 11px',
                  borderRadius: '12px',
                  background: gpsStatus === 'ready' ? '#EBF7EE' : '#FEF3C7',
                  color: gpsStatus === 'ready' ? '#1B873F' : '#92400E',
                  fontSize: '11.5px',
                  fontWeight: 700
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', textAlign: 'left', flex: 1 }}>
                  {locating ? <Loader2 size={14} className="qb-spin" /> : <Navigation size={14} />}
                  {gpsMessage || 'Tap Detect GPS to auto-fill stall location'}
                </span>
                <button
                  type="button"
                  onClick={detectStallLocation}
                  disabled={locating}
                  style={{
                    border: 'none',
                    borderRadius: '999px',
                    padding: '5px 10px',
                    background: '#123524',
                    color: '#FFFFFF',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    flexShrink: 0
                  }}
                >
                  {locating ? '...' : 'Detect GPS'}
                </button>
              </div>

              {/* Address Auto-filled from GPS */}
              <div className="zlogin-input-wrap">
                <MapPin size={16} className="zlogin-input-icon" />
                <input
                  type="text"
                  required
                  className="zlogin-input"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="Stall street / market landmark"
                />
              </div>

              <div className="zpartner-row-2" style={{ width: '100%' }}>
                <input
                  type="text"
                  required
                  className="zlogin-input zlogin-input--plain"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City"
                />
                <input
                  type="text"
                  className="zlogin-input zlogin-input--plain"
                  value={zipCode}
                  onChange={(e) => setZipCode(e.target.value)}
                  placeholder="PIN Code"
                />
              </div>

              <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
                Register Stall &amp; Go Live
              </Button>
            </form>
          )}

          <p className="zlogin-switch">
            Already registered your stall?{' '}
            <Link to="/login" className="zlogin-switch__link">
              Partner Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default VendorRegisterPage;
