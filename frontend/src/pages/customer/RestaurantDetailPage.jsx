import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  Star,
  Clock,
  Bike,
  Leaf,
  MapPin,
  Search,
  MessageSquarePlus,
  Send,
  ChevronLeft,
  Heart,
  ShoppingBag,
  ChevronRight,
  X,
  Megaphone,
  ShieldCheck,
  Store
} from 'lucide-react';
import api from '../../services/api';
import FoodCard from '../../components/common/FoodCard';
import FoodDetailModal from '../../components/common/FoodDetailModal';
import BottomNav from '../../components/common/BottomNav';
import { FoodCardSkeleton, Skeleton } from '../../components/common/Skeleton';
import Modal from '../../components/common/Modal';
import Button from '../../components/common/Button';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { useWishlist } from '../../context/WishlistContext';
import { useCart } from '../../context/CartContext';
import { useLocationContext } from '../../context/LocationContext';
import { useLanguage } from '../../context/LanguageContext';

const RestaurantDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { coordinates } = useLocationContext();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const { isRestaurantInWishlist, toggleWishlistRestaurant } = useWishlist();
  const { itemCount, subtotal, isCartOpen, setIsCartOpen } = useCart();

  const detailQueryInit =
    coordinates?.lat != null && coordinates?.lng != null
      ? `/restaurants/${id}?lat=${encodeURIComponent(coordinates.lat)}&lng=${encodeURIComponent(coordinates.lng)}`
      : `/restaurants/${id}`;
  const cachedDetail = api.getCached(detailQueryInit);
  const cachedReviews = api.getCached(`/reviews/restaurant/${id}`);

  const [restaurant, setRestaurant] = useState(() => cachedDetail?.restaurant || null);
  const [menuItems, setMenuItems] = useState(() => cachedDetail?.menuItems || []);
  const [reviews, setReviews] = useState(() => cachedReviews?.reviews || []);
  const [loading, setLoading] = useState(() => !cachedDetail?.restaurant);

  const [activeTab, setActiveTab] = useState('menu');
  const [menuSearch, setMenuSearch] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [detailDish, setDetailDish] = useState(null);
  const [cartBarDismissed, setCartBarDismissed] = useState(false);

  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (itemCount === 0) setCartBarDismissed(false);
  }, [itemCount]);

  useEffect(() => {
    let cancelled = false;

    const detailQuery =
      coordinates?.lat != null && coordinates?.lng != null
        ? `/restaurants/${id}?lat=${encodeURIComponent(coordinates.lat)}&lng=${encodeURIComponent(coordinates.lng)}`
        : `/restaurants/${id}`;
    if (!api.getCached(detailQuery)?.restaurant) {
      setLoading(true);
    }

    Promise.all([
      api.get(detailQuery),
      api.get(`/reviews/restaurant/${id}`)
    ])
      .then(([resRest, resRev]) => {
        if (cancelled) return;
        if (resRest.data.success) {
          setRestaurant(resRest.data.restaurant);
          setMenuItems(resRest.data.menuItems || []);
        }
        if (resRev.data.success) {
          setReviews(resRev.data.reviews || []);
        }
      })
      .catch((err) => {
        console.error('Failed to load vendor details:', err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, coordinates?.lat, coordinates?.lng]);

  const handlePostReview = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      showToast('Please log in to share your review.', 'warning');
      return;
    }
    if (!reviewComment.trim()) {
      showToast('Please provide your review feedback.', 'warning');
      return;
    }

    setSubmittingReview(true);
    try {
      const res = await api.post('/reviews', {
        restaurantId: id,
        rating: reviewRating,
        comment: reviewComment.trim()
      });

      if (res.data.success) {
        showToast('Review posted successfully! Thank you.', 'success');
        setReviews([res.data.review, ...reviews]);
        setIsReviewModalOpen(false);
        setReviewComment('');
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to submit review', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="vendor-detail-page">
        <Skeleton height="240px" borderRadius="0px" />
        <div className="container vendor-detail-loading">
          <Skeleton height="140px" borderRadius="20px" />
          <div className="featured-food-grid">
            {Array.from({ length: 4 }).map((_, i) => (
              <FoodCardSkeleton key={i} />
            ))}
          </div>
        </div>
        <BottomNav />
      </div>
    );
  }

  if (!restaurant) {
    return (
      <div className="vendor-detail-empty-page">
        <h2>Vendor not found</h2>
        <p>This street food stall might have closed or moved.</p>
        <Link to="/restaurants">
          <Button variant="primary">Return to Vendors</Button>
        </Link>
        <BottomNav />
      </div>
    );
  }

  const isSaved = isRestaurantInWishlist(restaurant._id);
  const isClosed = restaurant.isOpen === false || restaurant.isAcceptingOrders === false;
  const menuCategories = ['All', ...new Set(menuItems.map((m) => m.categoryName).filter(Boolean))];

  const filteredMenu = menuItems.filter((item) => {
    const matchesCat = selectedCategory === 'All' || item.categoryName === selectedCategory;
    const matchesVeg = !vegOnly || item.isVeg;
    const matchesSearch =
      !menuSearch.trim() ||
      item.name.toLowerCase().includes(menuSearch.toLowerCase()) ||
      (item.description && item.description.toLowerCase().includes(menuSearch.toLowerCase()));
    return matchesCat && matchesVeg && matchesSearch;
  });

  return (
    <div className="vendor-detail-page">
      {/* Full-Bleed Vendor Stall Hero */}
      <div className="vendor-detail__hero">
        <img
          className="vendor-detail__hero-img"
          src={restaurant.bannerImage}
          alt={restaurant.name}
          onError={(e) => {
            e.currentTarget.src = '/vendors/vendor-1.jpg';
          }}
        />
        <div className="vendor-detail__hero-scrim" />

        <div className="vendor-detail__topbar">
          <button
            type="button"
            className="vendor-detail__circle-btn"
            onClick={() => navigate(-1)}
            aria-label="Go back"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            className={`vendor-detail__circle-btn ${isSaved ? 'vendor-detail__circle-btn--fav' : ''}`}
            onClick={() => toggleWishlistRestaurant(restaurant)}
            aria-label="Save vendor"
          >
            <Heart size={18} fill={isSaved ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>

      <div className="container">
        {/* Elevated Vendor Summary Card */}
        <section className="vendor-detail__card">
          <div className="vendor-detail__card-top">
            <img
              className="vendor-detail__logo"
              src={restaurant.logo || restaurant.bannerImage}
              alt={restaurant.name}
              onError={(e) => {
                e.currentTarget.src = '/vendors/vendor-1.jpg';
              }}
            />

            <div className="vendor-detail__head-info">
              <div className="vendor-detail__title-row">
                <h1 className="vendor-detail__name">{restaurant.name}</h1>
                <span className="vendor-detail__rating-pill">
                  <Star size={12} fill="currentColor" />
                  <span>{restaurant.rating || 4.8}</span>
                </span>
              </div>

              <p className="vendor-detail__cuisine">
                {restaurant.cuisineType?.join(' • ') || 'Street Food Stall'}
              </p>
            </div>
          </div>

          <div className="vendor-detail__badges">
            {restaurant.isPureVeg && (
              <span className="vendor-detail__veg-pill">
                <Leaf size={11} />
                <span>{t('pureVegTag')}</span>
              </span>
            )}
            {restaurant.hygieneVerified !== false && (
              <span className="vendor-detail__veg-pill">
                <ShieldCheck size={11} />
                <span>{t('hygieneCheckedTag')}</span>
              </span>
            )}
            {restaurant.supportsSelfPickup !== false && (
              <span className="vendor-detail__loc-pill">
                <Store size={11} />
                <span>{t('selfPickupZero')}</span>
              </span>
            )}
            {restaurant.openingHours && (
              <span className="vendor-detail__loc-pill">
                <Clock size={11} />
                <span>{restaurant.openingHours}</span>
              </span>
            )}
            {restaurant.address?.street && (
              <span className="vendor-detail__loc-pill">
                <MapPin size={11} />
                <span>
                  {restaurant.address.street}
                  {restaurant.address.city ? `, ${restaurant.address.city}` : ''}
                </span>
              </span>
            )}
          </div>

          {restaurant.announcement?.trim() && (
            <div className="vendor-detail__notice">
              <Megaphone size={14} color="#FF8A00" />
              <span>{restaurant.announcement}</span>
            </div>
          )}

          {isClosed && (
            <div
              style={{
                marginTop: '12px',
                padding: '10px 14px',
                borderRadius: '12px',
                background: '#FEF2F2',
                border: '1px solid #FECACA',
                color: '#B91C1C',
                fontSize: '13px',
                fontWeight: 700,
                textAlign: 'center'
              }}
            >
              {t('currentlyClosed')} — Orders are paused right now.
            </div>
          )}

          <div className="vendor-detail__stats">
            <div className="vendor-detail__stat">
              <Clock size={14} />
              <span>{restaurant.deliveryTimeMinutes ?? 10} {t('mins')}</span>
            </div>
            <div className="vendor-detail__stat">
              <MapPin size={14} />
              <span>
                {restaurant.distanceKm != null
                  ? Number(restaurant.distanceKm) < 1
                    ? `${Math.round(Number(restaurant.distanceKm) * 1000)} m`
                    : `${Number(restaurant.distanceKm).toFixed(1).replace(/\.0$/, '')} km`
                  : t('nearby')}
              </span>
            </div>
            <div className="vendor-detail__stat">
              <span>{t('minOrderShort')} ₹{restaurant.minOrderValue ?? 49}</span>
            </div>
          </div>
        </section>

        {/* Clean Tabs */}
        <div className="vendor-detail__tabs">
          <div className="vendor-detail__tab-list">
            <button
              type="button"
              className={`vendor-detail__tab ${activeTab === 'menu' ? 'vendor-detail__tab--active' : ''}`}
              onClick={() => setActiveTab('menu')}
            >
              {t('menu')} ({menuItems.length})
            </button>
            <button
              type="button"
              className={`vendor-detail__tab ${activeTab === 'reviews' ? 'vendor-detail__tab--active' : ''}`}
              onClick={() => setActiveTab('reviews')}
            >
              {t('reviews')} ({reviews.length})
            </button>
          </div>

          {activeTab === 'reviews' && (
            <Button
              variant="outline"
              size="sm"
              icon={MessageSquarePlus}
              onClick={() => setIsReviewModalOpen(true)}
            >
              {t('writeReview')}
            </Button>
          )}
        </div>

        {/* Menu Tab */}
        {activeTab === 'menu' && (
          <section className="vendor-detail__menu-sec">
            <div className="vendor-detail__filters">
              <div className="vendor-detail__search-row">
                <div className="vendor-detail__search-wrap">
                  <Search size={16} className="vendor-detail__search-icon" />
                  <input
                    type="text"
                    className="vendor-detail__search-input"
                    placeholder={t('searchItemsAtStall')}
                    value={menuSearch}
                    onChange={(e) => setMenuSearch(e.target.value)}
                  />
                  {menuSearch && (
                    <button
                      type="button"
                      className="qb-search-clear"
                      onClick={() => setMenuSearch('')}
                      aria-label="Clear search"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  className={`home-veg-switch ${vegOnly ? 'home-veg-switch--active' : ''}`}
                  onClick={() => setVegOnly(!vegOnly)}
                  aria-pressed={vegOnly}
                >
                  <span>{vegOnly ? 'VEG' : 'NON-VEG'}</span>
                  <span className="home-veg-switch__track">
                    <span className="home-veg-switch__thumb" />
                  </span>
                </button>
              </div>

              {menuCategories.length > 1 && (
                <div className="vendor-detail__cat-pills">
                  {menuCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`home-filter-chip ${selectedCategory === cat ? 'home-filter-chip--active' : ''}`}
                      onClick={() => setSelectedCategory(cat)}
                    >
                      <span>{cat}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {filteredMenu.length === 0 ? (
              <div className="home-empty">
                <p className="home-empty__title">{t('noDishesFilter')}</p>
                <p className="home-empty__text">
                  {t('noDishesFilterSub')}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedCategory('All');
                    setVegOnly(false);
                    setMenuSearch('');
                  }}
                >
                  {t('resetFilters')}
                </Button>
              </div>
            ) : (
              <div
                key={`${selectedCategory}-${vegOnly}`}
                className="featured-food-grid home-stagger-grid"
              >
                {filteredMenu.map((item) => (
                  <FoodCard
                    key={item._id}
                    item={item}
                    restaurant={restaurant}
                    onSelectDish={(dish) => setDetailDish(dish)}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* Reviews Tab */}
        {activeTab === 'reviews' && (
          <section className="vendor-detail__reviews">
            {reviews.length === 0 ? (
              <div className="home-empty">
                <p className="home-empty__title">No reviews yet</p>
                <p className="home-empty__text">
                  Ordered from {restaurant.name}? Share your honest taste review!
                </p>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setIsReviewModalOpen(true)}
                >
                  Write First Review
                </Button>
              </div>
            ) : (
              <div className="vendor-detail__review-list home-stagger-grid">
                {reviews.map((rev) => (
                  <div key={rev._id} className="vendor-detail__review-card">
                    <div className="vendor-detail__review-top">
                      <div>
                        <strong className="vendor-detail__review-author">
                          {rev.customerName || 'Food Lover'}
                        </strong>
                        <span className="vendor-detail__review-date">
                          {new Date(rev.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <span className="vendor-detail__rating-pill">
                        <Star size={11} fill="currentColor" />
                        <span>{rev.rating}</span>
                      </span>
                    </div>

                    <p className="vendor-detail__review-text">{rev.comment}</p>

                    {rev.vendorReply && (
                      <div className="vendor-detail__review-reply">
                        <strong>Vendor Reply:</strong> {rev.vendorReply.comment}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Sticky View Cart Bar (hidden while Cart Drawer is open) */}
      {itemCount > 0 && !cartBarDismissed && !isCartOpen && (
        <div
          className="home-cart-bar home-cart-bar--with-progress"
          onClick={() => setIsCartOpen(true)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') setIsCartOpen(true);
          }}
        >
          <div className="home-cart-bar__top">
            <div className="home-cart-bar__info">
              <span className="home-cart-bar__count">Ready to checkout</span>
              <span className="home-cart-bar__total">
                {itemCount} {itemCount === 1 ? 'item' : 'items'} | ₹{Math.round(subtotal)}
              </span>
            </div>
            <div className="home-cart-bar__actions">
              <span className="home-cart-bar__cta">
                <ShoppingBag size={16} />
                <span>View Cart</span>
                <ChevronRight size={16} />
              </span>
              <button
                type="button"
                className="home-cart-bar__dismiss"
                onClick={(e) => {
                  e.stopPropagation();
                  setCartBarDismissed(true);
                }}
                aria-label="Hide cart bar"
              >
                <X size={15} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Write Review Modal */}
      <Modal
        isOpen={isReviewModalOpen}
        onClose={() => setIsReviewModalOpen(false)}
        title={`Review ${restaurant.name}`}
      >
        <form onSubmit={handlePostReview} className="vendor-detail__review-form">
          <div>
            <label className="qb-field__label">Your Rating</label>
            <div className="vendor-detail__star-row">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  className="vendor-detail__star-btn"
                  onClick={() => setReviewRating(star)}
                  aria-label={`Rate ${star} stars`}
                >
                  <Star
                    size={26}
                    fill={star <= reviewRating ? '#FF8A00' : 'none'}
                    color={star <= reviewRating ? '#FF8A00' : '#C2C6C4'}
                  />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="qb-field__label">Your Review</label>
            <textarea
              rows={4}
              required
              placeholder="Taste, hygiene aur speed kaisi lagi?"
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              className="vendor-detail__textarea"
            />
          </div>

          <Button type="submit" variant="primary" fullWidth loading={submittingReview} icon={Send}>
            Submit Review
          </Button>
        </form>
      </Modal>

      <FoodDetailModal
        isOpen={!!detailDish}
        onClose={() => setDetailDish(null)}
        dish={detailDish}
        restaurant={restaurant}
      />
      <BottomNav />
    </div>
  );
};

export default RestaurantDetailPage;
