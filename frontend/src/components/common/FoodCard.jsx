import React from 'react';
import { Star, Heart, ShoppingBag, Plus, Minus, Clock } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useWishlist } from '../../context/WishlistContext';
import { useLanguage } from '../../context/LanguageContext';
import { DietaryBadge } from './Badge';

const FoodCard = ({ item, restaurant, onSelectDish }) => {
  const { items, addToCart, updateQuantity } = useCart();
  const { isDishInWishlist, toggleWishlistDish } = useWishlist();
  const { t } = useLanguage();

  if (!item) return null;

  const isClosed = restaurant?.isOpen === false || restaurant?.isAcceptingOrders === false;
  const cartItem = items.find((i) => i._id === item._id);
  const isFavorited = isDishInWishlist(item._id);

  const hasDiscount = item.discountPrice && item.discountPrice < item.price;
  const discountPercent = hasDiscount
    ? Math.round(((item.price - item.discountPrice) / item.price) * 100)
    : 0;
  const price = hasDiscount ? item.discountPrice : item.price;
  const formattedPrice = `₹${typeof price === 'number' ? price.toFixed(0) : price}`;
  const formattedMrp = `₹${typeof item.price === 'number' ? item.price.toFixed(0) : item.price}`;

  const handleCardClick = (e) => {
    if (e.target.closest('button')) return;
    if (onSelectDish) {
      onSelectDish(item, restaurant);
    }
  };

  const handleAddToCart = (e) => {
    e.stopPropagation();
    if (isClosed) return;
    addToCart(item, restaurant || { _id: item.restaurantId, name: item.restaurantName || 'QuickBite Kitchen' });
  };

  const handleUpdateQty = (e, delta) => {
    e.stopPropagation();
    if (cartItem) {
      updateQuantity(cartItem._id, cartItem.quantity + delta);
    }
  };

  const handleWishlist = (e) => {
    e.stopPropagation();
    toggleWishlistDish(item);
  };

  return (
    <div
      className={`food-card ${cartItem ? 'food-card--in-cart' : ''} ${isClosed ? 'food-card--closed' : ''}`}
      onClick={handleCardClick}
      style={isClosed ? { opacity: 0.62, filter: 'grayscale(55%)' } : undefined}
    >
      <div className="food-card__media">
        <img
          className="food-card__image"
          src={item.image}
          alt={item.name}
          onError={(e) => {
            e.currentTarget.src = 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=600&q=80';
          }}
        />

        <div className="food-card__badge-row">
          <DietaryBadge isVeg={item.isVeg} />
          {item.isBestseller && <span className="food-card__bestseller">{t('bestsellerTag')}</span>}
        </div>

        {discountPercent > 0 && (
          <span className="food-card__discount-pill">{discountPercent}% {t('offLabel')}</span>
        )}

        <div className="food-card__rating-pill">
          <Star size={11} fill="currentColor" />
          <span>{item.rating || 4.8}</span>
        </div>

        <button
          type="button"
          className={`food-card__wishlist ${isFavorited ? 'food-card__wishlist--active' : ''}`}
          onClick={handleWishlist}
          aria-label="Wishlist"
        >
          <Heart size={16} fill={isFavorited ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="food-card__body">
        <div>
          <h4 className="food-card__title">{item.name}</h4>
          {(restaurant?.name || item.restaurantName) && (
            <div className="food-card__kitchen">
              {restaurant?.name || item.restaurantName}
              {item.portionSize ? ` • ${item.portionSize}` : ''}
            </div>
          )}

          <div className="food-card__meta">
            <div className="food-card__price-group">
              <div className="food-card__price">{formattedPrice}</div>
              {hasDiscount && <span className="food-card__mrp">{formattedMrp}</span>}
            </div>

            <div className="food-card__prep-chip">
              <Clock size={11} />
              <span>{item.preparationTime || 12}m</span>
            </div>
          </div>
        </div>

        <div className="food-card__action">
          {cartItem ? (
            <div className="food-card__qty">
              <button
                type="button"
                className="food-card__qty-btn"
                onClick={(e) => handleUpdateQty(e, -1)}
                aria-label="Decrease quantity"
              >
                <Minus size={14} />
              </button>
              <span className="food-card__qty-value">
                {cartItem.quantity < 10 ? `0${cartItem.quantity}` : cartItem.quantity}
              </span>
              <button
                type="button"
                className="food-card__qty-btn food-card__qty-btn--add"
                onClick={(e) => handleUpdateQty(e, 1)}
                aria-label="Increase quantity"
              >
                <Plus size={14} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="food-card__add-btn"
              onClick={handleAddToCart}
              disabled={isClosed}
              style={isClosed ? { background: '#9CA3AF', borderColor: '#9CA3AF', color: '#FFFFFF', cursor: 'not-allowed' } : undefined}
            >
              <ShoppingBag size={15} />
              <span>{isClosed ? t('currentlyClosed') : t('addToCart')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default FoodCard;
