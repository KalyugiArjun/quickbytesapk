import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import api from '../../services/api';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';

const maskEmail = (email) => {
  const [name, domain] = String(email || '').split('@');
  if (!name || !domain) return email;
  const visible = name.slice(0, 2);
  return `${visible}${'*'.repeat(Math.max(2, name.length - 2))}@${domain}`;
};

const PENDING_OTP_KEY = 'tqb_pending_otp_login';

const readPendingOtp = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(PENDING_OTP_KEY) || 'null');
    if (raw && raw.email && raw.expiresAt > Date.now()) {
      return raw;
    }
    localStorage.removeItem(PENDING_OTP_KEY);
    return null;
  } catch {
    return null;
  }
};

const LoginPage = () => {
  const { sendLoginOtp, verifyLoginOtp, googleLogin, isAuthenticated, user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const initialPending = readPendingOtp();
  const [step, setStep] = useState(initialPending ? 'otp' : 'credentials');
  const [email, setEmail] = useState(initialPending?.email || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const otpRefs = useRef([]);
  const [resendTimer, setResendTimer] = useState(0);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Forgot password modal
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSending, setForgotSending] = useState(false);

  const redirectPath = location.state?.from || '/';

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = setTimeout(() => setResendTimer((prev) => prev - 1), 1000);
    return () => clearTimeout(t);
  }, [resendTimer]);

  const navigateByRole = (loggedInUser) => {
    if (loggedInUser?.role === 'vendor') {
      navigate('/vendor/dashboard', { replace: true });
    } else if (loggedInUser?.role === 'admin') {
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setErrorMsg('Admin Panel keval Laptop / Desktop (1024px+) par hi login ho sakta hai.');
        return;
      }
      navigate('/admin/dashboard', { replace: true });
    } else {
      navigate('/', { replace: true });
    }
  };

  useEffect(() => {
    if (isAuthenticated && user) {
      navigateByRole(user);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, user]);

  const handleSendOtp = async (e) => {
    e?.preventDefault();
    setErrorMsg('');
    if (!email.trim() || !password) {
      setErrorMsg('Please enter both your registered email and password.');
      return;
    }

    setLoading(true);
    const res = await sendLoginOtp(email.trim(), password);
    setLoading(false);

    if (res?.success) {
      if (res.directLogin && res.user) {
        navigateByRole(res.user);
        return;
      }
      try {
        localStorage.setItem(
          PENDING_OTP_KEY,
          JSON.stringify({ email: email.trim(), expiresAt: Date.now() + 5 * 60 * 1000 })
        );
      } catch {
        // Ignore storage errors
      }
      setStep('otp');
      setOtpDigits(['', '', '', '', '', '']);
      setResendTimer(15);
      setTimeout(() => otpRefs.current[0]?.focus(), 80);
    } else if (res?.message) {
      setErrorMsg(res.message);
    }
  };

  const handleOtpChange = (index, value) => {
    const clean = value.replace(/\D/g, '');
    if (!clean) {
      const next = [...otpDigits];
      next[index] = '';
      setOtpDigits(next);
      return;
    }

    if (clean.length > 1) {
      const pasted = clean.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      pasted.forEach((d, idx) => {
        next[idx] = d;
      });
      setOtpDigits(next);
      const focusIdx = Math.min(5, pasted.length - 1);
      otpRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...otpDigits];
    next[index] = clean;
    setOtpDigits(next);
    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const otp = otpDigits.join('');
    if (otp.length < 6) {
      setErrorMsg('Please enter the complete 6-digit OTP sent to your email.');
      return;
    }

    setLoading(true);
    const res = await verifyLoginOtp(email.trim(), otp);
    setLoading(false);

    if (res?.success) {
      localStorage.removeItem(PENDING_OTP_KEY);
      navigateByRole(res.user);
    } else if (res?.message) {
      setErrorMsg(res.message);
    }
  };

  const handleSocialAuth = (provider) => {
    setErrorMsg('');
    if (provider === 'Google') {
      // Prevent broken Google GSI popup blank screen (gsi/transform) inside Capacitor native APK
      const isNativeApp = Boolean(window.Capacitor?.isNativePlatform?.());
      if (isNativeApp) {
        const msg = 'Please log in with Email & OTP in the mobile app. Google Sign-In is available on web.';
        setErrorMsg(msg);
        showToast(msg, 'info');
        return;
      }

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
            if (res?.success) {
              navigateByRole(res.user);
            }
          }
        });
        tokenClient.requestAccessToken();
        return;
      }
      showToast('Google sign-in is not configured on this build. Please use Email & OTP.', 'info');
      return;
    }

    showToast(`${provider} quick sign-in is coming soon. Please sign in with Email & OTP.`, 'info');
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    if (!forgotEmail.trim()) return;
    setForgotSending(true);
    try {
      const res = await api.post('/auth/forgot-password', { email: forgotEmail.trim() });
      showToast(res.data?.message || 'Password reset link sent to your email.', 'success');
      setForgotOpen(false);
      setForgotEmail('');
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not send reset email.', 'error');
    } finally {
      setForgotSending(false);
    }
  };

  return (
    <div className="zlogin-page">
      <div className="zlogin-shell">
        {/* Top Forest-Green Hero with 4 Corner Plates & Smooth Arch Curve */}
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

        {/* Convex Curved White Sheet Overlapping Hero */}
        <div className="zlogin-body zlogin-body--arch">
          <h1 className="zlogin-headline">
            India&apos;s #1 Street Food
            <br />
            &amp; Local Stalls App
          </h1>

          <div className="zlogin-divider">
            <span>{step === 'credentials' ? 'Log in with Email & OTP' : 'Login with OTP'}</span>
          </div>

          {errorMsg && <div className="zlogin-error">{errorMsg}</div>}

          {step === 'credentials' ? (
            <form onSubmit={handleSendOtp} className="zlogin-form">
              <div className="zlogin-input-wrap">
                <Mail size={16} className="zlogin-input-icon" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  className="zlogin-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your registered email"
                />
              </div>

              <div className="zlogin-input-wrap">
                <Lock size={16} className="zlogin-input-icon" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  className="zlogin-input zlogin-input--pw"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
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

              <div className="zlogin-forgot-row">
                <button
                  type="button"
                  className="zlogin-forgot-link"
                  onClick={() => {
                    setForgotEmail(email);
                    setForgotOpen(true);
                  }}
                >
                  Forgot password?
                </button>
              </div>

              <Button
                type="submit"
                variant="primary"
                fullWidth
                loading={loading}
                size="lg"
                className="zlogin-continue-btn"
              >
                Send OTP
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="zlogin-form">
              <button
                type="button"
                className="zlogin-mode-back"
                onClick={() => {
                  localStorage.removeItem(PENDING_OTP_KEY);
                  setStep('credentials');
                  setErrorMsg('');
                }}
              >
                <ArrowLeft size={14} />
                <span>Change email</span>
              </button>

              <p className="zlogin-otp-sub">
                To verify your account, please enter the 6-digit OTP we sent to{' '}
                <strong>{maskEmail(email)}</strong>
              </p>

              <div className="zlogin-otp-grid">
                {otpDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      otpRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={digit}
                    onChange={(e) => handleOtpChange(idx, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                    className="zlogin-otp-box"
                    aria-label={`OTP digit ${idx + 1}`}
                  />
                ))}
              </div>

              <Button
                type="submit"
                variant="primary"
                fullWidth
                loading={loading}
                size="lg"
                className="zlogin-continue-btn"
              >
                Verify &amp; Login
              </Button>

              <button
                type="button"
                className="zlogin-resend-btn"
                disabled={resendTimer > 0 || loading}
                onClick={handleSendOtp}
              >
                {resendTimer > 0 ? `Resend OTP in ${resendTimer}s` : 'Resend OTP'}
              </button>

              <span className="zlogin-otp-validity">Valid for 10 minutes</span>
            </form>
          )}

          <div className="zlogin-divider zlogin-divider--sm">
            <span>or</span>
          </div>

          {/* Google & Apple Sign-In */}
          <div className="zlogin-social-row">
            <button
              type="button"
              className="zlogin-social-btn"
              onClick={() => handleSocialAuth('Google')}
              aria-label="Continue with Google"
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
              onClick={() => handleSocialAuth('Apple')}
              aria-label="Continue with Apple"
            >
              <svg viewBox="0 0 24 24" width="22" height="22" fill="#1C1C1C" aria-hidden="true">
                <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
              </svg>
            </button>
          </div>

          <p className="zlogin-signup-text">
            New to TheQuickBites?{' '}
            <Link to="/register" className="zlogin-signup-inline">
              Sign up
            </Link>
          </p>

          <p className="zlogin-legal">
            By continuing, you agree to our{' '}
            <Link to="/terms?tab=terms" style={{ color: '#123524', fontWeight: 600, textDecoration: 'underline' }}>
              Terms of Service
            </Link>{' '}
            •{' '}
            <Link to="/terms?tab=privacy" style={{ color: '#123524', fontWeight: 600, textDecoration: 'underline' }}>
              Privacy Policy
            </Link>{' '}
            •{' '}
            <Link to="/terms?tab=refunds" style={{ color: '#123524', fontWeight: 600, textDecoration: 'underline' }}>
              Refunds &amp; Hygiene
            </Link>
          </p>
        </div>
      </div>

      <Modal
        isOpen={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Reset your password"
      >
        <form onSubmit={handleForgotSubmit} className="tqb-forgot-form">
          <p className="tqb-forgot-desc">
            Enter your registered email address and we will send you a password reset link.
          </p>
          <div className="qb-field">
            <label className="qb-field__label" htmlFor="forgot-email">
              Email address
            </label>
            <div className="qb-field__input-wrap">
              <Mail size={16} className="qb-field__icon" />
              <input
                id="forgot-email"
                type="email"
                required
                className="qb-field__input"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
          </div>
          <Button type="submit" variant="primary" fullWidth loading={forgotSending}>
            Send Reset Link
          </Button>
        </form>
      </Modal>
    </div>
  );
};

export default LoginPage;
