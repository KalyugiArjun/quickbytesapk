import React, { createContext, useContext, useState, useEffect } from 'react';
import { ShoppingBag, X } from 'lucide-react';
import { useToast } from './ToastContext';
import { useAuth } from './AuthContext';
import Button from '../components/common/Button';
import api from '../services/api';

const CartContext = createContext(null);

const readScopedJson = (key, fallback) => {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
};

export const CartProvider = ({ children }) => {
  const { user } = useAuth();
  const userScope = user?._id || 'guest';
  const cartKey = `quickbite_cart_${userScope}`;
  const restKey = `quickbite_cart_restaurant_${userScope}`;

  const [items, setItems] = useState(() => readScopedJson(cartKey, []));
  const [restaurant, setRestaurant] = useState(() => readScopedJson(restKey, null));
  const [coupon, setCoupon] = useState(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [pendingReplace, setPendingReplace] = useState(null);
  const { showToast } = useToast();

  // Push a history entry when Cart Drawer opens so Android/Browser Back closes Cart cleanly (Swiggy/Zomato UX)
  useEffect(() => {
    if (!isCartOpen) return undefined;
    const pushedState = { qbCartOverlay: true };
    window.history.pushState(pushedState, '');

    const onPopState = () => {
      setIsCartOpen(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
    };
  }, [isCartOpen]);

  // Reload cart whenever the logged-in user changes so users never see another user's cart
  useEffect(() => {
    setItems(readScopedJson(cartKey, []));
    setRestaurant(readScopedJson(restKey, null));
    setCoupon(null);
    setIsCartOpen(false);
  }, [cartKey, restKey]);

  useEffect(() => {
    localStorage.setItem(cartKey, JSON.stringify(items));
    localStorage.setItem(restKey, JSON.stringify(restaurant));
  }, [items, restaurant, cartKey, restKey]);

  const addToCart = (dish, currentRestaurant) => {
    if (currentRestaurant?.isOpen === false) {
      showToast('This stall is currently closed.', 'warning');
      return;
    }
    if (items.length > 0 && restaurant && restaurant._id !== currentRestaurant._id) {
      setPendingReplace({ dish, currentRestaurant });
      return;
    }

    if (!restaurant) {
      setRestaurant(currentRestaurant);
    }

    setItems((prev) => {
      const existing = prev.find((i) => i._id === dish._id);
      if (existing) {
        return prev.map((i) =>
          i._id === dish._id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { ...dish, quantity: 1 }];
    });

    showToast(`Added ${dish.name} to cart`, 'success');
  };

  const updateQuantity = (dishId, newQty) => {
    if (newQty <= 0) {
      removeFromCart(dishId);
      return;
    }
    setItems((prev) =>
      prev.map((i) => (i._id === dishId ? { ...i, quantity: newQty } : i))
    );
  };

  const removeFromCart = (dishId) => {
    setItems((prev) => {
      const filtered = prev.filter((i) => i._id !== dishId);
      if (filtered.length === 0) {
        setRestaurant(null);
        setCoupon(null);
      }
      return filtered;
    });
  };

  const clearCart = () => {
    setItems([]);
    setRestaurant(null);
    setCoupon(null);
    localStorage.removeItem(cartKey);
    localStorage.removeItem(restKey);
  };

  const applyCoupon = async (code) => {
    try {
      const res = await api.post('/coupons/validate', {
        code,
        cartTotal: subtotal
      });
      if (res.data.success) {
        setCoupon(res.data.coupon);
        showToast(res.data.message, 'success');
        return { success: true };
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Invalid coupon code';
      showToast(msg, 'error');
      return { success: false, message: msg };
    }
  };

  const removeCoupon = () => {
    setCoupon(null);
    showToast('Coupon removed', 'info');
  };

  const itemCount = items.reduce((acc, curr) => acc + curr.quantity, 0);
  const subtotal = items.reduce((acc, curr) => {
    const itemPrice = curr.discountPrice || curr.price;
    return acc + itemPrice * curr.quantity;
  }, 0);

  // ZERO HIDDEN CHARGES POLICY: Customer pays exact item total (minus any promo discount)
  const deliveryFee = 0;
  const tax = 0;
  const discount = coupon ? coupon.discount : 0;
  const total = Math.max(0, subtotal - discount);

  return (
    <CartContext.Provider
      value={{
        items,
        restaurant,
        itemCount,
        subtotal,
        deliveryFee,
        tax,
        discount,
        coupon,
        total,
        isCartOpen,
        setIsCartOpen,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        applyCoupon,
        removeCoupon
      }}
    >
      {children}

      {pendingReplace && (
        <div className="qb-modal-overlay" onClick={() => setPendingReplace(null)}>
          <div
            className="qb-modal qb-replace-modal animate-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="qb-modal__header">
              <div className="qb-replace-modal__head-left">
                <span className="qb-replace-modal__icon">
                  <ShoppingBag size={18} />
                </span>
                <h3 className="qb-modal__title">Replace cart item?</h3>
              </div>
              <button
                type="button"
                className="qb-modal__close"
                onClick={() => setPendingReplace(null)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <div className="qb-modal__body">
              <p className="qb-replace-modal__text">
                Your cart has items from <strong>{restaurant?.name}</strong>. Discard them and add{' '}
                <strong>{pendingReplace.dish?.name}</strong> from{' '}
                <strong>{pendingReplace.currentRestaurant?.name}</strong>?
              </p>
              <div className="qb-replace-modal__actions">
                <Button
                  variant="outline"
                  size="md"
                  fullWidth
                  onClick={() => setPendingReplace(null)}
                >
                  Keep Current
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  fullWidth
                  onClick={() => {
                    const { dish, currentRestaurant } = pendingReplace;
                    setItems([{ ...dish, quantity: 1 }]);
                    setRestaurant(currentRestaurant);
                    setCoupon(null);
                    setPendingReplace(null);
                    showToast(`Added ${dish.name} from ${currentRestaurant.name}`, 'success');
                  }}
                >
                  Replace Cart
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
