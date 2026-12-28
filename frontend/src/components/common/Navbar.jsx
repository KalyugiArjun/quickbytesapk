import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  UtensilsCrossed,
  LogOut,
  ChevronDown,
  LayoutDashboard,
  Utensils,
  ShieldCheck,
  Search
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import Badge from './Badge';
import LanguageSwitcher from './LanguageSwitcher';

const Navbar = () => {
  const { user, role, logout, isAuthenticated } = useAuth();
  const { isCartOpen } = useCart();
  const navigate = useNavigate();
  const location = useLocation();

  const [profileOpen, setProfileOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const profileRef = useRef(null);

  useEffect(() => {
    setAvatarError(false);
  }, [user?.avatar]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      navigate('/search');
    }
  };

  const isHome = location.pathname === '/';
  const hideOnMobilePage =
    isHome ||
    location.pathname === '/profile' ||
    location.pathname === '/restaurants' ||
    location.pathname === '/wishlist' ||
    location.pathname === '/orders' ||
    location.pathname === '/checkout' ||
    location.pathname.startsWith('/orders/') ||
    location.pathname.startsWith('/restaurant/') ||
    location.pathname.startsWith('/search') ||
    location.pathname.startsWith('/vendor/');
  const isStaff = role === 'vendor' || role === 'admin';
  const brandHome = role === 'vendor' ? '/vendor/dashboard' : role === 'admin' ? '/admin/dashboard' : '/';

  return (
    <header className={`qb-navbar ${hideOnMobilePage && !isCartOpen ? 'hide-on-mobile-home' : ''}`}>
      <div className="container qb-navbar__inner">
        <Link to={brandHome} className="qb-navbar__brand">
          <img
            src="/thequickbites-logo.png"
            alt="TheQuickBites"
            className="qb-navbar__logo-img"
          />
          {isStaff && (
            <span className="qb-navbar__brand-text">
              <span className="qb-navbar__brand-tag">
                {role === 'vendor' ? 'Vendor Portal' : 'Admin Console'}
              </span>
            </span>
          )}
        </Link>

        {!isStaff && (
          <form onSubmit={handleSearchSubmit} className="qb-navbar__search">
            <Search size={16} className="qb-navbar__search-icon" />
            <input
              type="text"
              className="qb-navbar__search-input"
              placeholder="Search vendors or dishes"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </form>
        )}

        <div className="qb-navbar__actions">
          {!isStaff && (
            <Link
              to="/restaurants"
              className={`qb-navbar__link ${location.pathname === '/restaurants' ? 'qb-navbar__link--active' : ''}`}
            >
              <Utensils size={15} />
              <span>Explore</span>
            </Link>
          )}

          {role === 'vendor' && (
            <Link to="/vendor/dashboard" className="qb-navbar__role-link">
              <LayoutDashboard size={15} />
              <span>Vendor</span>
            </Link>
          )}

          {role === 'admin' && (
            <Link to="/admin/dashboard" className="qb-navbar__role-link">
              <ShieldCheck size={15} />
              <span>Admin</span>
            </Link>
          )}

          <LanguageSwitcher compact />

          <div className="qb-navbar__dropdown-wrap" ref={profileRef}>
            {isAuthenticated ? (
              <button
                type="button"
                className="qb-navbar__profile-btn"
                onClick={() => setProfileOpen(!profileOpen)}
              >
                {user?.avatar &&
                !avatarError &&
                !user.avatar.includes('photo-1534528741775-53994a69daeb') ? (
                  <img
                    src={user.avatar}
                    alt={user?.name || 'User'}
                    className="qb-navbar__avatar"
                    onError={() => setAvatarError(true)}
                  />
                ) : (
                  <span className="qb-navbar__avatar-fallback">
                    {(user?.name?.[0] || 'U').toUpperCase()}
                  </span>
                )}
                <span className="qb-navbar__user-name">{user?.name?.split(' ')[0]}</span>
                <ChevronDown size={14} />
              </button>
            ) : (
              <div className="qb-navbar__auth-links">
                <Link to="/login" className="qb-navbar__login-btn">
                  Log in
                </Link>
                <Link to="/register" className="qb-navbar__signup-btn">
                  Sign up
                </Link>
              </div>
            )}

            {profileOpen && isAuthenticated && (
              <div className="qb-dropdown">
                <div className="qb-dropdown__user">
                  <div className="qb-dropdown__user-row">
                    <span className="qb-dropdown__user-name">{user.name}</span>
                    <Badge variant={role}>{role}</Badge>
                  </div>
                  <div className="qb-dropdown__user-email">{user.email}</div>
                  {role === 'customer' && (
                    <div className="qb-dropdown__wallet">
                      Wallet: ₹{user.walletBalance?.toFixed(2) || '0.00'}
                    </div>
                  )}
                </div>

                {role === 'customer' && (
                  <>
                    <Link to="/orders" onClick={() => setProfileOpen(false)} className="qb-dropdown__item">
                      My Orders
                    </Link>
                    <Link to="/profile" onClick={() => setProfileOpen(false)} className="qb-dropdown__item">
                      Account & Addresses
                    </Link>
                  </>
                )}

                {role === 'vendor' && (
                  <>
                    <Link to="/vendor/dashboard" onClick={() => setProfileOpen(false)} className="qb-dropdown__item">
                      Vendor Dashboard
                    </Link>
                    <Link to="/vendor/orders" onClick={() => setProfileOpen(false)} className="qb-dropdown__item">
                      Manage Orders
                    </Link>
                    <Link to="/vendor/menu" onClick={() => setProfileOpen(false)} className="qb-dropdown__item">
                      Manage Menu
                    </Link>
                    <Link to="/vendor/settings" onClick={() => setProfileOpen(false)} className="qb-dropdown__item">
                      Vendor Store Profile
                    </Link>
                  </>
                )}

                {role === 'admin' && (
                  <>
                    <Link to="/admin/dashboard" onClick={() => setProfileOpen(false)} className="qb-dropdown__item">
                      Platform Analytics
                    </Link>
                    <Link to="/admin/restaurants" onClick={() => setProfileOpen(false)} className="qb-dropdown__item">
                      Vendor Approvals
                    </Link>
                    <Link to="/admin/orders" onClick={() => setProfileOpen(false)} className="qb-dropdown__item">
                      Global Orders
                    </Link>
                    <Link to="/admin/coupons" onClick={() => setProfileOpen(false)} className="qb-dropdown__item">
                      Coupons & Deals
                    </Link>
                  </>
                )}

                <button
                  type="button"
                  className="qb-dropdown__logout"
                  onClick={() => { logout(); setProfileOpen(false); }}
                >
                  <LogOut size={14} />
                  <span>Log out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
