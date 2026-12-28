import React, { useState, useEffect, useRef } from 'react';
import {
  Star,
  Clock,
  ChevronLeft,
  Heart,
  Plus,
  Minus,
  ShoppingBag,
  Check
} from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useWishlist } from '../../context/WishlistContext';
import { DietaryBadge } from './Badge';
import './FoodDetailModal.css';

const FoodDetailModal = ({ isOpen, onClose, dish, restaurant }) => {
  const { addToCart, itemCount } = useCart();
  const { isDishInWishlist, toggleWishlistDish } = useWishlist();

  const [selectedVariant, setSelectedVariant] = useState(null);
  const [selectedAddOns, setSelectedAddOns] = useState([]);
  const [quantity, setQuantity] = useState(1);
  // Animation phases: 'idle' | 'open' | 'closing' | 'flying' | 'done'
  const [packPhase, setPackPhase] = useState('idle');
  const [bagBounce, setBagBounce] = useState(false);
  const [showAddedToast, setShowAddedToast] = useState(false);
  const timersRef = useRef([]);

  const clearTimers = () => {
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current = [];
  };

  useEffect(() => {
    clearTimers();
    if (dish && isOpen) {
      setSelectedVariant(dish.variants?.[0] || { name: 'Regular', priceDelta: 0 });
      setSelectedAddOns([]);
      setQuantity(1);
      setPackPhase('idle');
      setShowAddedToast(false);
      setBagBounce(false);
    }
    return clearTimers;
  }, [dish, isOpen]);

  if (!isOpen || !dish) return null;

  const isFavorited = isDishInWishlist(dish._id);
  const hasDiscount = dish.discountPrice && dish.discountPrice < dish.price;
  const discountPercent = hasDiscount
    ? Math.round(((dish.price - dish.discountPrice) / dish.price) * 100)
    : 0;

  const basePrice = dish.discountPrice || dish.price || 59;
  const variantDelta = selectedVariant?.priceDelta || 0;
  const addOnsTotal = selectedAddOns.reduce((acc, curr) => acc + (curr.price || 0), 0);
  const singleUnitPrice = basePrice + variantDelta + addOnsTotal;
  const totalPrice = singleUnitPrice * quantity;

  const formatCur = (val) => `₹${Math.round(val || 0)}`;

  const isPacking = packPhase !== 'idle';
  const showBox =
    packPhase === 'open' ||
    packPhase === 'closing' ||
    packPhase === 'sealed' ||
    packPhase === 'flying';

  const toggleAddOn = (addon) => {
    if (isPacking) return;
    setSelectedAddOns((prev) => {
      const exists = prev.some((a) => a.name === addon.name);
      if (exists) return prev.filter((a) => a.name !== addon.name);
      return [...prev, addon];
    });
  };

  const handleVariantChange = (variant) => {
    if (isPacking) return;
    setSelectedVariant(variant);
  };

  const handleAddToCart = () => {
    if (isPacking) return;

    const customizedDish = {
      ...dish,
      name:
        selectedVariant && selectedVariant.priceDelta > 0
          ? `${dish.name} (${selectedVariant.name})`
          : dish.name,
      price: singleUnitPrice,
      discountPrice: null,
      selectedAddOns,
      quantity
    };

    // 1. Open 3D kraft box with food settled inside its cavity
    setPackPhase('open');

    // 2. Fold 3D hinged lid smoothly over the food
    timersRef.current.push(
      setTimeout(() => setPackPhase('closing'), 520)
    );

    // 3. Subtle seal bounce when lid shuts
    timersRef.current.push(
      setTimeout(() => setPackPhase('sealed'), 1180)
    );

    // 4. Fly closed branded box up into top-right bag icon
    timersRef.current.push(
      setTimeout(() => setPackPhase('flying'), 1460)
    );

    // 5. Commit to cart, bounce bag, show "Added to your bag" toast pill
    timersRef.current.push(
      setTimeout(() => {
        addToCart(
          customizedDish,
          restaurant || { _id: dish.restaurantId, name: dish.restaurantName || 'Local Vendor' }
        );
        setPackPhase('done');
        setBagBounce(true);
        setShowAddedToast(true);
      }, 1980)
    );

    // 6. Close modal smoothly
    timersRef.current.push(
      setTimeout(() => {
        onClose();
      }, 2720)
    );
  };

  const availableVariants = dish.variants?.length
    ? dish.variants
    : [
        { name: 'Regular', priceDelta: 0 },
        { name: 'Full Plate', priceDelta: 30 },
        { name: 'Jumbo Pack', priceDelta: 60 }
      ];

  const isDrinkOrSweet = /chai|lassi|coffee|sweet|jamun|drink|shake/i.test(
    `${dish.categoryName || ''} ${dish.name || ''}`
  );

  const availableAddOns = dish.addOns?.length
    ? dish.addOns
    : isDrinkOrSweet
    ? [
        {
          name: 'Extra Malai & Kesar',
          price: 15,
          image:
            'https://images.unsplash.com/photo-1553530666-ba11a7da3888?auto=format&fit=crop&w=200&q=80'
        },
        {
          name: 'Kulhad Serve',
          price: 10,
          image:
            'https://images.unsplash.com/photo-1571934811356-5cc061b6821f?auto=format&fit=crop&w=200&q=80'
        }
      ]
    : [
        {
          name: 'Butter / Cheese',
          price: 20,
          image:
            'https://images.unsplash.com/photo-1628088062854-d1870b4553da?auto=format&fit=crop&w=200&q=80'
        },
        {
          name: 'Spicy Chutney',
          price: 10,
          image:
            'https://images.unsplash.com/photo-1541544741938-0af808871cc0?auto=format&fit=crop&w=200&q=80'
        }
      ];

  const vendorTitle = restaurant?.name || dish.restaurantName || 'Local Street Vendor';
  const prepText =
    typeof dish.preparationTime === 'number'
      ? `${dish.preparationTime} min`
      : dish.preparationTime || '15 min';

  const variantThumbSizes = [28, 34, 40];

  return (
    <div className="qb-plate-overlay" onClick={() => !isPacking && onClose()}>
      <div className="qb-plate-sheet" onClick={(e) => e.stopPropagation()}>
        {/* Top "Added to your bag" confirmation pill */}
        {showAddedToast && (
          <div className="qb-added-toast">
            <span className="qb-added-toast__thumb">
              <img src="/thequickbites-logo.png" alt="TheQuickBites" />
            </span>
            <div className="qb-added-toast__text">
              <strong>Added to your bag</strong>
              <small>
                {dish.name}
                {selectedAddOns.length > 0
                  ? ` + ${selectedAddOns.length} extra${selectedAddOns.length > 1 ? 's' : ''}`
                  : ''}
              </small>
            </div>
            <span className="qb-added-toast__check">
              <Check size={15} strokeWidth={3} />
            </span>
          </div>
        )}

        {/* Top Floating Bar */}
        <div className="qb-plate-topbar">
          <button
            type="button"
            className="qb-plate-icon-btn qb-modal__close"
            data-close-overlay="true"
            onClick={() => !isPacking && onClose()}
            aria-label="Close"
          >
            <ChevronLeft size={20} />
          </button>

          <div className="qb-plate-top-title">
            <strong>Pick your plate</strong>
            <small>{vendorTitle}</small>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className={`qb-plate-icon-btn ${isFavorited ? 'qb-plate-icon-btn--fav' : ''}`}
              onClick={() => toggleWishlistDish(dish)}
              aria-label="Save dish"
            >
              <Heart size={17} fill={isFavorited ? 'currentColor' : 'none'} />
            </button>
            <div className={`qb-plate-icon-btn ${bagBounce ? 'qb-plate-bag-bounce' : ''}`}>
              <ShoppingBag size={17} />
              <span className="qb-plate-bag-badge">{itemCount}</span>
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="qb-plate-scroll">
          {/* Interactive 3D Ceramic Plate -> 3D Kraft Box Stage */}
          <div className="qb-plate-stage">
            {/* Orbiting preview chips around plate (hidden when extras selected or packing) */}
            {availableAddOns.slice(0, 4).map((a, idx) => (
              <div
                key={`orbit-${idx}`}
                className={`qb-orbit-dot qb-orbit-dot--${idx + 1} ${
                  showBox || packPhase === 'done' || selectedAddOns.length > 0
                    ? 'qb-orbit-dot--hidden'
                    : ''
                }`}
              >
                <img
                  src={
                    a.image ||
                    'https://images.unsplash.com/photo-1628088062854-d1870b4553da?auto=format&fit=crop&w=200&q=80'
                  }
                  alt=""
                />
              </div>
            ))}

            {/* White Ceramic Plate (returns empty & clean right after box flies away) */}
            <div
              className={`qb-ceramic-plate ${
                showBox ? 'qb-ceramic-plate--hide' : ''
              }`}
            />

            {/* 3D Branded Kraft Paper Delivery Box with REAL Inner Food Cavity */}
            {showBox && (
              <div
                className={`qb-kraft-box-wrap ${
                  packPhase === 'sealed' ? 'qb-kraft-box-wrap--sealed' : ''
                } ${
                  packPhase === 'flying' ? 'qb-kraft-box-wrap--flying' : ''
                }`}
              >
                <div className="qb-kraft-base">
                  {/* Food physically packed INSIDE the box cavity */}
                  <div className="qb-kraft-cavity">
                    <div className="qb-kraft-cavity-dish">
                      <img src={dish.image} alt={dish.name} />
                    </div>
                    {selectedAddOns.length > 0 && (
                      <div className="qb-kraft-cavity-extras">
                        {selectedAddOns.slice(0, 2).map((addon, idx) => (
                          <div key={`cav-${idx}`} className="qb-kraft-cavity-extra">
                            <img
                              src={
                                addon.image ||
                                'https://images.unsplash.com/photo-1628088062854-d1870b4553da?auto=format&fit=crop&w=200&q=80'
                              }
                              alt={addon.name}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 3D Hinged Lid folding over the food */}
                  <div
                    className={`qb-kraft-lid ${
                      packPhase === 'closing' || packPhase === 'sealed' || packPhase === 'flying'
                        ? 'qb-kraft-lid--closed'
                        : ''
                    }`}
                  >
                    <div className="qb-kraft-lid-face qb-kraft-lid-inner" />
                    <div className="qb-kraft-lid-face qb-kraft-lid-outer">
                      <div className="qb-kraft-brand-badge">
                        <img src="/thequickbites-logo.png" alt="TheQuickBites" />
                        <span>TheQuickBites</span>
                      </div>
                      <span className="qb-kraft-front-lip" />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Main Dish Image (unmounted during/after pack so plate is 100% empty) */}
            {!showBox && packPhase !== 'done' && (
              <div
                key={`dish-${selectedVariant?.name || 'std'}`}
                className={`qb-plate-dish-wrap ${
                  selectedAddOns.length > 0 ? 'qb-plate-dish-wrap--has-addons' : ''
                }`}
              >
                <img
                  src={dish.image}
                  alt={dish.name}
                  onError={(e) => {
                    e.currentTarget.src =
                      'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=80';
                  }}
                />
              </div>
            )}

            {/* Selected Add-ons Flying & Landing onto the Plate (unmounted when packed) */}
            {!showBox &&
              packPhase !== 'done' &&
              selectedAddOns.slice(0, 4).map((addon, idx) => (
                <div
                  key={`fly-${addon.name}`}
                  className={`qb-plate-addon-item qb-plate-addon-slot-${idx}`}
                >
                  <img
                    src={
                      addon.image ||
                      'https://images.unsplash.com/photo-1628088062854-d1870b4553da?auto=format&fit=crop&w=200&q=80'
                    }
                    alt={addon.name}
                  />
                </div>
              ))}
          </div>

          {/* Dish Title, Portion & Rolling Price */}
          <div className="qb-plate-info">
            <h2 className="qb-plate-title">{dish.name}</h2>
            {dish.description && <p className="qb-plate-desc">{dish.description}</p>}

            <div className="qb-plate-price-window">
              <span key={totalPrice} className="qb-plate-price-roll">
                {formatCur(totalPrice)}
              </span>
              {hasDiscount && (
                <span className="qb-plate-mrp">{formatCur(dish.price * quantity)}</span>
              )}
            </div>

            <div className="qb-plate-meta-row">
              <DietaryBadge isVeg={dish.isVeg} />
              {dish.portionSize && (
                <span className="qb-plate-meta-chip">{dish.portionSize}</span>
              )}
              <span className="qb-plate-meta-chip">
                <Star size={11} fill="#FF8A00" color="#FF8A00" />
                {dish.rating || 4.8}
              </span>
              <span className="qb-plate-meta-chip">
                <Clock size={11} />
                {prepText}
              </span>
              {discountPercent > 0 && (
                <span className="qb-dish-sheet__badge-off">{discountPercent}% OFF</span>
              )}
            </div>
          </div>

          {/* Portion Selector Cards */}
          <div className="qb-plate-variants">
            {availableVariants.slice(0, 3).map((variant, idx) => {
              const isSelected = selectedVariant?.name === variant.name;
              const size = variantThumbSizes[idx] || 44;
              return (
                <button
                  key={idx}
                  type="button"
                  className={`qb-plate-variant-btn ${
                    isSelected ? 'qb-plate-variant-btn--active' : ''
                  }`}
                  onClick={() => handleVariantChange(variant)}
                >
                  <div className="qb-plate-variant-thumb-slot">
                    <div
                      className="qb-plate-variant-thumb"
                      style={{ width: size, height: size }}
                    >
                      <img src={dish.image} alt={variant.name} />
                    </div>
                  </div>
                  <strong>{variant.name}</strong>
                  <small className={isSelected ? 'qb-plate-variant-price--active' : ''}>
                    {variant.priceDelta > 0 ? `+${formatCur(variant.priceDelta)}` : 'Standard'}
                  </small>
                </button>
              );
            })}
          </div>

          {/* Extras & Add-ons (Tap to Fly onto Plate!) */}
          <div className="qb-plate-addons-section">
            <div className="qb-plate-addons-head">
              <h4>Add Extras to Plate</h4>
              <span>
                {selectedAddOns.length > 0
                  ? `${selectedAddOns.length} added`
                  : 'Tap to add'}
              </span>
            </div>

            <div className="qb-plate-addons-grid">
              {availableAddOns.map((addon, idx) => {
                const isSelected = selectedAddOns.some((a) => a.name === addon.name);
                return (
                  <button
                    key={idx}
                    type="button"
                    className={`qb-plate-addon-card ${
                      isSelected ? 'qb-plate-addon-card--active' : ''
                    }`}
                    onClick={() => toggleAddOn(addon)}
                  >
                    <img
                      src={
                        addon.image ||
                        'https://images.unsplash.com/photo-1628088062854-d1870b4553da?auto=format&fit=crop&w=200&q=80'
                      }
                      alt={addon.name}
                    />
                    <div className="qb-plate-addon-card__info">
                      <strong>{addon.name}</strong>
                      <small>+{formatCur(addon.price)}</small>
                    </div>
                    {isSelected && (
                      <span className="qb-plate-addon-card__badge">
                        <Check size={12} strokeWidth={3} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sticky Bottom Qty + Add to Cart CTA */}
        <div className="qb-plate-footer">
          <div className="qb-plate-qty">
            <button
              type="button"
              disabled={isPacking}
              onClick={() => setQuantity(Math.max(1, quantity - 1))}
              aria-label="Decrease quantity"
            >
              <Minus size={15} />
            </button>
            <span>{quantity}</span>
            <button
              type="button"
              disabled={isPacking}
              onClick={() => setQuantity(quantity + 1)}
              aria-label="Increase quantity"
            >
              <Plus size={15} />
            </button>
          </div>

          <button
            type="button"
            className="qb-plate-cta"
            disabled={isPacking}
            onClick={handleAddToCart}
          >
            <ShoppingBag size={17} />
            <span>
              {packPhase === 'open'
                ? 'Packing your plate...'
                : packPhase === 'closing'
                ? 'Closing lid...'
                : packPhase === 'sealed' || packPhase === 'flying'
                ? 'Sending to bag...'
                : packPhase === 'done'
                ? 'Added!'
                : `Add to cart • ${formatCur(totalPrice)}`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default FoodDetailModal;
