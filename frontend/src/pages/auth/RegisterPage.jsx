import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User, Mail, Lock, Phone, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Button from '../../components/common/Button';

const RegisterPage = () => {
  const { register, googleLogin } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!name.trim() || !email.trim() || !phone.trim() || password.length < 6) {
      setErrorMsg('Please fill all fields (password must be at least 6 characters).');
      return;
    }

    setLoading(true);
    const res = await register({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      password,
      role: 'customer'
    });
    setLoading(false);

    if (res?.success) {
      navigate('/');
    } else if (res?.message) {
      setErrorMsg(res.message);
    }
  };

  const handleSocialSignup = (provider) => {
    if (provider === 'Google') {
      const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
      if (clientId && window.google?.accounts?.oauth2) {
        const tokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: 'openid email profile',
          prompt: 'select_account',
          callback: async (tokenResponse) => {
            if (!tokenResponse?.access_token) return;
            setLoading(true);
            const res = await googleLogin({ accessToken: tokenResponse.access_token });
            setLoading(false);
            if (res?.success) navigate('/');
          }
        });
        tokenClient.requestAccessToken();
        return;
      }
      showToast('Google sign-up is not configured on this build. Please use the form above.', 'info');
      return;
    }
    showToast(`${provider} quick sign-up is coming soon. Please use the form above.`, 'info');
  };

  return (
    <div className="zlogin-page">
      <div className="zlogin-shell">
        {/* Same Forest-Green Arch Hero as LoginPage */}
        <div className="zlogin-hero">
          <img
            src="https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=300&q=80"
            alt=""
            className="zlogin-plate zlogin-plate--tl"
          />
          <img
            src="https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=300&q=80"
            alt=""
            className="zlogin-plate zlogin-plate--tr"
          />
          <img
            src="https://images.unsplash.com/photo-1612929633738-8fe44f7ec841?auto=format&fit=crop&w=300&q=80"
            alt=""
            className="zlogin-plate zlogin-plate--bl"
          />
          <img
            src="https://images.unsplash.com/photo-1606491956689-2ea866880c84?auto=format&fit=crop&w=300&q=80"
            alt=""
            className="zlogin-plate zlogin-plate--br"
          />

          <button type="button" className="zlogin-skip" onClick={() => navigate('/')}>
            Skip
          </button>

          <div className="zlogin-brand-card">
            <img
              src="/thequickbites-logo.png"
              alt="TheQuickBites"
              className="zlogin-brand-img"
            />
          </div>
        </div>

        {/* Convex Curved White Sheet */}
        <div className="zlogin-body zlogin-body--arch">
          <h1 className="zlogin-headline">
            Create Your Account
          </h1>

          <div className="zlogin-divider">
            <span>Sign up to order street food</span>
          </div>

          {errorMsg && <div className="zlogin-error">{errorMsg}</div>}

          <form onSubmit={handleSubmit} className="zlogin-form">
            <div className="zlogin-input-wrap">
              <User size={16} className="zlogin-input-icon" />
              <input
                type="text"
                required
                className="zlogin-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name (e.g. Aarav Sharma)"
              />
            </div>

            <div className="zlogin-input-wrap">
              <Mail size={16} className="zlogin-input-icon" />
              <input
                type="email"
                required
                autoComplete="email"
                className="zlogin-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email address"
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
                autoComplete="new-password"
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
              variant="primary"
              type="submit"
              fullWidth
              loading={loading}
              size="lg"
              className="zlogin-continue-btn"
            >
              Create Account
            </Button>
          </form>

          <div className="zlogin-divider zlogin-divider--sm">
            <span>or</span>
          </div>

          <div className="zlogin-social-row">
            <button
              type="button"
              className="zlogin-social-btn"
              onClick={() => handleSocialSignup('Google')}
              aria-label="Sign up with Google"
            >
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M12 5c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.49 14.97 0.5 12 0.5 7.39 0.5 3.41 3.14 1.47 6.96l3.66 2.84C6.01 7.21 8.77 5 12 5z"
                />
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.71 2.88c2.17-2 3.71-4.94 3.71-8.7z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.13 14.2c-.22-.66-.35-1.36-.35-2.2s.13-1.54.35-2.2L1.47 6.96C.53 8.83 0 10.86 0 12s.53 3.17 1.47 5.04l3.66-2.84z"
                />
                <path
                  fill="#34A853"
                  d="M12 23.5c3.24 0 5.95-1.07 7.94-2.9l-3.71-2.88c-1.07.72-2.45 1.15-4.23 1.15-3.23 0-5.99-2.21-6.87-5.17l-3.66 2.84C3.41 20.86 7.39 23.5 12 23.5z"
                />
              </svg>
            </button>

            <button
              type="button"
              className="zlogin-social-btn"
              onClick={() => handleSocialSignup('Apple')}
              aria-label="Sign up with Apple"
            >
              <svg viewBox="0 0 24 24" width="22" height="22" fill="#1C1C1C" aria-hidden="true">
                <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
              </svg>
            </button>
          </div>

          <p className="zlogin-signup-text">
            Already have an account?{' '}
            <Link to="/login" className="zlogin-signup-inline">
              Log in
            </Link>
          </p>

          <Link to="/vendor/register" className="zlogin-partner-cta">
            Own a street food stall? <strong>Partner with us →</strong>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
