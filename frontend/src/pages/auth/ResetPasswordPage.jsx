import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Lock, ArrowLeft, CheckCircle2 } from 'lucide-react';
import api from '../../services/api';
import Button from '../../components/common/Button';
import { useToast } from '../../context/ToastContext';

const ResetPasswordPage = () => {
  const { token } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 6) {
      showToast('Password must be at least 6 characters', 'warning');
      return;
    }
    if (password !== confirmPassword) {
      showToast('Passwords do not match', 'warning');
      return;
    }

    setLoading(true);
    try {
      const res = await api.put(`/auth/reset-password/${token}`, { password });
      if (res.data?.success) {
        if (res.data.token && res.data.user) {
          localStorage.setItem('quickbite_token', res.data.token);
          localStorage.setItem('quickbite_user', JSON.stringify(res.data.user));
        }
        setDone(true);
        showToast('Password reset successful!', 'success');
        setTimeout(() => {
          window.location.href = '/';
        }, 1200);
      }
    } catch (err) {
      showToast(
        err.response?.data?.message || 'Reset link is invalid or expired',
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="qb-auth-page" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', background: '#FAF8F3' }}>
      <div style={{ width: '100%', maxWidth: '420px', background: '#FFFFFF', borderRadius: '20px', padding: '28px', border: '1px solid #EAE6DC', boxShadow: '0 14px 36px rgba(18, 53, 36, 0.08)' }}>
        <Link to="/login" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 700, color: '#123524', marginBottom: '16px' }}>
          <ArrowLeft size={15} /> Back to Login
        </Link>

        <h1 style={{ fontSize: '22px', fontWeight: 800, color: '#123524', marginBottom: '6px' }}>
          Reset Your Password
        </h1>
        <p style={{ fontSize: '13px', color: '#6B7280', marginBottom: '20px' }}>
          Enter a new password (minimum 6 characters) for your TheQuickBites account.
        </p>

        {done ? (
          <div style={{ padding: '16px', borderRadius: '14px', background: '#EBF7EE', color: '#1B873F', display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 700, fontSize: '14px' }}>
            <CheckCircle2 size={20} />
            <span>Password updated! Redirecting you to Home...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="qb-field">
              <label className="qb-field__label">New Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter new password"
                  className="qb-field__input qb-field__input--plain"
                />
              </div>
            </div>

            <div className="qb-field">
              <label className="qb-field__label">Confirm Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="qb-field__input qb-field__input--plain"
              />
            </div>

            <Button type="submit" variant="primary" size="lg" fullWidth loading={loading} icon={Lock}>
              Update Password
            </Button>
          </form>
        )}
      </div>
    </div>
  );
};

export default ResetPasswordPage;
