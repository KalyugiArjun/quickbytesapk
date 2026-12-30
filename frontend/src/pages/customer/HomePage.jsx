import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  MapPin,
  ChevronDown,
  User,
  X,
  Tag,
  Clock,
  Star,
  ShoppingBag,
  ChevronRight,
  ChevronLeft,
  ShieldCheck,
  UtensilsCrossed,
  RotateCcw
} from 'lucide-react';
import api from '../../services/api';
import RestaurantCard from '../../components/common/RestaurantCard';
import FoodCard from '../../components/common/FoodCard';
import FoodDetailModal from '../../components/common/FoodDetailModal';
import LocationModal from '../../components/common/LocationModal';
import BottomNav from '../../components/common/BottomNav';
import Button from '../../components/common/Button';
import { Skeleton } from '../../components/common/Skeleton';
import { useLocationContext } from '../../context/LocationContext';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import LanguageSwitcher from '../../components/common/LanguageSwitcher';

const SEARCH_PROMPTS = [
  'Search "Masala Maggi"...',
  'Search "Steamed Momos"...',
  'Search "Fulki / Pani Puri"...',
  'Search "Desi Chowmein"...',
  'Search "Samosa & Chai"...'
];

const DISH_TABS = [
  { id: 'popular', label: 'Popular' },
  { id: 'budget', label: 'Under ₹99' },
  { id: 'bestsellers', label: 'Bestsellers' },
  { id: 'quick', label: 'Quick Bites' }
];

const getMealMomentLabel = () => {
  const hr = new Date().getHours();
  if (hr < 11) return 'Morning breakfast & chai picks';
  if (hr < 16) return 'Afternoon lunch favourites';
  if (hr < 19) return 'Evening snacks & cravings';
  return 'Tonight’s dinner specials';
};

const normalizeDish = (item) => {
  const restObj = item.restaurantId && typeof item.restaurantId === 'object' ? item.restaurantId : null;
  return {
    ...item,
    restaurantId: restObj ? restObj._id : item.restaurantId,
    restaurantName: restObj?.name || item.restaurantName || 'QuickBite Kitchen',
    restaurantObj: restObj
  };
};

const HomePage = () => {
  const navigate = useNavigate();
  const {
    currentLocation,
    coordinates,
    radiusKm,
    locationStatus,
    locationError,
    detectGpsLocation,
    setIsLocationModalOpen
  } = useLocationContext();
  const { isAuthenticated, user } = useAuth();
  const { itemCount, subtotal, isCartOpen, setIsCartOpen, addToCart } = useCart();
  const { showToast } = useToast();
  const { t } = useLanguage();

  const restParamsInit = new URLSearchParams();
  if (coordinates?.lat != null && coordinates?.lng != null) {
    restParamsInit.set('lat', String(coordinates.lat));
    restParamsInit.set('lng', String(coordinates.lng));
    restParamsInit.set('radiusKm', String(radiusKm || 15));
  }
  const restUrlInit = restParamsInit.toString() ? `/restaurants?${restParamsInit.toString()}` : '/restaurants';
  const cachedRestInit = api.getCached(restUrlInit);
  const cachedCatInit = api.getCached('/categories');
  const cachedMenuInit = api.getCached('/menu?homeOnly=true');
  const cachedCouponsInit = api.getCached('/coupons');
  const cachedConfigInit = api.getCached('/admin/site-config');

  const [restaurants, setRestaurants] = useState(() => cachedRestInit?.data || []);
  const [categories, setCategories] = useState(() => cachedCatInit?.categories || []);
  const [dishes, setDishes] = useState(() => (cachedMenuInit?.items || []).map(normalizeDish));
  const [offers, setOffers] = useState(() =>
    (cachedCouponsInit?.coupons || []).map((c) => ({
      code: c.code,
      badge: c.title || 'Featured Deal',
      title:
        c.discountType === 'percentage'
          ? `${c.discountValue}% OFF up to ₹${c.maxDiscount || 150}`
          : `Flat ₹${c.discountValue} OFF`,
      subtitle: c.description || (c.minOrderValue ? `Min order ₹${c.minOrderValue}` : '')
    }))
  );
  const [siteConfig, setSiteConfig] = useState(() => cachedConfigInit?.config || null);
  const [loading, setLoading] = useState(() => !(cachedRestInit && cachedCatInit && cachedMenuInit));
  const [activeOrder, setActiveOrder] = useState(null);
  const [pastOrders, setPastOrders] = useState([]);
  const [recentDishes, setRecentDishes] = useState([]);
  const [copiedCode, setCopiedCode] = useState(null);
  const [heroIndex, setHeroIndex] = useState(0);
  const [promptIndex, setPromptIndex] = useState(0);
  const touchStartX = useRef(null);

  const [selectedCategory, setSelectedCategory] = useState(null);
  const [dishTab, setDishTab] = useState('popular');
  const [pureVegOnly, setPureVegOnly] = useState(() => {
    try {
      return localStorage.getItem('tqb_veg_default') === 'true';
    } catch {
      return false;
    }
  });
  const [fastDeliveryOnly, setFastDeliveryOnly] = useState(false);
  const [topRatedOnly, setTopRatedOnly] = useState(false);
  const [under200Only, setUnder200Only] = useState(false);
  const [sortBy, setSortBy] = useState('recommended');
  const [searchVal, setSearchVal] = useState('');
  const [detailDish, setDetailDish] = useState(null);
  const [avatarError, setAvatarError] = useState(false);
  const [cartBarDismissed, setCartBarDismissed] = useState(false);
  const hideOrderAgainKey = `quickbite_hide_reorder_${user?._id || 'guest'}`;
  const [hideOrderAgain, setHideOrderAgain] = useState(() => {
    try {
      return localStorage.getItem(`quickbite_hide_reorder_${user?._id || 'guest'}`) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      setHideOrderAgain(localStorage.getItem(hideOrderAgainKey) === 'true');
    } catch {
      setHideOrderAgain(false);
    }
  }, [hideOrderAgainKey]);

  const handleHideOrderAgain = () => {
    setHideOrderAgain(true);
    try {
      localStorage.setItem(hideOrderAgainKey, 'true');
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleClearRecentDishes = () => {
    setRecentDishes([]);
    try {
      localStorage.removeItem(recentStorageKey);
    } catch {
      // Ignore storage errors
    }
  };

  useEffect(() => {
    setAvatarError(false);
  }, [user?.avatar]);

  useEffect(() => {
    if (itemCount === 0) setCartBarDismissed(false);
  }, [itemCount]);

  useEffect(() => {
    const promptTimer = setInterval(() => {
      setPromptIndex((prev) => (prev + 1) % SEARCH_PROMPTS.length);
    }, 2600);
    return () => clearInterval(promptTimer);
  }, []);

  // Scroll-triggered reveal animations for HomePage sections
  useEffect(() => {
    const nodes = document.querySelectorAll('.home-reveal');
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
  }, [loading, pastOrders.length, recentDishes.length, restaurants.length]);

  // Load A-to-Z data directly from Backend REST APIs (MongoDB)
  useEffect(() => {
    let cancelled = false;

    const restParams = new URLSearchParams();
    if (coordinates?.lat != null && coordinates?.lng != null) {
      restParams.set('lat', String(coordinates.lat));
      restParams.set('lng', String(coordinates.lng));
    }
    const restUrl = restParams.toString() ? `/restaurants?${restParams.toString()}` : '/restaurants';
    if (!api.getCached(restUrl)) {
      setLoading(true);
    }

    // Stream each endpoint independently so HomePage shows stalls & dishes instantly
    api
      .get(restUrl)
      .then((resRest) => {
        if (cancelled) return;
        if (resRest.data?.success) setRestaurants(resRest.data.data || []);
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('Failed to load restaurants:', err);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    api
      .get('/menu?homeOnly=true')
      .then((resMenu) => {
        if (!cancelled && resMenu.data?.success) {
          setDishes((resMenu.data.items || []).map(normalizeDish));
        }
      })
      .catch(() => {});

    api
      .get('/categories')
      .then((resCat) => {
        if (!cancelled && resCat.data?.success) {
          setCategories(resCat.data.categories || []);
        }
      })
      .catch(() => {});

    api
      .get('/coupons')
      .then((resCoupons) => {
        if (!cancelled && resCoupons.data?.success) {
          const mapped = (resCoupons.data.coupons || []).map((c) => ({
            code: c.code,
            badge: c.title || 'Featured Deal',
            title:
              c.discountType === 'percentage'
                ? `${c.discountValue}% OFF up to ₹${c.maxDiscount || 150}`
                : `Flat ₹${c.discountValue} OFF`,
            subtitle: c.description || (c.minOrderValue ? `Min order ₹${c.minOrderValue}` : '')
          }));
          setOffers(mapped);
        }
      })
      .catch(() => {});

    api
      .get('/admin/site-config')
      .then((resConfig) => {
        if (!cancelled && resConfig?.data?.success && resConfig.data.config) {
          setSiteConfig(resConfig.data.config);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [showToast, coordinates?.lat, coordinates?.lng, radiusKm]);

  // Build hero slides from Featured Kitchens & Signature Dishes (no duplication with Deals)
  const featuredKitchens = restaurants.filter((r) => r.isFeatured);
  const spotlightSource = featuredKitchens.length > 0 ? featuredKitchens : restaurants;
  const heroSlides = spotlightSource.slice(0, 4).map((rest) => {
    const signatureDish =
      dishes.find((d) => d.restaurantId === rest._id && d.isBestseller) ||
      dishes.find((d) => d.restaurantId === rest._id);
    const dishPrice = signatureDish
      ? Math.round(signatureDish.discountPrice || signatureDish.price)
      : null;
    const distLabel =
      rest.distanceKm != null
        ? rest.distanceKm < 1
          ? `${Math.round(rest.distanceKm * 1000)} m`
          : `${Number(rest.distanceKm).toFixed(1).replace(/\.0$/, '')} km`
        : null;
    return {
      id: rest._id,
      badge: [
        `${rest.rating || 4.8} ★`,
        `${rest.deliveryTimeMinutes ?? 10} min`,
        distLabel
      ]
        .filter(Boolean)
        .join(' • '),
      title: rest.name,
      subtitle: signatureDish
        ? `Chef’s Special: ${signatureDish.name} • ₹${dishPrice}`
        : rest.tagline || rest.cuisineType?.join(', '),
      restaurantId: rest._id,
      dish: signatureDish || null,
      image:
        rest.bannerImage ||
        signatureDish?.image ||
        'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80'
    };
  });

  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const timer = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % heroSlides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [heroSlides.length]);

  const recentStorageKey = `quickbite_recent_dishes_${user?._id || 'guest'}`;

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(recentStorageKey) || '[]');
      setRecentDishes(Array.isArray(saved) ? saved : []);
    } catch {
      setRecentDishes([]);
    }
  }, [recentStorageKey]);

  useEffect(() => {
    if (!isAuthenticated || user?.role !== 'customer') {
      setActiveOrder(null);
      setPastOrders([]);
      return;
    }

    const loadMyOrders = () => {
      api
        .get('/orders/my-orders')
        .then((res) => {
          if (res.data?.success && Array.isArray(res.data.orders)) {
            const allOrders = res.data.orders;
            const live = allOrders.find(
              (o) => !['delivered', 'cancelled'].includes(o.orderStatus)
            );
            const delivered = allOrders
              .filter((o) => o.orderStatus === 'delivered')
              .slice(0, 5);
            setActiveOrder(live || null);
            setPastOrders(delivered);
          }
        })
        .catch(() => {
          setActiveOrder(null);
          setPastOrders([]);
        });
    };

    loadMyOrders();
    window.addEventListener('tqb:order-update', loadMyOrders);
    return () => window.removeEventListener('tqb:order-update', loadMyOrders);
  }, [isAuthenticated, user?._id, user?.role]);

  const handleOpenDishDetail = (item) => {
    if (!item) return;
    setDetailDish(item);
    setRecentDishes((prev) => {
      const next = [item, ...prev.filter((d) => d._id !== item._id)].slice(0, 8);
      try {
        localStorage.setItem(recentStorageKey, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const handleReorderOrder = (order) => {
    if (!order?.items?.length) return;
    const restObj =
      order.restaurantId && typeof order.restaurantId === 'object'
        ? order.restaurantId
        : restaurants.find((r) => r._id === order.restaurantId) || {
            _id: order.restaurantId,
            name: 'QuickBite Kitchen'
          };

    order.items.forEach((orderItem) => {
      const matchedDish = dishes.find(
        (d) =>
          (orderItem.menuItemId && d._id === orderItem.menuItemId) ||
          (d.name === orderItem.name && d.restaurantId === restObj._id)
      );
      const itemToAdd = matchedDish || {
        _id: orderItem.menuItemId || `${order._id}-${orderItem.name}`,
        restaurantId: restObj._id,
        name: orderItem.name,
        price: orderItem.price,
        image:
          orderItem.image ||
          'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=400&q=80',
        isVeg: true
      };
      addToCart(itemToAdd, restObj, orderItem.quantity || 1);
    });
    showToast(`Added items from ${restObj.name} to cart`, 'success');
    setIsCartOpen(true);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchVal.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchVal.trim())}`);
    } else {
      navigate('/search');
    }
  };

  const handleCategoryClick = (catName) => {
    navigate(`/search?category=${encodeURIComponent(catName)}`);
  };

  const handleCopyOffer = (code) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCode(code);
    showToast(`Coupon ${code} copied`, 'success');
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleHeroSwipeStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleHeroSwipeEnd = (e) => {
    if (touchStartX.current == null || heroSlides.length <= 1) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (diff > 40) {
      setHeroIndex((prev) => (prev + 1) % heroSlides.length);
    } else if (diff < -40) {
      setHeroIndex((prev) => (prev - 1 + heroSlides.length) % heroSlides.length);
    }
    touchStartX.current = null;
  };

  const clearAllFilters = () => {
    setSelectedCategory(null);
    setPureVegOnly(false);
    setFastDeliveryOnly(false);
    setTopRatedOnly(false);
    setUnder200Only(false);
    setDishTab('popular');
    setSearchVal('');
    setSortBy('recommended');
  };

  const hasActiveFilters = Boolean(
    selectedCategory || pureVegOnly || fastDeliveryOnly || topRatedOnly || under200Only || searchVal.trim()
  );

  const searchLower = searchVal.trim().toLowerCase();

  const filteredRestaurants = restaurants
    .filter((rest) => {
      if (rest.isOpen === false) return false;
      if (pureVegOnly && !rest.isPureVeg) return false;
      if (fastDeliveryOnly && (rest.deliveryTimeMinutes || 15) > 10) return false;
      if (topRatedOnly && (rest.rating || 0) < 4.8) return false;

      if (selectedCategory) {
        const needle = selectedCategory.toLowerCase();
        const cuisineMatch = (rest.cuisineType || []).some((c) => c.toLowerCase().includes(needle));
        const textMatch = `${rest.name || ''} ${rest.tagline || ''}`.toLowerCase().includes(needle);
        const dishMatch = dishes.some(
          (d) =>
            d.restaurantId === rest._id &&
            (d.categoryName || '').toLowerCase().includes(needle)
        );
        if (!cuisineMatch && !textMatch && !dishMatch) return false;
      }

      if (searchLower) {
        const restMatch = `${rest.name || ''} ${rest.tagline || ''} ${(rest.cuisineType || []).join(' ')}`
          .toLowerCase()
          .includes(searchLower);
        const dishMatch = dishes.some(
          (d) =>
            d.restaurantId === rest._id &&
            `${d.name || ''} ${d.categoryName || ''}`.toLowerCase().includes(searchLower)
        );
        if (!restMatch && !dishMatch) return false;
      }

      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'fastest') return (a.deliveryTimeMinutes || 30) - (b.deliveryTimeMinutes || 30);
      if (sortBy === 'rating') return (b.rating || 0) - (a.rating || 0);
      if (a.distanceType === 'geographical' && b.distanceType === 'geographical' && a.distanceKm !== b.distanceKm) {
        return a.distanceKm - b.distanceKm;
      }
      return (
        Number(b.priorityOrder ?? 100) - Number(a.priorityOrder ?? 100) ||
        (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0)
      );
    });

  const filteredDishes = dishes
    .filter((d) => {
      const effPrice = d.discountPrice || d.price;
      if (pureVegOnly && !d.isVeg) return false;
      if (topRatedOnly && (d.rating || 0) < 4.8) return false;
      if (under200Only && effPrice >= 200) return false;

      if (dishTab === 'budget' && effPrice >= 100) return false;
      if (dishTab === 'bestsellers' && !d.isBestseller) return false;
      if (dishTab === 'quick') {
        const prep = parseInt(d.preparationTime, 10);
        if (!Number.isNaN(prep) && prep > 18) return false;
      }

      if (selectedCategory) {
        const catLower = selectedCategory.toLowerCase();
        const dCatName = (d.categoryName || '').toLowerCase();
        if (!dCatName.includes(catLower) && !catLower.includes(dCatName)) {
          return false;
        }
      }

      if (searchLower) {
        const dishMatch = `${d.name || ''} ${d.categoryName || ''} ${d.restaurantName || ''}`
          .toLowerCase()
          .includes(searchLower);
        if (!dishMatch) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const pA = a.discountPrice || a.price;
      const pB = b.discountPrice || b.price;
      if (sortBy === 'priceAsc') return pA - pB;
      if (sortBy === 'rating') return (b.rating || 0) - (a.rating || 0);
      return (
        Number(b.homePriority || 0) - Number(a.homePriority || 0) ||
        (b.isBestseller ? 1 : 0) - (a.isBestseller ? 1 : 0)
      );
    })
    .slice(0, searchLower || selectedCategory || dishTab !== 'popular' ? 12 : 6);

  const activeHero = heroSlides[heroIndex % Math.max(1, heroSlides.length)];

  return (
    <div className="home-page">
      <div className="home-sticky-top">
        <div className="container">
          <header className="home-header">
            <div className="home-location-row">
              <button
                type="button"
                className="home-location-btn"
                onClick={() => setIsLocationModalOpen(true)}
              >
                <MapPin size={20} className="home-location-icon" />
                <span className="home-location-text">
                  <span className="home-location-label">
                    {t('deliverTo')}{coordinates ? ` • ${coordinates.lat.toFixed(4)}, ${coordinates.lng.toFixed(4)}` : ''}
                  </span>
                  <span className="home-location-value">
                    {currentLocation || 'Select location'}
                    <ChevronDown size={15} />
                  </span>
                </span>
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                <LanguageSwitcher compact />
                <button
                  type="button"
                  className="home-mobile-account-btn"
                  onClick={() => navigate(isAuthenticated ? '/profile' : '/login')}
                  aria-label="Account"
                  style={{ overflow: 'hidden', padding: 0 }}
                >
                  {isAuthenticated &&
                  user?.avatar &&
                  !avatarError &&
                  !user.avatar.includes('photo-1534528741775-53994a69daeb') ? (
                    <img
                      src={user.avatar}
                      alt={user?.name || 'Account'}
                      onError={() => setAvatarError(true)}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        borderRadius: '50%',
                        display: 'block'
                      }}
                    />
                  ) : (
                    <User size={18} />
                  )}
                </button>
              </div>
            </div>

            <div className="home-search-row">
              <form className="home-search-form" onSubmit={handleSearchSubmit}>
                <div className="home-search-input-wrap">
                  <span className="home-search-icon">
                    <Search size={18} />
                  </span>
                  <input
                    type="text"
                    className="home-search-input"
                    placeholder={t('searchPlaceholder')}
                    value={searchVal}
                    onChange={(e) => setSearchVal(e.target.value)}
                  />
                  {searchVal && (
                    <button
                      type="button"
                      className="qb-search-clear"
                      onClick={() => setSearchVal('')}
                      aria-label="Clear search"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
              </form>

              <button
                type="button"
                className={`home-veg-switch ${pureVegOnly ? 'home-veg-switch--active' : ''}`}
                onClick={() => {
                  const next = !pureVegOnly;
                  setPureVegOnly(next);
                  try {
                    localStorage.setItem('tqb_veg_default', String(next));
                  } catch {
                    // Ignore storage errors
                  }
                }}
                aria-pressed={pureVegOnly}
                aria-label="Toggle Pure Veg Mode"
              >
                <span>{pureVegOnly ? 'VEG' : 'NON-VEG'}</span>
                <span className="home-veg-switch__track">
                  <span className="home-veg-switch__thumb" />
                </span>
              </button>
            </div>
          </header>
        </div>
      </div>

      <div className="container">
        {(locationStatus === 'denied' || locationStatus === 'unavailable') && !coordinates && (
          <div className="zadmin-site-banner zadmin-site-banner--warn" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
            <span>{locationError || 'Location access unavailable. Enable GPS or select your area manually for accurate nearby stalls.'}</span>
            <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
              <button
                type="button"
                className="qb-btn qb-btn--sm qb-btn--outline"
                onClick={detectGpsLocation}
              >
                Retry GPS
              </button>
              <button
                type="button"
                className="qb-btn qb-btn--sm qb-btn--primary"
                onClick={() => setIsLocationModalOpen(true)}
              >
                Select Area
              </button>
            </div>
          </div>
        )}

        {siteConfig?.maintenanceMode && (
          <div className="zadmin-site-banner zadmin-site-banner--warn">
            {siteConfig.maintenanceMessage || 'TheQuickBites is currently under maintenance.'}
          </div>
        )}

        {!siteConfig?.maintenanceMode && siteConfig?.announcementBanner && (
          <div className="zadmin-site-banner">
            {siteConfig.announcementBanner}
          </div>
        )}

        {activeOrder && (
          <div
            className="home-live-order"
            onClick={() => navigate(`/orders/${activeOrder._id}`)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') navigate(`/orders/${activeOrder._id}`);
            }}
          >
            <div className="home-live-order__left">
              <span className="home-live-order__dot" />
              <div>
                <div className="home-live-order__title">
                  Order #{activeOrder.orderNumber} • {activeOrder.orderStatus.replace(/_/g, ' ')}
                </div>
                <div className="home-live-order__sub">
                  {activeOrder.restaurantId?.name || 'Kitchen'} • ₹{Math.round(activeOrder.totalAmount)}
                </div>
              </div>
            </div>
            <span className="home-live-order__cta">
              <span>{t('track')}</span>
              <ChevronRight size={14} />
            </span>
          </div>
        )}

        {/* Editorial Food Spotlight Hero from Backend Coupons & Restaurants */}
        {siteConfig?.showHeroSpotlight !== false && activeHero && (
          <section className="home-hero-wrap">
            <div
              className="home-hero-card"
              onTouchStart={handleHeroSwipeStart}
              onTouchEnd={handleHeroSwipeEnd}
            >
              {heroSlides.length > 1 && (
                <>
                  <button
                    type="button"
                    className="home-hero-arrow home-hero-arrow--prev"
                    onClick={() =>
                      setHeroIndex((prev) => (prev - 1 + heroSlides.length) % heroSlides.length)
                    }
                    aria-label="Previous offer"
                  >
                    <ChevronLeft size={18} />
                  </button>

                  <button
                    type="button"
                    className="home-hero-arrow home-hero-arrow--next"
                    onClick={() => setHeroIndex((prev) => (prev + 1) % heroSlides.length)}
                    aria-label="Next offer"
                  >
                    <ChevronRight size={18} />
                  </button>
                </>
              )}

              <div className="home-hero-scrim" />
              <div key={`content-${activeHero.id}`} className="home-hero-content home-hero-animate">
                <span className="home-hero-tag">{activeHero.badge}</span>
                <h1 className="home-hero-title">{activeHero.title}</h1>
                <p className="home-hero-sub">{activeHero.subtitle}</p>
                <div className="home-hero-actions">
                  <button
                    type="button"
                    className="home-hero-cta"
                    onClick={() => navigate(`/restaurant/${activeHero.restaurantId}`)}
                  >
                    <span>{t('orderNow')}</span>
                    <ChevronRight size={15} />
                  </button>
                  {activeHero.dish && (
                    <button
                      type="button"
                      className="home-hero-code"
                      onClick={() => handleOpenDishDetail(activeHero.dish)}
                    >
                      {t('viewDish')}
                    </button>
                  )}
                </div>
              </div>

              <img
                key={`img-${activeHero.id}`}
                className="home-hero-bg home-hero-bg-animate"
                src={activeHero.image}
                alt={activeHero.title}
              />

              {heroSlides.length > 1 && (
                <div className="home-hero-dots">
                  {heroSlides.map((banner, idx) => (
                    <button
                      key={banner.id}
                      type="button"
                      className={`home-hero-dot ${idx === heroIndex ? 'home-hero-dot--active' : ''}`}
                      onClick={() => setHeroIndex(idx)}
                      aria-label={`Slide ${idx + 1}`}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Categories from Backend */}
        <section className="home-section">
          <div className="home-section__header">
            <div>
              <span className="home-moment-kicker">
                {new Date().getHours() < 11
                  ? t('morningMoment')
                  : new Date().getHours() < 16
                  ? t('afternoonMoment')
                  : new Date().getHours() < 19
                  ? t('eveningMoment')
                  : t('nightMoment')}
              </span>
              <h2 className="home-section__title">{t('whatCraving')}</h2>
            </div>
            {selectedCategory && (
              <button
                type="button"
                className="home-clear-btn"
                onClick={() => setSelectedCategory(null)}
              >
                {t('clear')}
              </button>
            )}
          </div>

          <div className="category-scroll-container">
            {loading && categories.length === 0
              ? Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} width="68px" height="68px" borderRadius="50%" />
                ))
              : categories.map((cat) => {
                  const isActive = selectedCategory === cat.name;
                  return (
                    <button
                      key={cat._id || cat.name}
                      type="button"
                      className={`home-category-btn ${isActive ? 'home-category-btn--active' : ''}`}
                      onClick={() => handleCategoryClick(cat.name)}
                    >
                      <div className="home-category-thumb">
                        <img
                          className="home-category-img"
                          src={cat.image}
                          alt={cat.name}
                          onError={(e) => {
                            e.currentTarget.src = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=400&q=80';
                          }}
                        />
                      </div>
                      <span className="home-category-label">{cat.name}</span>
                    </button>
                  );
                })}
          </div>
        </section>

        {/* Deals from Backend */}
        {offers.length > 0 && (
          <section className="home-section home-reveal">
            <div className="home-section__header">
              <h2 className="home-section__title">{t('dealsForYou')}</h2>
            </div>
            <div className="home-offers-row home-stagger-grid">
              {offers.map((offer) => (
                <button
                  key={offer.code}
                  type="button"
                  className="home-offer-card"
                  onClick={() => handleCopyOffer(offer.code)}
                >
                  <div className="home-offer-card__left">
                    <span className="home-offer-card__code">
                      <Tag size={11} />
                      <span>{offer.code}</span>
                    </span>
                    <div className="home-offer-card__title">{offer.title}</div>
                    <div className="home-offer-card__sub">{offer.subtitle}</div>
                  </div>
                  <span className="home-offer-card__action">
                    {copiedCode === offer.code ? t('copied') : t('copy')}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Filter & Sort Bar */}
        <div className="home-filter-bar">
          <button
            type="button"
            className={`home-filter-chip ${fastDeliveryOnly ? 'home-filter-chip--active' : ''}`}
            onClick={() => setFastDeliveryOnly(!fastDeliveryOnly)}
          >
            <Clock size={12} />
            <span>{t('under10Min')}</span>
          </button>

          <button
            type="button"
            className={`home-filter-chip ${topRatedOnly ? 'home-filter-chip--active' : ''}`}
            onClick={() => setTopRatedOnly(!topRatedOnly)}
          >
            <Star size={12} />
            <span>{t('topRated')}</span>
          </button>

          <button
            type="button"
            className={`home-filter-chip ${under200Only ? 'home-filter-chip--active' : ''}`}
            onClick={() => setUnder200Only(!under200Only)}
          >
            <span>{t('under200')}</span>
          </button>

          <select
            className="home-sort-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort vendors and dishes"
          >
            <option value="recommended">{t('recommended')}</option>
            <option value="fastest">{t('fastestDelivery')}</option>
            <option value="rating">{t('highestRated')}</option>
            <option value="priceAsc">{t('priceLowHigh')}</option>
          </select>

          {hasActiveFilters && (
            <button type="button" className="home-clear-btn" onClick={clearAllFilters}>
              {t('reset')}
            </button>
          )}
        </div>

        {/* Order Again (1-Tap Reorder from Past Delivered Orders) */}
        {isAuthenticated && !hideOrderAgain && pastOrders.length > 0 && (
          <section className="home-section home-section--band home-reveal">
            <div className="home-section__header">
              <h2 className="home-section__title">{t('orderAgain')}</h2>
              <div className="home-section__actions">
                <button
                  type="button"
                  className="home-clear-btn"
                  onClick={() => navigate('/orders')}
                >
                  {t('allOrders')}
                </button>
                <button
                  type="button"
                  className="home-clear-btn"
                  onClick={handleHideOrderAgain}
                  aria-label={t('hide')}
                >
                  {t('hide')}
                </button>
              </div>
            </div>
            <div className="home-reorder-row home-stagger-grid">
              {pastOrders.map((order) => (
                <div key={order._id} className="home-reorder-card">
                  <div className="home-reorder-card__top">
                    <span className="home-reorder-card__rest">
                      {order.restaurantId?.name || 'QuickBite Kitchen'}
                    </span>
                    <span className="home-reorder-card__price">
                      ₹{Math.round(order.totalAmount)}
                    </span>
                  </div>
                  <p className="home-reorder-card__items">
                    {order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                  </p>
                  <div className="home-reorder-card__bottom">
                    <span className="home-reorder-card__date">
                      #{order.orderNumber}
                    </span>
                    <button
                      type="button"
                      className="home-reorder-card__btn"
                      onClick={() => handleReorderOrder(order)}
                    >
                      <RotateCcw size={13} />
                      <span>{t('reorder')}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Recently Viewed Dishes */}
        {recentDishes.length > 0 && (
          <section className="home-section home-reveal">
            <div className="home-section__header">
              <h2 className="home-section__title">{t('recentlyViewed')}</h2>
              <button
                type="button"
                className="home-clear-btn"
                onClick={handleClearRecentDishes}
                aria-label={t('clear')}
              >
                {t('clear')}
              </button>
            </div>
            <div className="home-recent-row home-stagger-grid">
              {recentDishes.map((dish) => {
                const dishPrice = dish.discountPrice || dish.price;
                return (
                  <button
                    key={dish._id}
                    type="button"
                    className="home-recent-card"
                    onClick={() => handleOpenDishDetail(dish)}
                  >
                    <img
                      className="home-recent-card__img"
                      src={dish.image}
                      alt={dish.name}
                      onError={(e) => {
                        e.currentTarget.src =
                          'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=400&q=80';
                      }}
                    />
                    <div className="home-recent-card__body">
                      <div className="home-recent-card__name">{dish.name}</div>
                      <div className="home-recent-card__price">₹{Math.round(dishPrice)}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Curated Dishes from Backend */}
        <section className="home-section home-reveal">
          <div className="home-section__header">
            <h2 className="home-section__title">
              {selectedCategory ? `${selectedCategory} ${t('dishes')}` : t('curatedDishes')}
            </h2>
            <button
              type="button"
              className="home-clear-btn"
              onClick={() => navigate('/search')}
            >
              {t('seeAll')}
            </button>
          </div>

          <div className="home-dish-tabs">
            {DISH_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`home-dish-tab ${dishTab === tab.id ? 'home-dish-tab--active' : ''}`}
                onClick={() => setDishTab(tab.id)}
              >
                {t(tab.id === 'budget' ? 'under99' : tab.id === 'quick' ? 'quickBites' : tab.id, tab.label)}
              </button>
            ))}
          </div>

          {loading && dishes.length === 0 ? (
            <div className="featured-food-grid">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} height="220px" borderRadius="16px" />
              ))}
            </div>
          ) : filteredDishes.length > 0 ? (
            <div key={`${dishTab}-${selectedCategory || 'all'}`} className="featured-food-grid home-stagger-grid">
              {filteredDishes.map((dish) => (
                <FoodCard
                  key={dish._id}
                  item={dish}
                  restaurant={
                    dish.restaurantObj ||
                    restaurants.find((r) => r._id === dish.restaurantId)
                  }
                  onSelectDish={handleOpenDishDetail}
                />
              ))}
            </div>
          ) : (
            <div className="home-empty">
              <p className="home-empty__title">No dishes match this filter</p>
              <p className="home-empty__text">Switch tabs or reset filters to see more dishes.</p>
              <Button variant="outline" size="sm" onClick={clearAllFilters}>
                Reset filters
              </Button>
            </div>
          )}
        </section>

        {/* Vendor List from Backend */}
        <section className="home-section home-section--band home-reveal">
          <div className="home-section__header">
            <h2 className="home-section__title">
              {selectedCategory ? `${selectedCategory} Vendors` : t('vendorsNearYou')}
            </h2>
            <span className="home-section__count">
              {filteredRestaurants.length} {filteredRestaurants.length === 1 ? t('vendorLabel') : t('vendorsLabel')}
            </span>
          </div>

          {loading && restaurants.length === 0 ? (
            <div className="restaurant-grid">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} height="260px" borderRadius="16px" />
              ))}
            </div>
          ) : filteredRestaurants.length > 0 ? (
            <>
              <div className="restaurant-grid home-stagger-grid">
                {filteredRestaurants.map((rest) => (
                  <RestaurantCard key={rest._id} restaurant={rest} />
                ))}
              </div>
              <div className="home-explore-more">
                <Button variant="outline" size="md" onClick={() => navigate('/restaurants')}>
                  Explore all vendors
                </Button>
              </div>
            </>
          ) : (
            <div className="home-empty">
              <p className="home-empty__title">No vendors found</p>
              <p className="home-empty__text">
                Try clearing your filters or search query to see all nearby vendors.
              </p>
              <Button variant="outline" size="sm" onClick={clearAllFilters}>
                Show All Vendors
              </Button>
            </div>
          )}
        </section>

        {/* QuickBite Promise Strip */}
        <section className="home-section home-reveal">
          <div className="home-trust-grid home-stagger-grid">
            <div className="home-trust-card">
              <span className="home-trust-icon">
                <Clock size={18} />
              </span>
              <div>
                <div className="home-trust-title">{t('fastDelivery')}</div>
                <div className="home-trust-sub">{t('fastDeliverySub')}</div>
              </div>
            </div>

            <div className="home-trust-card">
              <span className="home-trust-icon">
                <ShieldCheck size={18} />
              </span>
              <div>
                <div className="home-trust-title">{t('verifiedKitchens')}</div>
                <div className="home-trust-sub">{t('verifiedKitchensSub')}</div>
              </div>
            </div>

            <div className="home-trust-card">
              <span className="home-trust-icon">
                <UtensilsCrossed size={18} />
              </span>
              <div>
                <div className="home-trust-title">{t('freshlyCooked')}</div>
                <div className="home-trust-sub">{t('freshlyCookedSub')}</div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Live Sticky View Cart Bar (hidden while Cart Drawer is open) */}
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
                <span className="home-cart-bar__count">
                  {t('extraCharges')}: ₹0
                </span>
                <span className="home-cart-bar__total">
                  {itemCount} {itemCount === 1 ? 'item' : 'items'} | ₹{Math.round(subtotal)}
                </span>
              </div>
              <div className="home-cart-bar__actions">
                <span className="home-cart-bar__cta">
                  <ShoppingBag size={16} />
                  <span>{t('viewCart')}</span>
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
            <div className="home-cart-bar__track">
              <div className="home-cart-bar__fill" style={{ width: '100%' }} />
            </div>
          </div>
      )}

      <FoodDetailModal
        isOpen={!!detailDish}
        onClose={() => setDetailDish(null)}
        dish={detailDish}
        restaurant={
          detailDish?.restaurantObj ||
          restaurants.find((r) => r._id === detailDish?.restaurantId)
        }
      />
      <LocationModal />
      <BottomNav />
    </div>
  );
};

export default HomePage;
