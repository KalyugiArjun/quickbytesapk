import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Star, Clock, Bike, Leaf, Heart, BadgeCheck } from 'lucide-react';
import { useWishlist } from '../../context/WishlistContext';
import { useLanguage } from '../../context/LanguageContext';

const RestaurantCard = ({ restaurant }) => {
  const navigate = useNavigate();
  const { isRestaurantInWishlist, toggleWishlistRestaurant } = useWishlist();
  const { t } = useLanguage();

  if (!restaurant) return null;

  const isSaved = isRestaurantInWishlist(restaurant._id);

  const formatDistance = (km) => {
    if (km == null) return '';
    const dist = Number(km);
    if (Number.isNaN(dist)) return '';
    return dist < 1
      ? `${Math.round(dist * 1000)} m`
      : `${dist.toFixed(1).replace(/\.0$/, '')} km`;
  };

  const offerText = restaurant.offerText?.trim() || null;

  const handleCardClick = (e) => {
    if (e.target.closest('button')) return;
    navigate(`/restaurant/${restaurant._id}`);
  };

  const handleToggleFav = (e) => {
    e.stopPropagation();
    toggleWishlistRestaurant(restaurant);
  };

  const isClosed = restaurant.isOpen === false || restaurant.isAcceptingOrders === false;

  return (
    <div
      className={`restaurant-card ${isClosed ? 'restaurant-card--closed' : ''}`}
      onClick={handleCardClick}
    >
      <div className="restaurant-card__media">
        <img
          className="restaurant-card__banner"
          src={restaurant.bannerImage}
          alt={restaurant.name}
          onError={(e) => {
            e.currentTarget.src = '/vendors/vendor-1.jpg';
          }}
        />

        <button
          type="button"
          className={`restaurant-card__fav-btn ${isSaved ? 'restaurant-card__fav-btn--active' : ''}`}
          onClick={handleToggleFav}
          aria-label="Save restaurant"
        >
          <Heart size={15} fill={isSaved ? 'currentColor' : 'none'} />
        </button>

        {isClosed ? (
          <div className="restaurant-card__closed-badge">{t('currentlyClosed')}</div>
        ) : (
          offerText && <div className="restaurant-card__offer-tag">{offerText}</div>
        )}

        <div className="restaurant-card__rating-badge">
          <Star size={12} className="restaurant-card__rating-icon" />
          <span>{restaurant.rating || 4.8}</span>
        </div>

        {restaurant.isPureVeg && (
          <div className="restaurant-card__veg-badge">
            <Leaf size={11} />
            <span>{t('pureVegTag')}</span>
          </div>
        )}
      </div>

      <div className="restaurant-card__body">
        <div className="restaurant-card__header">
          <div className="restaurant-card__titles">
            <div className="restaurant-card__name-row">
              <h3 className="restaurant-card__name">{restaurant.name}</h3>
              <BadgeCheck size={15} className="restaurant-card__verified" aria-label="Verified Vendor" />
            </div>
            <p className="restaurant-card__cuisine">
              {restaurant.cuisineType?.join(', ')}
            </p>
          </div>
        </div>

        {(restaurant.deliveryTimeMinutes > 0 || restaurant.distanceKm != null || restaurant.minOrderValue > 0) && (
          <div className="restaurant-card__footer">
            {restaurant.deliveryTimeMinutes > 0 && (
              <div className="restaurant-card__meta-item">
                <Clock size={13} className="restaurant-card__meta-icon" />
                <span>{restaurant.deliveryTimeMinutes} {t('mins')}</span>
              </div>
            )}

            {restaurant.distanceKm != null && (
              <div className="restaurant-card__meta-item">
                <Bike size={13} className="restaurant-card__meta-icon" />
                <span>{formatDistance(restaurant.distanceKm)}</span>
              </div>
            )}

            {restaurant.minOrderValue > 0 && (
              <div className="restaurant-card__min-order">
                {t('minOrderShort')} ₹{restaurant.minOrderValue}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default RestaurantCard;
