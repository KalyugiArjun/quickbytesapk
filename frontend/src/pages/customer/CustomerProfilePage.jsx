import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MapPin,
  ShoppingBag,
  Heart,
  HelpCircle,
  LogOut,
  Edit2,
  Plus,
  Trash2,
  ChevronRight,
  Wallet,
  Tag,
  Lock,
  Bell,
  Store,
  Info,
  Copy,
  Check,
  ChevronLeft,
  Sparkles,
  MessageSquare,
  Settings,
  Star,
  ShieldAlert,
  Camera,
  ShieldCheck,
  Mail,
  Phone,
  Bookmark,
  CheckCheck
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useWishlist } from '../../context/WishlistContext';
import { useLanguage } from '../../context/LanguageContext';
import LanguageSwitcher from '../../components/common/LanguageSwitcher';
import Modal from '../../components/common/Modal';
import Button from '../../components/common/Button';
import BottomNav from '../../components/common/BottomNav';
import api from '../../services/api';

const resizeAvatarFile = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 240;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

const CustomerProfilePage = () => {
  const { user, setUser, updateProfile, logout } = useAuth();
  const { showToast } = useToast();
  const { favouriteDishes, favouriteRestaurants } = useWishlist();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const fileInputRef = useRef(null);
  const [avatarError, setAvatarError] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [ordersCount, setOrdersCount] = useState(() => api.getCached('/orders/my-orders')?.orders?.length || 0);
  const [coupons, setCoupons] = useState(() => api.getCached('/coupons')?.coupons || []);
  const [copiedCode, setCopiedCode] = useState(null);

  // Modals
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [isPasswordOpen, setIsPasswordOpen] = useState(false);
  const [isAddressBookOpen, setIsAddressBookOpen] = useState(false);
  const [isAddAddressOpen, setIsAddAddressOpen] = useState(false);
  const [isCouponsOpen, setIsCouponsOpen] = useState(false);
  const [isWalletOpen, setIsWalletOpen] = useState(false);
  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [profileAlert, setProfileAlert] = useState(null); // { title, message }
  const [notifications, setNotifications] = useState(
    () => api.getCached('/notifications')?.notifications || []
  );
  const [unreadCount, setUnreadCount] = useState(
    () => Number(api.getCached('/notifications')?.unreadCount || 0)
  );

  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackTopic, setFeedbackTopic] = useState('App Experience');
  const [feedbackText, setFeedbackText] = useState('');
  const [sendingFeedback, setSendingFeedback] = useState(false);
  const [topupAmount, setTopupAmount] = useState(200);
  const [toppingUp, setToppingUp] = useState(false);

  // Forms
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [updating, setUpdating] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPw, setChangingPw] = useState(false);

  const [savedAddresses, setSavedAddresses] = useState(user?.addresses || []);
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrCity, setAddrCity] = useState('Lucknow');
  const [addrZip, setAddrZip] = useState('');

  // Notification preference toggle (local persisted)
  const [orderAlerts, setOrderAlerts] = useState(() => {
    try {
      return localStorage.getItem('tqb_order_alerts') !== 'false';
    } catch {
      return true;
    }
  });

  const [vegDefault, setVegDefault] = useState(() => {
    try {
      return localStorage.getItem('tqb_veg_default') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    setAvatarError(false);
    setName(user?.name || '');
    setPhone(user?.phone || '');
    setSavedAddresses(user?.addresses || []);
  }, [user]);

  // Same scroll-triggered reveal animations as HomePage
  useEffect(() => {
    const nodes = document.querySelectorAll('.zprof-page .home-reveal');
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
  }, [user?._id]);

  useEffect(() => {
    if (!user?._id) return;

    api
      .get('/orders/my-orders')
      .then((res) => {
        if (res.data?.success) {
          setOrdersCount(res.data.count ?? (res.data.orders?.length || 0));
        }
      })
      .catch(() => setOrdersCount(0));

    api
      .get('/coupons')
      .then((res) => {
        if (res.data?.success) {
          setCoupons(res.data.coupons || []);
        }
      })
      .catch(() => setCoupons([]));

    const fetchNotifications = (force = false) => {
      api
        .get('/notifications', force ? { forceRefresh: true } : undefined)
        .then((res) => {
          if (res.data?.success) {
            setNotifications(res.data.notifications || []);
            setUnreadCount(Number(res.data.unreadCount || 0));
          }
        })
        .catch(() => {});
    };

    fetchNotifications();
    const onLiveNotif = () => fetchNotifications(true);
    window.addEventListener('tqb:order-update', onLiveNotif);
    return () => window.removeEventListener('tqb:order-update', onLiveNotif);
  }, [user?._id]);

  const handleOpenNotifications = () => {
    setIsNotificationsOpen(true);
    if (user?._id) {
      api
        .get('/notifications', { forceRefresh: true })
        .then((res) => {
          if (res.data?.success) {
            setNotifications(res.data.notifications || []);
            setUnreadCount(Number(res.data.unreadCount || 0));
          }
        })
        .catch(() => {});
    }
  };

  const handleMarkNotificationRead = async (notif) => {
    if (!notif?._id) return;
    if (!notif.isRead) {
      setNotifications((prev) =>
        prev.map((n) => (n._id === notif._id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      api.patch(`/notifications/${notif._id}/read`).catch(() => {});
    }
    if (notif.link) {
      setIsNotificationsOpen(false);
      navigate(notif.link);
    }
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    try {
      await api.patch('/notifications/read-all');
      showToast('All notifications marked as read', 'success');
    } catch {
      showToast('Could not update notifications', 'error');
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setUpdating(true);
    try {
      const res = await updateProfile({ name: name.trim(), phone: phone.trim() });
      if (res?.success) {
        setIsEditProfileOpen(false);
        setProfileAlert({
          title: 'Profile Updated!',
          message: 'Your name and phone number have been saved successfully.'
        });
      }
    } finally {
      setUpdating(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      showToast('New password must be at least 6 characters', 'warning');
      return;
    }
    setChangingPw(true);
    try {
      const res = await api.put('/auth/change-password', { currentPassword, newPassword });
      if (res.data?.success) {
        showToast('Password updated successfully!', 'success');
        setIsPasswordOpen(false);
        setCurrentPassword('');
        setNewPassword('');
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not update password', 'error');
    } finally {
      setChangingPw(false);
    }
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    if (!addrStreet.trim() || !addrZip.trim()) {
      showToast('Please enter street address and PIN code', 'warning');
      return;
    }

    try {
      const res = await api.post('/auth/address', {
        label: addrLabel,
        street: addrStreet.trim(),
        city: addrCity.trim() || 'Lucknow',
        zipCode: addrZip.trim(),
        isDefault: savedAddresses.length === 0
      });
      if (res.data?.success) {
        const updatedAddresses = res.data.addresses || [];
        setSavedAddresses(updatedAddresses);
        if (setUser && user) {
          const updatedUser = { ...user, addresses: updatedAddresses };
          setUser(updatedUser);
          localStorage.setItem('quickbite_user', JSON.stringify(updatedUser));
        }
        showToast('Address saved!', 'success');
        setIsAddAddressOpen(false);
        setAddrStreet('');
        setAddrZip('');
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not save address', 'error');
    }
  };

  const handleDeleteAddress = async (addressId) => {
    try {
      const res = await api.delete(`/auth/address/${addressId}`);
      if (res.data?.success) {
        const updatedAddresses =
          res.data.addresses || savedAddresses.filter((a) => a._id !== addressId);
        setSavedAddresses(updatedAddresses);
        if (setUser && user) {
          const updatedUser = { ...user, addresses: updatedAddresses };
          setUser(updatedUser);
          localStorage.setItem('quickbite_user', JSON.stringify(updatedUser));
        }
        showToast('Address removed', 'info');
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not remove address', 'error');
    }
  };

  const handleSetDefaultAddress = async (addressId) => {
    try {
      const res = await api.patch(`/auth/address/${addressId}/default`);
      if (res.data?.success) {
        const updatedAddresses = res.data.addresses || [];
        setSavedAddresses(updatedAddresses);
        if (setUser && user) {
          const updatedUser = { ...user, addresses: updatedAddresses };
          setUser(updatedUser);
          localStorage.setItem('quickbite_user', JSON.stringify(updatedUser));
        }
        showToast('Default delivery address updated!', 'success');
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not update default address', 'error');
    }
  };

  const handleCopyCoupon = (code) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCode(code);
    showToast(`Coupon ${code} copied!`, 'success');
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const toggleAlerts = () => {
    const next = !orderAlerts;
    setOrderAlerts(next);
    try {
      localStorage.setItem('tqb_order_alerts', String(next));
    } catch {
      // Ignore storage errors
    }
    showToast(next ? 'Order alerts enabled' : 'Order alerts muted', 'info');
  };

  const toggleVegDefault = () => {
    const next = !vegDefault;
    setVegDefault(next);
    try {
      localStorage.setItem('tqb_veg_default', String(next));
    } catch {
      // Ignore storage errors
    }
    showToast(next ? 'Pure Veg preference saved' : 'Showing all Veg & Non-Veg stalls', 'info');
  };

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    if (!feedbackText.trim()) {
      showToast('Please write your feedback before submitting.', 'warning');
      return;
    }
    setSendingFeedback(true);
    try {
      const res = await api.post('/auth/feedback', {
        rating: feedbackRating,
        topic: feedbackTopic,
        message: feedbackText.trim()
      });
      if (res.data?.success) {
        setIsFeedbackOpen(false);
        setFeedbackText('');
        showToast(
          res.data.message || 'Thank you! Your feedback has been submitted.',
          'success'
        );
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not submit feedback right now.', 'error');
    } finally {
      setSendingFeedback(false);
    }
  };

  const handleWalletTopup = async (e) => {
    e.preventDefault();
    setToppingUp(true);
    try {
      const res = await api.post('/auth/wallet/topup', {
        amount: Number(topupAmount),
        note: 'Added via Account Wallet'
      });
      if (res.data?.success && res.data.user) {
        if (setUser) {
          setUser(res.data.user);
          localStorage.setItem('quickbite_user', JSON.stringify(res.data.user));
        }
        showToast(res.data.message || 'Money added to wallet!', 'success');
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not add money to wallet', 'error');
    } finally {
      setToppingUp(false);
    }
  };

  const handleClearAppHistory = () => {
    try {
      localStorage.removeItem('quickbite_recent_searches');
      localStorage.removeItem(`quickbite_recent_dishes_${user?._id || 'guest'}`);
      localStorage.removeItem(`quickbite_hide_reorder_${user?._id || 'guest'}`);
    } catch {
      // Ignore storage errors
    }
    showToast('Recent searches & viewed history cleared.', 'success');
  };

  const handleAvatarSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file.', 'warning');
      return;
    }

    setUploadingPhoto(true);
    try {
      const dataUrl = await resizeAvatarFile(file);
      const res = await updateProfile({ avatar: dataUrl });
      if (res?.success) {
        setAvatarError(false);
        setProfileAlert({
          title: 'Profile Photo Updated!',
          message: 'Your new profile photo is now live across TheQuickBites.'
        });
      }
    } catch {
      showToast('Could not process image. Try another photo.', 'error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setUploadingPhoto(true);
    try {
      await updateProfile({ avatar: '' });
      setAvatarError(false);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const walletBalance = Number(user?.walletBalance ?? 0);
  const favoritesCount = favouriteDishes.length + favouriteRestaurants.length;
  const userInitial = (user?.name?.[0] || 'U').toUpperCase();
  const hasCustomAvatar = Boolean(
    user?.avatar &&
      !avatarError &&
      !user.avatar.includes('photo-1534528741775-53994a69daeb')
  );

  const completionSteps = [
    Boolean(user?.name),
    Boolean(user?.phone),
    hasCustomAvatar,
    savedAddresses.length > 0
  ];
  const completionPct = Math.round(
    (completionSteps.filter(Boolean).length / completionSteps.length) * 100
  );

  return (
    <div className="zprof-page">
      {/* Top Bar (Reference Style in TheQuickBites Light Theme) */}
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
          {t('yourAccount')}
        </h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
          <LanguageSwitcher compact />
          <button
            type="button"
            className="zprof-bell-btn"
            onClick={handleOpenNotifications}
            aria-label="Notifications"
          >
            <Bell size={18} />
            {unreadCount > 0 && <span className="zprof-bell-dot" />}
          </button>
        </div>
      </div>

      <div className="container zprof-container home-stagger-grid">
        {/* Hero Forest-Green Profile Banner Card */}
        <section className="zprof-hero-v2">
          <div className="zprof-hero-v2__glow" />
          <div className="zprof-hero-v2__top">
            <div className="zprof-avatar-wrap">
              {hasCustomAvatar ? (
                <img
                  src={user.avatar}
                  alt={user?.name || 'User'}
                  className="zprof-avatar zprof-avatar--ring"
                  onError={() => setAvatarError(true)}
                />
              ) : (
                <div className="zprof-avatar-fallback zprof-avatar-fallback--v2">
                  {userInitial}
                </div>
              )}

              <button
                type="button"
                className="zprof-avatar-cam"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingPhoto}
                aria-label="Upload your photo"
                title="Upload your photo"
              >
                <Camera size={13} />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarSelected}
                hidden
              />
            </div>

            <div className="zprof-hero-v2__info">
              <div className="zprof-hero-v2__name-row">
                <h2 className="zprof-hero-v2__name">{user?.name || 'Street Food Lover'}</h2>
                <button
                  type="button"
                  className="zprof-hero-v2__crown"
                  onClick={() => setIsEditProfileOpen(true)}
                  aria-label="Edit profile"
                  title="Edit profile"
                >
                  <Edit2 size={14} />
                </button>
              </div>
              <p className="zprof-hero-v2__meta">
                <Mail size={12} />
                <span>{user?.email || 'Not signed in'}</span>
              </p>
              <p className="zprof-hero-v2__meta">
                <Phone size={12} />
                <span>{user?.phone || '+91 98765 43210'}</span>
              </p>
            </div>
          </div>
        </section>

        {/* 3-Column Stat Cards (Orders | Saved | Wallet) */}
        <section className="zprof-stat-cards home-stagger-grid">
          <button type="button" className="zprof-stat-card" onClick={() => navigate('/orders')}>
            <span className="zprof-stat-card__icon zprof-stat-card__icon--orange">
              <ShoppingBag size={17} />
            </span>
            <strong>{ordersCount}</strong>
            <span>{t('orders')}</span>
          </button>

          <button type="button" className="zprof-stat-card" onClick={() => navigate('/wishlist')}>
            <span className="zprof-stat-card__icon zprof-stat-card__icon--green">
              <Bookmark size={17} />
            </span>
            <strong>{favoritesCount}</strong>
            <span>{t('saved')}</span>
          </button>

          <button type="button" className="zprof-stat-card" onClick={() => setIsWalletOpen(true)}>
            <span className="zprof-stat-card__icon zprof-stat-card__icon--orange">
              <Wallet size={17} />
            </span>
            <strong>₹{Math.round(walletBalance)}</strong>
            <span>{t('wallet')}</span>
          </button>
        </section>

        {completionPct < 100 && (
          <button
            type="button"
            className="zprof-completion-card"
            onClick={() =>
              !hasCustomAvatar
                ? fileInputRef.current?.click()
                : setIsAddAddressOpen(true)
            }
          >
            <div className="zprof-completion-v2">
              <span className="zprof-completion-v2__icon">
                <ShieldCheck size={17} />
              </span>
              <div className="zprof-completion-v2__body">
                <div className="zprof-completion-top">
                  <span>
                    Profile {completionPct}% complete •{' '}
                    <strong>
                      {!hasCustomAvatar ? 'Add your photo' : 'Add delivery address'}
                    </strong>
                  </span>
                  <ChevronRight size={15} />
                </div>
                <div className="zprof-completion-track">
                  <div
                    className="zprof-completion-fill"
                    style={{ width: `${completionPct}%` }}
                  />
                </div>
              </div>
            </div>
          </button>
        )}

        {/* 2x2 Quick Access Tiles */}
        <section className="zprof-quick-grid home-stagger-grid">
          <button type="button" className="zprof-quick-tile" onClick={() => navigate('/orders')}>
            <span className="zprof-quick-icon zprof-quick-icon--orange">
              <ShoppingBag size={18} />
            </span>
            <div className="zprof-quick-text">
              <strong>{t('yourOrders')}</strong>
              <span>{ordersCount} {t('orders')}</span>
            </div>
            <ChevronRight size={15} className="zprof-quick-arrow" />
          </button>

          <button type="button" className="zprof-quick-tile" onClick={() => navigate('/wishlist')}>
            <span className="zprof-quick-icon zprof-quick-icon--red">
              <Heart size={18} />
            </span>
            <div className="zprof-quick-text">
              <strong>{t('saved')}</strong>
              <span>{favoritesCount} {t('saved')}</span>
            </div>
            <ChevronRight size={15} className="zprof-quick-arrow" />
          </button>

          <button type="button" className="zprof-quick-tile" onClick={() => setIsWalletOpen(true)}>
            <span className="zprof-quick-icon zprof-quick-icon--green">
              <Wallet size={18} />
            </span>
            <div className="zprof-quick-text">
              <strong>{t('wallet')}</strong>
              <span>₹{Math.round(walletBalance)}</span>
            </div>
            <ChevronRight size={15} className="zprof-quick-arrow" />
          </button>

          <button type="button" className="zprof-quick-tile" onClick={() => setIsCouponsOpen(true)}>
            <span className="zprof-quick-icon zprof-quick-icon--orange">
              <Tag size={18} />
            </span>
            <div className="zprof-quick-text">
              <strong>{t('coupons')}</strong>
              <span>{coupons.length}</span>
            </div>
            <ChevronRight size={15} className="zprof-quick-arrow" />
          </button>
        </section>

        {/* Section 1: Food Orders */}
        <section className="zprof-section home-reveal">
          <h3 className="zprof-section-label">{t('foodOrders')}</h3>
          <div className="zprof-list-card">
            <button type="button" className="zprof-row" onClick={() => navigate('/orders')}>
              <span className="zprof-row-icon zprof-row-icon--green">
                <ShoppingBag size={18} />
              </span>
              <span className="zprof-row-body">
                <strong>{t('yourOrders')}</strong>
                <small>{t('liveTrackingPast')}</small>
              </span>
              <ChevronRight size={17} className="zprof-row-arrow" />
            </button>

            <button type="button" className="zprof-row" onClick={() => navigate('/wishlist')}>
              <span className="zprof-row-icon zprof-row-icon--red">
                <Heart size={18} />
              </span>
              <span className="zprof-row-body">
                <strong>{t('savedFavourites')}</strong>
                <small>{t('yourSavedCravings')}</small>
              </span>
              <ChevronRight size={17} className="zprof-row-arrow" />
            </button>

            <button
              type="button"
              className="zprof-row"
              onClick={() => setIsAddressBookOpen(true)}
            >
              <span className="zprof-row-icon zprof-row-icon--orange">
                <MapPin size={18} />
              </span>
              <span className="zprof-row-body">
                <strong>{t('addressBook')}</strong>
                <small>
                  {savedAddresses.length === 0
                    ? 'Add your home or work delivery address'
                    : `${savedAddresses.length} saved delivery ${savedAddresses.length === 1 ? 'address' : 'addresses'}`}
                </small>
              </span>
              <ChevronRight size={17} className="zprof-row-arrow" />
            </button>
          </div>
        </section>

        {/* Section 2: Payments & Offers */}
        <section className="zprof-section home-reveal">
          <h3 className="zprof-section-label">{t('paymentsRewards')}</h3>
          <div className="zprof-list-card">
            <button type="button" className="zprof-row" onClick={() => setIsWalletOpen(true)}>
              <span className="zprof-row-icon">
                <Wallet size={18} />
              </span>
              <span className="zprof-row-body">
                <strong>TheQuickBites {t('wallet')}</strong>
                <small>₹{walletBalance.toFixed(2)}</small>
              </span>
              <span className="zprof-row-badge">₹{Math.round(walletBalance)}</span>
            </button>

            <button type="button" className="zprof-row" onClick={() => setIsCouponsOpen(true)}>
              <span className="zprof-row-icon">
                <Tag size={18} />
              </span>
              <span className="zprof-row-body">
                <strong>{t('coupons')} &amp; {t('offers')}</strong>
                <small>{t('dealsForYou')}</small>
              </span>
              <ChevronRight size={17} className="zprof-row-arrow" />
            </button>
          </div>
        </section>

        {/* Section 3: Account & Preferences */}
        <section className="zprof-section home-reveal">
          <h3 className="zprof-section-label">{t('accountSecurity')}</h3>
          <div className="zprof-list-card">
            <button
              type="button"
              className="zprof-row"
              onClick={() => setIsEditProfileOpen(true)}
            >
              <span className="zprof-row-icon">
                <Edit2 size={18} />
              </span>
              <span className="zprof-row-body">
                <strong>{t('editProfile')}</strong>
                <small>{user?.name}</small>
              </span>
              <ChevronRight size={17} className="zprof-row-arrow" />
            </button>

            <button type="button" className="zprof-row" onClick={() => setIsPasswordOpen(true)}>
              <span className="zprof-row-icon">
                <Lock size={18} />
              </span>
              <span className="zprof-row-body">
                <strong>{t('changePassword')}</strong>
                <small>••••••</small>
              </span>
              <ChevronRight size={17} className="zprof-row-arrow" />
            </button>

            <button type="button" className="zprof-row" onClick={toggleVegDefault}>
              <span className="zprof-row-icon zprof-row-icon--green">
                <Sparkles size={18} />
              </span>
              <span className="zprof-row-body">
                <strong>{t('pureVegMode')}</strong>
                <small>{vegDefault ? t('on') : t('off')}</small>
              </span>
              <span className={`zprof-switch ${vegDefault ? 'zprof-switch--on' : ''}`}>
                <span className="zprof-switch__thumb" />
              </span>
            </button>

            <button type="button" className="zprof-row" onClick={toggleAlerts}>
              <span className="zprof-row-icon">
                <Bell size={18} />
              </span>
              <span className="zprof-row-body">
                <strong>{t('orderAlerts')}</strong>
                <small>{orderAlerts ? t('on') : t('off')}</small>
              </span>
              <span className={`zprof-switch ${orderAlerts ? 'zprof-switch--on' : ''}`}>
                <span className="zprof-switch__thumb" />
              </span>
            </button>
          </div>
        </section>

        {/* Section 4: More */}
        <section className="zprof-section home-reveal">
          <h3 className="zprof-section-label">{t('more')}</h3>
          <div className="zprof-list-card">
            <button
              type="button"
              className="zprof-row"
              onClick={() => navigate('/vendor/register')}
            >
              <span className="zprof-row-icon">
                <Store size={18} />
              </span>
              <span className="zprof-row-body">
                <strong>{t('partnerWithUs')}</strong>
                <small>{t('stallSetup')}</small>
              </span>
              <ChevronRight size={17} className="zprof-row-arrow" />
            </button>

            <button
              type="button"
              className="zprof-row"
              onClick={() => setIsFeedbackOpen(true)}
            >
              <span className="zprof-row-icon">
                <MessageSquare size={18} />
              </span>
              <span className="zprof-row-body">
                <strong>Send Feedback</strong>
                <small>Share your experience or suggest a street stall</small>
              </span>
              <ChevronRight size={17} className="zprof-row-arrow" />
            </button>

            <button
              type="button"
              className="zprof-row"
              onClick={() => setIsSettingsOpen(true)}
            >
              <span className="zprof-row-icon">
                <Settings size={18} />
              </span>
              <span className="zprof-row-body">
                <strong>Settings</strong>
                <small>Notifications, privacy &amp; search history</small>
              </span>
              <ChevronRight size={17} className="zprof-row-arrow" />
            </button>

            <button
              type="button"
              className="zprof-row"
              onClick={() => setIsHelpModalOpen(true)}
            >
              <span className="zprof-row-icon">
                <HelpCircle size={18} />
              </span>
              <span className="zprof-row-body">
                <strong>Help &amp; Support</strong>
                <small>Order assistance, refunds &amp; FAQs</small>
              </span>
              <ChevronRight size={17} className="zprof-row-arrow" />
            </button>

            <button type="button" className="zprof-row" onClick={() => setIsAboutOpen(true)}>
              <span className="zprof-row-icon">
                <Info size={18} />
              </span>
              <span className="zprof-row-body">
                <strong>About</strong>
                <small>Terms, Privacy Policy &amp; App Version 1.0.0</small>
              </span>
              <ChevronRight size={17} className="zprof-row-arrow" />
            </button>
          </div>
        </section>

        <Button
          variant="outline"
          fullWidth
          icon={LogOut}
          onClick={() => {
            logout();
            navigate('/login');
          }}
          className="zprof-logout-btn"
        >
          Log out
        </Button>

        <p className="zprof-version">TheQuickBites • Made for Indian Street Food Lovers</p>
      </div>

      {/* Edit Profile Modal */}
      <Modal
        isOpen={isEditProfileOpen}
        onClose={() => setIsEditProfileOpen(false)}
        title="Edit Profile"
      >
        <form onSubmit={handleSaveProfile} className="zprof-modal-form">
          <div className="zprof-photo-edit-row">
            {hasCustomAvatar ? (
              <img src={user.avatar} alt={user?.name || 'User'} className="zprof-avatar" />
            ) : (
              <div className="zprof-avatar-fallback">{userInitial}</div>
            )}
            <div className="zprof-photo-edit-btns">
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon={Camera}
                loading={uploadingPhoto}
                onClick={() => fileInputRef.current?.click()}
              >
                {hasCustomAvatar ? 'Change Photo' : 'Upload Photo'}
              </Button>
              {hasCustomAvatar && (
                <button
                  type="button"
                  className="zprof-remove-photo-btn"
                  onClick={handleRemoveAvatar}
                  disabled={uploadingPhoto}
                >
                  Remove
                </button>
              )}
            </div>
          </div>

          <div className="qb-field">
            <label className="qb-field__label">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="qb-field__input qb-field__input--plain"
            />
          </div>
          <div className="qb-field">
            <label className="qb-field__label">Phone Number</label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="qb-field__input qb-field__input--plain"
            />
          </div>
          <Button variant="primary" type="submit" fullWidth loading={updating}>
            Save Changes
          </Button>
        </form>
      </Modal>

      {/* Change Password Modal */}
      <Modal
        isOpen={isPasswordOpen}
        onClose={() => setIsPasswordOpen(false)}
        title="Change Password"
      >
        <form onSubmit={handleChangePassword} className="zprof-modal-form">
          <div className="qb-field">
            <label className="qb-field__label">Current Password</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="qb-field__input qb-field__input--plain"
              placeholder="Enter current password"
            />
          </div>
          <div className="qb-field">
            <label className="qb-field__label">New Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="qb-field__input qb-field__input--plain"
              placeholder="Min 6 characters"
            />
          </div>
          <Button variant="primary" type="submit" fullWidth loading={changingPw}>
            Update Password
          </Button>
        </form>
      </Modal>

      {/* Address Book Modal */}
      <Modal
        isOpen={isAddressBookOpen}
        onClose={() => setIsAddressBookOpen(false)}
        title="Saved Addresses"
      >
        <div className="zprof-modal-form">
          {savedAddresses.length === 0 ? (
            <p className="zprof-modal-muted">No saved addresses yet.</p>
          ) : (
            savedAddresses.map((addr, idx) => (
              <div key={addr._id || idx} className="zprof-addr-item">
                <div>
                  <div className="zprof-addr-label-row">
                    <span className="zprof-addr-label">{addr.label}</span>
                    {addr.isDefault && <span className="zprof-addr-default-tag">Default</span>}
                  </div>
                  <p className="zprof-addr-line">
                    {addr.street}, {addr.city} - {addr.zipCode}
                  </p>
                </div>
                <div className="zprof-addr-actions">
                  {addr._id && !addr.isDefault && (
                    <button
                      type="button"
                      className="zprof-addr-default-btn"
                      onClick={() => handleSetDefaultAddress(addr._id)}
                    >
                      Set Default
                    </button>
                  )}
                  {addr._id && (
                    <button
                      type="button"
                      className="zprof-addr-del"
                      onClick={() => handleDeleteAddress(addr._id)}
                      aria-label="Delete address"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
          <Button
            variant="primary"
            fullWidth
            icon={Plus}
            onClick={() => {
              setIsAddressBookOpen(false);
              setIsAddAddressOpen(true);
            }}
          >
            Add New Address
          </Button>
        </div>
      </Modal>

      {/* Add Address Modal */}
      <Modal
        isOpen={isAddAddressOpen}
        onClose={() => setIsAddAddressOpen(false)}
        title="Add Delivery Address"
      >
        <form onSubmit={handleAddAddress} className="zprof-modal-form">
          <div className="qb-field">
            <label className="qb-field__label">Address Label</label>
            <select
              value={addrLabel}
              onChange={(e) => setAddrLabel(e.target.value)}
              className="qb-field__input qb-field__input--plain"
            >
              <option value="Home">Home</option>
              <option value="Work">Work</option>
              <option value="Hostel / PG">Hostel / PG</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div className="qb-field">
            <label className="qb-field__label">Street / Landmark</label>
            <input
              type="text"
              required
              placeholder="House no, street, landmark"
              value={addrStreet}
              onChange={(e) => setAddrStreet(e.target.value)}
              className="qb-field__input qb-field__input--plain"
            />
          </div>
          <div className="zpartner-row-2">
            <div className="qb-field">
              <label className="qb-field__label">City</label>
              <input
                type="text"
                required
                value={addrCity}
                onChange={(e) => setAddrCity(e.target.value)}
                className="qb-field__input qb-field__input--plain"
              />
            </div>
            <div className="qb-field">
              <label className="qb-field__label">PIN Code</label>
              <input
                type="text"
                required
                placeholder="226010"
                value={addrZip}
                onChange={(e) => setAddrZip(e.target.value)}
                className="qb-field__input qb-field__input--plain"
              />
            </div>
          </div>
          <Button variant="primary" type="submit" fullWidth>
            Save Address
          </Button>
        </form>
      </Modal>

      {/* Coupons Modal */}
      <Modal
        isOpen={isCouponsOpen}
        onClose={() => setIsCouponsOpen(false)}
        title="Available Coupons"
      >
        <div className="zprof-modal-form">
          {coupons.length === 0 ? (
            <p className="zprof-modal-muted">No active coupons right now.</p>
          ) : (
            coupons.map((c) => (
              <div key={c._id || c.code} className="zprof-coupon-card">
                <div>
                  <span className="zprof-coupon-code">{c.code}</span>
                  <strong className="zprof-coupon-title">{c.title}</strong>
                  <p className="zprof-coupon-desc">{c.description}</p>
                </div>
                <button
                  type="button"
                  className="zprof-coupon-copy"
                  onClick={() => handleCopyCoupon(c.code)}
                >
                  {copiedCode === c.code ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedCode === c.code ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            ))
          )}
        </div>
      </Modal>

      {/* Wallet Modal */}
      <Modal
        isOpen={isWalletOpen}
        onClose={() => setIsWalletOpen(false)}
        title="TheQuickBites Money"
      >
        <div className="zprof-modal-form">
          <div className="zprof-wallet-box">
            <span>Available Balance</span>
            <strong>₹{walletBalance.toFixed(2)}</strong>
            <p>
              Wallet balance is credited from order refunds and can be used at checkout. Online top-up will open once payment gateway integration is connected.
            </p>
          </div>

          {Array.isArray(user?.walletTransactions) && user.walletTransactions.length > 0 && (
            <div className="zprof-tx-list">
              <span className="qb-field__label">Recent Activity</span>
              {user.walletTransactions.slice(0, 6).map((tx, idx) => (
                <div key={tx._id || idx} className="zprof-tx-row">
                  <div>
                    <strong>{tx.note || (tx.type === 'credit' ? 'Wallet Credit' : 'Order Payment')}</strong>
                    <span>{new Date(tx.createdAt).toLocaleDateString()}</span>
                  </div>
                  <strong className={tx.type === 'credit' ? 'zprof-tx-amt--credit' : 'zprof-tx-amt--debit'}>
                    {tx.type === 'credit' ? '+' : '-'}₹{Number(tx.amount || 0).toFixed(0)}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>

      {/* Help & Support Modal */}
      <Modal
        isOpen={isHelpModalOpen}
        onClose={() => setIsHelpModalOpen(false)}
        title="Help & Support"
      >
        <div className="zprof-modal-form">
          <p className="zprof-modal-muted">
            Need help with an active order, vendor delay, or refund?
          </p>
          <div className="zprof-support-card">
            <strong>Customer Care</strong>
            <span>Email: support@thequickbites.in</span>
            <span>Hours: 8:00 AM – 11:30 PM (Daily)</span>
          </div>
          <Button variant="outline" fullWidth onClick={() => navigate('/orders')}>
            View My Orders
          </Button>
        </div>
      </Modal>

      {/* Send Feedback Modal */}
      <Modal
        isOpen={isFeedbackOpen}
        onClose={() => setIsFeedbackOpen(false)}
        title="Send Feedback"
      >
        <form onSubmit={handleFeedbackSubmit} className="zprof-modal-form">
          <div>
            <label className="qb-field__label">How is your experience?</label>
            <div className="vendor-detail__star-row">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  className="vendor-detail__star-btn"
                  onClick={() => setFeedbackRating(star)}
                  aria-label={`Rate ${star} stars`}
                >
                  <Star
                    size={26}
                    fill={star <= feedbackRating ? '#FF8A00' : 'none'}
                    color={star <= feedbackRating ? '#FF8A00' : '#C2C6C4'}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="qb-field">
            <label className="qb-field__label">Topic</label>
            <select
              value={feedbackTopic}
              onChange={(e) => setFeedbackTopic(e.target.value)}
              className="qb-field__input qb-field__input--plain"
            >
              <option value="App Experience">App Experience</option>
              <option value="Food Quality & Hygiene">Food Quality &amp; Hygiene</option>
              <option value="Delivery Speed">Delivery Speed</option>
              <option value="Suggest a Street Stall">Suggest a Street Stall</option>
            </select>
          </div>

          <div className="qb-field">
            <label className="qb-field__label">Tell us more</label>
            <textarea
              rows={4}
              required
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              className="vendor-detail__textarea"
              placeholder="Write your feedback or suggestion here..."
            />
          </div>

          <Button variant="primary" type="submit" fullWidth loading={sendingFeedback}>
            Submit Feedback
          </Button>
        </form>
      </Modal>

      {/* SweetAlert-style Profile Updated Popup */}
      {profileAlert && (
        <div
          className="qb-swal-overlay"
          onClick={() => setProfileAlert(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="qb-swal-card" onClick={(e) => e.stopPropagation()}>
            <div className="qb-swal-icon">
              <Check size={32} strokeWidth={3} />
            </div>
            <h3 className="qb-swal-title">{profileAlert.title}</h3>
            <p className="qb-swal-text">{profileAlert.message}</p>
            <button
              type="button"
              className="qb-swal-btn"
              data-close-overlay="true"
              onClick={() => setProfileAlert(null)}
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* Real Notifications Modal (MongoDB /api/notifications) */}
      <Modal
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        title={`Notifications${unreadCount > 0 ? ` (${unreadCount})` : ''}`}
      >
        <div className="zprof-modal-form">
          {notifications.length > 0 && unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              style={{
                alignSelf: 'flex-end',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 10px',
                borderRadius: '8px',
                border: '1px solid #EAE6DC',
                background: '#FAF8F3',
                color: '#123524',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <CheckCheck size={14} /> Mark all read
            </button>
          )}

          {notifications.length === 0 ? (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '10px',
                padding: '28px 12px',
                textAlign: 'center',
                color: '#5C625E'
              }}
            >
              <span
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '50%',
                  background: '#F4F1EA',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#123524'
                }}
              >
                <Bell size={22} />
              </span>
              <strong style={{ color: '#1C1C1C', fontSize: '15px' }}>No notifications yet</strong>
              <small style={{ fontSize: '12px', lineHeight: 1.5 }}>
                Order confirmations, live preparation updates, and refunds will appear here automatically.
              </small>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '380px', overflowY: 'auto' }}>
              {notifications.map((n) => (
                <button
                  key={n._id}
                  type="button"
                  onClick={() => handleMarkNotificationRead(n)}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '12px',
                    width: '100%',
                    padding: '12px',
                    borderRadius: '12px',
                    border: `1px solid ${n.isRead ? '#ECE7DC' : '#F3C892'}`,
                    background: n.isRead ? '#FFFFFF' : '#FFF9F0',
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  <span
                    style={{
                      width: '34px',
                      height: '34px',
                      borderRadius: '10px',
                      background: n.isRead ? '#F4F1EA' : '#FF8A00',
                      color: n.isRead ? '#123524' : '#FFFFFF',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    {n.type === 'order' ? <ShoppingBag size={16} /> : <Bell size={16} />}
                  </span>
                  <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <strong style={{ fontSize: '13px', color: '#1C1C1C', fontWeight: 600 }}>
                        {n.title}
                      </strong>
                      {!n.isRead && (
                        <span
                          style={{
                            width: '7px',
                            height: '7px',
                            borderRadius: '50%',
                            background: '#FF8A00',
                            flexShrink: 0
                          }}
                        />
                      )}
                    </div>
                    <span style={{ fontSize: '12px', color: '#5C625E', lineHeight: 1.4 }}>
                      {n.message}
                    </span>
                    <small style={{ fontSize: '11px', color: '#8E9690' }}>
                      {new Date(n.createdAt).toLocaleString()}
                    </small>
                  </div>
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setIsNotificationsOpen(false);
              setIsSettingsOpen(true);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              padding: '10px',
              borderRadius: '10px',
              border: '1px solid #EAE6DC',
              background: '#FAF8F3',
              color: '#123524',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <Settings size={14} /> Alert &amp; App Settings
          </button>
        </div>
      </Modal>

      {/* Settings Modal */}
      <Modal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        title="Settings"
      >
        <div className="zprof-modal-form">
          <button type="button" className="zprof-setting-row" onClick={toggleAlerts}>
            <div>
              <strong>Push &amp; Order Alerts</strong>
              <small>Live status updates for your orders</small>
            </div>
            <span className={`zprof-switch ${orderAlerts ? 'zprof-switch--on' : ''}`}>
              <span className="zprof-switch__thumb" />
            </span>
          </button>

          <div className="zprof-setting-row zprof-setting-row--static">
            <div>
              <strong>App Region &amp; Currency</strong>
              <small>India (INR ₹)</small>
            </div>
            <span className="zprof-row-badge">IN</span>
          </div>

          <Button variant="outline" fullWidth onClick={handleClearAppHistory}>
            Clear Search &amp; Viewed History
          </Button>
        </div>
      </Modal>

      {/* About Modal */}
      <Modal
        isOpen={isAboutOpen}
        onClose={() => setIsAboutOpen(false)}
        title="About TheQuickBites"
      >
        <div className="zprof-modal-form">
          <p className="zprof-modal-muted">
            <strong>TheQuickBites</strong> connects you directly with verified local street-food
            vendors, thelas, and chaat stalls — fresh, hygienic, and delivered fast.
          </p>
          <div className="zprof-support-card">
            <strong>Platform Policies</strong>
            <span>• Terms of Service &amp; Fair Vendor Pricing</span>
            <span>• Privacy Policy (Encrypted User Data)</span>
            <span>• Hygiene &amp; Freshness Standards</span>
            <span>• App Version: 1.0.0</span>
          </div>
          <div className="zprof-about-safety">
            <ShieldAlert size={15} />
            <span>100% Verified Local Street Vendors</span>
          </div>
        </div>
      </Modal>

      <BottomNav />
    </div>
  );
};

export default CustomerProfilePage;
