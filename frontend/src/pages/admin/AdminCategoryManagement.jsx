import React, { useState, useEffect } from 'react';
import { Plus, Trash2, GripVertical } from 'lucide-react';
import api from '../../services/api';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import { Skeleton } from '../../components/common/Skeleton';
import { useToast } from '../../context/ToastContext';

const AdminCategoryManagement = () => {
  const { showToast } = useToast();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dragIdx, setDragIdx] = useState(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [image, setImage] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchCategories = async () => {
    try {
      const res = await api.get('/categories');
      if (res.data?.success) {
        setCategories(res.data.categories || []);
      }
    } catch (err) {
      console.error('Failed to load categories:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const handleDropCategory = async (dropIdx) => {
    if (dragIdx === null || dragIdx === dropIdx) {
      setDragIdx(null);
      return;
    }
    const next = [...categories];
    const [moved] = next.splice(dragIdx, 1);
    next.splice(dropIdx, 0, moved);
    setCategories(next);
    setDragIdx(null);

    try {
      await api.put('/categories/reorder', { orderedIds: next.map((c) => c._id) });
      showToast('Category display order saved!', 'success');
    } catch {
      showToast('Failed to save category order', 'error');
      fetchCategories();
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    setSaving(true);
    try {
      const res = await api.post('/categories', {
        name: name.trim(),
        image:
          image.trim() ||
          'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=400&q=80',
        description: description.trim(),
        displayOrder: categories.length + 1
      });
      if (res.data?.success) {
        showToast('Category created!', 'success');
        setIsModalOpen(false);
        setName('');
        setImage('');
        setDescription('');
        fetchCategories();
      }
    } catch {
      showToast('Failed to create category', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/categories/${deleteTarget._id}`);
      showToast('Category removed', 'info');
      setCategories((prev) => prev.filter((c) => c._id !== deleteTarget._id));
      setDeleteTarget(null);
    } catch {
      showToast('Failed to delete category', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="zadmin-wrap">
      <div className="zadmin-page-head">
        <div>
          <h1>Food Categories (Drag &amp; Drop Order)</h1>
          <p>HomePage par dikhne wali food categories ko drag karke arrange karein ya nayi add karein.</p>
        </div>

        <Button variant="primary" icon={Plus} onClick={() => setIsModalOpen(true)}>
          Add Category
        </Button>
      </div>

      {loading ? (
        <Skeleton height="240px" borderRadius="18px" />
      ) : (
        <div className="zadmin-cat-grid">
          {categories.map((cat, idx) => (
            <div
              key={cat._id}
              draggable
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDropCategory(idx)}
              onDragEnd={() => setDragIdx(null)}
              className={`zadmin-panel zadmin-cat-card ${
                dragIdx === idx ? 'zadmin-row--dragging' : ''
              }`}
            >
              <div className="zadmin-vendor-cell">
                <span className="zadmin-drag-handle" title="Drag to reorder">
                  <GripVertical size={16} />
                </span>
                <img
                  src={cat.image}
                  alt={cat.name}
                  style={{ borderRadius: '50%' }}
                  onError={(e) => {
                    e.currentTarget.src =
                      'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=200&q=80';
                  }}
                />
                <div>
                  <strong>{cat.name}</strong>
                  <small className="zadmin-muted-sub">Position #{idx + 1}</small>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setDeleteTarget(cat)}
                className="zvendor-icon-btn zvendor-icon-btn--danger"
                aria-label={`Delete ${cat.name}`}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Add Food Category">
        <form onSubmit={handleCreateCategory} className="zprof-modal-form">
          <div className="qb-field">
            <label className="qb-field__label">Category Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Chole Bhature"
              className="qb-field__input qb-field__input--plain"
            />
          </div>
          <div className="qb-field">
            <label className="qb-field__label">Circle Image URL</label>
            <input
              type="text"
              value={image}
              onChange={(e) => setImage(e.target.value)}
              placeholder="https://images.unsplash.com/..."
              className="qb-field__input qb-field__input--plain"
            />
          </div>
          <div className="qb-field">
            <label className="qb-field__label">Short Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Spicy street food picks"
              className="qb-field__input qb-field__input--plain"
            />
          </div>
          <Button variant="primary" type="submit" fullWidth loading={saving}>
            Create Category
          </Button>
        </form>
      </Modal>

      <Modal
        isOpen={!!deleteTarget}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete Category?"
        maxWidth="380px"
      >
        <div className="zprof-modal-form">
          <p className="zprof-modal-muted">
            Remove <strong>{deleteTarget?.name}</strong> from HomePage categories?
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

export default AdminCategoryManagement;
