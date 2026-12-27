import React, { useState } from 'react';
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
  CheckCircle2,
  Utensils
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Button from '../../components/common/Button';

const VendorRegisterPage = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(1); // Step 1: Owner Details, Step 2: Stall Details
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [restaurantName, setRestaurantName] = useState('');
  const [cuisineType, setCuisineType] = useState('Maggi, Momos, Chaat');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('Lucknow');
  const [zipCode, setZipCode] = useState('226010');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleNextStep = (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!name.trim() || !email.trim() || !phone.trim() || password.length < 6) {
      setErrorMsg('Please fill all owner details (password min 6 chars).');
      return;
    }
    setStep(2);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!restaurantName.trim() || !street.trim() || !city.trim()) {
      setErrorMsg('Please fill your stall name and address.');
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
      zipCode: zipCode.trim()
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
            Zero-hassle onboarding for local thelas, chaat corners &amp; food stalls.
          </p>

          <div className="zpartner-steps">
            <div className={`zpartner-step ${step >= 1 ? 'zpartner-step--active' : ''}`}>
              <CheckCircle2 size={14} />
              <span>1. Owner Account</span>
            </div>
            <div className="zpartner-step__line" />
            <div className={`zpartner-step ${step === 2 ? 'zpartner-step--active' : ''}`}>
              <Store size={14} />
              <span>2. Stall Details</span>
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
                  className="zlogin-input zlogin-input--pw"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create password (min 6 chars)"
                />
                <button
                  type="button"
                  className="zlogin-eye-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              <Button
                type="submit"
                variant="primary"
                fullWidth
                size="lg"
                className="zlogin-continue-btn"
              >
                Next: Stall Details
              </Button>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="zlogin-form">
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

              <div className="zlogin-input-wrap">
                <Utensils size={16} className="zlogin-input-icon" />
                <input
                  type="text"
                  required
                  className="zlogin-input"
                  value={cuisineType}
                  onChange={(e) => setCuisineType(e.target.value)}
                  placeholder="Specialties (e.g. Maggi, Momos, Fulki)"
                />
              </div>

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

              <div className="zpartner-row-2">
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
                  required
                  className="zlogin-input zlogin-input--plain"
                  value={zipCode}
                  onChange={(e) => setZipCode(e.target.value)}
                  placeholder="PIN code"
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                fullWidth
                loading={loading}
                size="lg"
                className="zlogin-continue-btn"
              >
                Register Stall &amp; Continue
              </Button>
            </form>
          )}

          <p className="zlogin-signup-text">
            Already registered your stall?{' '}
            <Link to="/login" className="zlogin-signup-inline">
              Partner Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default VendorRegisterPage;
