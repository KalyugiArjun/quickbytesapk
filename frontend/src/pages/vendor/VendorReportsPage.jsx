import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  Download,
  TrendingUp,
  UtensilsCrossed,
  ClipboardList
} from 'lucide-react';
import api from '../../services/api';
import Badge from '../../components/common/Badge';
import { Skeleton } from '../../components/common/Skeleton';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { downloadCsv } from '../../utils/exportCsv';

const PERIODS = [
  { id: 'day', labelKey: 'today' },
  { id: 'week', labelKey: 'thisWeek' },
  { id: 'month', labelKey: 'thisMonth' }
];

const VendorReportsPage = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { showToast } = useToast();

  const [period, setPeriod] = useState('week');
  const [report, setReport] = useState(
    () => api.getCached('/analytics/vendor?period=week')?.report || null
  );
  const [loading, setLoading] = useState(
    () => !api.getCached('/analytics/vendor?period=week')?.report
  );

  const loadReport = useCallback(async (selectedPeriod) => {
    const url = `/analytics/vendor?period=${selectedPeriod}`;
    const cached = api.getCached(url)?.report;
    if (cached) {
      setReport(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }

    try {
      const res = await api.get(url);
      if (res.data?.success && res.data.report) {
        setReport(res.data.report);
      }
    } catch (err) {
      console.error('Failed to load vendor report:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReport(period);
  }, [period, loadReport]);

  const formatCur = (val) => `₹${Math.round(Number(val || 0)).toLocaleString('en-IN')}`;
  const summary = report?.summary || {};
  const timeline = report?.timeline || [];
  const itemsSold = report?.itemsSold || [];
  const periodOrders = report?.orders || [];
  const maxBar = Math.max(1, ...timeline.map((b) => b.revenue || 0));

  const handleExportCsv = () => {
    if (!periodOrders.length) {
      showToast(t('noOrdersFilter'), 'info');
      return;
    }
    const headers = ['Order #', 'Date', 'Items', 'Payment', 'Status', 'Total (INR)'];
    const rows = periodOrders.map((o) => [
      o.orderNumber,
      new Date(o.createdAt).toLocaleString(),
      (o.items || []).map((i) => `${i.name} x${i.quantity}`).join('; '),
      o.paymentMethod,
      o.orderStatus,
      Math.round(o.totalAmount || 0)
    ]);
    downloadCsv(`vendor-sales-${period}.csv`, headers, rows);
    showToast('Sales report CSV downloaded', 'success');
  };

  return (
    <div className="zsubpage zsub-fade-enter zvendor-page">
      <div className="zprof-mobile-bar">
        <button
          type="button"
          className="zprof-back-btn"
          onClick={() => navigate('/vendor/dashboard')}
          aria-label="Back to dashboard"
        >
          <ChevronLeft size={20} />
        </button>
        <h1 className="zprof-mobile-title">{t('salesReport')}</h1>
        <button
          type="button"
          className="zprof-back-btn"
          onClick={handleExportCsv}
          aria-label={t('exportCsv')}
          title={t('exportCsv')}
        >
          <Download size={16} />
        </button>
      </div>

      <div className="container zsubpage-container zvd-stack">
        {/* Period Filter Pills: Today | This Week | This Month */}
        <div className="zsubpage-tabs">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id)}
              className={`zsubpage-tab ${period === p.id ? 'zsubpage-tab--active' : ''}`}
            >
              {t(p.labelKey)}
            </button>
          ))}
        </div>

        {loading && !report ? (
          <>
            <Skeleton height="120px" borderRadius="16px" />
            <Skeleton height="180px" borderRadius="16px" />
          </>
        ) : (
          <>
            {/* 2x2 Summary KPI Grid */}
            <section className="zvd-kpi-grid">
              <div className="zvd-kpi-card">
                <span className="zvd-kpi-label">{t('netRevenue')}</span>
                <strong className="zvd-kpi-value zvd-kpi-value--green">
                  {formatCur(summary.netEarnings)}
                </strong>
                <small>
                  {t('platformFee')}: {formatCur(summary.commissionAmount)} ({summary.commissionRate || 10}%)
                </small>
              </div>

              <div className="zvd-kpi-card">
                <span className="zvd-kpi-label">{t('grossDeliveredSales')}</span>
                <strong className="zvd-kpi-value">{formatCur(summary.grossSales)}</strong>
                <small>{summary.cancelledOrders || 0} {t('statusCancelled')}</small>
              </div>

              <div className="zvd-kpi-card">
                <span className="zvd-kpi-label">{t('completedOrders')}</span>
                <strong className="zvd-kpi-value">{summary.deliveredOrders || 0}</strong>
                <small>{summary.totalOrders || 0} {t('totalOrders')}</small>
              </div>

              <div className="zvd-kpi-card">
                <span className="zvd-kpi-label">{t('platesSold')}</span>
                <strong className="zvd-kpi-value">{summary.totalPlatesSold || 0}</strong>
                <small>{itemsSold.length} {t('dishes')}</small>
              </div>
            </section>

            {/* Sales Trend Bars */}
            <section className="zvendor-section-card">
              <div className="zvendor-head-title">
                <TrendingUp size={18} color="#123524" />
                <h3>{t('salesTrend')}</h3>
              </div>
              <div className="zvendor-bars-row">
                {timeline.map((b, i) => {
                  const pct = b.revenue > 0 ? Math.max(14, Math.round((b.revenue / maxBar) * 100)) : 8;
                  return (
                    <div key={i} className="zvendor-bar-col">
                      <span className="zvendor-bar-amt">{b.revenue > 0 ? `₹${b.revenue}` : '₹0'}</span>
                      <div className="zvendor-bar-track">
                        <div className="zvendor-bar-fill" style={{ height: `${pct}%` }} />
                      </div>
                      <span className="zvendor-bar-day">{b.label}</span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* What Sold Breakdown */}
            <section className="zvendor-section-card">
              <div className="zvendor-head-title">
                <UtensilsCrossed size={18} color="#FF8A00" />
                <h3>{t('itemsSoldReport')} ({itemsSold.length})</h3>
              </div>
              {itemsSold.length === 0 ? (
                <div className="zvendor-empty-inline">{t('noTopDishes')}</div>
              ) : (
                <div className="zvendor-top-dishes">
                  {itemsSold.map((dish, idx) => (
                    <div key={idx} className="zvendor-top-dish-row">
                      <div>
                        <strong>{dish.name}</strong>
                        <span>{dish.qty} {t('platesSold')}</span>
                      </div>
                      <strong>{formatCur(dish.revenue)}</strong>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Orders in Period */}
            <section className="zvendor-section-card">
              <div className="zvendor-section-head">
                <div className="zvendor-head-title">
                  <ClipboardList size={18} color="#123524" />
                  <h3>{t('orders')} ({periodOrders.length})</h3>
                </div>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="zvendor-pill-link"
                  style={{ border: 'none', cursor: 'pointer' }}
                >
                  <Download size={13} /> {t('exportCsv')}
                </button>
              </div>
              {periodOrders.length === 0 ? (
                <div className="zvendor-empty-inline">{t('noOrdersFilter')}</div>
              ) : (
                <div className="zvendor-top-dishes">
                  {periodOrders.map((o) => (
                    <div key={o._id} className="zvendor-top-dish-row">
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <strong>#{o.orderNumber}</strong>
                          <Badge variant={o.orderStatus}>
                            {o.orderStatus.replace(/_/g, ' ')}
                          </Badge>
                        </div>
                        <span>
                          {new Date(o.createdAt).toLocaleDateString()} • {(o.items || []).map((i) => `${i.name} ×${i.quantity}`).join(', ')}
                        </span>
                      </div>
                      <strong>{formatCur(o.totalAmount)}</strong>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
};

export default VendorReportsPage;
