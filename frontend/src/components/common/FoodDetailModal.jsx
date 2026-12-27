import React, { useState, useEffect } from 'react';
import { Star, Clock, Sparkles, ChevronLeft, Heart, Plus, Minus, ShoppingBag, Check } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useWishlist } from '../../context/WishlistContext';
import { DietaryBadge } from './Badge';

const FoodDetailModal = ({ isOpen, onClose, dish, restaurant }) => {
  const { addToCart } = useCart();
  const { isDishInWishlist, toggleWishlistDish } = useWishlist();

  const [selectedVariant, setSelectedVariant] = useState(null);
  const [selectedAddOns, setSelectedAddOns] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [showFullDesc, setShowFullDesc] = useState(false);

  useEffect(() => {
    if (dish) {
      setSelectedVariant(dish.variants?.[0] || { name: 'Regular', priceDelta: 0 });
      setSelectedAddOns([]);
      setQuantity(1);
      setShowFullDesc(false);
    }
  }, [dish]);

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

  const toggleAddOn = (addon) => {
    setSelectedAddOns((prev) => {
      const exists = prev.some((a) => a.name === addon.name);
      if (exists) return prev.filter((a) => a.name !== addon.name);
      return [...prev, addon];
    });
  };

  const handleAddToCart = () => {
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
    addToCart(
      customizedDish,
      restaurant || { _id: dish.restaurantId, name: dish.restaurantName || 'Local Vendor' }
    );
    onClose();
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
          name: 'Traditional Kulhad Pack',
          price: 10,
          image:
            'https://images.unsplash.com/photo-1571934811356-5cc061b6821f?auto=format&fit=crop&w=200&q=80'
        }
      ]
    : [
        {
          name: 'Extra Amul Butter / Cheese',
          price: 20,
          image:
            'https://images.unsplash.com/photo-1628088062854-d1870b4553da?auto=format&fit=crop&w=200&q=80'
        },
        {
          name: 'Extra Spicy Red Chutney',
          price: 10,
          image:
            'https://images.unsplash.com/photo-1541544741938-0af808871cc0?auto=format&fit=crop&w=200&q=80'
        }
      ];

  const description = dish.description || '';
  const vendorTitle = restaurant?.name || dish.restaurantName || 'Local Street Vendor';
  const prepText =
    typeof dish.preparationTime === 'number'
      ? `${dish.preparationTime} min`
      : dish.preparationTime || '15 min';

  return (
    <div className="qb-dish-overlay" onClick={onClose}>
      <div className="qb-dish-sheet animate-slide-up" onClick={(e) => e.stopPropagation()}>
        {/* Full-bleed Edge-to-Edge Hero Image */}
        <div className="qb-dish-sheet__hero-full">
          <img
            src={dish.image}
            alt={dish.name}
            onError={(e) => {
              e.currentTarget.src =
                'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=80';
            }}
          />
          <div className="qb-dish-sheet__hero-scrim" />

          <div className="qb-dish-sheet__float-bar">
            <button
              type="button"
              className="qb-dish-sheet__float-btn"
              onClick={onClose}
              aria-label="Close"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              className={`qb-dish-sheet__float-btn ${isFavorited ? 'qb-dish-sheet__float-btn--fav' : ''}`}
              onClick={() => toggleWishlistDish(dish)}
              aria-label="Save dish"
            >
              <Heart size={18} fill={isFavorited ? 'currentColor' : 'none'} />
            </button>
          </div>

          <div className="qb-dish-sheet__hero-badges">
            <DietaryBadge isVeg={dish.isVeg} />
            {dish.isBestseller && <span className="qb-dish-sheet__badge-best">Bestseller</span>}
            {discountPercent > 0 && (
              <span className="qb-dish-sheet__badge-off">{discountPercent}% OFF</span>
            )}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="qb-dish-sheet__content">
          <div className="qb-dish-sheet__vendor-tag">{vendorTitle}</div>

          <div className="qb-dish-sheet__title-row">
            <h2 className="qb-dish-sheet__title">{dish.name}</h2>
            <div className="qb-dish-sheet__price-stack">
              <span className="qb-dish-sheet__price">{formatCur(basePrice + variantDelta)}</span>
              {hasDiscount && (
                <span className="qb-dish-sheet__mrp">{formatCur(dish.price)}</span>
              )}
            </div>
          </div>

          {description && (
            <p className="qb-dish-sheet__desc">
              {showFullDesc || description.length <= 105
                ? description
                : `${description.slice(0, 105)}... `}
              {description.length > 105 && (
                <button
                  type="button"
                  className="qb-dish-sheet__readmore"
                  onClick={() => setShowFullDesc(!showFullDesc)}
                >
                  {showFullDesc ? 'Show less' : 'Read more'}
                </button>
              )}
            </p>
          )}

          <div className="qb-dish-sheet__meta-row">
            <span className="qb-dish-sheet__meta-pill">
              <Star size={13} className="qb-dish-sheet__meta-accent" />
              {dish.rating || 4.8} Rated
            </span>
            <span className="qb-dish-sheet__meta-pill">
              <Clock size={13} />
              {prepText}
            </span>
            <span className="qb-dish-sheet__meta-pill">
              <Sparkles size={13} className="qb-dish-sheet__meta-accent" />
              Freshly Made
            </span>
          </div>

          <div className="qb-dish-sheet__section">
            <h4 className="qb-dish-sheet__section-title">Choose Portion</h4>
            <div className="qb-dish-sheet__variants">
              {availableVariants.map((variant, idx) => {
                const isSelected = selectedVariant?.name === variant.name;
                return (
                  <button
                    key={idx}
                    type="button"
                    className={`qb-dish-sheet__variant ${isSelected ? 'qb-dish-sheet__variant--active' : ''}`}
                    onClick={() => setSelectedVariant(variant)}
                  >
                    <span>{variant.name}</span>
                    <small>{variant.priceDelta > 0 ? `+${formatCur(variant.priceDelta)}` : 'Standard'}</small>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="qb-dish-sheet__section">
            <h4 className="qb-dish-sheet__section-title">Extras &amp; Add-ons</h4>
            <div className="qb-dish-sheet__addons">
              {availableAddOns.map((addon, idx) => {
                const isSelected = selectedAddOns.some((a) => a.name === addon.name);
                return (
                  <button
                    key={idx}
                    type="button"
                    className={`qb-dish-sheet__addon ${isSelected ? 'qb-dish-sheet__addon--active' : ''}`}
                    onClick={() => toggleAddOn(addon)}
                  >
                    <div className="qb-dish-sheet__addon-left">
                      <img
                        className="qb-dish-sheet__addon-thumb"
                        src={
                          addon.image ||
                          'https://images.unsplash.com/photo-1628088062854-d1870b4553da?auto=format&fit=crop&w=200&q=80'
                        }
                        alt={addon.name}
                      />
                      <div className="qb-dish-sheet__addon-text">
                        <span className="qb-dish-sheet__addon-name">{addon.name}</span>
                        <span className="qb-dish-sheet__addon-price">+{formatCur(addon.price)}</span>
                      </div>
                    </div>

                    <span
                      className={`qb-dish-sheet__addon-check ${isSelected ? 'qb-dish-sheet__addon-check--active' : ''}`}
                    >
                      {isSelected ? <Check size={14} /> : <Plus size={14} />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sticky Bottom Stepper + Add to Cart CTA */}
        <div className="qb-dish-sheet__footer">
          <div className="qb-dish-sheet__qty-pill">
            <button
              type="button"
              onClick={() => setQuantity(Math.max(1, quantity - 1))}
              aria-label="Decrease quantity"
            >
              <Minus size={15} />
            </button>
            <span>{quantity}</span>
            <button
              type="button"
              onClick={() => setQuantity(quantity + 1)}
              aria-label="Increase quantity"
            >
              <Plus size={15} />
            </button>
          </div>

          <button type="button" className="qb-dish-sheet__cta" onClick={handleAddToCart}>
            <ShoppingBag size={17} />
            <span>Add to Cart • {formatCur(totalPrice)}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default FoodDetailModal;
