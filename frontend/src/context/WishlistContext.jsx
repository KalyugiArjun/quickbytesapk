import React, { createContext, useContext, useState, useEffect } from 'react';
import { useToast } from './ToastContext';
import { useAuth } from './AuthContext';

const WishlistContext = createContext(null);

const readScopedList = (key) => {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
};

export const WishlistProvider = ({ children }) => {
  const { user } = useAuth();
  const userScope = user?._id || 'guest';
  const dishesKey = `quickbite_wishlist_dishes_${userScope}`;
  const restKey = `quickbite_wishlist_restaurants_${userScope}`;

  const [favouriteDishes, setFavouriteDishes] = useState(() => readScopedList(dishesKey));
  const [favouriteRestaurants, setFavouriteRestaurants] = useState(() => readScopedList(restKey));
  const { showToast } = useToast();

  // Reload wishlist whenever active user changes so users never share saved lists
  useEffect(() => {
    setFavouriteDishes(readScopedList(dishesKey));
    setFavouriteRestaurants(readScopedList(restKey));
  }, [dishesKey, restKey]);

  useEffect(() => {
    localStorage.setItem(dishesKey, JSON.stringify(favouriteDishes));
    localStorage.setItem(restKey, JSON.stringify(favouriteRestaurants));
  }, [favouriteDishes, favouriteRestaurants, dishesKey, restKey]);

  const toggleWishlistDish = (dish) => {
    setFavouriteDishes((prev) => {
      const exists = prev.some((d) => d._id === dish._id);
      if (exists) {
        showToast(`Removed "${dish.name}" from saved`, 'info');
        return prev.filter((d) => d._id !== dish._id);
      }
      showToast(`Saved "${dish.name}"`, 'success');
      return [...prev, dish];
    });
  };

  const toggleWishlistRestaurant = (restaurant) => {
    setFavouriteRestaurants((prev) => {
      const exists = prev.some((r) => r._id === restaurant._id);
      if (exists) {
        showToast(`Removed "${restaurant.name}" from saved`, 'info');
        return prev.filter((r) => r._id !== restaurant._id);
      }
      showToast(`Saved "${restaurant.name}"`, 'success');
      return [...prev, restaurant];
    });
  };

  const isDishInWishlist = (dishId) => favouriteDishes.some((d) => d._id === dishId);
  const isRestaurantInWishlist = (restId) => favouriteRestaurants.some((r) => r._id === restId);

  return (
    <WishlistContext.Provider
      value={{
        favouriteDishes,
        favouriteRestaurants,
        toggleWishlistDish,
        toggleWishlistRestaurant,
        isDishInWishlist,
        isRestaurantInWishlist
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
};

export const useWishlist = () => {
  const context = useContext(WishlistContext);
  if (!context) {
    throw new Error('useWishlist must be used within a WishlistProvider');
  }
  return context;
};
