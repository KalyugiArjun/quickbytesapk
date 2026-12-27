import React, { useState, useEffect } from 'react';
import { CheckCircle, XCircle, Eye, EyeOff } from 'lucide-react';
import api from '../../services/api';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import { Skeleton } from '../../components/common/Skeleton';
import { useToast } from '../../context/ToastContext';

const AdminVendorApprovals = () => {
  const { showToast } = useToast();
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // 'all' | 'pending' | 'approved'

  const loadVendors = async () => {
    try {
      const res = await api.get('/restaurants/admin/all');
      if (res.data?.success) {
        setVendors(res.data.restaurants || []);
      }
    } catch {
      showToast('Could not load vendor applications', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVendors();
  }, []);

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

  const filtered = vendors.filter((v) => {
    if (filter === 'pending') return !v.isApproved;
    if (filter === 'approved') return v.isApproved;
    return true;
  });

  return (
    <div className="zadmin-wrap">
      <div className="zadmin-page-head">
        <div>
          <h1>Vendor Approvals &amp; Verification</h1>
          <p>Naye vendor stalls ko approve karein ya kisi bhi stall ko temporarily hide karein.</p>
        </div>

        <div className="zsubpage-tabs">
          {[
            { k: 'all', l: `All (${vendors.length})` },
            { k: 'pending', l: `Hidden / Pending (${vendors.filter((v) => !v.isApproved).length})` },
            { k: 'approved', l: `Live (${vendors.filter((v) => v.isApproved).length})` }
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
          {filtered.map((v) => (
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
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <strong>{v.name}</strong>
                    <Badge variant={v.isApproved ? 'success' : 'warning'}>
                      {v.isApproved ? 'Approved & Live' : 'Pending / Hidden'}
                    </Badge>
                  </div>
                  <small className="zadmin-muted-sub">
                    Owner: {v.ownerId?.name || 'Partner'} • {v.ownerId?.email || v.email} • {v.phone}
                  </small>
                  <small className="zadmin-muted-sub">
                    {v.address?.street}, {v.address?.city} • {v.cuisineType?.join(', ')}
                  </small>
                </div>
              </div>

              <div className="zadmin-action-row">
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
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminVendorApprovals;
