import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, Search, X, Clock } from 'lucide-react';
import api from '../../services/api';
import RestaurantCard from '../../components/common/RestaurantCard';
import BottomNav from '../../components/common/BottomNav';
import { Skeleton } from '../../components/common/Skeleton';
import EmptyState from '../../components/common/EmptyState';
import { useLocationContext } from '../../context/LocationContext';
import { useLanguage } from '../../context/LanguageContext';

const RestaurantListingPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { coordinates, radiusKm } = useLocationContext();
  const { t } = useLanguage();

  const currentSearch = searchParams.get('search') || '';
  const currentCuisine = searchParams.get('cuisine') || 'All';
  const currentVegOnly = searchParams.get('isPureVeg') === 'true';
  const currentSort = searchParams.get('sort') || 'rating';

  const initParams = new URLSearchParams();
  if (currentSearch) initParams.set('search', currentSearch);
  if (currentCuisine && currentCuisine !== 'All') initParams.set('cuisine', currentCuisine);
  if (currentVegOnly) initParams.set('isPureVeg', 'true');
  if (currentSort) initParams.set('sort', currentSort);
  if (coordinates?.lat != null && coordinates?.lng != null) {
    initParams.set('lat', String(coordinates.lat));
    initParams.set('lng', String(coordinates.lng));
    initParams.set('radiusKm', String(radiusKm || 15));
  }
  const cachedRestList = api.getCached(`/restaurants?${initParams.toString()}`);
  const cachedCats = api.getCached('/categories');

  const [restaurants, setRestaurants] = useState(() => cachedRestList?.data || []);
  const [categories, setCategories] = useState(() => cachedCats?.categories || []);
  const [loading, setLoading] = useState(() => !cachedRestList);
  const [localSearch, setLocalSearch] = useState(currentSearch);
  const [fastOnly, setFastOnly] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const queryParams = new URLSearchParams();
    if (currentSearch) queryParams.set('search', currentSearch);
    if (currentCuisine && currentCuisine !== 'All') queryParams.set('cuisine', currentCuisine);
    if (currentVegOnly) queryParams.set('isPureVeg', 'true');
    if (currentSort) queryParams.set('sort', currentSort);
    if (coordinates?.lat != null && coordinates?.lng != null) {
      queryParams.set('lat', String(coordinates.lat));
      queryParams.set('lng', String(coordinates.lng));
      queryParams.set('radiusKm', String(radiusKm || 15));
    }
    if (!api.getCached(`/restaurants?${queryParams.toString()}`)) {
      setLoading(true);
    }

    Promise.all([
      api.get(`/restaurants?${queryParams.toString()}`),
      api.get('/categories')
    ])
      .then(([resRest, resCat]) => {
        if (cancelled) return;
        if (resRest.data.success) setRestaurants(resRest.data.data || []);
        if (resCat.data.success) setCategories(resCat.data.categories || []);
      })
      .catch((err) => {
        console.error('Failed to fetch vendors:', err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [currentSearch, currentCuisine, currentVegOnly, currentSort, coordinates?.lat, coordinates?.lng, radiusKm]);

  const updateParam = (key, val) => {
    const newParams = new URLSearchParams(searchParams);
    if (!val || val === 'All' || val === false) {
      newParams.delete(key);
    } else {
      newParams.set(key, val.toString());
    }
    setSearchParams(newParams);
  };

  const searchNeedle = localSearch.trim().toLowerCase();
  const visibleRestaurants = restaurants.filter((rest) => {
    if (fastOnly && (rest.deliveryTimeMinutes || 15) > 10) return false;
    if (searchNeedle) {
      const text = `${rest.name || ''} ${rest.tagline || ''} ${(rest.cuisineType || []).join(' ')}`.toLowerCase();
      if (!text.includes(searchNeedle)) return false;
    }
    return true;
  });

  return (
    <div className="zvendors-page">
      {/* Sticky Compact Mobile & Desktop Sub-Header */}
      <div className="zvendors-sticky">
        <div className="container zvendors-header">
          <button
            type="button"
            className="zprof-back-btn"
            onClick={() => navigate('/')}
            aria-label="Back to home"
          >
            <ChevronLeft size={20} />
          </button>

          <div className="zvendors-title-wrap">
            <h1 className="zvendors-title">Local Food Vendors</h1>
            <span className="zvendors-subtitle">
              {visibleRestaurants.length}{' '}
              {visibleRestaurants.length === 1 ? 'verified stall' : 'verified stalls'} nearby
            </span>
          </div>

          <button
            type="button"
            className={`home-veg-switch ${currentVegOnly ? 'home-veg-switch--active' : ''}`}
            onClick={() => updateParam('isPureVeg', !currentVegOnly)}
            aria-pressed={currentVegOnly}
          >
            <span>VEG</span>
            <span className="home-veg-switch__track">
              <span className="home-veg-switch__thumb" />
            </span>
          </button>
        </div>

        {/* Search + Single-Row Category Chips */}
        <div className="container zvendors-controls">
          <div className="zvendors-search-row">
            <div className="vendor-detail__search-wrap">
              <Search size={16} className="vendor-detail__search-icon" />
              <input
                type="text"
                className="vendor-detail__search-input"
                placeholder="Search stalls, Maggi, Momos, Fulki..."
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
              />
              {localSearch && (
                <button
                  type="button"
                  className="qb-search-clear"
                  onClick={() => {
                    setLocalSearch('');
                    updateParam('search', '');
                  }}
                  aria-label="Clear search"
                >
                  <X size={15} />
                </button>
              )}
            </div>
          </div>

          <div className="zvendors-chips-scroll">
            <button
              type="button"
              className={`home-filter-chip ${currentCuisine === 'All' ? 'home-filter-chip--active' : ''}`}
              onClick={() => updateParam('cuisine', 'All')}
            >
              <span>All Stalls</span>
            </button>

            <button
              type="button"
              className={`home-filter-chip ${fastOnly ? 'home-filter-chip--active' : ''}`}
              onClick={() => setFastOnly(!fastOnly)}
            >
              <Clock size={12} />
              <span>Under 10m</span>
            </button>

            {categories.map((cat) => (
              <button
                key={cat._id}
                type="button"
                className={`home-filter-chip ${currentCuisine === cat.name ? 'home-filter-chip--active' : ''}`}
                onClick={() => updateParam('cuisine', currentCuisine === cat.name ? 'All' : cat.name)}
              >
                <span>{cat.name}</span>
              </button>
            ))}

            <select
              className="home-sort-select"
              value={currentSort}
              onChange={(e) => updateParam('sort', e.target.value)}
              aria-label="Sort vendors"
            >
              <option value="rating">{t('highestRated')}</option>
              <option value="deliveryTime">{t('fastestDelivery')}</option>
            </select>
          </div>
        </div>
      </div>

      <div className="container zvendors-body">
        {loading ? (
          <div className="restaurant-grid">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} height="290px" borderRadius="22px" />
            ))}
          </div>
        ) : visibleRestaurants.length === 0 ? (
          <EmptyState
            title="No vendors matched your filters"
            message="Try resetting your category, veg filter, or search text to view nearby stalls."
            actionText="Reset Filters"
            onAction={() => {
              setLocalSearch('');
              setFastOnly(false);
              setSearchParams({});
            }}
          />
        ) : (
          <div
            key={`${currentCuisine}-${currentVegOnly}-${currentSort}-${fastOnly}`}
            className="restaurant-grid home-stagger-grid"
          >
            {visibleRestaurants.map((rest) => (
              <RestaurantCard key={rest._id} restaurant={rest} />
            ))}
          </div>
        )}
      </div>

      <BottomNav />
    </div>
  );
};

export default RestaurantListingPage;
