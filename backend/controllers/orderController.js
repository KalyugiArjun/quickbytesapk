import Order from '../models/Order.js';
import Restaurant from '../models/Restaurant.js';
import Review from '../models/Review.js';
import MenuItem from '../models/MenuItem.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import Coupon from '../models/Coupon.js';
import OrderStatusHistory from '../models/OrderStatusHistory.js';
import { sendEmail } from '../utils/emailService.js';
import { sendWhatsAppMessage } from '../utils/whatsappService.js';
import {
  generateDeliveryOtp,
  verifyDeliveryOtpHash,
  decryptOtpForCustomer,
  DELIVERY_OTP_MAX_ATTEMPTS,
  checkRateLimit
} from '../utils/deliveryOtp.js';
import jwt from 'jsonwebtoken';
import { registerSseClient, pushOrderEventToUser } from '../utils/realtimeHub.js';
import { runInTransaction } from '../utils/dbTransaction.js';
import {
  isOnlinePaymentsEnabled,
  isDirectToVendorPayment,
  recordDeliveredOrderLedger
} from '../utils/ledgerService.js';

// Allowed order status state machine transitions
export const ALLOWED_STATUS_TRANSITIONS = {
  placed: ['confirmed', 'rejected', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  rejected: [],
  preparing: ['ready', 'out_for_delivery', 'cancelled'],
  ready: ['out_for_delivery', 'delivered'],
  out_for_delivery: ['delivered'],
  delivered: [],
  cancelled: []
};

async function recordAudit(orderId, previousStatus, newStatus, user, comment = '') {
  try {
    await OrderStatusHistory.create({
      orderId,
      previousStatus,
      newStatus,
      updatedBy: user._id || user.id,
      updatedByRole: user.role || 'system',
      comment
    });
  } catch (err) {
    console.error('OrderStatusHistory error:', err.message);
  }
}

async function ensureDeliveryOtp(order) {
  if (order.deliveryOtpHash && order.deliveryOtpExpiry && new Date(order.deliveryOtpExpiry) > new Date()) {
    return null;
  }
  const generated = generateDeliveryOtp();
  order.deliveryOtpHash = generated.hash;
  order.deliveryOtpEnc = generated.encrypted;
  order.deliveryOtpExpiry = generated.expiry;
  order.deliveryOtpAttempts = 0;
  order.deliveryOtpVerified = false;
  return generated.code;
}

// Generate unique order number (e.g., QB-49281)
const generateOrderNumber = () => {
  return `QB-${Math.floor(10000 + Math.random() * 90000)}`;
};

// @desc    Create new order
// @route   POST /api/orders
// @access  Private (Customer)
export const createOrder = async (req, res, next) => {
  try {
    // Intentionally ignore any client-supplied price, subtotal, deliveryFee, tax, discount, or totalAmount
    const {
      restaurantId,
      items,
      appliedCoupon,
      deliveryType,
      deliveryAddress,
      paymentMethod,
      orderNotes,
      idempotencyKey
    } = req.body;

    const rawIdempotencyKey = idempotencyKey || req.headers?.['idempotency-key'];
    const cleanIdempotencyKey =
      typeof rawIdempotencyKey === 'string' && rawIdempotencyKey.trim()
        ? rawIdempotencyKey.trim().slice(0, 128)
        : undefined;

    if (cleanIdempotencyKey) {
      const existingOrder = await Order.findOne({
        customerId: req.user.id,
        idempotencyKey: cleanIdempotencyKey
      });
      if (existingOrder) {
        return res.status(200).json({
          success: true,
          idempotent: true,
          message: 'Order already placed.',
          order: existingOrder
        });
      }
    }

    if (!restaurantId) {
      return res.status(400).json({ success: false, message: 'Restaurant ID is required' });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Your cart is empty' });
    }

    const allowedPaymentMethods = isOnlinePaymentsEnabled()
      ? ['COD', 'CARD', 'UPI', 'WALLET']
      : ['COD', 'UPI'];
    if (typeof paymentMethod === 'string' && paymentMethod.trim() && !allowedPaymentMethods.includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: 'Only Cash on Delivery (COD) and Pay to Vendor by UPI on Delivery are available right now.'
      });
    }
    const safePaymentMethod = allowedPaymentMethods.includes(paymentMethod) ? paymentMethod : 'COD';
    const paymentCollection =
      safePaymentMethod === 'COD' || safePaymentMethod === 'UPI' ? 'vendor_direct' : 'platform';

    const restaurant = await Restaurant.findById(restaurantId);
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found' });
    }
    if (!restaurant.isApproved || !restaurant.isOpen || restaurant.isAcceptingOrders === false) {
      return res.status(400).json({
        success: false,
        message: `"${restaurant.name}" is currently closed or paused and not accepting orders`
      });
    }

    // Recompute every line item price & subtotal strictly from MongoDB
    const verifiedItems = [];
    let serverSubtotal = 0;

    for (const reqItem of items) {
      if (!reqItem || !reqItem.menuItemId) {
        return res.status(400).json({ success: false, message: 'Each cart item must include a valid menuItemId' });
      }

      const quantity = Number(reqItem.quantity);
      if (!Number.isInteger(quantity) || quantity < 1) {
        return res.status(400).json({ success: false, message: 'Item quantity must be a positive integer' });
      }

      const menuItem = await MenuItem.findOne({
        _id: reqItem.menuItemId,
        restaurantId: restaurant._id
      });

      if (!menuItem) {
        return res.status(400).json({
          success: false,
          message: 'One or more items do not exist or belong to a different restaurant'
        });
      }

      if (!menuItem.isAvailable) {
        return res.status(400).json({
          success: false,
          message: `"${menuItem.name}" is currently unavailable`
        });
      }

      const baseUnitPrice =
        menuItem.discountPrice !== null &&
        menuItem.discountPrice !== undefined &&
        menuItem.discountPrice >= 0 &&
        menuItem.discountPrice < menuItem.price
          ? Number(menuItem.discountPrice)
          : Number(menuItem.price);

      // Verify selected add-ons strictly against DB prices
      const verifiedAddOns = [];
      let addOnsTotal = 0;
      if (Array.isArray(reqItem.selectedAddOns)) {
        for (const reqAddOn of reqItem.selectedAddOns) {
          const dbAddOn = (menuItem.addOns || []).find((a) => a.name === reqAddOn?.name);
          if (!dbAddOn) {
            return res.status(400).json({
              success: false,
              message: `Invalid add-on "${reqAddOn?.name || ''}" for "${menuItem.name}"`
            });
          }
          verifiedAddOns.push({ name: dbAddOn.name, price: Number(dbAddOn.price) });
          addOnsTotal += Number(dbAddOn.price);
        }
      }

      const unitPrice = Number((baseUnitPrice + addOnsTotal).toFixed(2));
      serverSubtotal += unitPrice * quantity;

      verifiedItems.push({
        menuItemId: menuItem._id,
        name: menuItem.name,
        price: unitPrice,
        quantity,
        image: menuItem.image,
        isVeg: menuItem.isVeg,
        selectedAddOns: verifiedAddOns,
        specialInstructions: typeof reqItem.specialInstructions === 'string' ? reqItem.specialInstructions : ''
      });
    }

    serverSubtotal = Number(serverSubtotal.toFixed(2));

    // ZERO HIDDEN CHARGES POLICY: no delivery, packaging, platform, or surprise tax fees
    const serverDeliveryFee = 0;
    const serverTax = 0;

    // Validate coupon & calculate discount strictly from DB
    let serverDiscount = 0;
    let verifiedCoupon = null;
    const rawCouponCode = appliedCoupon?.code || req.body.couponCode;

    if (rawCouponCode) {
      const normalizedCode = String(rawCouponCode).toUpperCase().trim();
      const coupon = await Coupon.findOne({ code: normalizedCode, isActive: true });

      if (!coupon) {
        return res.status(400).json({ success: false, message: 'Invalid or inactive coupon code' });
      }
      if (new Date() > new Date(coupon.validUntil)) {
        return res.status(400).json({ success: false, message: 'This coupon has expired' });
      }
      if (coupon.usedCount >= coupon.usageLimit) {
        return res.status(400).json({ success: false, message: 'Coupon usage limit reached' });
      }
      if (serverSubtotal < coupon.minOrderValue) {
        return res.status(400).json({
          success: false,
          message: `Minimum order value of ₹${coupon.minOrderValue} required for coupon ${coupon.code}`
        });
      }

      if (coupon.discountType === 'percentage') {
        serverDiscount = (serverSubtotal * coupon.discountValue) / 100;
        if (coupon.maxDiscount && serverDiscount > coupon.maxDiscount) {
          serverDiscount = coupon.maxDiscount;
        }
      } else {
        serverDiscount = coupon.discountValue;
      }

      serverDiscount = Number(Math.min(serverDiscount, serverSubtotal).toFixed(2));
      verifiedCoupon = { code: coupon.code, discount: serverDiscount };
    }

    const serverTotalAmount = Number(
      Math.max(0, serverSubtotal + serverDeliveryFee + serverTax - serverDiscount).toFixed(2)
    );

    const orderNumber = generateOrderNumber();
    const estDelivery = new Date(Date.now() + (restaurant.deliveryTimeMinutes || 30) * 60 * 1000);

    // Online / UPI / COD remain 'pending' until payment is actually verified.
    // Only WALLET is marked 'paid' because server verified & deducted balance atomically inside transaction.
    const paymentStatus = safePaymentMethod === 'WALLET' ? 'paid' : 'pending';

    let order;
    try {
      order = await runInTransaction(async (session) => {
        const sessionOpts = session ? { session } : {};

        if (safePaymentMethod === 'WALLET') {
          const updatedCustomer = await User.findOneAndUpdate(
            { _id: req.user.id, walletBalance: { $gte: serverTotalAmount } },
            {
              $inc: { walletBalance: -serverTotalAmount },
              $push: {
                walletTransactions: {
                  $each: [
                    {
                      type: 'debit',
                      amount: serverTotalAmount,
                      note: `Order at ${restaurant.name}`,
                      createdAt: new Date()
                    }
                  ],
                  $position: 0,
                  $slice: 30
                }
              }
            },
            { new: true, ...sessionOpts }
          );
          if (!updatedCustomer) {
            const customer = await User.findById(req.user.id);
            const walletErr = new Error(
              `Insufficient QuickBite wallet balance (₹${(customer?.walletBalance || 0).toFixed(2)}). Please choose another payment method or top up.`
            );
            walletErr.statusCode = 400;
            throw walletErr;
          }
        }

        if (verifiedCoupon) {
          await Coupon.findOneAndUpdate(
            { code: verifiedCoupon.code },
            { $inc: { usedCount: 1 } },
            sessionOpts
          );
        }

        const safeDeliveryAddress = {
          street: String(deliveryAddress?.street || '').trim(),
          city: String(deliveryAddress?.city || '').trim(),
          ...(deliveryAddress?.state ? { state: String(deliveryAddress.state).trim() } : {}),
          zipCode: String(deliveryAddress?.zipCode || '').trim(),
          phone: String(deliveryAddress?.phone || '').trim(),
          latitude:
            deliveryAddress?.latitude != null &&
            Number.isFinite(Number(deliveryAddress.latitude)) &&
            Math.abs(Number(deliveryAddress.latitude)) <= 90
              ? Number(deliveryAddress.latitude)
              : null,
          longitude:
            deliveryAddress?.longitude != null &&
            Number.isFinite(Number(deliveryAddress.longitude)) &&
            Math.abs(Number(deliveryAddress.longitude)) <= 180
              ? Number(deliveryAddress.longitude)
              : null
        };

        const [createdOrder] = await Order.create(
          [
            {
              orderNumber,
              customerId: req.user.id,
              restaurantId: restaurant._id,
              idempotencyKey: cleanIdempotencyKey,
              items: verifiedItems,
              subtotal: serverSubtotal,
              deliveryFee: serverDeliveryFee,
              tax: serverTax,
              discount: serverDiscount,
              totalAmount: serverTotalAmount,
              appliedCoupon: verifiedCoupon || undefined,
              deliveryType: deliveryType === 'pickup' ? 'pickup' : 'delivery',
              deliveryAddress: safeDeliveryAddress,
              paymentMethod: safePaymentMethod,
              paymentCollection,
              paymentStatus,
              orderStatus: 'placed',
              orderNotes: orderNotes || '',
              estimatedDeliveryTime: estDelivery,
              statusHistory: [
                {
                  status: 'placed',
                  timestamp: new Date(),
                  comment: 'Order received by QuickBite platform'
                }
              ]
            }
          ],
          sessionOpts
        );

        return createdOrder;
      });
    } catch (txErr) {
      if (txErr.statusCode === 400) {
        return res.status(400).json({ success: false, message: txErr.message });
      }
      if (txErr.code === 11000 && cleanIdempotencyKey) {
        const dupOrder = await Order.findOne({
          customerId: req.user.id,
          idempotencyKey: cleanIdempotencyKey
        });
        if (dupOrder) {
          return res.status(200).json({
            success: true,
            idempotent: true,
            message: 'Order already placed.',
            order: dupOrder
          });
        }
      }
      throw txErr;
    }

    // Notify customer (NOT confirmed yet — wait until vendor explicitly accepts!)
    await Notification.create({
      userId: req.user.id,
      title: 'Order Placed — Waiting for Acceptance',
      message: `Your order #${orderNumber} from ${restaurant.name} is placed and waiting for the stall to accept.`,
      type: 'order',
      link: `/orders/${order._id}`
    });

    // Notify restaurant owner
    await Notification.create({
      userId: restaurant.ownerId,
      title: 'New Order Received! 🔔',
      message: `New Order #${orderNumber} for ₹${serverTotalAmount.toFixed(2)} is waiting for confirmation.`,
      type: 'order',
      link: `/vendor/orders`
    });

    // Real-time SSE push to Vendor & Customer
    const hydratedNewOrder = await Order.findById(order._id)
      .populate('customerId', 'name email phone')
      .populate('restaurantId', 'name logo phone address');

    pushOrderEventToUser(restaurant.ownerId, 'order:new', {
      order: hydratedNewOrder || order,
      restaurantName: restaurant.name
    });
    pushOrderEventToUser(req.user.id, 'order:updated', {
      order: hydratedNewOrder || order
    });

    // Build readable item list once for Email & WhatsApp
    const itemsSummaryText = (order.items || [])
      .map((i) => `${i.name} x${i.quantity}`)
      .join(', ');
    const customerPhone = deliveryAddress?.phone || req.user.phone || '';
    const vendorOwner = await User.findById(restaurant.ownerId).select('name email phone').lean();
    const vendorEmail = vendorOwner?.email || restaurant.email || '';
    const vendorPhone = restaurant.phone || vendorOwner?.phone || '';

    // 1. Customer order placed alert (NOT accepted yet — accepted alert fires when vendor accepts)
    sendEmail({
      to: req.user.email,
      subject: `Order Placed: #${orderNumber} (Waiting for Acceptance) - TheQuickBites`,
      text: `Hi ${req.user.name}, your order #${orderNumber} from ${restaurant.name} for Rs.${serverTotalAmount.toFixed(2)} has been placed and is waiting for the stall to accept. Items: ${itemsSummaryText}.`,
      html: `
        <div style="font-family: Arial, sans-serif; background: #FAF8F3; color: #1C1C1C; padding: 24px; border-radius: 12px;">
          <h2 style="color: #123524; margin: 0 0 8px 0;">TheQuickBites - Order Placed</h2>
          <p>Hi ${req.user.name},</p>
          <p>Your order from <strong>${restaurant.name}</strong> has been placed and is <strong>waiting for the stall vendor to accept</strong>. You will get another update as soon as it is accepted!</p>
          <hr style="border: none; border-top: 1px solid #EAE6DC; margin: 16px 0;" />
          <p><strong>Order Number:</strong> #${orderNumber}</p>
          <p><strong>Items:</strong> ${itemsSummaryText}</p>
          <p><strong>Total Amount:</strong> ₹${serverTotalAmount.toFixed(2)} (${safePaymentMethod})</p>
          <p><strong>Address:</strong> ${deliveryAddress.street}, ${deliveryAddress.city}</p>
          <p><strong>Estimated Time:</strong> ~${restaurant.deliveryTimeMinutes || 15} mins</p>
        </div>
      `
    }).catch(console.error);

    if (customerPhone) {
      sendWhatsAppMessage({
        to: customerPhone,
        message: `*TheQuickBites Order Placed* 🕒\n\nOrder: *#${orderNumber}*\nStall: ${restaurant.name}\nItems: ${itemsSummaryText}\nTotal: *₹${serverTotalAmount.toFixed(2)}* (${safePaymentMethod})\nAddress: ${deliveryAddress.street}, ${deliveryAddress.city}\n\nWaiting for stall vendor to accept your order.`
      }).catch(console.error);
    }

    // 2. Vendor new order alert: Email + WhatsApp
    if (vendorEmail) {
      sendEmail({
        to: vendorEmail,
        subject: `NEW ORDER #${orderNumber} (₹${serverTotalAmount.toFixed(0)}) - ${restaurant.name}`,
        text: `New order #${orderNumber} received at ${restaurant.name}! Items: ${itemsSummaryText}. Total: Rs.${serverTotalAmount.toFixed(2)} (${safePaymentMethod}). Customer: ${req.user.name} (${customerPhone}). Open Vendor Studio to Accept.`,
        html: `
          <div style="font-family: Arial, sans-serif; background: #FAF8F3; color: #1C1C1C; padding: 24px; border-radius: 12px;">
            <h2 style="color: #FF8A00; margin: 0 0 8px 0;">New Order Received - #${orderNumber}</h2>
            <p>Hi ${vendorOwner?.name || restaurant.name},</p>
            <p>A new order is waiting for your confirmation in <strong>Vendor Studio</strong>.</p>
            <hr style="border: none; border-top: 1px solid #EAE6DC; margin: 16px 0;" />
            <p><strong>Items:</strong> ${itemsSummaryText}</p>
            <p><strong>Total Amount:</strong> ₹${serverTotalAmount.toFixed(2)} (${safePaymentMethod})</p>
            <p><strong>Customer:</strong> ${req.user.name}${customerPhone ? ` • ${customerPhone}` : ''}</p>
            <p><strong>Address:</strong> ${deliveryAddress.street}, ${deliveryAddress.city}</p>
          </div>
        `
      }).catch(console.error);
    }

    if (vendorPhone) {
      sendWhatsAppMessage({
        to: vendorPhone,
        message: `*NEW ORDER ALERT* 🔔\n\nOrder: *#${orderNumber}*\nStall: ${restaurant.name}\nItems: ${itemsSummaryText}\nTotal: *₹${serverTotalAmount.toFixed(2)}* (${safePaymentMethod})\nCustomer: ${req.user.name}${customerPhone ? ` (${customerPhone})` : ''}\nAddress: ${deliveryAddress.street}\n\nPlease open Vendor Studio and Accept the order!`
      }).catch(console.error);
    }

    res.status(201).json({
      success: true,
      message: 'Order placed successfully! Khaao Pio Moj Karo!',
      order
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get customer order history
// @route   GET /api/orders/my-orders
// @access  Private (Customer)
export const getCustomerOrders = async (req, res, next) => {
  try {
    const rawOrders = await Order.find({ customerId: req.user.id })
      .populate('restaurantId', 'name logo bannerImage phone address')
      .sort({ createdAt: -1 })
      .lean();

    const orderIds = rawOrders.map((o) => o._id);
    const reviews = orderIds.length
      ? await Review.find({ customerId: req.user.id, orderId: { $in: orderIds } })
          .select('orderId rating comment')
          .lean()
      : [];
    const reviewByOrder = new Map(reviews.map((r) => [String(r.orderId), r]));

    const orders = rawOrders.map((o) => {
      const rev = reviewByOrder.get(String(o._id));
      return {
        ...o,
        hasReviewed: Boolean(rev),
        reviewRating: rev ? rev.rating : null,
        reviewComment: rev ? rev.comment : ''
      };
    });

    res.status(200).json({
      success: true,
      count: orders.length,
      orders
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get order details by ID
// @route   GET /api/orders/:id
// @access  Private
export const getOrderById = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id)
      .select('+deliveryOtpEnc')
      .populate('restaurantId', 'name logo bannerImage phone address rating latitude longitude upiId')
      .populate('customerId', 'name email phone');

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    // Role & ownership security check:
    // Customer can only view their own order, Vendor can only view orders for their own restaurant, Admin can view all
    const isCustomerOwner =
      req.user.role === 'customer' && order.customerId._id.toString() === req.user.id;
    if (req.user.role === 'customer' && !isCustomerOwner) {
      return res.status(403).json({ success: false, message: 'Not authorized to view this order' });
    }

    if (req.user.role === 'vendor') {
      const vendorRestaurant = await Restaurant.findOne({ ownerId: req.user._id });
      const orderRestaurantId = order.restaurantId?._id
        ? order.restaurantId._id.toString()
        : order.restaurantId?.toString();
      if (!vendorRestaurant || orderRestaurantId !== vendorRestaurant._id.toString()) {
        return res.status(403).json({ success: false, message: 'Not authorized to view this order' });
      }
    }

    const orderJson = order.toObject();
    delete orderJson.deliveryOtpHash;
    delete orderJson.deliveryOtpEnc;
    if (isCustomerOwner) {
      const rev = await Review.findOne({ orderId: order._id, customerId: req.user.id })
        .select('rating comment')
        .lean();
      orderJson.hasReviewed = Boolean(rev);
      orderJson.reviewRating = rev ? rev.rating : null;
      orderJson.reviewComment = rev ? rev.comment : '';
    }
    // Expose vendor's own UPI ID only for direct-to-vendor UPI payment on delivery
    if (order.paymentMethod === 'UPI' && order.restaurantId?.upiId) {
      orderJson.vendorUpiId = order.restaurantId.upiId;
    }
    // Decrypt & expose delivery OTP ONLY to the owning customer
    if (isCustomerOwner && order.deliveryOtpEnc && !order.deliveryOtpVerified) {
      const plainOtp = decryptOtpForCustomer(order.deliveryOtpEnc);
      if (plainOtp) orderJson.deliveryOtp = plainOtp;
    }

    res.status(200).json({
      success: true,
      order: orderJson
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update order status (Vendor or Admin)
// @route   PATCH /api/orders/:id/status
// @access  Private (Vendor, Admin)
export const updateOrderStatus = async (req, res, next) => {
  try {
    const { status, comment, driverInfo, cancellationReason } = req.body;
    const order = await Order.findById(req.params.id).select('+deliveryOtpHash');

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    // Vendor ownership check: vendors can only update orders for their own restaurant
    if (req.user.role === 'vendor') {
      const vendorRestaurant = await Restaurant.findOne({ ownerId: req.user._id });
      if (!vendorRestaurant || order.restaurantId.toString() !== vendorRestaurant._id.toString()) {
        return res.status(403).json({ success: false, message: 'Not authorized to update status for this order' });
      }
    }

    const validStatuses = Object.keys(ALLOWED_STATUS_TRANSITIONS);
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid order status value' });
    }

    const allowedNextStatuses = ALLOWED_STATUS_TRANSITIONS[order.orderStatus] || [];
    if (!allowedNextStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid order status transition from '${order.orderStatus}' to '${status}'`
      });
    }

    // Enforce secure Delivery OTP verification before vendors can mark a delivery order as delivered
    if (
      status === 'delivered' &&
      req.user.role === 'vendor' &&
      order.deliveryType !== 'pickup' &&
      !order.deliveryOtpVerified
    ) {
      return res.status(400).json({
        success: false,
        message: 'Delivery OTP verification is required to complete this delivery.'
      });
    }

    const previousStatus = order.orderStatus;
    order.orderStatus = status;

    // Generate secure 4-digit delivery OTP automatically when ready or out for delivery
    if ((status === 'ready' || status === 'out_for_delivery') && order.deliveryType !== 'pickup') {
      await ensureDeliveryOtp(order);
    }

    // Clear active live GPS coordinates when order terminates
    if (status === 'delivered' || status === 'cancelled' || status === 'rejected') {
      order.vendorLiveLocation = {
        latitude: null,
        longitude: null,
        heading: null,
        speed: null,
        accuracy: null,
        recordedAt: null,
        updatedAt: null
      };
    }

    // Only mark COD orders as paid upon delivery; direct UPI stays pending until vendor explicitly marks payment received
    if (status === 'delivered' && order.paymentMethod === 'COD') {
      order.paymentStatus = 'paid';
      order.paymentReceivedAt = order.paymentReceivedAt || new Date();
      order.paymentReceivedBy = order.paymentReceivedBy || req.user._id || req.user.id;
    }
    if (status === 'cancelled' || status === 'rejected') {
      order.cancellationReason =
        (typeof cancellationReason === 'string' && cancellationReason.trim()) ||
        (typeof comment === 'string' && comment.trim()) ||
        (req.user.role === 'vendor' ? 'Rejected by stall' : 'Cancelled by admin');
    }
    if (driverInfo) {
      order.driverInfo = driverInfo;
    }

    const historyEntry = {
      status,
      timestamp: new Date(),
      comment: comment || order.cancellationReason || `Status updated to ${status.replace('_', ' ')}`
    };

    // Atomic one-time wallet refund on Vendor reject or Admin/Vendor cancel (prevents double refund under concurrency)
    const shouldRefundWallet =
      (status === 'cancelled' || status === 'rejected') &&
      order.paymentMethod === 'WALLET' &&
      order.paymentStatus === 'paid';

    if (shouldRefundWallet) {
      const refundRef = `refund-${order._id}`;
      const refunded = await runInTransaction(async (session) => {
        const opts = session ? { session } : {};
        const lockedOrder = await Order.findOneAndUpdate(
          {
            _id: order._id,
            paymentMethod: 'WALLET',
            paymentStatus: 'paid',
            orderStatus: previousStatus
          },
          {
            $set: {
              orderStatus: status,
              paymentStatus: 'refunded',
              refundedAt: new Date(),
              refundRef,
              cancellationReason: order.cancellationReason,
              vendorLiveLocation: order.vendorLiveLocation
            },
            $push: { statusHistory: historyEntry }
          },
          { new: true, ...opts }
        );
        if (!lockedOrder) return null;

        await User.findOneAndUpdate(
          {
            _id: order.customerId,
            'walletTransactions.refId': { $ne: refundRef }
          },
          {
            $inc: { walletBalance: order.totalAmount },
            $push: {
              walletTransactions: {
                $each: [
                  {
                    type: 'credit',
                    amount: order.totalAmount,
                    note: `Refund for ${status === 'rejected' ? 'rejected' : 'cancelled'} order #${order.orderNumber}`,
                    refId: refundRef,
                    createdAt: new Date()
                  }
                ],
                $position: 0,
                $slice: 30
              }
            }
          },
          opts
        );
        return lockedOrder;
      });

      if (!refunded) {
        return res.status(409).json({
          success: false,
          message: 'Order was already updated or refunded.'
        });
      }
      order.paymentStatus = 'refunded';
      order.refundedAt = refunded.refundedAt;
      order.refundRef = refunded.refundRef;
      order.statusHistory = refunded.statusHistory;
    } else {
      order.statusHistory.push(historyEntry);
      await order.save();
    }

    await recordAudit(
      order._id,
      previousStatus,
      status,
      req.user,
      comment || order.cancellationReason || `Status updated to ${status}`
    );

    // Record immutable financial ledger entry when an order is delivered
    // (COD / direct-UPI recorded as commission_due, NEVER as positive payout balance)
    if (status === 'delivered') {
      const restForLedger = await Restaurant.findById(order.restaurantId).select('commissionRate').lean();
      await recordDeliveredOrderLedger(order, restForLedger);
    }

    // Create customer notification (show "ACCEPTED" clearly when vendor confirms!)
    const statusLabelMap = {
      confirmed: 'ACCEPTED',
      rejected: 'REJECTED',
      preparing: 'PREPARING',
      ready: 'READY FOR PICKUP / DISPATCH',
      out_for_delivery: 'OUT FOR DELIVERY',
      delivered: 'DELIVERED',
      cancelled: 'CANCELLED'
    };
    const readableStatus = statusLabelMap[status] || status.replace(/_/g, ' ').toUpperCase();
    await Notification.create({
      userId: order.customerId,
      title: `Order Update: #${order.orderNumber} is ${readableStatus}`,
      message:
        status === 'confirmed'
          ? `Great news! Stall vendor has accepted your order #${order.orderNumber}.`
          : comment || `Your order status changed to ${readableStatus}.`,
      type: 'order',
      link: `/orders/${order._id}`
    });

    // Real-time SSE push to Customer & Vendor
    const populatedUpdatedOrder = await Order.findById(order._id)
      .populate('customerId', 'name email phone')
      .populate('restaurantId', 'name logo phone address ownerId');

    const restaurantOwnerId = populatedUpdatedOrder?.restaurantId?.ownerId;
    pushOrderEventToUser(order.customerId, 'order:updated', {
      order: populatedUpdatedOrder || order,
      status,
      comment: comment || ''
    });
    if (restaurantOwnerId) {
      pushOrderEventToUser(restaurantOwnerId, 'order:updated', {
        order: populatedUpdatedOrder || order,
        status
      });
    }

    // Notify Customer via Email + WhatsApp on every status change
    const custUser = populatedUpdatedOrder?.customerId;
    const stallName = populatedUpdatedOrder?.restaurantId?.name || 'TheQuickBites Stall';
    const statusLabel = status.replace(/_/g, ' ').toUpperCase();
    const cancelNote = (status === 'cancelled' || status === 'rejected') && order.cancellationReason ? `\nReason: ${order.cancellationReason}` : '';
    const refundNote = order.paymentStatus === 'refunded' ? '\nWallet refund has been credited automatically.' : '';

    if (custUser?.email) {
      sendEmail({
        to: custUser.email,
        subject: `Order #${order.orderNumber} is now ${statusLabel} - TheQuickBites`,
        text: `Hi ${custUser.name || 'Customer'}, your order #${order.orderNumber} from ${stallName} is now ${statusLabel}.${cancelNote}${refundNote}`,
        html: `
          <div style="font-family: Arial, sans-serif; background: #FAF8F3; color: #1C1C1C; padding: 24px; border-radius: 12px;">
            <h2 style="color: #123524; margin: 0 0 8px 0;">Order #${order.orderNumber} — ${statusLabel}</h2>
            <p>Hi ${custUser.name || 'Customer'},</p>
            <p>Your order from <strong>${stallName}</strong> has been updated to <strong>${statusLabel}</strong>.</p>
            ${(status === 'cancelled' || status === 'rejected') && order.cancellationReason ? `<p><strong>Reason:</strong> ${order.cancellationReason}</p>` : ''}
            ${order.paymentStatus === 'refunded' ? `<p style="color: #16A34A;"><strong>Wallet Refund:</strong> ₹${Number(order.totalAmount || 0).toFixed(2)} refunded automatically.</p>` : ''}
          </div>
        `
      }).catch(console.error);
    }

    const custPhone = order.deliveryAddress?.phone || custUser?.phone || '';
    if (custPhone) {
      sendWhatsAppMessage({
        to: custPhone,
        message: `*TheQuickBites Order Update*\n\nOrder: *#${order.orderNumber}*\nStall: ${stallName}\nStatus: *${statusLabel}*${cancelNote}${refundNote}`
      }).catch(console.error);
    }

    const safeUpdatedOrder = order.toObject();
    delete safeUpdatedOrder.deliveryOtpHash;
    delete safeUpdatedOrder.deliveryOtpEnc;

    res.status(200).json({
      success: true,
      message: `Order status updated to ${status}`,
      order: safeUpdatedOrder
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get vendor's incoming and past orders
// @route   GET /api/orders/vendor/orders
// @access  Private (Vendor)
export const getVendorOrders = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findOne({ ownerId: req.user._id });
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant profile not found' });
    }

    const { status } = req.query;
    const filter = { restaurantId: restaurant._id };
    if (status && status !== 'all') {
      filter.orderStatus = status;
    }

    const orders = await Order.find(filter)
      .populate('customerId', 'name email phone')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: orders.length,
      orders
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get all orders across platform (Admin)
// @route   GET /api/orders/admin/all
// @access  Private (Admin)
export const getAllOrdersAdmin = async (req, res, next) => {
  try {
    const { status, search } = req.query;
    const filter = {};
    if (status && status !== 'all') {
      filter.orderStatus = status;
    }
    if (search) {
      filter.orderNumber = { $regex: search, $options: 'i' };
    }

    const orders = await Order.find(filter)
      .populate('customerId', 'name email phone')
      .populate('restaurantId', 'name phone')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: orders.length,
      orders
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Customer cancel order (if still in placed/confirmed stage)
// @route   POST /api/orders/:id/cancel
// @access  Private (Customer)
export const cancelOrder = async (req, res, next) => {
  try {
    const { reason } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (order.customerId.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to cancel this order' });
    }

    if (order.orderStatus === 'cancelled') {
      return res.status(400).json({ success: false, message: 'Order is already cancelled' });
    }

    if (order.orderStatus === 'rejected') {
      return res.status(400).json({ success: false, message: 'Order was already rejected by the stall.' });
    }

    if (['preparing', 'ready', 'out_for_delivery', 'delivered'].includes(order.orderStatus)) {
      return res.status(400).json({
        success: false,
        message: 'Cannot cancel order because kitchen is already preparing, it is ready, or it is out for delivery.'
      });
    }

    const previousCancelStatus = order.orderStatus;
    const cancelReasonText = reason || 'Cancelled by customer';
    const cancelHistoryEntry = {
      status: 'cancelled',
      timestamp: new Date(),
      comment: cancelReasonText
    };
    const emptyLiveLoc = {
      latitude: null,
      longitude: null,
      heading: null,
      speed: null,
      accuracy: null,
      recordedAt: null,
      updatedAt: null
    };

    // Atomic conditional transition + one-time wallet refund (prevents double refund under concurrency)
    if (order.paymentMethod === 'WALLET' && order.paymentStatus === 'paid') {
      const refundRef = `refund-${order._id}`;
      const refunded = await runInTransaction(async (session) => {
        const opts = session ? { session } : {};
        const lockedOrder = await Order.findOneAndUpdate(
          {
            _id: order._id,
            paymentMethod: 'WALLET',
            paymentStatus: 'paid',
            orderStatus: { $in: ['placed', 'confirmed'] }
          },
          {
            $set: {
              orderStatus: 'cancelled',
              paymentStatus: 'refunded',
              refundedAt: new Date(),
              refundRef,
              cancellationReason: cancelReasonText,
              vendorLiveLocation: emptyLiveLoc
            },
            $push: { statusHistory: cancelHistoryEntry }
          },
          { new: true, ...opts }
        );
        if (!lockedOrder) return null;

        await User.findOneAndUpdate(
          {
            _id: order.customerId,
            'walletTransactions.refId': { $ne: refundRef }
          },
          {
            $inc: { walletBalance: order.totalAmount },
            $push: {
              walletTransactions: {
                $each: [
                  {
                    type: 'credit',
                    amount: order.totalAmount,
                    note: `Refund for cancelled order #${order.orderNumber}`,
                    refId: refundRef,
                    createdAt: new Date()
                  }
                ],
                $position: 0,
                $slice: 30
              }
            }
          },
          opts
        );
        return lockedOrder;
      });

      if (!refunded) {
        return res.status(400).json({
          success: false,
          message: 'Order is already cancelled or refunded.'
        });
      }
      order.orderStatus = 'cancelled';
      order.paymentStatus = 'refunded';
      order.cancellationReason = cancelReasonText;
      order.refundedAt = refunded.refundedAt;
      order.refundRef = refunded.refundRef;
      order.statusHistory = refunded.statusHistory;
    } else {
      const locked = await Order.findOneAndUpdate(
        {
          _id: order._id,
          orderStatus: { $in: ['placed', 'confirmed'] }
        },
        {
          $set: {
            orderStatus: 'cancelled',
            cancellationReason: cancelReasonText,
            vendorLiveLocation: emptyLiveLoc
          },
          $push: { statusHistory: cancelHistoryEntry }
        },
        { new: true }
      );
      if (!locked) {
        return res.status(400).json({
          success: false,
          message: 'Order can no longer be cancelled.'
        });
      }
      order.orderStatus = 'cancelled';
      order.cancellationReason = cancelReasonText;
      order.statusHistory = locked.statusHistory;
    }

    await recordAudit(order._id, previousCancelStatus, 'cancelled', req.user, order.cancellationReason);

    const populatedCancelled = await Order.findById(order._id)
      .populate('customerId', 'name email phone')
      .populate('restaurantId', 'name logo phone address ownerId');
    const restOwner = populatedCancelled?.restaurantId?.ownerId;
    pushOrderEventToUser(order.customerId, 'order:updated', {
      order: populatedCancelled || order,
      status: 'cancelled'
    });
    if (restOwner) {
      pushOrderEventToUser(restOwner, 'order:updated', {
        order: populatedCancelled || order,
        status: 'cancelled'
      });
    }

    // Notify both Vendor & Customer on cancellation (Email + WhatsApp)
    const cUser = populatedCancelled?.customerId;
    const cRest = populatedCancelled?.restaurantId;
    const cVendor = restOwner ? await User.findById(restOwner).select('email phone name').lean() : null;
    const vEmail = cVendor?.email || '';
    const vPhone = cRest?.phone || cVendor?.phone || '';
    const cReason = order.cancellationReason || 'Cancelled by customer';

    if (vEmail) {
      sendEmail({
        to: vEmail,
        subject: `Order #${order.orderNumber} Cancelled - ${cRest?.name || 'TheQuickBites'}`,
        text: `Order #${order.orderNumber} was cancelled. Reason: ${cReason}.`
      }).catch(console.error);
    }
    if (vPhone) {
      sendWhatsAppMessage({
        to: vPhone,
        message: `*Order Cancelled* ❌\n\nOrder: *#${order.orderNumber}*\nReason: ${cReason}\nPlease do not prepare this order.`
      }).catch(console.error);
    }
    if (cUser?.email) {
      sendEmail({
        to: cUser.email,
        subject: `Order #${order.orderNumber} Cancelled - TheQuickBites`,
        text: `Your order #${order.orderNumber} has been cancelled. Reason: ${cReason}.${order.paymentStatus === 'refunded' ? ' Wallet refund credited.' : ''}`
      }).catch(console.error);
    }
    const cPhone = order.deliveryAddress?.phone || cUser?.phone || '';
    if (cPhone) {
      sendWhatsAppMessage({
        to: cPhone,
        message: `*Order Cancelled*\n\nOrder: *#${order.orderNumber}*\nReason: ${cReason}${order.paymentStatus === 'refunded' ? '\nWallet refund credited automatically.' : ''}`
      }).catch(console.error);
    }

    res.status(200).json({
      success: true,
      message: 'Order cancelled successfully',
      order
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Live SSE stream for incoming vendor orders & live customer updates
// @route   GET /api/orders/stream?token=...
// @access  Private (Customer, Vendor, Admin)
export const streamOrderEvents = async (req, res) => {
  try {
    let token = req.query?.token;
    if (!token && req.headers.authorization?.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token || !process.env.JWT_SECRET) {
      return res.status(401).json({ success: false, message: 'Unauthorized SSE stream' });
    }

    const decoded = jwt.verify(String(token), process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (!user || user.status === 'blocked') {
      return res.status(401).json({ success: false, message: 'Invalid stream user' });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') {
      res.flushHeaders();
    }

    res.write(`event: connected\ndata: ${JSON.stringify({ userId: user._id, role: user.role })}\n\n`);
    registerSseClient(user._id, res);
  } catch {
    res.status(401).json({ success: false, message: 'Stream token expired or invalid' });
  }
};

// @desc    Vendor explicitly accepts a placed order (placed -> confirmed)
// @route   POST /api/orders/:id/accept
// @access  Private (Vendor)
export const acceptOrder = async (req, res, next) => {
  req.body = { ...(req.body || {}), status: 'confirmed', comment: req.body?.comment || 'Vendor accepted your order' };
  return updateOrderStatus(req, res, next);
};

// @desc    Vendor explicitly rejects a placed order (placed -> rejected, with refund if WALLET)
// @route   POST /api/orders/:id/reject
// @access  Private (Vendor)
export const rejectOrder = async (req, res, next) => {
  const reason = (req.body?.reason || req.body?.cancellationReason || 'Rejected by vendor').toString().trim();
  req.body = { ...(req.body || {}), status: 'rejected', cancellationReason: reason, comment: reason };
  return updateOrderStatus(req, res, next);
};

// @desc    Vendor/Admin marks direct-to-vendor COD or UPI payment as received
// @route   PATCH /api/orders/:id/payment-received (alias POST)
// @access  Private (Vendor, Admin)
export const markOrderPaymentReceived = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (req.user.role === 'vendor') {
      const vendorRestaurant = await Restaurant.findOne({ ownerId: req.user._id }).select('_id');
      if (!vendorRestaurant || order.restaurantId.toString() !== vendorRestaurant._id.toString()) {
        return res.status(403).json({ success: false, message: 'Not authorized to update payment for this order' });
      }
    }

    if (order.orderStatus === 'cancelled' || order.orderStatus === 'rejected') {
      return res.status(400).json({
        success: false,
        message: 'Cannot mark payment received for a cancelled or rejected order.'
      });
    }

    if (String(order.paymentMethod || '').toUpperCase() !== 'UPI') {
      return res.status(400).json({
        success: false,
        message: 'Only direct-to-vendor UPI orders can be marked received via this endpoint.'
      });
    }

    if (order.paymentStatus === 'paid') {
      return res.status(200).json({
        success: true,
        alreadyPaid: true,
        message: 'Payment already marked as received.',
        order
      });
    }

    order.paymentStatus = 'paid';
    order.paymentReceivedAt = new Date();
    order.paymentReceivedBy = req.user._id || req.user.id;
    order.statusHistory.push({
      status: order.orderStatus,
      timestamp: new Date(),
      comment: `${order.paymentMethod} payment marked received directly by vendor`
    });
    await order.save();
    await recordAudit(
      order._id,
      order.orderStatus,
      order.orderStatus,
      req.user,
      `${order.paymentMethod} payment marked received by vendor`
    );

    const populated = await Order.findById(order._id)
      .populate('customerId', 'name email phone')
      .populate('restaurantId', 'name logo phone address ownerId upiId');
    pushOrderEventToUser(order.customerId, 'order:updated', {
      order: populated || order,
      paymentStatus: 'paid'
    });
    const restOwnerId = populated?.restaurantId?.ownerId;
    if (restOwnerId) {
      pushOrderEventToUser(restOwnerId, 'order:updated', {
        order: populated || order,
        paymentStatus: 'paid'
      });
    }

    const safeOrder = order.toObject();
    delete safeOrder.deliveryOtpHash;
    delete safeOrder.deliveryOtpEnc;
    return res.status(200).json({
      success: true,
      message: `${order.paymentMethod} payment marked as received!`,
      order: safeOrder
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update active vendor live GPS location while delivering an order
// @route   PATCH /api/orders/:id/location
// @access  Private (Vendor)
export const updateVendorDeliveryLocation = async (req, res, next) => {
  try {
    const rateKey = `loc:${req.user.id}:${req.params.id}`;
    if (!checkRateLimit(rateKey, 30, 60 * 1000)) {
      return res.status(429).json({ success: false, message: 'Too many location updates. Slow down slightly.' });
    }

    const lat = Number(req.body?.latitude);
    const lng = Number(req.body?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({ success: false, message: 'Valid latitude and longitude are required.' });
    }
    if (lat === 0 && lng === 0) {
      return res.status(400).json({ success: false, message: 'Invalid (0, 0) GPS coordinate rejected.' });
    }

    const accuracyRaw = req.body?.accuracy !== undefined && req.body?.accuracy !== null ? Number(req.body.accuracy) : null;
    if (accuracyRaw !== null && (!Number.isFinite(accuracyRaw) || accuracyRaw < 0 || accuracyRaw > 500)) {
      return res.status(400).json({ success: false, message: 'GPS accuracy reading is too low or invalid (>500m).' });
    }

    // Parse optional client recordedAt timestamp to reject outdated / future coordinates
    let recordedAt = new Date();
    if (req.body?.recordedAt) {
      const parsed = new Date(req.body.recordedAt);
      if (Number.isNaN(parsed.getTime())) {
        return res.status(400).json({ success: false, message: 'Invalid recordedAt timestamp.' });
      }
      const nowMs = Date.now();
      if (parsed.getTime() > nowMs + 60 * 1000) {
        return res.status(400).json({ success: false, message: 'Future GPS timestamp rejected.' });
      }
      if (nowMs - parsed.getTime() > 2 * 60 * 1000) {
        return res.status(400).json({ success: false, message: 'Outdated GPS coordinate (>2 min old) rejected.' });
      }
      recordedAt = parsed;
    }

    const vendorRestaurant = await Restaurant.findOne({ ownerId: req.user._id }).select('_id');
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }
    if (!vendorRestaurant || order.restaurantId.toString() !== vendorRestaurant._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to update location for this order' });
    }
    if (order.orderStatus !== 'out_for_delivery') {
      return res.status(400).json({
        success: false,
        message: 'Live GPS tracking is only active when order status is Out for Delivery.'
      });
    }

    // Reject out-of-order coordinates older than the latest stored point
    const prevRecorded = order.vendorLiveLocation?.recordedAt || order.vendorLiveLocation?.updatedAt;
    if (prevRecorded && req.body?.recordedAt && recordedAt.getTime() < new Date(prevRecorded).getTime()) {
      return res.status(200).json({
        success: true,
        ignored: true,
        reason: 'stale_coordinate',
        vendorLiveLocation: order.vendorLiveLocation
      });
    }

    const headingRaw = req.body?.heading !== undefined && req.body?.heading !== null ? Number(req.body.heading) : null;
    const speedRaw = req.body?.speed !== undefined && req.body?.speed !== null ? Number(req.body.speed) : null;
    const liveLocation = {
      latitude: Number(lat.toFixed(6)),
      longitude: Number(lng.toFixed(6)),
      heading: headingRaw !== null && Number.isFinite(headingRaw) && headingRaw >= 0 && headingRaw <= 360 ? headingRaw : null,
      speed: speedRaw !== null && Number.isFinite(speedRaw) && speedRaw >= 0 ? Number(speedRaw.toFixed(2)) : null,
      accuracy: accuracyRaw !== null ? Number(accuracyRaw.toFixed(1)) : null,
      recordedAt,
      updatedAt: new Date()
    };
    order.vendorLiveLocation = liveLocation;
    await order.save();

    pushOrderEventToUser(order.customerId, 'order:location', {
      orderId: order._id,
      orderNumber: order.orderNumber,
      vendorLiveLocation: liveLocation
    });

    return res.status(200).json({ success: true, vendorLiveLocation: liveLocation });
  } catch (err) {
    next(err);
  }
};

// @desc    Get live vendor GPS delivery location for an order
// @route   GET /api/orders/:id/location
// @access  Private (Customer owner, Vendor owner, Admin)
export const getOrderDeliveryLocation = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id)
      .select('customerId restaurantId orderNumber orderStatus vendorLiveLocation deliveryAddress estimatedDeliveryTime')
      .populate('restaurantId', 'name latitude longitude address');
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (req.user.role === 'customer' && order.customerId.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }
    if (req.user.role === 'vendor') {
      const rest = await Restaurant.findOne({ ownerId: req.user._id }).select('_id');
      const ordRestId = order.restaurantId?._id ? order.restaurantId._id.toString() : order.restaurantId?.toString();
      if (!rest || ordRestId !== rest._id.toString()) {
        return res.status(403).json({ success: false, message: 'Not authorized' });
      }
    }

    return res.status(200).json({
      success: true,
      orderId: order._id,
      orderNumber: order.orderNumber,
      orderStatus: order.orderStatus,
      vendorLiveLocation: order.vendorLiveLocation || null,
      destinationLocation:
        order.deliveryAddress?.latitude != null && order.deliveryAddress?.longitude != null
          ? {
              latitude: order.deliveryAddress.latitude,
              longitude: order.deliveryAddress.longitude
            }
          : null,
      restaurantLocation:
        order.restaurantId?.latitude != null && order.restaurantId?.longitude != null
          ? {
              latitude: order.restaurantId.latitude,
              longitude: order.restaurantId.longitude,
              name: order.restaurantId.name
            }
          : null,
      estimatedDeliveryTime: order.estimatedDeliveryTime || null
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Verify 4-digit Delivery OTP & atomically mark order DELIVERED
// @route   POST /api/orders/:id/verify-delivery-otp
// @access  Private (Vendor)
export const verifyDeliveryOtpAndComplete = async (req, res, next) => {
  try {
    const rateKey = `otp:${req.user.id}:${req.params.id}`;
    if (!checkRateLimit(rateKey, 10, 5 * 60 * 1000)) {
      return res.status(429).json({ success: false, message: 'Too many OTP attempts. Please wait 5 minutes.' });
    }

    const inputOtp = String(req.body?.otp || '').trim();
    if (!/^\d{4}$/.test(inputOtp)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid 4-digit delivery OTP.' });
    }

    const vendorRestaurant = await Restaurant.findOne({ ownerId: req.user._id }).select('_id name commissionRate');
    const order = await Order.findById(req.params.id).select('+deliveryOtpHash');
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }
    if (!vendorRestaurant || order.restaurantId.toString() !== vendorRestaurant._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to verify this order' });
    }
    if (order.orderStatus === 'delivered' || order.deliveryOtpVerified) {
      return res.status(400).json({ success: false, message: 'Order is already delivered.' });
    }
    if (order.orderStatus !== 'out_for_delivery' && order.orderStatus !== 'ready') {
      return res.status(400).json({
        success: false,
        message: `Cannot complete delivery from status '${order.orderStatus}'. Start delivery first.`
      });
    }
    if (!order.deliveryOtpHash || !order.deliveryOtpExpiry) {
      return res.status(400).json({ success: false, message: 'Delivery OTP has not been generated yet.' });
    }
    if (new Date() > new Date(order.deliveryOtpExpiry)) {
      return res.status(400).json({ success: false, message: 'Delivery OTP has expired. Contact support.' });
    }
    if ((order.deliveryOtpAttempts || 0) >= DELIVERY_OTP_MAX_ATTEMPTS) {
      return res.status(429).json({
        success: false,
        message: 'Maximum OTP attempts exceeded. Order locked — contact admin support.'
      });
    }

    const valid = verifyDeliveryOtpHash(inputOtp, order.deliveryOtpHash);
    if (!valid) {
      order.deliveryOtpAttempts = (order.deliveryOtpAttempts || 0) + 1;
      await order.save();
      const remaining = Math.max(0, DELIVERY_OTP_MAX_ATTEMPTS - order.deliveryOtpAttempts);
      return res.status(400).json({
        success: false,
        message: remaining > 0
          ? `Incorrect OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
          : 'Maximum OTP attempts exceeded. Contact admin support.'
      });
    }

    const previousStatus = order.orderStatus;
    order.deliveryOtpVerified = true;
    order.deliveryOtpVerifiedAt = new Date();
    order.orderStatus = 'delivered';
    order.vendorLiveLocation = {
      latitude: null,
      longitude: null,
      heading: null,
      speed: null,
      accuracy: null,
      recordedAt: null,
      updatedAt: null
    };
    if (order.paymentMethod === 'COD') {
      order.paymentStatus = 'paid';
      order.paymentReceivedAt = order.paymentReceivedAt || new Date();
      order.paymentReceivedBy = order.paymentReceivedBy || req.user._id || req.user.id;
    }
    order.statusHistory.push({
      status: 'delivered',
      timestamp: new Date(),
      comment: 'Delivered & verified via 4-digit customer OTP'
    });
    await order.save();
    await recordAudit(order._id, previousStatus, 'delivered', req.user, 'Verified via delivery OTP');

    // Record immutable financial ledger entry (idempotent via unique partial index)
    await recordDeliveredOrderLedger(order, vendorRestaurant, 'OTP verified');

    await Notification.create({
      userId: order.customerId,
      title: `Order Delivered! #${order.orderNumber}`,
      message: `Your order from ${vendorRestaurant.name} has been verified and delivered. Enjoy your meal!`,
      type: 'order',
      link: `/orders/${order._id}`
    });

    const populated = await Order.findById(order._id)
      .populate('customerId', 'name email phone')
      .populate('restaurantId', 'name logo phone address ownerId');
    pushOrderEventToUser(order.customerId, 'order:updated', { order: populated || order, status: 'delivered' });
    pushOrderEventToUser(req.user._id, 'order:updated', { order: populated || order, status: 'delivered' });

    const safeCompletedOrder = order.toObject();
    delete safeCompletedOrder.deliveryOtpHash;
    delete safeCompletedOrder.deliveryOtpEnc;

    return res.status(200).json({
      success: true,
      message: 'OTP verified! Order marked as DELIVERED.',
      order: safeCompletedOrder
    });
  } catch (err) {
    next(err);
  }
};
