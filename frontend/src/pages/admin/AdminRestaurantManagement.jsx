import React, { useState, useEffect } from 'react';
import {
  GripVertical,
  ArrowUp,
  ArrowDown,
  Trash2,
  Sparkles,
  Search,
  Eye,
  EyeOff,
  Download
} from 'lucide-react';
import api from '../../services/api';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import { Skeleton } from '../../components/common/Skeleton';
import { useToast } from '../../context/ToastContext';
import { downloadCsv } from '../../utils/exportCsv';

const AdminRestaurantManagement = () => {
  const { showToast } = useToast();
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dragIndex, setDragIndex] = useState(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);
  const [savingOrder, setSavingOrder] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchRestaurants = async () => {
    try {
      const res = await api.get('/restaurants/admin/all');
      if (res.data?.success) {
        setRestaurants(res.data.restaurants || []);
      }
    } catch (err) {
      console.error('Failed to load restaurants:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRestaurants();
  }, []);

  const persistReorder = async (nextList) => {
    setSavingOrder(true);
    try {
      const res = await api.put('/restaurants/admin/reorder', {
        orderedIds: nextList.map((r) => r._id)
      });
      if (res.data?.success) {
        const total = nextList.length;
        setRestaurants(
          nextList.map((r, i) => ({ ...r, priorityOrder: (total - i) * 10 }))
        );
        showToast('Vendor priority order saved & live on HomePage!', 'success');
      }
    } catch {
      showToast('Failed to save vendor order', 'error');
      fetchRestaurants();
    } finally {
      setSavingOrder(false);
    }
  };

  const handleDropRow = (dropIdx) => {
    if (dragIndex === null || dragIndex === dropIdx || search.trim()) {
      setDragIndex(null);
      setDragOverIndex(null);
      return;
    }
    const updated = [...restaurants];
    const [moved] = updated.splice(dragIndex, 1);
    updated.splice(dropIdx, 0, moved);
    setRestaurants(updated);
    setDragIndex(null);
    setDragOverIndex(null);
    persistReorder(updated);
  };

  const moveRowByStep = (idx, delta) => {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= restaurants.length) return;
    const updated = [...restaurants];
    const [moved] = updated.splice(idx, 1);
    updated.splice(targetIdx, 0, moved);
    setRestaurants(updated);
    persistReorder(updated);
  };

  const handleUpdate = async (restaurantId, updates, msg) => {
    try {
      const res = await api.put(`/restaurants/admin/${restaurantId}/status`, updates);
      if (res.data?.success) {
        showToast(msg || 'Vendor updated!', 'success');
        fetchRestaurants();
      }
    } catch {
      showToast('Failed to update vendor', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await api.delete(`/restaurants/admin/${deleteTarget._id}`);
      if (res.data?.success) {
        showToast(res.data.message || 'Vendor removed', 'info');
        setRestaurants((prev) => prev.filter((r) => r._id !== deleteTarget._id));
        setDeleteTarget(null);
      }
    } catch {
      showToast('Failed to delete vendor', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleExportVendors = () => {
    downloadCsv(
      'thequickbites-vendors.csv',
      ['Rank', 'Vendor Name', 'Owner', 'Phone', 'Live', 'Orders', 'Gross Sales', 'Commission %', 'Admin Cut'],
      restaurants.map((r, i) => [
        i + 1,
        r.name,
        r.ownerId?.name || '',
        r.phone || '',
        r.isApproved ? 'Yes' : 'No',
        r.completedOrders || 0,
        r.grossRevenue || 0,
        r.commissionRate ?? 10,
        r.commissionEarned || 0
      ])
    );
  };

  const formatCur = (val) => `₹${Math.round(Number(val || 0)).toLocaleString('en-IN')}`;

  const filtered = restaurants.filter((r) =>
    `${r.name} ${r.ownerId?.name || ''} ${r.address?.city || ''}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <div className="zadmin-wrap">
      <div className="zadmin-page-head">
        <div>
          <h1>Vendors Drag &amp; Drop Priority &amp; Earnings</h1>
          <p>
            Kisi bhi vendor row ko <strong>Drag &amp; Drop</strong> karke HomePage par upar/niche
            rakhein, spotlight pin karein, commission set karein ya remove karein.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="zvendor-search-wrap" style={{ minWidth: '240px' }}>
            <Search size={16} color="#5C625E" />
            <input
              type="text"
              placeholder="Search vendor or owner..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <Button variant="outline" size="sm" icon={Download} onClick={handleExportVendors}>
            Export CSV
          </Button>
        </div>
      </div>

      {savingOrder && (
        <div className="zadmin-site-banner">Saving new HomePage priority order...</div>
      )}

      {loading ? (
        <Skeleton height="320px" borderRadius="18px" />
      ) : (
        <section className="zadmin-panel">
          <div className="zadmin-table-wrap">
            <table className="zadmin-table">
              <thead>
                <tr>
                  <th>Drag / Rank</th>
                  <th>Vendor &amp; Owner</th>
                  <th>Pricing / Logistics</th>
                  <th>Earnings (Gross / Cut)</th>
                  <th>Commission %</th>
                  <th>Controls</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((rest, idx) => (
                  <tr
                    key={rest._id}
                    draggable={!search.trim()}
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragOverIndex !== idx) setDragOverIndex(idx);
                    }}
                    onDragLeave={() => {
                      if (dragOverIndex === idx) setDragOverIndex(null);
                    }}
                    onDrop={() => handleDropRow(idx)}
                    onDragEnd={() => {
                      setDragIndex(null);
                      setDragOverIndex(null);
                    }}
                    className={`${dragIndex === idx ? 'zadmin-row--dragging' : ''} ${
                      dragOverIndex === idx && dragIndex !== idx ? 'zadmin-row--drop-target' : ''
                    }`}
                  >
                    <td>
                      <div className="zadmin-prio-controls">
                        <span
                          className="zadmin-drag-handle"
                          title={search.trim() ? 'Clear search to drag' : 'Drag to reorder'}
                        >
                          <GripVertical size={17} />
                        </span>
                        <span className="zadmin-prio-badge">#{idx + 1}</span>
                        {!search.trim() && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                            <button
                              type="button"
                              className="zadmin-tiny-step"
                              onClick={() => moveRowByStep(idx, -1)}
                              disabled={idx === 0}
                              title="Move Up"
                            >
                              <ArrowUp size={11} />
                            </button>
                            <button
                              type="button"
                              className="zadmin-tiny-step"
                              onClick={() => moveRowByStep(idx, 1)}
                              disabled={idx === restaurants.length - 1}
                              title="Move Down"
                            >
                              <ArrowDown size={11} />
                            </button>
                          </div>
                        )}
                      </div>
                    </td>

                    <td>
                      <div className="zadmin-vendor-cell">
                        <img
                          src={rest.logo || '/vendors/vendor-1.jpg'}
                          alt={rest.name}
                          onError={(e) => {
                            e.currentTarget.src = '/vendors/vendor-1.jpg';
                          }}
                        />
                        <div>
                          <strong>{rest.name}</strong>
                          <small className="zadmin-muted-sub">
                            {rest.ownerId?.name || 'Owner'} • {rest.phone}
                          </small>
                          <div style={{ display: 'flex', gap: '5px', marginTop: '4px' }}>
                            <Badge variant={rest.isApproved ? 'success' : 'warning'}>
                              {rest.isApproved ? 'Live' : 'Hidden'}
                            </Badge>
                            {rest.isFeatured && <Badge variant="primary">Spotlight</Badge>}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td>
                      <div className="zadmin-stack-sm">
                        <span>
                          Fee: ₹{rest.deliveryFee ?? 15} • Min: ₹{rest.minOrderValue ?? 49}
                        </span>
                        <small className="zadmin-muted-sub">
                          {rest.deliveryTimeMinutes ?? 10}m • {rest.distanceKm ?? 0.5} km • ★{' '}
                          {rest.rating || 4.8}
                        </small>
                      </div>
                    </td>

                    <td>
                      <div className="zadmin-stack-sm">
                        <strong>{formatCur(rest.grossRevenue)}</strong>
                        <small style={{ color: '#FF8A00', fontWeight: 700 }}>
                          Admin Cut: {formatCur(rest.commissionEarned)} ({rest.completedOrders} orders)
                        </small>
                      </div>
                    </td>

                    <td>
                      <input
                        type="number"
                        min={0}
                        max={50}
                        className="zadmin-num-input"
                        defaultValue={rest.commissionRate ?? 10}
                        onBlur={(e) =>
                          handleUpdate(
                            rest._id,
                            { commissionRate: Number(e.target.value) || 0 },
                            'Commission % updated'
                          )
                        }
                      />
                    </td>

                    <td>
                      <div className="zadmin-action-row">
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdate(
                              rest._id,
                              { isFeatured: !rest.isFeatured },
                              rest.isFeatured
                                ? 'Removed from Spotlight'
                                : 'Pinned to HomePage Spotlight'
                            )
                          }
                          className={`zadmin-mini-btn ${rest.isFeatured ? 'active' : ''}`}
                          title="HomePage Spotlight"
                        >
                          <Sparkles size={13} /> Spotlight
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleUpdate(
                              rest._id,
                              { isApproved: !rest.isApproved },
                              rest.isApproved
                                ? 'Vendor hidden from HomePage'
                                : 'Vendor approved live!'
                            )
                          }
                          className={`zadmin-mini-btn ${rest.isApproved ? 'green' : 'warn'}`}
                        >
                          {rest.isApproved ? <Eye size={13} /> : <EyeOff size={13} />}
                          {rest.isApproved ? 'Live' : 'Hidden'}
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteTarget(rest)}
                          className="zvendor-icon-btn zvendor-icon-btn--danger"
                          title="Delete Vendor Permanently"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <Modal
        isOpen={!!deleteTarget}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Remove Vendor Permanently?"
        maxWidth="420px"
      >
        <div className="zprof-modal-form">
          <p className="zprof-modal-muted">
            Are you sure you want to remove <strong>{deleteTarget?.name}</strong>? Is vendor ke
            saare menu dishes bhi delete ho jayenge aur HomePage par nahi dikhenge.
          </p>
          <div className="qb-replace-modal__actions">
            <Button
              variant="outline"
              fullWidth
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button variant="danger" fullWidth loading={deleting} onClick={handleConfirmDelete}>
              Remove Vendor
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default AdminRestaurantManagement;
