import React, { useState, useEffect } from 'react';
import { Shield } from 'lucide-react';
import api from '../../services/api';
import Badge from '../../components/common/Badge';
import { Skeleton } from '../../components/common/Skeleton';

const AdminAdminsPermissions = () => {
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/admin/users')
      .then((res) => {
        if (res.data?.success) {
          setAdmins((res.data.users || []).filter((u) => u.role === 'admin'));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="zadmin-wrap">
      <div className="zadmin-page-head">
        <div>
          <h1>Admin Accounts &amp; Laptop-Only Access</h1>
          <p>Authorized Super Admin accounts managing TheQuickBites platform.</p>
        </div>
      </div>

      {loading ? (
        <Skeleton height="180px" borderRadius="18px" />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {admins.map((a) => (
            <div
              key={a._id}
              className="zadmin-panel"
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span className="zvendor-kpi-icon zvendor-kpi-icon--green">
                  <Shield size={18} />
                </span>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <strong>{a.name}</strong>
                    <Badge variant="admin">Super Admin</Badge>
                  </div>
                  <small className="zadmin-muted-sub">
                    {a.email} • Laptop-Only Access Enforced
                  </small>
                </div>
              </div>
              <Badge variant="success">Active</Badge>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminAdminsPermissions;
