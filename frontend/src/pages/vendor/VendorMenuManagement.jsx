import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  Plus,
  Edit2,
  Trash2,
  Search,
  Camera,
  UtensilsCrossed,
  X
} from 'lucide-react';
import api from '../../services/api';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import { DietaryBadge } from '../../components/common/Badge';
import { Skeleton } from '../../components/common/Skeleton';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { compressImageFile } from '../../utils/imageCompress';

const CATEGORY_PRESETS = [
  'Maggi & Noodles',
  'Momos & Chinese',
  'Fulki & Chaat',
  'Samosa & Kachori',
  'Chai & Lassi',
  'Biryani & Pulao',
  'Desi Burger & Rolls',
  'Desi Sweets'
];

const VendorMenuManagement = () => {
  const { showToast } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const cachedRest = api.getCached('/restaurants/vendor/me')?.restaurant;
  const cachedMenu = cachedRest?._id
    ? api.getCached(`/menu/restaurant/${cachedRest._id}?includeUnavailable=true`)
    : null;
  const [items, setItems] = useState(() => cachedMenu?.items || []);
  const [loading, setLoading] = useState(() => !cachedMenu);
  const [searchTerm, setSearchTerm] = useState('');
  const [stockFilter, setStockFilter] = useState('all');

  // Add / Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [saving, setSaving] = useState(false);

  // In-app Delete Confirm Modal (APK safe)
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Form State
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [discountPrice, setDiscountPrice] = useState('');
  const [portionSize, setPortionSize] = useState('1 Plate');
  const [image, setImage] = useState('');
  const [isVeg, setIsVeg] = useState(true);
  const [categoryName, setCategoryName] = useState('Maggi & Noodles');
  const [spicyLevel, setSpicyLevel] = useState('medium');
  const [preparationTime, setPreparationTime] = useState('10');
  const [isBestseller, setIsBestseller] = useState(false);
  const [variants, setVariants] = useState([]);
  const [newVariantName, setNewVariantName] = useState('');
  const [newVariantDelta, setNewVariantDelta] = useState('');
  const [addOns, setAddOns] = useState([]);
  const [newAddonName, setNewAddonName] = useState('');
  const [newAddonPrice, setNewAddonPrice] = useState('');

  const fetchMenu = async (forceRefresh = false) => {
    try {
      const cfg = forceRefresh ? { forceRefresh: true } : undefined;
      const knownRestId = api.getCached('/restaurants/vendor/me')?.restaurant?._id;
      if (knownRestId && !forceRefresh) {
        const resMenu = await api.get(`/menu/restaurant/${knownRestId}?includeUnavailable=true`);
        if (resMenu.data?.success) {
          setItems(resMenu.data.items || []);
        }
        return;
      }
      const resRest = await api.get('/restaurants/vendor/me', cfg);
      if (resRest.data?.success && resRest.data.restaurant) {
        const resMenu = await api.get(`/menu/restaurant/${resRest.data.restaurant._id}?includeUnavailable=true`, cfg);
        if (resMenu.data?.success) {
          setItems(resMenu.data.items || []);
        }
      }
    } catch (err) {
      console.error('Failed to load vendor menu:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMenu();
  }, []);

  const openAddModal = () => {
    setEditingItem(null);
    setName('');
    setDescription('');
    setPrice('');
    setDiscountPrice('');
    setPortionSize('1 Plate');
    setImage('');
    setIsVeg(true);
    setCategoryName('Maggi & Noodles');
    setSpicyLevel('medium');
    setPreparationTime('10');
    setIsBestseller(false);
    setVariants([]);
    setNewVariantName('');
    setNewVariantDelta('');
    setAddOns([]);
    setNewAddonName('');
    setNewAddonPrice('');
    setIsModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setName(item.name || '');
    setDescription(item.description || '');
    setPrice(String(item.price ?? ''));
    setDiscountPrice(item.discountPrice ? String(item.discountPrice) : '');
    setPortionSize(item.portionSize || '1 Plate');
    setImage(item.image || '');
    setIsVeg(Boolean(item.isVeg));
    setCategoryName(item.categoryName || 'Maggi & Noodles');
    setSpicyLevel(item.spicyLevel || 'medium');
    setPreparationTime(String(item.preparationTime ?? 10));
    setIsBestseller(Boolean(item.isBestseller));
    setVariants(Array.isArray(item.variants) ? item.variants : []);
    setNewVariantName('');
    setNewVariantDelta('');
    setAddOns(Array.isArray(item.addOns) ? item.addOns : []);
    setNewAddonName('');
    setNewAddonPrice('');
    setIsModalOpen(true);
  };

  const handleDishImageUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file', 'warning');
      return;
    }
    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 700,
        maxHeight: 500,
        quality: 0.8
      });
      setImage(compressed);
      showToast('Dish photo ready!', 'success');
    } catch {
      showToast('Failed to process image', 'error');
    }
  };

  const handleAddVariant = () => {
    if (!newVariantName.trim()) return;
    setVariants((prev) => [
      ...prev,
      { name: newVariantName.trim(), priceDelta: Math.max(0, Number(newVariantDelta) || 0) }
    ]);
    setNewVariantName('');
    setNewVariantDelta('');
  };

  const handleAddAddon = () => {
    if (!newAddonName.trim() || !newAddonPrice) return;
    setAddOns((prev) => [
      ...prev,
      { name: newAddonName.trim(), price: Math.max(0, Number(newAddonPrice) || 0) }
    ]);
    setNewAddonName('');
    setNewAddonPrice('');
  };

  const handleSaveItem = async (e) => {
    e.preventDefault();
    if (!name.trim() || !price || !description.trim()) {
      showToast('Please enter dish name, price, and description.', 'warning');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        price: Number(price),
        discountPrice: discountPrice ? Number(discountPrice) : null,
        portionSize: portionSize.trim() || '1 Plate',
        image:
          image.trim() ||
          'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=600&q=80',
        isVeg: Boolean(isVeg),
        categoryName: categoryName.trim() || 'Chef Special',
        spicyLevel,
        preparationTime: Math.max(1, Number(preparationTime) || 10),
        variants,
        addOns,
        isBestseller: Boolean(isBestseller)
      };

      if (editingItem) {
        await api.put(`/menu/${editingItem._id}`, payload);
        showToast('Dish updated & live on HomePage!', 'success');
      } else {
        await api.post('/menu', payload);
        showToast('New dish published to your stall!', 'success');
      }

      setIsModalOpen(false);
      fetchMenu();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save item', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAvailability = async (itemId) => {
    const prevItems = items;
    // Optimistic 0ms UI toggle
    setItems((prev) =>
      prev.map((i) => (i._id === itemId ? { ...i, isAvailable: !i.isAvailable } : i))
    );
    try {
      const res = await api.patch(`/menu/${itemId}/toggle-availability`);
      if (res.data?.success) {
        showToast(res.data.message, 'info');
        setItems((prev) =>
          prev.map((i) =>
            i._id === itemId ? { ...i, isAvailable: res.data.item.isAvailable } : i
          )
        );
      }
    } catch {
      setItems(prevItems);
      showToast('Failed to toggle stock status', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/menu/${deleteTarget._id}`);
      showToast('Dish removed from menu', 'info');
      setItems((prev) => prev.filter((i) => i._id !== deleteTarget._id));
      setDeleteTarget(null);
    } catch {
      showToast('Failed to delete dish', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const filteredItems = items.filter((i) => {
    const matchText =
      i.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      i.categoryName?.toLowerCase().includes(searchTerm.toLowerCase());
    if (!matchText) return false;
    if (stockFilter === 'in_stock') return i.isAvailable;
    if (stockFilter === 'out_of_stock') return !i.isAvailable;
    if (stockFilter === 'bestseller') return i.isBestseller;
    return true;
  });

  return (
    <div className="zsubpage zsub-fade-enter zvendor-page">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleDishImageUpload}
      />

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
          {t('menuCatalog')}
        </h1>
        <button
          type="button"
          className="zvendor-add-circle-btn"
          onClick={openAddModal}
          aria-label={t('addNewDish')}
        >
          <Plus size={18} />
        </button>
      </div>

      <div className="container zsubpage-container home-stagger-grid">
        {/* Search & Quick Add Toolbar */}
        <div className="zvendor-menu-toolbar">
          <div className="zvendor-search-wrap">
            <Search size={16} color="#5C625E" />
            <input
              type="text"
              placeholder={t('searchDishesPlaceholder')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <Button variant="primary" size="sm" icon={Plus} onClick={openAddModal}>
            {t('addNewDish')}
          </Button>
        </div>

        {/* Stock & Bestseller Filter Pills */}
        <div className="zsubpage-tabs">
          {[
            { key: 'all', label: `${t('all')} (${items.length})` },
            { key: 'in_stock', label: t('inStock') },
            { key: 'out_of_stock', label: t('outOfStock') },
            { key: 'bestseller', label: t('bestsellers') }
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStockFilter(tab.key)}
              className={`zsubpage-tab ${stockFilter === tab.key ? 'zsubpage-tab--active' : ''}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="zvendor-menu-grid">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} height="220px" borderRadius="18px" />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="zsub-empty-card">
            <div className="zsub-empty-card__icon">
              <UtensilsCrossed size={28} />
            </div>
            <h3 className="zsub-empty-card__title">{t('noDishesYet')}</h3>
            <p className="zsub-empty-card__desc">
              {t('noDishesSub')}
            </p>
            <Button variant="primary" icon={Plus} onClick={openAddModal}>
              {t('addFirstDish')}
            </Button>
          </div>
        ) : (
          <div className="zvendor-menu-grid">
            {filteredItems.map((dish) => (
              <div
                key={dish._id}
                className={`zvendor-dish-card ${
                  dish.isAvailable ? '' : 'zvendor-dish-card--out'
                }`}
              >
                <div className="zvendor-dish-media">
                  <img
                    src={dish.image}
                    alt={dish.name}
                    onError={(e) => {
                      e.currentTarget.src =
                        'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=600&q=80';
                    }}
                  />
                  <div className="zvendor-dish-badge-tl">
                    <DietaryBadge isVeg={dish.isVeg} />
                  </div>
                  {!dish.isAvailable && (
                    <span className="zvendor-dish-out-badge">{t('outOfStock').toUpperCase()}</span>
                  )}
                </div>

                <div className="zvendor-dish-body">
                  <div className="zvendor-dish-top">
                    <h4>{dish.name}</h4>
                    <div className="zvendor-dish-prices">
                      <strong>₹{dish.discountPrice || dish.price}</strong>
                      {dish.discountPrice && dish.discountPrice < dish.price && (
                        <span>₹{dish.price}</span>
                      )}
                    </div>
                  </div>

                  <small className="zvendor-dish-meta">
                    {dish.categoryName || 'Chef Special'} • {dish.preparationTime || 10} {t('min')}
                  </small>

                  <p className="zvendor-dish-desc">{dish.description}</p>

                  <div className="zvendor-dish-actions">
                    <button
                      type="button"
                      onClick={() => handleToggleAvailability(dish._id)}
                      className={`zvendor-stock-btn ${
                        dish.isAvailable ? 'zvendor-stock-btn--in' : 'zvendor-stock-btn--out'
                      }`}
                    >
                      {dish.isAvailable ? t('inStock') : t('outOfStock')}
                    </button>

                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={() => openEditModal(dish)}
                        className="zvendor-icon-btn"
                        aria-label="Edit dish"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(dish)}
                        className="zvendor-icon-btn zvendor-icon-btn--danger"
                        aria-label="Delete dish"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Dish Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? t('editDish') : t('addDishToStall')}
      >
        <form onSubmit={handleSaveItem} className="zprof-modal-form">
          <div className="qb-field">
            <label className="qb-field__label">{t('dishPhoto')}</label>
            <div className="zvendor-logo-row">
              <img
                src={
                  image ||
                  'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=400&q=80'
                }
                alt="Dish preview"
                className="zvendor-logo-thumb"
              />
              <div className="zvendor-logo-actions">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  icon={Camera}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {t('uploadDishPhoto')}
                </Button>
                <small>{t('uploadPhotoHint')}</small>
              </div>
            </div>
            <input
              type="text"
              value={image}
              onChange={(e) => setImage(e.target.value)}
              placeholder={t('pastePhotoUrl')}
              className="qb-field__input qb-field__input--plain"
            />
          </div>

          <div className="qb-field">
            <label className="qb-field__label">{t('dishName')} *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Cheese Masala Maggi"
              className="qb-field__input qb-field__input--plain"
            />
          </div>

          <div className="qb-field">
            <label className="qb-field__label">{t('description')} *</label>
            <textarea
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('description')}
              className="zcheckout-custom-textarea"
            />
          </div>

          <div className="zpartner-row-2">
            <div className="qb-field">
              <label className="qb-field__label">{t('originalPrice')} *</label>
              <input
                type="number"
                required
                min={1}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="80"
                className="qb-field__input qb-field__input--plain"
              />
            </div>
            <div className="qb-field">
              <label className="qb-field__label">{t('offerPrice')}</label>
              <input
                type="number"
                min={1}
                value={discountPrice}
                onChange={(e) => setDiscountPrice(e.target.value)}
                placeholder="Optional e.g. 60"
                className="qb-field__input qb-field__input--plain"
              />
            </div>
          </div>

          <div className="qb-field">
            <label className="qb-field__label">{t('category')} (Select multiple)</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {CATEGORY_PRESETS.map((c) => {
                const selectedCats = categoryName
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean);
                const isActive = selectedCats.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      let next = isActive
                        ? selectedCats.filter((s) => s !== c)
                        : [...selectedCats, c];
                      if (next.length === 0) next = [c];
                      setCategoryName(next.join(', '));
                    }}
                    style={{
                      border: isActive ? '1px solid #123524' : '1px solid #E5E0D5',
                      background: isActive ? '#123524' : '#FAF8F3',
                      color: isActive ? '#FFFFFF' : '#374151',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      padding: '5px 10px',
                      borderRadius: '999px',
                      cursor: 'pointer'
                    }}
                  >
                    {isActive ? '✓ ' : '+ '}
                    {c}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="qb-field">
            <label className="qb-field__label">{t('portionSize')}</label>
            <input
              type="text"
              value={portionSize}
              onChange={(e) => setPortionSize(e.target.value)}
              placeholder="e.g. 12 Pieces, Full Plate"
              className="qb-field__input qb-field__input--plain"
            />
          </div>

          <div className="zpartner-row-2">
            <div className="qb-field">
              <label className="qb-field__label">{t('prepTimeMins')}</label>
              <input
                type="number"
                min={1}
                value={preparationTime}
                onChange={(e) => setPreparationTime(e.target.value)}
                className="qb-field__input qb-field__input--plain"
              />
            </div>
            <div className="qb-field">
              <label className="qb-field__label">{t('spiceLevel')}</label>
              <select
                value={spicyLevel}
                onChange={(e) => setSpicyLevel(e.target.value)}
                className="qb-field__input qb-field__input--plain"
              >
                <option value="none">None / Sweet</option>
                <option value="mild">Mild</option>
                <option value="medium">Medium</option>
                <option value="spicy">Teekha / Spicy</option>
                <option value="extra_spicy">Extra Spicy</option>
              </select>
            </div>
          </div>

          {/* Dynamic Portion / Size Variants Editor */}
          <div className="zvendor-modal-box">
            <strong className="zvendor-modal-heading">Sizes / Portions (Optional)</strong>
            <small style={{ display: 'block', fontSize: '11px', color: '#6B7280', marginBottom: '6px' }}>
              Example: Regular (+₹0), Full Plate (+₹30), Jumbo (+₹60)
            </small>
            {variants.map((v, idx) => (
              <div key={idx} className="ztrack-bill__row" style={{ alignItems: 'center' }}>
                <span>
                  {v.name} ({v.priceDelta > 0 ? `+₹${v.priceDelta}` : 'Base price'})
                </span>
                <button
                  type="button"
                  onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
                  className="zcheckout-clear-custom"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
            <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
              <input
                type="text"
                placeholder="e.g. Full Plate / Large"
                value={newVariantName}
                onChange={(e) => setNewVariantName(e.target.value)}
                className="zcart-coupon-input"
              />
              <input
                type="number"
                placeholder="+₹"
                value={newVariantDelta}
                onChange={(e) => setNewVariantDelta(e.target.value)}
                className="zcart-coupon-input"
                style={{ maxWidth: '72px' }}
              />
              <Button type="button" variant="outline" size="sm" onClick={handleAddVariant}>
                {t('add')}
              </Button>
            </div>
          </div>

          {/* Dynamic Add-ons Editor */}
          <div className="zvendor-modal-box">
            <strong className="zvendor-modal-heading">{t('extraAddOns')}</strong>
            {addOns.map((a, idx) => (
              <div key={idx} className="ztrack-bill__row" style={{ alignItems: 'center' }}>
                <span>
                  {a.name} (+₹{a.price})
                </span>
                <button
                  type="button"
                  onClick={() => setAddOns((prev) => prev.filter((_, i) => i !== idx))}
                  className="zcheckout-clear-custom"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
            <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
              <input
                type="text"
                placeholder="e.g. Extra Cheese"
                value={newAddonName}
                onChange={(e) => setNewAddonName(e.target.value)}
                className="zcart-coupon-input"
              />
              <input
                type="number"
                placeholder="₹20"
                value={newAddonPrice}
                onChange={(e) => setNewAddonPrice(e.target.value)}
                className="zcart-coupon-input"
                style={{ maxWidth: '72px' }}
              />
              <Button type="button" variant="outline" size="sm" onClick={handleAddAddon}>
                {t('add')}
              </Button>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ display: 'inline-flex', gap: '6px' }}>
              <button
                type="button"
                onClick={() => setIsVeg(true)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 12px',
                  borderRadius: '999px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: isVeg ? '1.5px solid #16A34A' : '1px solid #E5E0D5',
                  background: isVeg ? '#DCFCE7' : '#FFFFFF',
                  color: isVeg ? '#15803D' : '#6B7280'
                }}
              >
                <DietaryBadge isVeg={true} /> Veg
              </button>
              <button
                type="button"
                onClick={() => setIsVeg(false)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 12px',
                  borderRadius: '999px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: !isVeg ? '1.5px solid #DC2626' : '1px solid #E5E0D5',
                  background: !isVeg ? '#FEE2E2' : '#FFFFFF',
                  color: !isVeg ? '#B91C1C' : '#6B7280'
                }}
              >
                <DietaryBadge isVeg={false} /> Non-Veg
              </button>
            </div>

            <label className="zvendor-check-label">
              <input
                type="checkbox"
                checked={isBestseller}
                onChange={(e) => setIsBestseller(e.target.checked)}
              />
              {t('markBestseller')}
            </label>
          </div>

          <div className="zvendor-modal-sticky-footer">
            <Button variant="primary" type="submit" fullWidth loading={saving}>
              {editingItem ? t('saveDishUpdates') : t('publishDishLive')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* In-App Delete Confirmation Modal */}
      <Modal
        isOpen={!!deleteTarget}
        onClose={() => !deleting && setDeleteTarget(null)}
        title={t('deleteDishTitle')}
        maxWidth="390px"
      >
        <div className="zprof-modal-form">
          <p className="zprof-modal-muted">
            {t('deleteDishConfirm')} (<strong>{deleteTarget?.name}</strong>)
          </p>
          <div className="qb-replace-modal__actions">
            <Button
              variant="outline"
              fullWidth
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              {t('keep')}
            </Button>
            <Button
              variant="danger"
              fullWidth
              loading={deleting}
              onClick={handleConfirmDelete}
            >
              {t('delete')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default VendorMenuManagement;
