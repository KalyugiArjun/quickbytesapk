import React, { useState, useEffect } from 'react';
import { Search, UserX, UserCheck, Trash2, Wallet } from 'lucide-react';
import api from '../../services/api';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import { Skeleton } from '../../components/common/Skeleton';
import { useToast } from '../../context/ToastContext';

const AdminUserManagement = () => {
  const { showToast } = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [walletEditUser, setWalletEditUser] = useState(null);
  const [walletInput, setWalletInput] = useState('0');
  const [savingWallet, setSavingWallet] = useState(false);

  const loadUsers = async () => {
    try {
      const res = await api.get('/admin/users');
      if (res.data?.success) {
        setUsers(res.data.users || []);
      }
    } catch {
      showToast('Could not load users from database', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleToggleStatus = async (u) => {
    const nextStatus = u.status === 'active' ? 'blocked' : 'active';
    try {
      const res = await api.patch(`/admin/users/${u._id}`, { status: nextStatus });
      if (res.data?.success) {
        setUsers((prev) => prev.map((x) => (x._id === u._id ? { ...x, status: nextStatus } : x)));
        showToast(`${u.name} is now ${nextStatus}`, nextStatus === 'active' ? 'success' : 'warning');
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update user', 'error');
    }
  };

  const handleSaveWallet = async (e) => {
    e.preventDefault();
    if (!walletEditUser) return;
    setSavingWallet(true);
    try {
      const res = await api.patch(`/admin/users/${walletEditUser._id}`, {
        walletBalance: Number(walletInput)
      });
      if (res.data?.success) {
        setUsers((prev) =>
          prev.map((x) =>
            x._id === walletEditUser._id
              ? { ...x, walletBalance: res.data.user.walletBalance }
              : x
          )
        );
        showToast('Wallet balance updated!', 'success');
        setWalletEditUser(null);
      }
    } catch {
      showToast('Could not update wallet', 'error');
    } finally {
      setSavingWallet(false);
    }
  };

  const handleDeleteUser = async (u) => {
    try {
      const res = await api.delete(`/admin/users/${u._id}`);
      if (res.data?.success) {
        setUsers((prev) => prev.filter((x) => x._id !== u._id));
        showToast(`${u.name} removed`, 'info');
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to remove user', 'error');
    }
  };

  const formatCur = (val) => `₹${Math.round(Number(val || 0)).toLocaleString('en-IN')}`;

  const filtered = users.filter((u) => {
    const matchRole = roleFilter === 'all' || u.role === roleFilter;
    const matchText = `${u.name} ${u.email} ${u.phone || ''}`
      .toLowerCase()
      .includes(search.toLowerCase());
    return matchRole && matchText;
  });

  return (
    <div className="zadmin-wrap">
      <div className="zadmin-page-head">
        <div>
          <h1>Registered Users, Vendors &amp; Wallets</h1>
          <p>Real-time MongoDB accounts with order spend, wallet control, and block/unblock access.</p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <div className="zvendor-search-wrap" style={{ minWidth: '240px' }}>
            <Search size={16} color="#5C625E" />
            <input
              type="text"
              placeholder="Search name, email, phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="zadmin-select"
          >
            <option value="all">All Roles ({users.length})</option>
            <option value="customer">Customers</option>
            <option value="vendor">Vendors</option>
            <option value="admin">Admins</option>
          </select>
        </div>
      </div>

      {loading ? (
        <Skeleton height="320px" borderRadius="18px" />
      ) : (
        <section className="zadmin-panel">
          <div className="zadmin-table-wrap">
            <table className="zadmin-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role &amp; Status</th>
                  <th>Orders / Total Spent</th>
                  <th>Wallet Balance</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => (
                  <tr key={u._id}>
                    <td>
                      <strong>{u.name}</strong>
                      <small className="zadmin-muted-sub">
                        {u.email} • {u.phone || 'N/A'}
                      </small>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <Badge variant={u.role}>{u.role}</Badge>
                        <Badge variant={u.status === 'active' ? 'success' : 'danger'}>
                          {u.status}
                        </Badge>
                      </div>
                    </td>
                    <td>
                      <strong>{u.orderCount || 0} orders</strong>
                      <small className="zadmin-muted-sub">Spent: {formatCur(u.totalSpent)}</small>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="zadmin-mini-btn"
                        onClick={() => {
                          setWalletEditUser(u);
                          setWalletInput(String(u.walletBalance ?? 0));
                        }}
                      >
                        <Wallet size={13} /> ₹{Number(u.walletBalance ?? 0).toFixed(0)}
                      </button>
                    </td>
                    <td>
                      {u.role !== 'admin' && (
                        <div className="zadmin-action-row">
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(u)}
                            className={`zadmin-mini-btn ${u.status === 'active' ? 'warn' : 'green'}`}
                          >
                            {u.status === 'active' ? <UserX size={13} /> : <UserCheck size={13} />}
                            {u.status === 'active' ? 'Block' : 'Unblock'}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteUser(u)}
                            className="zvendor-icon-btn zvendor-icon-btn--danger"
                            title="Delete Account"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <Modal
        isOpen={!!walletEditUser}
        onClose={() => setWalletEditUser(null)}
        title={`Edit Wallet: ${walletEditUser?.name}`}
        maxWidth="380px"
      >
        <form onSubmit={handleSaveWallet} className="zprof-modal-form">
          <div className="qb-field">
            <label className="qb-field__label">Wallet Balance (₹)</label>
            <input
              type="number"
              min={0}
              required
              value={walletInput}
              onChange={(e) => setWalletInput(e.target.value)}
              className="qb-field__input qb-field__input--plain"
            />
          </div>
          <Button variant="primary" type="submit" fullWidth loading={savingWallet}>
            Save Balance
          </Button>
        </form>
      </Modal>
    </div>
  );
};

export default AdminUserManagement;
