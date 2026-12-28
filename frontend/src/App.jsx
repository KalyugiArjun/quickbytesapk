import React, { useEffect, useState, useRef } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Navbar from './components/common/Navbar';
import Footer from './components/common/Footer';
import Sidebar from './components/common/Sidebar';
import BottomNav from './components/common/BottomNav';
import CartDrawer from './components/common/CartDrawer';
import AdminLaptopGuard from './components/common/AdminLaptopGuard';
import { useAuth } from './context/AuthContext';
import { useToast } from './context/ToastContext';

// Customer Pages
import HomePage from './pages/customer/HomePage';
import SplashScreen from './pages/customer/SplashScreen';
import OnboardingPage from './pages/customer/OnboardingPage';
import SearchExplorePage from './pages/customer/SearchExplorePage';
import RestaurantListingPage from './pages/customer/RestaurantListingPage';
import RestaurantDetailPage from './pages/customer/RestaurantDetailPage';
import WishlistPage from './pages/customer/WishlistPage';
import CheckoutPage from './pages/customer/CheckoutPage';
import OrderTrackingPage from './pages/customer/OrderTrackingPage';
import CustomerOrdersPage from './pages/customer/CustomerOrdersPage';
import CustomerProfilePage from './pages/customer/CustomerProfilePage';
import TermsPage from './pages/customer/TermsPage';

// Vendor Pages
import VendorDashboard from './pages/vendor/VendorDashboard';
import VendorOrderManagement from './pages/vendor/VendorOrderManagement';
import VendorMenuManagement from './pages/vendor/VendorMenuManagement';
import VendorEarnings from './pages/vendor/VendorEarnings';
import VendorRestaurantSettings from './pages/vendor/VendorRestaurantSettings';
import VendorReviewsPage from './pages/vendor/VendorReviewsPage';
import VendorReportsPage from './pages/vendor/VendorReportsPage';

// Admin Pages
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminUserManagement from './pages/admin/AdminUserManagement';
import AdminRestaurantManagement from './pages/admin/AdminRestaurantManagement';
import AdminVendorApprovals from './pages/admin/AdminVendorApprovals';
import AdminFoodManagement from './pages/admin/AdminFoodManagement';
import AdminCategoryManagement from './pages/admin/AdminCategoryManagement';
import AdminOrderManagement from './pages/admin/AdminOrderManagement';
import AdminPayments from './pages/admin/AdminPayments';
import AdminCouponManagement from './pages/admin/AdminCouponManagement';
import AdminReviewsComplaints from './pages/admin/AdminReviewsComplaints';
import AdminReportsAnalytics from './pages/admin/AdminReportsAnalytics';
import AdminAdminsPermissions from './pages/admin/AdminAdminsPermissions';
import AdminSettings from './pages/admin/AdminSettings';
import AdminLoginPage from './pages/admin/AdminLoginPage';

const ADMIN_LOGIN_PATH = import.meta.env.VITE_ADMIN_LOGIN_PATH || '/qb-admin-portal';

// Auth Pages
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import VendorRegisterPage from './pages/auth/VendorRegisterPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';

// Role Guard Component
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh', color: '#E23744', fontWeight: 600 }}>
        Loading QuickBite session...
      </div>
    );
  }

  if (!isAuthenticated) {
    const targetLogin = location.pathname.startsWith('/admin') ? ADMIN_LOGIN_PATH : '/login';
    return <Navigate to={targetLogin} state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    if (user.role === 'vendor') return <Navigate to="/vendor/dashboard" replace />;
    if (user.role === 'admin') return <Navigate to="/admin/dashboard" replace />;
    return <Navigate to="/" replace />;
  }

  return children;
};

// Redirect Vendor/Admin away from Customer storefront routes so each role stays in its own portal
const CustomerOnlyRoute = ({ children }) => {
  const { user, isAuthenticated, loading } = useAuth();
  if (loading) return null;
  if (isAuthenticated && user?.role === 'vendor') {
    return <Navigate to="/vendor/dashboard" replace />;
  }
  if (isAuthenticated && user?.role === 'admin') {
    return <Navigate to="/admin/dashboard" replace />;
  }
  return children;
};

// Layout with Sidebar for Vendor and Admin
const DashboardLayout = ({ children, requireLaptop = false }) => {
  const layout = (
    <div style={{ display: 'flex', minHeight: 'calc(100vh - 64px)', backgroundColor: '#FAF8F3', overflowX: 'clip' }}>
      <Sidebar />
      <main style={{ flex: 1, minWidth: 0, backgroundColor: '#FAF8F3', overflowX: 'clip', paddingBottom: '88px' }}>
        {children}
      </main>
    </div>
  );
  return requireLaptop ? <AdminLaptopGuard>{layout}</AdminLaptopGuard> : layout;
};

function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const { role } = useAuth();
  const { showToast } = useToast();
  const pathnameRef = useRef(location.pathname);
  const routeHistoryRef = useRef([location.pathname + location.search]);
  const lastBackPressRef = useRef(0);
  pathnameRef.current = location.pathname;

  // Maintain explicit in-app navigation stack so Android Back ALWAYS returns to exact previous page
  useEffect(() => {
    const full = location.pathname + location.search;
    const stack = routeHistoryRef.current;
    if (stack[stack.length - 1] !== full) {
      stack.push(full);
      if (stack.length > 40) stack.shift();
    }
  }, [location.pathname, location.search]);
  const isStaffRole = role === 'vendor' || role === 'admin';
  const isDashboardView = location.pathname.startsWith('/vendor') || location.pathname.startsWith('/admin');
  const isSplashOrOnboarding = location.pathname === '/splash' || location.pathname === '/onboarding';
  const isAuthPage =
    location.pathname === '/login' ||
    location.pathname === '/register' ||
    location.pathname === '/vendor/register' ||
    location.pathname === ADMIN_LOGIN_PATH ||
    location.pathname.startsWith('/reset-password');
  const hideChrome = isSplashOrOnboarding || isAuthPage;
  const [showLaunchSplash, setShowLaunchSplash] = useState(
    () =>
      !isSplashOrOnboarding &&
      location.pathname !== ADMIN_LOGIN_PATH &&
      !sessionStorage.getItem('tqb_splash_seen')
  );

  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [location.pathname, location.search]);

  // Handle Android status bar (TRUE transparent edge-to-edge overlay like Zomato)
  useEffect(() => {
    const statusBar = window.Capacitor?.Plugins?.StatusBar || window.Capacitor?.registerPlugin?.('StatusBar');
    if (!statusBar) return;
    const darkHeroRoute =
      location.pathname === '/login' ||
      location.pathname === '/register' ||
      location.pathname === '/vendor/register' ||
      location.pathname === '/splash' ||
      location.pathname === '/onboarding' ||
      showLaunchSplash;

    statusBar.setOverlaysWebView?.({ overlay: true }).catch?.(() => {});
    statusBar.setBackgroundColor?.({ color: '#00000000' }).catch?.(() => {});
    statusBar.setStyle?.({ style: darkHeroRoute ? 'DARK' : 'LIGHT' }).catch?.(() => {});
  }, [location.pathname, showLaunchSplash]);

  // Handle Android hardware / gesture Back button in Capacitor APK
  useEffect(() => {
    let listenerHandle = null;
    let pollTimer = null;
    let stopped = false;
    const rootPaths = new Set(['/', '/login', '/vendor/dashboard', '/admin/dashboard']);

    const handleBack = (capApp) => {
      // 1. Close any open modal, plate sheet, or cart drawer first
      const openCloseBtn = document.querySelector(
        '[data-close-overlay="true"], .qb-modal__close, .zcart-close'
      );
      if (openCloseBtn) {
        openCloseBtn.click();
        return;
      }

      // 2. Pop explicit in-app route history stack and go straight to previous page
      const stack = routeHistoryRef.current;
      if (stack.length > 1) {
        stack.pop(); // remove current page
        const prevRoute = stack[stack.length - 1];
        navigate(prevRoute, { replace: true });
        return;
      }

      // 3. Fallback: never exit from a non-root page
      const currentPath = pathnameRef.current;
      if (!rootPaths.has(currentPath)) {
        navigate('/', { replace: true });
        return;
      }

      // 4. Double-tap Back within 2s on root screen to exit APK
      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        capApp?.exitApp?.();
      } else {
        lastBackPressRef.current = now;
        showToast('Press back again to exit TheQuickBites', 'info');
      }
    };

    const attachCapacitorBack = () => {
      const cap = window.Capacitor;
      const capApp = cap?.Plugins?.App || cap?.registerPlugin?.('App');
      if (!capApp || typeof capApp.addListener !== 'function') return false;

      Promise.resolve(
        capApp.addListener('backButton', (info) => handleBack(capApp, info))
      ).then((handle) => {
        if (stopped) {
          handle?.remove?.();
        } else {
          listenerHandle = handle;
        }
      });
      return true;
    };

    if (!attachCapacitorBack()) {
      let attempts = 0;
      pollTimer = setInterval(() => {
        attempts += 1;
        if (attachCapacitorBack() || attempts >= 20) {
          clearInterval(pollTimer);
        }
      }, 250);
    }

    return () => {
      stopped = true;
      if (pollTimer) clearInterval(pollTimer);
      if (listenerHandle && typeof listenerHandle.remove === 'function') {
        listenerHandle.remove();
      }
    };
  }, [navigate, showToast]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: '#FFFFFF', color: '#1C1C1C' }}>
      {showLaunchSplash && (
        <SplashScreen
          onComplete={() => {
            setShowLaunchSplash(false);
            if (
              !localStorage.getItem('quickbite_has_onboarded') &&
              location.pathname !== '/onboarding'
            ) {
              navigate('/onboarding', { replace: true });
            }
          }}
        />
      )}
      {!hideChrome && <Navbar />}

      <div style={{ flex: 1 }}>
        <Routes>
          {/* Customer & Public Routes (Vendors/Admins automatically route to their own portal) */}
          <Route path="/" element={<CustomerOnlyRoute><HomePage /></CustomerOnlyRoute>} />
          <Route path="/splash" element={<SplashScreen />} />
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route path="/search" element={<CustomerOnlyRoute><SearchExplorePage /></CustomerOnlyRoute>} />
          <Route path="/restaurants" element={<CustomerOnlyRoute><RestaurantListingPage /></CustomerOnlyRoute>} />
          <Route path="/restaurant/:id" element={<CustomerOnlyRoute><RestaurantDetailPage /></CustomerOnlyRoute>} />
          <Route path="/wishlist" element={<CustomerOnlyRoute><WishlistPage /></CustomerOnlyRoute>} />
          <Route path="/terms" element={<TermsPage />} />
          <Route
            path="/checkout"
            element={
              <ProtectedRoute allowedRoles={['customer']}>
                <CheckoutPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders/:id"
            element={
              <ProtectedRoute allowedRoles={['customer', 'vendor', 'admin']}>
                <OrderTrackingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders"
            element={
              <ProtectedRoute allowedRoles={['customer']}>
                <CustomerOrdersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute allowedRoles={['customer']}>
                <CustomerProfilePage />
              </ProtectedRoute>
            }
          />

          {/* Auth Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path={ADMIN_LOGIN_PATH} element={<AdminLoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/vendor/register" element={<VendorRegisterPage />} />
          <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
          <Route path="/reset-password/:token" element={<ResetPasswordPage />} />

          {/* Vendor Portal Routes */}
          <Route
            path="/vendor/dashboard"
            element={
              <ProtectedRoute allowedRoles={['vendor', 'admin']}>
                <DashboardLayout>
                  <VendorDashboard />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/orders"
            element={
              <ProtectedRoute allowedRoles={['vendor', 'admin']}>
                <DashboardLayout>
                  <VendorOrderManagement />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/menu"
            element={
              <ProtectedRoute allowedRoles={['vendor', 'admin']}>
                <DashboardLayout>
                  <VendorMenuManagement />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/earnings"
            element={
              <ProtectedRoute allowedRoles={['vendor', 'admin']}>
                <DashboardLayout>
                  <VendorEarnings />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/reviews"
            element={
              <ProtectedRoute allowedRoles={['vendor', 'admin']}>
                <DashboardLayout>
                  <VendorReviewsPage />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/settings"
            element={
              <ProtectedRoute allowedRoles={['vendor', 'admin']}>
                <DashboardLayout>
                  <VendorRestaurantSettings />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/reports"
            element={
              <ProtectedRoute allowedRoles={['vendor', 'admin']}>
                <DashboardLayout>
                  <VendorReportsPage />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />

          {/* Admin Portal Routes (Laptop-Only Guarded) */}
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout requireLaptop>
                  <AdminDashboard />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout requireLaptop>
                  <AdminUserManagement />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/restaurants"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout requireLaptop>
                  <AdminRestaurantManagement />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/vendor-approvals"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout requireLaptop>
                  <AdminVendorApprovals />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/food-management"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout requireLaptop>
                  <AdminFoodManagement />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/categories"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout requireLaptop>
                  <AdminCategoryManagement />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/orders"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout requireLaptop>
                  <AdminOrderManagement />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/payments"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout requireLaptop>
                  <AdminPayments />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/coupons"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout requireLaptop>
                  <AdminCouponManagement />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/reviews-complaints"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout requireLaptop>
                  <AdminReviewsComplaints />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/reports"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout requireLaptop>
                  <AdminReportsAnalytics />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/permissions"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout requireLaptop>
                  <AdminAdminsPermissions />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/settings"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout requireLaptop>
                  <AdminSettings />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>

      {/* Cart Slide-Over Drawer (Customer only) */}
      {!isStaffRole && <CartDrawer />}

      {/* Mobile Bottom Navigation (Hidden for Laptop-only Admin) */}
      {!hideChrome && role !== 'admin' && <BottomNav />}

      {/* Footer on public views */}
      {!isDashboardView && !hideChrome && <Footer />}
    </div>
  );
}

export default App;
