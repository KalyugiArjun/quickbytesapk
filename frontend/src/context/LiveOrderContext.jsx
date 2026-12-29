import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback
} from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  BellRing,
  CheckCircle2,
  XCircle,
  Volume2,
  MapPin,
  Store,
  ChefHat,
  Clock,
  ChevronRight,
  X
} from 'lucide-react';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import api from '../services/api';
import {
  startVendorRing,
  stopVendorRing,
  playCustomerChime,
  unlockAudio,
  isAudioReady
} from '../utils/soundAlerts';

const LiveOrderContext = createContext(null);

const getStreamUrl = (token) => {
  const base = (api.defaults.baseURL || '/api').replace(/\/+$/, '');
  return `${base}/orders/stream?token=${encodeURIComponent(token)}`;
};

const emitOrderSync = (detail) => {
  window.dispatchEvent(new CustomEvent('tqb:order-update', { detail }));
};

const CUSTOMER_STATUS_META = {
  confirmed: {
    title: 'Order Accepted!',
    desc: 'Stall vendor accepted your order.',
    tone: 'green'
  },
  preparing: {
    title: 'Accepted & Preparing!',
    desc: 'Stall is cooking your hot food fresh right now.',
    tone: 'orange'
  },
  ready: {
    title: 'Order Ready!',
    desc: 'Your fresh food is packed and ready!',
    tone: 'green'
  },
  out_for_delivery: {
    title: 'Out for Delivery!',
    desc: 'Delivery partner is on the way with your order.',
    tone: 'green'
  },
  delivered: {
    title: 'Order Delivered!',
    desc: 'Enjoy your meal! Khaao Pio Moj Karo.',
    tone: 'green'
  },
  cancelled: {
    title: 'Order Rejected / Cancelled',
    desc: 'Vendor could not accept this order. Any wallet payment is refunded.',
    tone: 'red'
  }
};

export const LiveOrderProvider = ({ children }) => {
  const { user, role, token, isAuthenticated, setUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  // Vendor incoming placed orders queue
  const [incomingOrders, setIncomingOrders] = useState([]);
  const [actingOrderId, setActingOrderId] = useState(null);
  const [soundReady, setSoundReady] = useState(() => isAudioReady());

  // Customer live popup status toast card
  const [customerAlert, setCustomerAlert] = useState(null);
  const customerAlertTimer = useRef(null);
  const seenCustomerStatuses = useRef(new Map());
  const eventSourceRef = useRef(null);

  const notifiedOrderIds = useRef(new Set());

  const fireSystemNotification = useCallback((title, body, targetPath) => {
    try {
      if (typeof window === 'undefined' || !('Notification' in window)) return;
      if (Notification.permission === 'granted') {
        const n = new Notification(title, {
          body,
          icon: '/thequickbites-logo.png',
          requireInteraction: role === 'vendor'
        });
        n.onclick = () => {
          try {
            window.focus();
            if (targetPath) navigate(targetPath);
          } catch {
            // ignore
          }
          n.close();
        };
      }
    } catch {
      // Ignore Notification API errors on restricted webviews
    }
  }, [role, navigate]);

  // Ask gently for system notification permission once on vendor/customer session
  useEffect(() => {
    if (!isAuthenticated || typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission === 'default') {
      const requestOnce = () => {
        Notification.requestPermission().catch(() => {});
        window.removeEventListener('click', requestOnce);
      };
      window.addEventListener('click', requestOnce, { once: true });
      return () => window.removeEventListener('click', requestOnce);
    }
    return undefined;
  }, [isAuthenticated]);

  const queueVendorOrder = useCallback((order) => {
    if (!order || order.orderStatus !== 'placed') return;
    setIncomingOrders((prev) => {
      if (prev.some((o) => o._id === order._id)) return prev;
      return [order, ...prev];
    });
    if (!notifiedOrderIds.current.has(order._id)) {
      notifiedOrderIds.current.add(order._id);
      const amt = Math.round(Number(order.totalAmount || 0));
      fireSystemNotification(
        `New Order #${order.orderNumber} (₹${amt})`,
        `${(order.items || []).map((i) => `${i.name} x${i.quantity}`).join(', ')} — Tap to Accept/Reject!`,
        '/vendor/orders'
      );
    }
  }, [fireSystemNotification]);

  const removeVendorOrder = useCallback((orderId) => {
    setIncomingOrders((prev) => prev.filter((o) => o._id !== orderId));
  }, []);

  const triggerCustomerLivePopup = useCallback(
    (order, statusOverride) => {
      if (!order) return;
      const st = statusOverride || order.orderStatus;
      if (st === 'placed') return;

      const prevSeen = seenCustomerStatuses.current.get(order._id);
      if (prevSeen === st) return;
      seenCustomerStatuses.current.set(order._id, st);

      const meta = CUSTOMER_STATUS_META[st];
      if (!meta) return;

      playCustomerChime(st);
      fireSystemNotification(
        `Order #${order.orderNumber}: ${meta.title}`,
        meta.desc,
        `/orders/${order._id}`
      );

      // Refresh customer wallet balance live if order rejected after WALLET payment
      if (st === 'cancelled' && order.paymentMethod === 'WALLET') {
        api
          .get('/auth/me')
          .then((res) => {
            if (res.data?.success && res.data.user && setUser) {
              setUser(res.data.user);
              localStorage.setItem('quickbite_user', JSON.stringify(res.data.user));
            }
          })
          .catch(() => {});
      }

      if (customerAlertTimer.current) clearTimeout(customerAlertTimer.current);
      setCustomerAlert({
        orderId: order._id,
        orderNumber: order.orderNumber,
        restaurantName: order.restaurantId?.name || 'Local Stall',
        totalAmount: order.totalAmount,
        status: st,
        ...meta
      });
      customerAlertTimer.current = setTimeout(() => {
        setCustomerAlert(null);
      }, 9000);
    },
    [setUser]
  );

  // Sync ringtone loop with incoming Vendor order queue
  useEffect(() => {
    if (role === 'vendor' && incomingOrders.length > 0) {
      startVendorRing();
      setSoundReady(isAudioReady());
    } else {
      stopVendorRing();
    }
    return () => {
      if (incomingOrders.length === 0) stopVendorRing();
    };
  }, [role, incomingOrders.length]);

  // Real-time SSE connection + fallback sync for flaky mobile networks
  useEffect(() => {
    if (!isAuthenticated || !token || typeof token !== 'string') {
      setIncomingOrders([]);
      stopVendorRing();
      return;
    }

    const syncInitialOrders = async () => {
      try {
        if (role === 'vendor') {
          const res = await api.get('/orders/vendor/orders?status=placed');
          if (res.data?.success) {
            const placedList = res.data.orders || [];
            setIncomingOrders(placedList);
          }
        } else if (role === 'customer') {
          const res = await api.get('/orders/my-orders');
          if (res.data?.success && Array.isArray(res.data.orders)) {
            res.data.orders.forEach((o) => {
              if (!seenCustomerStatuses.current.has(o._id)) {
                seenCustomerStatuses.current.set(o._id, o.orderStatus);
              }
            });
          }
        }
      } catch {
        // Non-blocking initial sync
      }
    };

    syncInitialOrders();

    // Open live SSE stream
    const es = new EventSource(getStreamUrl(token));
    eventSourceRef.current = es;

    es.addEventListener('order:new', (evt) => {
      try {
        const payload = JSON.parse(evt.data);
        if (role === 'vendor' && payload?.order) {
          queueVendorOrder(payload.order);
        }
        emitOrderSync(payload);
      } catch {
        // Ignore parse error
      }
    });

    es.addEventListener('order:updated', (evt) => {
      try {
        const payload = JSON.parse(evt.data);
        const ord = payload?.order;
        if (ord) {
          if (role === 'vendor') {
            if (ord.orderStatus !== 'placed') {
              removeVendorOrder(ord._id);
            } else {
              queueVendorOrder(ord);
            }
          } else if (role === 'customer') {
            triggerCustomerLivePopup(ord, payload.status || ord.orderStatus);
          }
        }
        emitOrderSync(payload);
      } catch {
        // Ignore parse error
      }
    });

    // Fast fallback sync every 3s in case mobile OS paused background EventSource
    const backupTimer = setInterval(async () => {
      try {
        if (role === 'vendor') {
          const res = await api.get('/orders/vendor/orders?status=placed', { forceRefresh: true });
          if (res.data?.success) {
            const placed = res.data.orders || [];
            setIncomingOrders(placed);
            placed.forEach((p) => {
              if (!notifiedOrderIds.current.has(p._id)) {
                notifiedOrderIds.current.add(p._id);
                fireSystemNotification(
                  `New Order #${p.orderNumber} (₹${Math.round(Number(p.totalAmount || 0))})`,
                  'Tap to Accept or Reject this order!',
                  '/vendor/orders'
                );
              }
            });
          }
        } else if (role === 'customer') {
          const res = await api.get('/orders/my-orders', { forceRefresh: true });
          if (res.data?.success && Array.isArray(res.data.orders)) {
            for (const o of res.data.orders.slice(0, 5)) {
              const prev = seenCustomerStatuses.current.get(o._id);
              if (prev && prev !== o.orderStatus) {
                triggerCustomerLivePopup(o, o.orderStatus);
                emitOrderSync({ order: o, status: o.orderStatus });
              } else if (!prev) {
                seenCustomerStatuses.current.set(o._id, o.orderStatus);
              }
            }
          }
        }
      } catch {
        // Ignore transient network errors
      }
    }, 3000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncInitialOrders();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearInterval(backupTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
      stopVendorRing();
    };
  }, [
    isAuthenticated,
    token,
    role,
    user?._id,
    queueVendorOrder,
    removeVendorOrder,
    triggerCustomerLivePopup
  ]);

  // Listen when Vendor clicks Accept/Reject elsewhere (e.g. VendorDashboard) to stop ring cleanly
  useEffect(() => {
    const onOrderSync = (e) => {
      const ord = e.detail?.order;
      if (role === 'vendor' && ord && ord.orderStatus !== 'placed') {
        removeVendorOrder(ord._id);
      }
    };
    window.addEventListener('tqb:order-update', onOrderSync);
    return () => window.removeEventListener('tqb:order-update', onOrderSync);
  }, [role, removeVendorOrder]);

  // Action 1: REJECT (first button)
  const handleRejectOrder = async (order) => {
    if (!order || actingOrderId) return;
    setActingOrderId(order._id);
    stopVendorRing();

    try {
      const res = await api.patch(`/orders/${order._id}/status`, {
        status: 'cancelled',
        comment: 'Order rejected by stall vendor'
      });
      if (res.data?.success) {
        removeVendorOrder(order._id);
        emitOrderSync({ order: res.data.order, status: 'cancelled' });
        showToast(`Order #${order.orderNumber} rejected`, 'info');
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not reject order', 'error');
    } finally {
      setActingOrderId(null);
    }
  };

  // Action 2: ACCEPT -> cleanly marks Accepted ('confirmed') so vendor manages Preparing -> Ready -> Delivered accurately
  const handleAcceptAndPrepare = async (order) => {
    if (!order || actingOrderId) return;
    setActingOrderId(order._id);
    stopVendorRing();

    try {
      const resConf = await api.patch(`/orders/${order._id}/status`, {
        status: 'confirmed',
        comment: 'Order accepted by stall vendor!'
      });

      const latestOrder = resConf.data?.order || { ...order, orderStatus: 'confirmed' };
      removeVendorOrder(order._id);
      emitOrderSync({ order: latestOrder, status: 'confirmed' });
      showToast(`Order #${order.orderNumber} Accepted!`, 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not accept order', 'error');
    } finally {
      setActingOrderId(null);
    }
  };

  const handleBoostSound = async () => {
    const ok = await unlockAudio();
    setSoundReady(ok);
    if (role === 'vendor' && incomingOrders.length > 0) {
      startVendorRing();
    }
  };

  const activeVendorAlert = role === 'vendor' ? incomingOrders[0] : null;
  const formatCur = (val) => `₹${Math.round(Number(val || 0))}`;

  return (
    <LiveOrderContext.Provider
      value={{
        incomingOrders,
        handleAcceptAndPrepare,
        handleRejectOrder,
        removeVendorOrder
      }}
    >
      {children}

      {/* VENDOR INCOMING ORDER RAPIDO/ZOMATO ALERT POPUP (ONLY REJECT & ACCEPT) */}
      {activeVendorAlert &&
        createPortal(
          <div className="zalert-overlay" onClick={handleBoostSound}>
            <div className="zalert-card" onClick={(e) => e.stopPropagation()}>
              <div className="zalert-top">
                <div className="zalert-ring-pill">
                  <span className="zalert-live-dot" />
                  <span>Incoming Order</span>
                </div>
                {incomingOrders.length > 1 && (
                  <span className="zalert-queue-badge">+{incomingOrders.length - 1} waiting</span>
                )}
              </div>

              <div className="zalert-amount-row">
                <div>
                  <small>Order #{activeVendorAlert.orderNumber}</small>
                  <strong className="zalert-amount">
                    {formatCur(activeVendorAlert.totalAmount)}
                  </strong>
                </div>
                <span className="zalert-pay-pill">
                  {activeVendorAlert.paymentMethod === 'WALLET'
                    ? 'PAID (WALLET)'
                    : activeVendorAlert.paymentMethod}
                </span>
              </div>

              {!soundReady && (
                <button
                  type="button"
                  className="zalert-unmute-chip"
                  onClick={handleBoostSound}
                >
                  <Volume2 size={14} /> Tap here to play loud ring sound
                </button>
              )}

              <div className="zalert-items-box">
                {(activeVendorAlert.items || []).map((item, idx) => (
                  <div key={idx} className="zalert-item-line">
                    <span>
                      {item.name} <strong>× {item.quantity}</strong>
                    </span>
                    <strong>{formatCur(item.price * item.quantity)}</strong>
                  </div>
                ))}
              </div>

              <div className="zalert-customer-box">
                <div className="zalert-cust-line">
                  <Store size={13} color="#123524" />
                  <span>
                    <strong>{activeVendorAlert.customerId?.name || 'Customer'}</strong> •{' '}
                    {activeVendorAlert.deliveryAddress?.phone ||
                      activeVendorAlert.customerId?.phone ||
                      ''}
                  </span>
                </div>
                <div className="zalert-cust-line">
                  <MapPin size={13} color="#FF8A00" />
                  <span>
                    {[
                      activeVendorAlert.deliveryAddress?.street,
                      activeVendorAlert.deliveryAddress?.city
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </span>
                </div>
              </div>

              {/* ONLY TWO OPTIONS: 1st Reject, 2nd Accept */}
              <div className="zalert-actions">
                <button
                  type="button"
                  disabled={actingOrderId === activeVendorAlert._id}
                  onClick={() => handleRejectOrder(activeVendorAlert)}
                  className="zalert-btn zalert-btn--reject"
                >
                  <XCircle size={18} />
                  <span>{actingOrderId === activeVendorAlert._id ? '...' : 'Reject'}</span>
                </button>

                <button
                  type="button"
                  disabled={actingOrderId === activeVendorAlert._id}
                  onClick={() => handleAcceptAndPrepare(activeVendorAlert)}
                  className="zalert-btn zalert-btn--accept"
                >
                  <CheckCircle2 size={18} />
                  <span>{actingOrderId === activeVendorAlert._id ? 'Accepting...' : 'Accept'}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* CUSTOMER LIVE ORDER STATUS POPUP BANNER */}
      {role === 'customer' &&
        customerAlert &&
        createPortal(
          <div className="zcust-live-toast-wrap">
            <div
              className={`zcust-live-toast zcust-live-toast--${customerAlert.tone}`}
              onClick={() => {
                setCustomerAlert(null);
                navigate(`/orders/${customerAlert.orderId}`);
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  setCustomerAlert(null);
                  navigate(`/orders/${customerAlert.orderId}`);
                }
              }}
            >
              <span className="zcust-live-toast__icon">
                {customerAlert.status === 'preparing' ? (
                  <ChefHat size={20} />
                ) : customerAlert.status === 'cancelled' ? (
                  <XCircle size={20} />
                ) : (
                  <Clock size={20} />
                )}
              </span>

              <div className="zcust-live-toast__body">
                <div className="zcust-live-toast__top">
                  <strong>{customerAlert.title}</strong>
                  <span>#{customerAlert.orderNumber}</span>
                </div>
                <p>{customerAlert.desc}</p>
              </div>

              <ChevronRight size={16} className="zcust-live-toast__arrow" />

              <button
                type="button"
                className="zcust-live-toast__close"
                onClick={(e) => {
                  e.stopPropagation();
                  setCustomerAlert(null);
                }}
                aria-label="Close live update"
              >
                <X size={14} />
              </button>
            </div>
          </div>,
          document.body
        )}
    </LiveOrderContext.Provider>
  );
};

export const useLiveOrders = () => useContext(LiveOrderContext);
