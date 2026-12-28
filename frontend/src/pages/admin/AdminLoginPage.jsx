import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Mail, Lock, Eye, EyeOff, Laptop } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Button from '../../components/common/Button';

const AdminLoginPage = () => {
  const { user, isAuthenticated, sendLoginOtp, verifyLoginOtp, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [step, setStep] = useState('credentials'); // 'credentials' | 'otp'
  const [otp, setOtp] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [isLaptop, setIsLaptop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  useEffect(() => {
    const onResize = () => setIsLaptop(window.innerWidth >= 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (isAuthenticated && user?.role === 'admin') {
      navigate('/admin/dashboard', { replace: true });
    }
  }, [isAuthenticated, user?.role, navigate]);

  const handleSubmitCredentials = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!isLaptop) {
      setErrorMsg('Admin Portal can only be accessed on a Laptop / Desktop (1024px+).');
      return;
    }
    if (!email.trim() || !password) {
      setErrorMsg('Please enter your admin email and password.');
      return;
    }

    setLoading(true);
    try {
      const res = await sendLoginOtp(email.trim(), password);
      if (res?.success) {
        if (res.directLogin && res.user) {
          if (res.user.role !== 'admin') {
            logout();
            setErrorMsg('Access denied. This login URL is strictly for Admin accounts.');
            return;
          }
          navigate('/admin/dashboard', { replace: true });
          return;
        }
        setStep('otp');
      } else {
        setErrorMsg(res?.message || 'Invalid admin credentials.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (otp.trim().length !== 6) {
      setErrorMsg('Please enter the 6-digit verification OTP.');
      return;
    }

    setLoading(true);
    try {
      const res = await verifyLoginOtp(email.trim(), otp.trim());
      if (res?.success && res.user) {
        if (res.user.role !== 'admin') {
          logout();
          setErrorMsg('Access denied. This login URL is strictly for Admin accounts.');
          setStep('credentials');
          return;
        }
        navigate('/admin/dashboard', { replace: true });
      } else {
        setErrorMsg(res?.message || 'Invalid or expired OTP.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#123524',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px'
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '420px',
          background: '#FAF8F3',
          borderRadius: '20px',
          padding: '32px 28px',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.35)'
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', marginBottom: '24px' }}>
          <span
            style={{
              width: '52px',
              height: '52px',
              borderRadius: '14px',
              background: '#123524',
              color: '#FF8A00',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '12px'
            }}
          >
            <ShieldCheck size={26} />
          </span>
          <h1 style={{ margin: '0 0 6px', fontSize: '22px', fontWeight: 700, color: '#123524' }}>
            TheQuickBites Admin
          </h1>
          <p style={{ margin: 0, fontSize: '13px', color: '#5C625E' }}>
            Restricted Command Center • Authorized Admins Only
          </p>
        </div>

        {!isLaptop && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 12px',
              borderRadius: '10px',
              background: '#FFF7EB',
              border: '1px solid #F3C892',
              color: '#9A4D00',
              fontSize: '12px',
              fontWeight: 600,
              marginBottom: '16px'
            }}
          >
            <Laptop size={16} style={{ flexShrink: 0 }} />
            <span>Please open this URL on a Laptop / Desktop (width 1024px+).</span>
          </div>
        )}

        {errorMsg && (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: '10px',
              background: '#FEF2F2',
              border: '1px solid #FECACA',
              color: '#B91C1C',
              fontSize: '13px',
              marginBottom: '16px'
            }}
          >
            {errorMsg}
          </div>
        )}

        {step === 'credentials' ? (
          <form onSubmit={handleSubmitCredentials} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="qb-field">
              <label className="qb-field__label">Admin Email</label>
              <div style={{ position: 'relative' }}>
                <Mail
                  size={16}
                  color="#5C625E"
                  style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@thequickbites.in"
                  className="qb-field__input"
                  style={{ paddingLeft: '38px' }}
                />
              </div>
            </div>

            <div className="qb-field">
              <label className="qb-field__label">Password</label>
              <div style={{ position: 'relative' }}>
                <Lock
                  size={16}
                  color="#5C625E"
                  style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="qb-field__input"
                  style={{ paddingLeft: '38px', paddingRight: '40px' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label="Toggle password visibility"
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    border: 'none',
                    background: 'transparent',
                    color: '#5C625E',
                    cursor: 'pointer'
                  }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <Button type="submit" variant="primary" size="lg" fullWidth loading={loading} disabled={!isLaptop}>
              Sign In to Admin Panel
            </Button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <p style={{ margin: 0, fontSize: '13px', color: '#5C625E', textAlign: 'center' }}>
              Enter the 6-digit OTP sent to <strong>{email}</strong>
            </p>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              placeholder="000000"
              className="qb-field__input qb-field__input--plain"
              style={{ textAlign: 'center', fontSize: '20px', letterSpacing: '8px', fontWeight: 700 }}
            />
            <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
              Verify &amp; Enter Admin
            </Button>
            <button
              type="button"
              onClick={() => {
                setStep('credentials');
                setOtp('');
                showToast('Back to credentials', 'info');
              }}
              style={{
                border: 'none',
                background: 'transparent',
                color: '#123524',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              Change email
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default AdminLoginPage;
