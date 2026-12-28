import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Wallet, Sparkles, CheckCircle2 } from 'lucide-react';
import api from '../../services/api';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import Modal from '../../components/common/Modal';
import { Skeleton } from '../../components/common/Skeleton';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';

const VendorEarnings = () => {
  const { showToast } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const cachedAnalytics = api.getCached('/analytics/vendor');
  const cachedRest = api.getCached('/restaurants/vendor/me')?.restaurant;
  const [loading, setLoading] = useState(() => !cachedAnalytics);
  const [stats, setStats] = useState(() =>
    cachedAnalytics?.stats || {
      totalRevenue: 0,
      commissionRate: 10,
      commissionPaid: 0,
      netEarnings: 0,
      withdrawnAmount: 0,
      availableBalance: 0
    }
  );
  const [payouts, setPayouts] = useState(() => cachedAnalytics?.payouts || []);
  const [isPayoutModalOpen, setIsPayoutModalOpen] = useState(false);
  const [payoutAmount, setPayoutAmount] = useState(() =>
    cachedAnalytics?.stats?.availableBalance
      ? String(Math.floor(cachedAnalytics.stats.availableBalance))
      : ''
  );
  const [accountLabel, setAccountLabel] = useState(() => cachedRest?.upiId || 'UPI / Bank Account');
  const [requesting, setRequesting] = useState(false);

  const loadEarnings = async () => {
    try {
      const [res, resRest] = await Promise.all([
        api.get('/analytics/vendor'),
        api.get('/restaurants/vendor/me')
      ]);
      if (res.data?.success) {
        const s = res.data.stats || {};
        setStats(s);
        setPayouts(res.data.payouts || []);
        setPayoutAmount(String(Math.floor(s.availableBalance || 0) || ''));
      }
      if (resRest.data?.success && resRest.data.restaurant?.upiId) {
        setAccountLabel(resRest.data.restaurant.upiId);
      }
    } catch (err) {
      console.error('Failed to load vendor earnings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEarnings();
  }, []);

  const handleRequestPayout = async (e) => {
    e.preventDefault();
    const amt = Number(payoutAmount);
    if (!amt || amt <= 0) {
      showToast('Enter a valid withdrawal amount', 'warning');
      return;
    }
    setRequesting(true);
    try {
      const idempotencyKey =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `pay-${Date.now()}-${amt}`;
      const res = await api.post('/restaurants/vendor/payout', {
        amount: amt,
        accountLabel,
        idempotencyKey
      });
      if (res.data?.success) {
        showToast(res.data.message || 'Payout processed!', 'success');
        setIsPayoutModalOpen(false);
        loadEarnings();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Payout failed', 'error');
    } finally {
      setRequesting(false);
    }
  };

  const formatCur = (val) => `₹${Math.round(Number(val || 0)).toLocaleString('en-IN')}`;

  return (
    <div className="zsubpage zsub-fade-enter zvendor-page">
      <div className="zprof-mobile-bar">
        <button
          type="button"
          className="zprof-back-btn"
          onClick={() => navigate('/vendor/dashboard')}
          aria-label="Back"
        >
          <ChevronLeft size={20} />
        </button>
        <h1 className="zprof-mobile-title">
          {t('merchantEarnings')}
        </h1>
        <Button
          variant="primary"
          size="sm"
          onClick={() => setIsPayoutModalOpen(true)}
          disabled={(stats.availableBalance || 0) <= 0}
        >
          {t('withdraw')}
        </Button>
      </div>

      <div className="container zsubpage-container home-stagger-grid">
        <section className="zsub-banner zsub-banner--pop">
          <div className="zsub-banner__row">
            <span className="zsub-banner__icon">
              <Wallet size={17} />
            </span>
            <div className="zsub-banner__text">
              <strong>{t('availablePayoutBalance')}: {formatCur(stats.availableBalance)}</strong>
              <span>{t('liveSettlementsSub')}</span>
            </div>
          </div>
        </section>

        {loading ? (
          <Skeleton height="180px" borderRadius="18px" />
        ) : (
          <>
            <section className="zvendor-kpi-grid">
              <div className="zvendor-kpi-card">
                <span className="zvendor-kpi-label">{t('availableToWithdraw')}</span>
                <strong className="zvendor-kpi-value" style={{ color: '#16A34A' }}>
                  {formatCur(stats.availableBalance)}
                </strong>
                <small>{t('afterPlatformFee').replace('{rate}', String(stats.commissionRate || 10))}</small>
              </div>

              <div className="zvendor-kpi-card">
                <span className="zvendor-kpi-label">{t('grossDeliveredSales')}</span>
                <strong className="zvendor-kpi-value">{formatCur(stats.totalRevenue)}</strong>
                <small>{stats.completedOrdersCount || 0} {t('completedOrders')}</small>
              </div>

              <div className="zvendor-kpi-card">
                <span className="zvendor-kpi-label">{t('totalSettled')}</span>
                <strong className="zvendor-kpi-value">{formatCur(stats.withdrawnAmount)}</strong>
                <small>{payouts.length} {t('payoutsTransferred')}</small>
              </div>

              <div className="zvendor-kpi-card">
                <span className="zvendor-kpi-label">{t('platformFee')} ({stats.commissionRate || 10}%)</span>
                <strong className="zvendor-kpi-value" style={{ color: '#FF8A00' }}>
                  {formatCur(stats.commissionPaid)}
                </strong>
                <small>{t('platformFeeSub')}</small>
              </div>
            </section>

            <section className="zvendor-section-card">
              <div className="zvendor-section-head">
                <div className="zvendor-head-title">
                  <Sparkles size={17} color="#FF8A00" />
                  <h3>{t('payoutHistory')} ({payouts.length})</h3>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  icon={Wallet}
                  onClick={() => setIsPayoutModalOpen(true)}
                  disabled={(stats.availableBalance || 0) <= 0}
                >
                  {t('withdrawFunds')}
                </Button>
              </div>

              {payouts.length === 0 ? (
                <div className="zvendor-empty-inline">
                  {t('noPayoutsYet')}
                </div>
              ) : (
                <div className="zvendor-top-dishes">
                  {payouts.map((p, idx) => (
                    <div key={p._id || idx} className="zvendor-top-dish-row">
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <strong>#{p.payoutId}</strong>
                          <Badge
                            variant={
                              p.status === 'Completed' || p.status === 'Settled'
                                ? 'success'
                                : p.status === 'Rejected'
                                ? 'danger'
                                : 'warning'
                            }
                          >
                            {p.status}
                          </Badge>
                        </div>
                        <span>
                          {new Date(p.createdAt).toLocaleDateString()} • {p.accountLabel}
                        </span>
                      </div>
                      <strong style={{ color: '#16A34A', fontSize: '15px' }}>
                        {formatCur(p.amount)}
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      <Modal
        isOpen={isPayoutModalOpen}
        onClose={() => setIsPayoutModalOpen(false)}
        title={t('withdrawStallEarnings')}
      >
        <form onSubmit={handleRequestPayout} className="zprof-modal-form">
          <p className="zprof-modal-muted">
            {t('availablePayoutBalance')}: <strong>{formatCur(stats.availableBalance)}</strong>
          </p>

          <div className="qb-field">
            <label className="qb-field__label">{t('amountRupee')}</label>
            <input
              type="number"
              required
              min={1}
              max={Math.floor(stats.availableBalance || 0)}
              value={payoutAmount}
              onChange={(e) => setPayoutAmount(e.target.value)}
              className="qb-field__input qb-field__input--plain"
            />
          </div>

          <div className="qb-field">
            <label className="qb-field__label">{t('upiOrBank')}</label>
            <input
              type="text"
              required
              value={accountLabel}
              onChange={(e) => setAccountLabel(e.target.value)}
              placeholder="e.g. stallname@okaxis or SBI •••• 1234"
              className="qb-field__input qb-field__input--plain"
            />
          </div>

          <Button
            variant="primary"
            type="submit"
            fullWidth
            loading={requesting}
            icon={CheckCircle2}
          >
            {t('confirmWithdrawal')}
          </Button>
        </form>
      </Modal>
    </div>
  );
};

export default VendorEarnings;
