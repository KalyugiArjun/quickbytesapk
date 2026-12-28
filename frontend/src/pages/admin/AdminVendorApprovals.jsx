import React, { useState, useEffect, useCallback } from 'react';
import { CheckCircle, XCircle, EyeOff, ShieldCheck } from 'lucide-react';
import api from '../../services/api';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import Modal from '../../components/common/Modal';
import { Skeleton } from '../../components/common/Skeleton';
import { useToast } from '../../context/ToastContext';

const AdminVendorApprovals = () => {
  const { showToast } = useToast();
  const [vendors, setVendors] = useState(() => api.getCached('/admin/vendors-kyc')?.vendors || []);
  const [loading, setLoading] = useState(() => !api.getCached('/admin/vendors-kyc'));
  const [filter, setFilter] = useState('all'); // 'all' | 'pending' | 'verified' | 'rejected'

  // KYC Edit Modal
  const [kycVendor, setKycVendor] = useState(null);
  const [fssaiInput, setFssaiInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [statusInput, setStatusInput] = useState('verified');
  const [savingKyc, setSavingKyc] = useState(false);

  const loadVendors = useCallback(async (forceRefresh = false) => {
    try {
      const res = await api.get('/admin/vendors-kyc', forceRefresh ? { forceRefresh: true } : undefined);
      if (res.data?.success) {
        setVendors(res.data.vendors || []);
      }
    } catch {
      showToast('Could not load vendor applications', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadVendors();
  }, [loadVendors]);

  const handleToggleApproval = async (v, nextApproved) => {
    try {
      const res = await api.put(`/restaurants/admin/${v._id}/status`, {
        isApproved: nextApproved
      });
      if (res.data?.success) {
        setVendors((prev) =>
          prev.map((x) => (x._id === v._id ? { ...x, isApproved: nextApproved } : x))
        );
        showToast(
          nextApproved ? `${v.name} approved & live!` : `${v.name} hidden from storefront`,
          nextApproved ? 'success' : 'warning'
        );
      }
    } catch {
      showToast('Failed to update vendor approval', 'error');
    }
  };

  const openKycModal = (v) => {
    setKycVendor(v);
    setStatusInput(v.verificationStatus || (v.isApproved ? 'verified' : 'pending'));
    setFssaiInput(v.fssaiNumber || '');
    setNotesInput(v.verificationNotes || '');
  };

  const handleSaveKyc = async (e) => {
    e.preventDefault();
    if (!kycVendor) return;
    setSavingKyc(true);
    try {
      const res = await api.patch(`/admin/vendors/${kycVendor._id}/verify`, {
        verificationStatus: statusInput,
        fssaiNumber: fssaiInput,
        verificationNotes: notesInput
      });
      if (res.data?.success) {
        showToast(res.data.message || 'Verification updated!', 'success');
        setKycVendor(null);
        loadVendors(true);
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update KYC', 'error');
    } finally {
      setSavingKyc(false);
    }
  };

  const filtered = vendors.filter((v) => {
    const vs = v.verificationStatus || (v.isApproved ? 'verified' : 'pending');
    if (filter === 'pending') return vs === 'pending' || !v.isApproved;
    if (filter === 'verified') return vs === 'verified' && v.isApproved;
    if (filter === 'rejected') return vs === 'rejected';
    return true;
  });

  return (
    <div className="zadmin-wrap">
      <div className="zadmin-page-head">
        <div>
          <h1>Vendor Approvals &amp; KYC Verification</h1>
          <p>Approve vendor stalls, manage FSSAI/verification status (Pending / Verified / Rejected) and private notes.</p>
        </div>

        <div className="zsubpage-tabs">
          {[
            { k: 'all', l: `All (${vendors.length})` },
            { k: 'pending', l: `Pending (${vendors.filter((v) => (v.verificationStatus || (v.isApproved ? 'verified' : 'pending')) === 'pending' || !v.isApproved).length})` },
            { k: 'verified', l: `Verified (${vendors.filter((v) => (v.verificationStatus || (v.isApproved ? 'verified' : 'pending')) === 'verified' && v.isApproved).length})` },
            { k: 'rejected', l: `Rejected (${vendors.filter((v) => v.verificationStatus === 'rejected').length})` }
          ].map((t) => (
            <button
              key={t.k}
              type="button"
              onClick={() => setFilter(t.k)}
              className={`zsubpage-tab ${filter === t.k ? 'zsubpage-tab--active' : ''}`}
            >
              {t.l}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <Skeleton height="240px" borderRadius="18px" />
      ) : filtered.length === 0 ? (
        <div className="zadmin-panel zadmin-empty-cell">No vendors in this filter.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {filtered.map((v) => {
            const vs = v.verificationStatus || (v.isApproved ? 'verified' : 'pending');
            return (
              <div
                key={v._id}
                className="zadmin-panel"
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}
              >
                <div className="zadmin-vendor-cell">
                  <img
                    src={v.logo || '/vendors/vendor-1.jpg'}
                    alt={v.name}
                    onError={(e) => {
                      e.currentTarget.src = '/vendors/vendor-1.jpg';
                    }}
                  />
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <strong>{v.name}</strong>
                      <Badge variant={v.isApproved ? 'success' : 'warning'}>
                        {v.isApproved ? 'Live' : 'Hidden'}
                      </Badge>
                      <Badge
                        variant={
                          vs === 'verified'
                            ? 'success'
                            : vs === 'rejected'
                            ? 'danger'
                            : 'warning'
                        }
                      >
                        KYC: {vs}
                      </Badge>
                    </div>
                    <small className="zadmin-muted-sub" style={{ display: 'block' }}>
                      Owner: {v.ownerId?.name || 'Partner'} • {v.ownerId?.email || v.email} • {v.phone}
                    </small>
                    <small className="zadmin-muted-sub" style={{ display: 'block' }}>
                      {v.address?.street}, {v.address?.city} • {v.cuisineType?.join(', ')}
                    </small>
                    {(v.fssaiNumber || v.upiId) && (
                      <small className="zadmin-muted-sub" style={{ display: 'block', color: '#123524', fontWeight: 600 }}>
                        {v.fssaiNumber ? `FSSAI: ${v.fssaiNumber}` : ''}
                        {v.fssaiNumber && v.upiId ? ' • ' : ''}
                        {v.upiId ? `UPI: ${v.upiId}` : ''}
                      </small>
                    )}
                  </div>
                </div>

                <div className="zadmin-action-row">
                  <Button
                    variant="outline"
                    size="sm"
                    icon={ShieldCheck}
                    onClick={() => openKycModal(v)}
                  >
                    KYC Review
                  </Button>
                  {v.isApproved ? (
                    <Button
                      variant="outline"
                      size="sm"
                      icon={EyeOff}
                      onClick={() => handleToggleApproval(v, false)}
                    >
                      Hide Stall
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      size="sm"
                      icon={CheckCircle}
                      onClick={() => handleToggleApproval(v, true)}
                    >
                      Approve Live
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Admin KYC Verification Modal */}
      <Modal
        isOpen={!!kycVendor}
        onClose={() => !savingKyc && setKycVendor(null)}
        title={`KYC Review — ${kycVendor?.name || ''}`}
      >
        <form onSubmit={handleSaveKyc} className="zprof-modal-form">
          <div className="qb-field">
            <label className="qb-field__label">Verification Status</label>
            <select
              value={statusInput}
              onChange={(e) => setStatusInput(e.target.value)}
              className="qb-field__input qb-field__input--plain"
            >
              <option value="pending">Pending</option>
              <option value="verified">Verified (Auto-Approve Live)</option>
              <option value="rejected">Rejected (Auto-Hide Stall)</option>
            </select>
          </div>

          <div className="qb-field">
            <label className="qb-field__label">FSSAI License / Registration No. (Private)</label>
            <input
              type="text"
              value={fssaiInput}
              onChange={(e) => setFssaiInput(e.target.value)}
              placeholder="e.g. 2272XXXXXXXXXX"
              className="qb-field__input qb-field__input--plain"
            />
          </div>

          <div className="qb-field">
            <label className="qb-field__label">Verification Notes (sent to vendor)</label>
            <textarea
              rows={3}
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
              placeholder="e.g. FSSAI & UPI verified — ready for live orders."
              className="zcheckout-custom-textarea"
            />
          </div>

          <div className="qb-replace-modal__actions">
            <Button
              type="button"
              variant="outline"
              fullWidth
              icon={XCircle}
              onClick={() => setKycVendor(null)}
              disabled={savingKyc}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" fullWidth loading={savingKyc}>
              Save Verification
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default AdminVendorApprovals;
