import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, Clock, X } from 'lucide-react';
import api from '../../services/api';
import FoodCard from '../../components/common/FoodCard';
import RestaurantCard from '../../components/common/RestaurantCard';
import FoodDetailModal from '../../components/common/FoodDetailModal';
import BottomNav from '../../components/common/BottomNav';
import Button from '../../components/common/Button';
import { Skeleton } from '../../components/common/Skeleton';
import { useLanguage } from '../../context/LanguageContext';

const normalizeDish = (item) => {
  const restObj = item.restaurantId && typeof item.restaurantId === 'object' ? item.restaurantId : null;
  return {
    ...item,
    restaurantId: restObj ? restObj._id : item.restaurantId,
    restaurantName: restObj?.name || item.restaurantName || 'QuickBite Kitchen',
    restaurantObj: restObj
  };
};

const SearchExplorePage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { t } = useLanguage();

  const queryParam = searchParams.get('q') || '';
  const catParam = searchParams.get('category') || 'All';

  const cachedCat = api.getCached('/categories');
  const cachedMenu = api.getCached('/menu');
  const cachedRest = api.getCached('/restaurants');

  const [categories, setCategories] = useState(() => cachedCat?.categories || []);
  const [dishes, setDishes] = useState(() => (cachedMenu?.items || []).map(normalizeDish));
  const [restaurants, setRestaurants] = useState(() => cachedRest?.data || []);
  const [loading, setLoading] = useState(() => !(cachedMenu && cachedRest));

  const [searchTerm, setSearchTerm] = useState(queryParam);
  const [selectedCategory, setSelectedCategory] = useState(catParam);
  const [priceFilter, setPriceFilter] = useState('all');
  const [sortBy, setSortBy] = useState('popularity');
  const [isVegOnly, setIsVegOnly] = useState(false);
  const [selectedDish, setSelectedDish] = useState(null);

  const [recentSearches, setRecentSearches] = useState(() => {
    try {
      const saved = localStorage.getItem('quickbite_recent_searches');
      return saved ? JSON.parse(saved) : ['Maggi', 'Momos', 'Fulki'];
    } catch {
      return ['Maggi', 'Momos', 'Fulki'];
    }
  });

  useEffect(() => {
    let cancelled = false;
    if (!(api.getCached('/menu') && api.getCached('/restaurants'))) {
      setLoading(true);
    }
    Promise.all([
      api.get('/categories'),
      api.get('/menu'),
      api.get('/restaurants')
    ])
      .then(([resCat, resMenu, resRest]) => {
        if (cancelled) return;
        if (resCat.data?.success) setCategories(resCat.data.categories || []);
        if (resMenu.data?.success) setDishes((resMenu.data.items || []).map(normalizeDish));
        if (resRest.data?.success) setRestaurants(resRest.data.data || []);
      })
      .catch((err) => {
        console.error('Search data load failed:', err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setSearchTerm(queryParam);
  }, [queryParam]);

  useEffect(() => {
    setSelectedCategory(catParam);
  }, [catParam]);

  const saveRecentSearch = (term) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const updated = [clean, ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
      localStorage.setItem('quickbite_recent_searches', JSON.stringify(updated));
      return updated;
    });
  };

  const handleSearchSubmit = (e) => {
    e?.preventDefault();
    if (searchTerm.trim()) {
      saveRecentSearch(searchTerm);
      setSearchParams({ q: searchTerm.trim() });
    } else {
      setSearchParams({});
    }
  };

  const handleSelectCategory = (catName) => {
    saveRecentSearch(catName);
    setSelectedCategory(catName);
    setSearchTerm('');
    setSearchParams({ category: catName });
  };

  const handleSelectRecent = (term) => {
    setSearchTerm(term);
    setSelectedCategory('All');
    setSearchParams({ q: term });
  };

  const handleClearRecent = () => {
    setRecentSearches([]);
    localStorage.setItem('quickbite_recent_searches', JSON.stringify([]));
  };

  const handleReset = () => {
    setSearchTerm('');
    setSelectedCategory('All');
    setIsVegOnly(false);
    setPriceFilter('all');
    setSortBy('popularity');
    setSearchParams({});
  };

  const isBrowseMode = !searchTerm.trim() && selectedCategory === 'All';
  const term = searchTerm.trim().toLowerCase();

  const filteredDishes = dishes.filter((dish) => {
    const matchesSearch =
      !term ||
      dish.name.toLowerCase().includes(term) ||
      dish.description.toLowerCase().includes(term) ||
      dish.categoryName?.toLowerCase().includes(term) ||
      dish.restaurantName?.toLowerCase().includes(term);

    const catLower = selectedCategory.toLowerCase();
    const dCatName = (dish.categoryName || '').toLowerCase();
    const matchesCat =
      selectedCategory === 'All' ||
      dCatName.includes(catLower) ||
      catLower.includes(dCatName);

    const matchesVeg = !isVegOnly || dish.isVeg;

    let matchesPrice = true;
    const effPrice = dish.discountPrice || dish.price;
    if (priceFilter === 'under200') matchesPrice = effPrice < 200;
    if (priceFilter === '200to400') matchesPrice = effPrice >= 200 && effPrice <= 400;
    if (priceFilter === 'above400') matchesPrice = effPrice > 400;

    return matchesSearch && matchesCat && matchesVeg && matchesPrice;
  }).sort((a, b) => {
    const pA = a.discountPrice || a.price;
    const pB = b.discountPrice || b.price;
    if (sortBy === 'priceAsc') return pA - pB;
    if (sortBy === 'priceDesc') return pB - pA;
    if (sortBy === 'rating') return (b.rating || 0) - (a.rating || 0);
    return (b.isBestseller ? 1 : 0) - (a.isBestseller ? 1 : 0);
  });

  const filteredRestaurants = restaurants.filter((rest) => {
    if (isVegOnly && !rest.isPureVeg) return false;
    const needle = term || (selectedCategory !== 'All' ? selectedCategory.toLowerCase() : '');
    if (!needle) return false;
    return `${rest.name} ${rest.tagline} ${(rest.cuisineType || []).join(' ')}`
      .toLowerCase()
      .includes(needle);
  });

  return (
    <div className="zsearch-page">
      <div className="zsearch-topbar">
        <div className="container">
          <form onSubmit={handleSearchSubmit} className="zsearch-bar">
            <button
              type="button"
              className="zsearch-back-btn"
              onClick={() => navigate(-1)}
              aria-label="Back"
            >
              <ChevronLeft size={22} />
            </button>

            <input
              type="text"
              className="zsearch-input"
              placeholder={t('vendorOrDishPlaceholder')}
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                if (selectedCategory !== 'All') setSelectedCategory('All');
              }}
            />

            {(searchTerm || selectedCategory !== 'All') && (
              <button
                type="button"
                className="zsearch-clear-btn"
                onClick={handleReset}
                aria-label="Clear search"
              >
                <X size={18} />
              </button>
            )}
          </form>
        </div>
      </div>

      <div className="container">
        {isBrowseMode ? (
          <>
            {recentSearches.length > 0 && (
              <section className="zsearch-section">
                <div className="zsearch-section__head">
                  <span className="zsearch-section__label">{t('recentSearches')}</span>
                  <button type="button" className="home-clear-btn" onClick={handleClearRecent}>
                    {t('clear')}
                  </button>
                </div>

                <div className="zsearch-recent-row">
                  {recentSearches.map((item) => (
                    <button
                      key={item}
                      type="button"
                      className="zsearch-recent-chip"
                      onClick={() => handleSelectRecent(item)}
                    >
                      <Clock size={14} color="#666666" />
                      <span>{item}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            <section className="zsearch-section">
              <div className="zsearch-section__head">
                <span className="zsearch-section__label">{t('whatsOnMind')}</span>
              </div>

              {loading && categories.length === 0 ? (
                <div className="zsearch-mind-grid">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <Skeleton key={i} width="88px" height="88px" borderRadius="50%" />
                  ))}
                </div>
              ) : (
                <div className="zsearch-mind-grid">
                  {categories.map((cat) => (
                    <button
                      key={cat._id || cat.name}
                      type="button"
                      className="zsearch-mind-item"
                      onClick={() => handleSelectCategory(cat.name)}
                    >
                      <div className="zsearch-mind-thumb">
                        <img
                          className="zsearch-mind-img"
                          src={cat.image}
                          alt={cat.name}
                          onError={(e) => {
                            e.currentTarget.src = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=400&q=80';
                          }}
                        />
                      </div>
                      <span className="zsearch-mind-label">{cat.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : (
          <div style={{ paddingTop: '14px' }}>
            <div className="home-filter-bar">
              <button
                type="button"
                className={`home-filter-chip ${isVegOnly ? 'home-filter-chip--veg-active' : ''}`}
                onClick={() => setIsVegOnly(!isVegOnly)}
              >
                <span className="home-veg-dot" />
                <span>{t('pureVegTag')}</span>
              </button>

              <select
                className="home-sort-select"
                value={priceFilter}
                onChange={(e) => setPriceFilter(e.target.value)}
              >
                <option value="all">{t('anyPrice')}</option>
                <option value="under200">{t('under200')}</option>
                <option value="200to400">₹200 - ₹400</option>
                <option value="above400">₹400+</option>
              </select>

              <select
                className="home-sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="popularity">{t('popular')}</option>
                <option value="priceAsc">{t('priceLowHigh')}</option>
                <option value="priceDesc">{t('priceHighLow')}</option>
                <option value="rating">{t('highestRated')}</option>
              </select>

              <button type="button" className="home-clear-btn" onClick={handleReset}>
                {t('allFoods')}
              </button>
            </div>

            <section className="home-section" style={{ paddingTop: '4px' }}>
              <div className="home-section__header">
                <h2 className="home-section__title">
                  {selectedCategory !== 'All' ? `${selectedCategory} ${t('dishes')}` : `${t('dishes')}: "${searchTerm}"`}
                </h2>
                <span className="home-section__count">{filteredDishes.length} {t('found')}</span>
              </div>

              {filteredDishes.length > 0 ? (
                <div className="featured-food-grid">
                  {filteredDishes.map((dish) => (
                    <FoodCard
                      key={dish._id}
                      item={dish}
                      restaurant={dish.restaurantObj || { _id: dish.restaurantId, name: dish.restaurantName }}
                      onSelectDish={(item) => setSelectedDish(item)}
                    />
                  ))}
                </div>
              ) : (
                <div className="home-empty">
                  <p className="home-empty__title">No dishes matched</p>
                  <p className="home-empty__text">
                    Try another food name or tap All foods to browse categories.
                  </p>
                  <Button variant="outline" size="sm" onClick={handleReset}>
                    Browse all foods
                  </Button>
                </div>
              )}
            </section>

            {filteredRestaurants.length > 0 && (
              <section className="home-section">
                <div className="home-section__header">
                  <h2 className="home-section__title">Matching Vendors</h2>
                  <span className="home-section__count">{filteredRestaurants.length} vendors</span>
                </div>

                <div className="restaurant-grid">
                  {filteredRestaurants.map((rest) => (
                    <RestaurantCard key={rest._id} restaurant={rest} />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>

      <FoodDetailModal
        isOpen={!!selectedDish}
        onClose={() => setSelectedDish(null)}
        dish={selectedDish}
        restaurant={selectedDish?.restaurantObj || { _id: selectedDish?.restaurantId, name: selectedDish?.restaurantName }}
      />
      <BottomNav />
    </div>
  );
};

export default SearchExplorePage;
