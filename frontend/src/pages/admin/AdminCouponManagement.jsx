import React, { useState, useEffect } from 'react';
import { Tag, Plus, Trash2, Calendar } from 'lucide-react';
import api from '../../services/api';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import { Skeleton } from '../../components/common/Skeleton';
import { useToast } from '../../context/ToastContext';

const AdminCouponManagement = () => {
  const { showToast } = useToast();
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [discountType, setDiscountType] = useState('percentage');
  const [discountValue, setDiscountValue] = useState('');
  const [minOrderValue, setMinOrderValue] = useState('149');
  const [maxDiscount, setMaxDiscount] = useState('120');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchCoupons = async () => {
    try {
      const res = await api.get('/coupons');
      if (res.data?.success) {
        setCoupons(res.data.coupons || []);
      }
    } catch (err) {
      console.error('Failed to load coupons:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCoupons();
  }, []);

  const handleCreateCoupon = async (e) => {
    e.preventDefault();
    if (!code.trim() || !discountValue) {
      showToast('Please provide valid coupon code and discount value', 'warning');
      return;
    }

    setSaving(true);
    try {
      const res = await api.post('/coupons', {
        code: code.trim().toUpperCase(),
        title: title.trim() || `${code.toUpperCase()} Special Deal`,
        discountType,
        discountValue: Number(discountValue),
        minOrderValue: Number(minOrderValue) || 0,
        maxDiscount: Number(maxDiscount) || 500
      });

      if (res.data?.success) {
        showToast(`Coupon ${code.toUpperCase()} created!`, 'success');
        setIsModalOpen(false);
        setCode('');
        setTitle('');
        setDiscountValue('');
        fetchCoupons();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to create coupon', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/coupons/${deleteTarget._id}`);
      showToast('Coupon removed', 'info');
      setCoupons((prev) => prev.filter((c) => c._id !== deleteTarget._id));
      setDeleteTarget(null);
    } catch {
      showToast('Failed to delete coupon', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="zadmin-wrap">
      <div className="zadmin-page-head">
        <div>
          <h1>Platform Coupons &amp; Promotional Deals</h1>
          <p>Global promo codes banayein aur active discount campaigns monitor karein.</p>
        </div>

        <Button variant="primary" icon={Plus} onClick={() => setIsModalOpen(true)}>
          Create Coupon
        </Button>
      </div>

      {loading ? (
        <Skeleton height="240px" borderRadius="18px" />
      ) : (
        <div className="zadmin-coupon-grid">
          {coupons.map((c) => (
            <div key={c._id} className="zadmin-panel zadmin-coupon-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                <div>
                  <span className="zprof-coupon-code">{c.code}</span>
                  <h3 style={{ margin: '8px 0 4px 0', fontSize: '16px', color: '#1C1C1C' }}>
                    {c.title}
                  </h3>
                  <p style={{ margin: 0, fontSize: '12px', color: '#5C625E' }}>
                    {c.discountType === 'percentage'
                      ? `${c.discountValue}% OFF up to ₹${c.maxDiscount}`
                      : `Flat ₹${c.discountValue} OFF`}{' '}
                    • Min ₹{c.minOrderValue}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setDeleteTarget(c)}
                  className="zvendor-icon-btn zvendor-icon-btn--danger"
                  aria-label="Delete coupon"
                >
                  <Trash2 size={14} />
                </button>
              </div>

              <div className="zadmin-coupon-foot">
                <span>
                  <Calendar size={12} /> Valid till {new Date(c.validUntil).toLocaleDateString()}
                </span>
                <strong>{c.usedCount || 0} used</strong>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Create Promo Coupon">
        <form onSubmit={handleCreateCoupon} className="zprof-modal-form">
          <div className="qb-field">
            <label className="qb-field__label">Coupon Code *</label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s+/g, ''))}
              placeholder="e.g. JAN1DEAL"
              className="qb-field__input qb-field__input--plain"
            />
          </div>

          <div className="qb-field">
            <label className="qb-field__label">Offer Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. New Year Launch Special"
              className="qb-field__input qb-field__input--plain"
            />
          </div>

          <div className="zpartner-row-2">
            <div className="qb-field">
              <label className="qb-field__label">Discount Type</label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value)}
                className="qb-field__input qb-field__input--plain"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="flat">Flat Amount (₹)</option>
              </select>
            </div>
            <div className="qb-field">
              <label className="qb-field__label">Value *</label>
              <input
                type="number"
                required
                min={1}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                placeholder="e.g. 25"
                className="qb-field__input qb-field__input--plain"
              />
            </div>
          </div>

          <div className="zpartner-row-2">
            <div className="qb-field">
              <label className="qb-field__label">Min Order (₹)</label>
              <input
                type="number"
                min={0}
                value={minOrderValue}
                onChange={(e) => setMinOrderValue(e.target.value)}
                className="qb-field__input qb-field__input--plain"
              />
            </div>
            <div className="qb-field">
              <label className="qb-field__label">Max Discount (₹)</label>
              <input
                type="number"
                min={0}
                value={maxDiscount}
                onChange={(e) => setMaxDiscount(e.target.value)}
                className="qb-field__input qb-field__input--plain"
              />
            </div>
          </div>

          <Button variant="primary" type="submit" fullWidth loading={saving} icon={Tag}>
            Publish Coupon Live
          </Button>
        </form>
      </Modal>

      <Modal
        isOpen={!!deleteTarget}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete Coupon?"
        maxWidth="380px"
      >
        <div className="zprof-modal-form">
          <p className="zprof-modal-muted">
            Delete coupon <strong>{deleteTarget?.code}</strong>?
          </p>
          <div className="qb-replace-modal__actions">
            <Button variant="outline" fullWidth disabled={deleting} onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" fullWidth loading={deleting} onClick={handleConfirmDelete}>
              Delete
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default AdminCouponManagement;
