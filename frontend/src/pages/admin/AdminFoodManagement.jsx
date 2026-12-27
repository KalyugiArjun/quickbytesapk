import React, { useState, useEffect } from 'react';
import {
  Search,
  Trash2,
  Flame,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  GripVertical
} from 'lucide-react';
import api from '../../services/api';
import { DietaryBadge } from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import { useToast } from '../../context/ToastContext';

const AdminFoodManagement = () => {
  const { showToast } = useToast();
  const [dishes, setDishes] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [homeFilter, setHomeFilter] = useState('all');
  const [vendorFilter, setVendorFilter] = useState('all');
  const [dragIndex, setDragIndex] = useState(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);
  const [savingOrder, setSavingOrder] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadDishes = () => {
    api
      .get('/menu?includeUnavailable=true')
      .then((res) => {
        if (res.data?.success) {
          setDishes(
            (res.data.items || []).map((item) => ({
              ...item,
              restaurantName: item.restaurantId?.name || 'QuickBite Kitchen'
            }))
          );
        }
      })
      .catch(() => showToast('Failed to load dishes from server', 'error'));
  };

  useEffect(() => {
    loadDishes();
  }, []);

  const persistDishReorder = async (nextList) => {
    setSavingOrder(true);
    try {
      const res = await api.put('/menu/admin/reorder', {
        orderedIds: nextList.map((d) => d._id)
      });
      if (res.data?.success) {
        const total = nextList.length;
        setDishes(nextList.map((d, i) => ({ ...d, homePriority: (total - i) * 10 })));
        showToast('HomePage dish priority saved!', 'success');
      }
    } catch {
      showToast('Failed to save dish order', 'error');
      loadDishes();
    } finally {
      setSavingOrder(false);
    }
  };

  const canDrag = !searchTerm.trim() && homeFilter === 'all' && vendorFilter === 'all';

  const handleDropDish = (dropIdx) => {
    if (dragIndex === null || dragIndex === dropIdx || !canDrag) {
      setDragIndex(null);
      setDragOverIndex(null);
      return;
    }
    const updated = [...dishes];
    const [moved] = updated.splice(dragIndex, 1);
    updated.splice(dropIdx, 0, moved);
    setDishes(updated);
    setDragIndex(null);
    setDragOverIndex(null);
    persistDishReorder(updated);
  };

  const moveDishByStep = (idx, delta) => {
    const target = idx + delta;
    if (target < 0 || target >= dishes.length) return;
    const updated = [...dishes];
    const [moved] = updated.splice(idx, 1);
    updated.splice(target, 0, moved);
    setDishes(updated);
    persistDishReorder(updated);
  };

  const handleAdminPatch = async (id, patch, msg) => {
    try {
      const res = await api.patch(`/menu/admin/${id}`, patch);
      if (res.data?.success) {
        setDishes((prev) =>
          prev.map((d) => (d._id === id ? { ...d, ...res.data.item } : d))
        );
        showToast(msg || 'Dish updated!', 'success');
      }
    } catch {
      showToast('Failed to update dish', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await api.delete(`/menu/admin/${deleteTarget._id}`);
      if (res.data?.success) {
        setDishes((prev) => prev.filter((d) => d._id !== deleteTarget._id));
        showToast('Dish removed permanently', 'info');
        setDeleteTarget(null);
      }
    } catch {
      showToast('Failed to delete dish', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const vendorNames = ['all', ...new Set(dishes.map((d) => d.restaurantName).filter(Boolean))];

  const filtered = dishes.filter((d) => {
    const matchesSearch =
      d.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.restaurantName?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesVendor = vendorFilter === 'all' || d.restaurantName === vendorFilter;
    const isHome = d.showOnHome !== false;
    const matchesHome =
      homeFilter === 'all' ||
      (homeFilter === 'home' && isHome) ||
      (homeFilter === 'hidden' && !isHome);
    return matchesSearch && matchesVendor && matchesHome;
  });

  return (
    <div className="zadmin-wrap">
      <div className="zadmin-page-head">
        <div>
          <h1>HomePage Food Drag &amp; Drop Priority</h1>
          <p>
            Dishes ko <strong>Drag &amp; Drop</strong> karke HomePage order set karein aur choose
            karein kaunsa food HomePage par dikhega.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <div className="zvendor-search-wrap" style={{ minWidth: '240px' }}>
            <Search size={16} color="#5C625E" />
            <input
              type="text"
              placeholder="Search dish or vendor..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <select
            value={vendorFilter}
            onChange={(e) => setVendorFilter(e.target.value)}
            className="zadmin-select"
          >
            {vendorNames.map((v) => (
              <option key={v} value={v}>
                {v === 'all' ? 'All Vendors' : v}
              </option>
            ))}
          </select>

          <select
            value={homeFilter}
            onChange={(e) => setHomeFilter(e.target.value)}
            className="zadmin-select"
          >
            <option value="all">All Dishes ({dishes.length})</option>
            <option value="home">Shown on HomePage</option>
            <option value="hidden">Hidden from HomePage</option>
          </select>
        </div>
      </div>

      {savingOrder && <div className="zadmin-site-banner">Saving HomePage food order...</div>}

      <section className="zadmin-panel">
        <div className="zadmin-table-wrap">
          <table className="zadmin-table">
            <thead>
              <tr>
                <th>Drag / Rank</th>
                <th>Dish &amp; Vendor</th>
                <th>Price</th>
                <th>HomePage Display</th>
                <th>Bestseller / Stock</th>
                <th>Remove</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="zadmin-empty-cell">
                    No dishes match your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((dish, idx) => {
                  const shown = dish.showOnHome !== false;
                  return (
                    <tr
                      key={dish._id}
                      draggable={canDrag}
                      onDragStart={() => setDragIndex(idx)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dragOverIndex !== idx) setDragOverIndex(idx);
                      }}
                      onDragLeave={() => {
                        if (dragOverIndex === idx) setDragOverIndex(null);
                      }}
                      onDrop={() => handleDropDish(idx)}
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
                            title={canDrag ? 'Drag to reorder' : 'Reset filters to drag'}
                          >
                            <GripVertical size={17} />
                          </span>
                          <span className="zadmin-prio-badge">#{idx + 1}</span>
                          {canDrag && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                              <button
                                type="button"
                                className="zadmin-tiny-step"
                                onClick={() => moveDishByStep(idx, -1)}
                                disabled={idx === 0}
                              >
                                <ArrowUp size={11} />
                              </button>
                              <button
                                type="button"
                                className="zadmin-tiny-step"
                                onClick={() => moveDishByStep(idx, 1)}
                                disabled={idx === dishes.length - 1}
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
                            src={dish.image}
                            alt={dish.name}
                            onError={(e) => {
                              e.currentTarget.src =
                                'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=200&q=80';
                            }}
                          />
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <DietaryBadge isVeg={dish.isVeg} />
                              <strong>{dish.name}</strong>
                            </div>
                            <small className="zadmin-muted-sub">
                              {dish.restaurantName} • {dish.categoryName}
                            </small>
                          </div>
                        </div>
                      </td>

                      <td>
                        <strong>₹{dish.discountPrice || dish.price}</strong>
                        {dish.discountPrice && dish.discountPrice < dish.price && (
                          <small className="zadmin-muted-sub" style={{ textDecoration: 'line-through' }}>
                            ₹{dish.price}
                          </small>
                        )}
                      </td>

                      <td>
                        <button
                          type="button"
                          onClick={() =>
                            handleAdminPatch(
                              dish._id,
                              { showOnHome: !shown },
                              shown
                                ? `${dish.name} hidden from HomePage`
                                : `${dish.name} now visible on HomePage!`
                            )
                          }
                          className={`zadmin-mini-btn ${shown ? 'green' : 'warn'}`}
                        >
                          {shown ? <Eye size={13} /> : <EyeOff size={13} />}
                          {shown ? 'On HomePage' : 'Hidden'}
                        </button>
                      </td>

                      <td>
                        <div className="zadmin-action-row">
                          <button
                            type="button"
                            onClick={() =>
                              handleAdminPatch(
                                dish._id,
                                { isBestseller: !dish.isBestseller },
                                dish.isBestseller ? 'Unmarked bestseller' : 'Marked Bestseller!'
                              )
                            }
                            className={`zadmin-mini-btn ${dish.isBestseller ? 'active' : ''}`}
                          >
                            <Flame size={13} /> Bestseller
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              handleAdminPatch(
                                dish._id,
                                { isAvailable: !dish.isAvailable },
                                dish.isAvailable ? 'Marked Out of Stock' : 'Marked In Stock'
                              )
                            }
                            className={`zadmin-mini-btn ${dish.isAvailable ? 'green' : 'warn'}`}
                          >
                            {dish.isAvailable ? 'In Stock' : 'Out'}
                          </button>
                        </div>
                      </td>

                      <td>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(dish)}
                          className="zvendor-icon-btn zvendor-icon-btn--danger"
                          title="Delete Dish"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        isOpen={!!deleteTarget}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete Dish Permanently?"
        maxWidth="400px"
      >
        <div className="zprof-modal-form">
          <p className="zprof-modal-muted">
            Remove <strong>{deleteTarget?.name}</strong> from {deleteTarget?.restaurantName}?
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
              Delete Dish
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default AdminFoodManagement;
