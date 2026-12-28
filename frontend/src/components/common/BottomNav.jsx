import React from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  ShoppingBag,
  Heart,
  ReceiptText,
  User,
  LayoutDashboard,
  ClipboardList,
  UtensilsCrossed,
  Wallet,
  Settings,
  ShieldCheck,
  Users
} from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

const BottomNav = () => {
  const { itemCount, isCartOpen, setIsCartOpen } = useCart();
  const { isAuthenticated, role } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();

  if (role === 'vendor') {
    const vendorItems = [
      { to: '/vendor/dashboard', label: t('dashboard'), icon: LayoutDashboard },
      { to: '/vendor/orders', label: t('orders'), icon: ClipboardList },
      { to: '/vendor/menu', label: t('menu'), icon: UtensilsCrossed },
      { to: '/vendor/earnings', label: t('earnings'), icon: Wallet },
      { to: '/vendor/settings', label: t('kitchen'), icon: Settings }
    ];

    return (
      <nav className="qb-bottom-nav" aria-label="Vendor Navigation">
        {vendorItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.to;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={`qb-bottom-nav__item ${isActive ? 'qb-bottom-nav__item--active' : ''}`}
            >
              <Icon size={20} strokeWidth={1.75} />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    );
  }

  if (role === 'admin') {
    const adminItems = [
      { to: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
      { to: '/admin/vendor-approvals', label: 'Approvals', icon: ShieldCheck },
      { to: '/admin/orders', label: 'Orders', icon: ClipboardList },
      { to: '/admin/users', label: 'Users', icon: Users },
      { to: '/admin/settings', label: 'Settings', icon: Settings }
    ];

    return (
      <nav className="qb-bottom-nav" aria-label="Admin Navigation">
        {adminItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.to;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={`qb-bottom-nav__item ${isActive ? 'qb-bottom-nav__item--active' : ''}`}
            >
              <Icon size={20} strokeWidth={1.75} />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    );
  }

  const isHome = !isCartOpen && location.pathname === '/';
  const isWishlist = !isCartOpen && location.pathname === '/wishlist';
  const isOrders = !isCartOpen && location.pathname.startsWith('/orders');
  const isProfile = !isCartOpen && location.pathname === '/profile';

  return (
    <nav className="qb-bottom-nav" aria-label="Mobile Navigation">
      <NavLink
        to="/"
        onClick={() => setIsCartOpen(false)}
        className={`qb-bottom-nav__item ${isHome ? 'qb-bottom-nav__item--active' : ''}`}
      >
        <Home size={20} strokeWidth={1.75} />
        <span>{t('home')}</span>
      </NavLink>

      <button
        type="button"
        className={`qb-bottom-nav__item ${isCartOpen ? 'qb-bottom-nav__item--active' : ''}`}
        onClick={() => setIsCartOpen(!isCartOpen)}
      >
        <span className="qb-bottom-nav__icon-wrap">
          <ShoppingBag size={20} strokeWidth={1.75} />
          {itemCount > 0 && <span className="qb-bottom-nav__badge">{itemCount}</span>}
        </span>
        <span>{t('cart')}</span>
      </button>

      <NavLink
        to="/wishlist"
        onClick={() => setIsCartOpen(false)}
        className={`qb-bottom-nav__item ${isWishlist ? 'qb-bottom-nav__item--active' : ''}`}
      >
        <Heart size={20} strokeWidth={1.75} />
        <span>{t('saved')}</span>
      </NavLink>

      <button
        type="button"
        className={`qb-bottom-nav__item ${isOrders ? 'qb-bottom-nav__item--active' : ''}`}
        onClick={() => {
          setIsCartOpen(false);
          navigate(isAuthenticated ? '/orders' : '/login');
        }}
      >
        <ReceiptText size={20} strokeWidth={1.75} />
        <span>{t('orders')}</span>
      </button>

      <NavLink
        to="/profile"
        onClick={() => setIsCartOpen(false)}
        className={`qb-bottom-nav__item ${isProfile ? 'qb-bottom-nav__item--active' : ''}`}
      >
        <User size={20} strokeWidth={1.75} />
        <span>{t('account')}</span>
      </NavLink>
    </nav>
  );
};

export default BottomNav;
