import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, Store, ChevronLeft, Sparkles } from 'lucide-react';
import { useWishlist } from '../../context/WishlistContext';
import FoodCard from '../../components/common/FoodCard';
import FoodDetailModal from '../../components/common/FoodDetailModal';
import RestaurantCard from '../../components/common/RestaurantCard';
import BottomNav from '../../components/common/BottomNav';
import Button from '../../components/common/Button';

const WishlistPage = () => {
  const { favouriteDishes, favouriteRestaurants } = useWishlist();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('dishes');
  const [selectedDish, setSelectedDish] = useState(null);

  useEffect(() => {
    const nodes = document.querySelectorAll('.zsubpage .home-reveal');
    if (!nodes.length) return;
    if (typeof IntersectionObserver === 'undefined') {
      nodes.forEach((el) => el.classList.add('home-reveal--visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('home-reveal--visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.01, rootMargin: '0px 0px 80px 0px' }
    );

    nodes.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [activeTab, favouriteDishes.length, favouriteRestaurants.length]);

  const totalSaved = favouriteDishes.length + favouriteRestaurants.length;

  return (
    <div className="zsubpage zsub-fade-enter">
      <div className="zprof-mobile-bar">
        <button
          type="button"
          className="zprof-back-btn"
          onClick={() => navigate('/')}
          aria-label="Back to home"
        >
          <ChevronLeft size={20} />
        </button>
        <h1 className="zprof-mobile-title">
          Saved <span className="zprof-title-accent">Favourites</span>
        </h1>
        <span className="zsubpage-count-pill">{totalSaved}</span>
      </div>

      <div className="container zsubpage-container">
        {/* Unified Forest-Green Hero Banner (Matches Cart & Orders) */}
        <div className="zsub-banner zsub-banner--pop">
          <div className="zsub-banner__row">
            <span className="zsub-banner__icon">
              <Sparkles size={16} />
            </span>
            <div className="zsub-banner__text">
              <strong>Your Saved Street Cravings</strong>
              <span>
                {favouriteDishes.length} dishes • {favouriteRestaurants.length} local vendors saved
              </span>
            </div>
            <span className="zsub-banner__badge">{totalSaved}</span>
          </div>
        </div>

        {/* Segmented Pill Tabs */}
        <div className="zsubpage-tabs">
          <button
            type="button"
            className={`zsubpage-tab ${activeTab === 'dishes' ? 'zsubpage-tab--active' : ''}`}
            onClick={() => setActiveTab('dishes')}
          >
            Dishes ({favouriteDishes.length})
          </button>
          <button
            type="button"
            className={`zsubpage-tab ${activeTab === 'restaurants' ? 'zsubpage-tab--active' : ''}`}
            onClick={() => setActiveTab('restaurants')}
          >
            Vendors ({favouriteRestaurants.length})
          </button>
        </div>

        {activeTab === 'dishes' && (
          <div className="home-reveal">
            {favouriteDishes.length === 0 ? (
              <div className="zsub-empty-card">
                <div className="zsub-empty-card__icon">
                  <Heart size={28} />
                </div>
                <h3 className="zsub-empty-card__title">No saved dishes yet</h3>
                <p className="zsub-empty-card__desc">
                  Tap the heart icon on any street dish to save it here for 1-tap ordering.
                </p>
                <Button variant="primary" size="md" onClick={() => navigate('/')}>
                  Explore Menu
                </Button>
              </div>
            ) : (
              <div key="dishes-grid" className="featured-food-grid home-stagger-grid">
                {favouriteDishes.map((dish) => (
                  <FoodCard
                    key={dish._id}
                    item={dish}
                    restaurant={{
                      _id: dish.restaurantId,
                      name: dish.restaurantName || 'Local Street Vendor'
                    }}
                    onSelectDish={(item) => setSelectedDish(item)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'restaurants' && (
          <div className="home-reveal">
            {favouriteRestaurants.length === 0 ? (
              <div className="zsub-empty-card">
                <div className="zsub-empty-card__icon">
                  <Store size={28} />
                </div>
                <h3 className="zsub-empty-card__title">No saved vendors</h3>
                <p className="zsub-empty-card__desc">
                  Save your favourite local stalls and redi corners to reorder anytime.
                </p>
                <Button variant="primary" size="md" onClick={() => navigate('/restaurants')}>
                  Discover Vendors
                </Button>
              </div>
            ) : (
              <div key="vendors-grid" className="restaurant-grid home-stagger-grid">
                {favouriteRestaurants.map((rest) => (
                  <RestaurantCard key={rest._id} restaurant={rest} />
                ))}
              </div>
            )}
          </div>
        )}

        <FoodDetailModal
          isOpen={!!selectedDish}
          onClose={() => setSelectedDish(null)}
          dish={selectedDish}
          restaurant={{ _id: selectedDish?.restaurantId, name: selectedDish?.restaurantName }}
        />
      </div>

      <BottomNav />
    </div>
  );
};

export default WishlistPage;
