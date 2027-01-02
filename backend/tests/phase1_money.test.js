import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

import User from '../models/User.js';
import Restaurant from '../models/Restaurant.js';
import MenuItem from '../models/MenuItem.js';
import Order from '../models/Order.js';
import LedgerEntry from '../models/LedgerEntry.js';
import {
  createOrder,
  getOrderById,
  updateOrderStatus,
  rejectOrder,
  cancelOrder,
  markOrderPaymentReceived,
  verifyDeliveryOtpAndComplete
} from '../controllers/orderController.js';
import {
  sendVendorPayoutOtp,
  requestVendorPayout,
  getAllRestaurantsAdmin
} from '../controllers/restaurantController.js';
import {
  getVendorAnalytics,
  getAdminAnalytics
} from '../controllers/analyticsController.js';
import { reconcileDirectLedgerAdmin } from '../controllers/adminController.js';
import { appendLegacyDirectCorrectionEntries } from '../utils/ledgerService.js';

const callController = async (handler, req) => {
  let statusCode = 200;
  let body = null;
  let nextErr = null;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      body = payload;
      return this;
    }
  };
  await handler(req, res, (err) => {
    if (err) nextErr = err;
  });
  if (nextErr) throw nextErr;
  return { statusCode, body };
};

let mongod;
let fx;

before(async () => {
  process.env.JWT_SECRET = 'phase1_money_test_secret_only';
  delete process.env.ENABLE_ONLINE_PAYMENTS;
  delete process.env.DEFAULT_COMMISSION_RATE;
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await Promise.all([
    LedgerEntry.syncIndexes(),
    Order.syncIndexes()
  ]);
});

after(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

beforeEach(async () => {
  delete process.env.ENABLE_ONLINE_PAYMENTS;
  delete process.env.DEFAULT_COMMISSION_RATE;
  await Promise.all([
    User.deleteMany({}),
    Restaurant.deleteMany({}),
    MenuItem.deleteMany({}),
    Order.deleteMany({}),
    LedgerEntry.deleteMany({})
  ]);

  const customer = await User.create({
    name: 'Test Buyer',
    email: 'buyer@phase1.test',
    password: 'password123',
    role: 'customer',
    walletBalance: 1000
  });
  const vendor1 = await User.create({
    name: 'Vendor One',
    email: 'v1@phase1.test',
    password: 'password123',
    role: 'vendor'
  });
  const vendor2 = await User.create({
    name: 'Vendor Two',
    email: 'v2@phase1.test',
    password: 'password123',
    role: 'vendor'
  });
  const rest1 = await Restaurant.create({
    ownerId: vendor1._id,
    name: 'Chaat Corner',
    isApproved: true,
    verificationStatus: 'verified',
    isOpen: true,
    isAcceptingOrders: true,
    upiId: 'chaat@upi'
  });
  const dish = await MenuItem.create({
    restaurantId: rest1._id,
    name: 'Paneer Roll',
    description: 'Fresh paneer roll',
    price: 500,
    isVeg: true,
    isAvailable: true
  });
  fx = { customer, vendor1, vendor2, rest1, dish };
});

const addr = { street: '12 Main Rd', city: 'Lucknow', zipCode: '226010', phone: '9876543210' };

describe('Phase 1: Launch payment methods (COD & direct-to-vendor UPI only)', () => {
  it('blocks CARD and WALLET in default launch mode', async () => {
    for (const method of ['CARD', 'WALLET']) {
      const res = await callController(createOrder, {
        user: fx.customer,
        body: {
          restaurantId: fx.rest1._id,
          items: [{ menuItemId: fx.dish._id, quantity: 1 }],
          deliveryAddress: addr,
          paymentMethod: method
        }
      });
      assert.equal(res.statusCode, 400, `${method} must be blocked at launch`);
    }
  });

  it('accepts COD and UPI as vendor_direct pending payments', async () => {
    for (const method of ['COD', 'UPI']) {
      const res = await callController(createOrder, {
        user: fx.customer,
        body: {
          restaurantId: fx.rest1._id,
          items: [{ menuItemId: fx.dish._id, quantity: 1 }],
          deliveryAddress: addr,
          paymentMethod: method
        }
      });
      assert.equal(res.statusCode, 201);
      assert.equal(res.body.order.paymentCollection, 'vendor_direct');
      assert.equal(res.body.order.paymentStatus, 'pending');
    }
  });

  it('keeps direct UPI pending until owning vendor explicitly marks received', async () => {
    const order = (
      await callController(createOrder, {
        user: fx.customer,
        body: {
          restaurantId: fx.rest1._id,
          items: [{ menuItemId: fx.dish._id, quantity: 1 }],
          deliveryAddress: addr,
          paymentMethod: 'UPI'
        }
      })
    ).body.order;

    for (const s of ['confirmed', 'preparing', 'out_for_delivery']) {
      await callController(updateOrderStatus, {
        user: fx.vendor1,
        params: { id: order._id },
        body: { status: s }
      });
    }
    const custView = await callController(getOrderById, {
      user: { ...fx.customer.toObject(), id: String(fx.customer._id) },
      params: { id: order._id }
    });
    const deliveredRes = await callController(verifyDeliveryOtpAndComplete, {
      user: fx.vendor1,
      params: { id: order._id },
      body: { otp: custView.body.order.deliveryOtp }
    });
    assert.equal(deliveredRes.statusCode, 200);
    assert.equal(deliveredRes.body.order.orderStatus, 'delivered');
    assert.equal((await Order.findById(order._id)).paymentStatus, 'pending');

    // Wrong vendor forbidden
    const forbidden = await callController(markOrderPaymentReceived, {
      user: fx.vendor2,
      params: { id: order._id }
    });
    assert.equal(forbidden.statusCode, 403);

    // Owning vendor marks paid
    const ok = await callController(markOrderPaymentReceived, {
      user: fx.vendor1,
      params: { id: order._id }
    });
    assert.equal(ok.statusCode, 200);
    assert.equal(ok.body.order.paymentStatus, 'paid');

    // Idempotent repeat call
    const repeat = await callController(markOrderPaymentReceived, {
      user: fx.vendor1,
      params: { id: order._id }
    });
    assert.equal(repeat.statusCode, 200);
    assert.equal(repeat.body.alreadyPaid, true);
  });
});

describe('Phase 1: Commission default 0% + direct-to-vendor ledger accounting', () => {
  it('defaults Restaurant.commissionRate to 0% and records zero commission_due on COD delivery', async () => {
    assert.equal(fx.rest1.commissionRate, 0);

    const order = (
      await callController(createOrder, {
        user: fx.customer,
        body: {
          restaurantId: fx.rest1._id,
          items: [{ menuItemId: fx.dish._id, quantity: 1 }],
          deliveryAddress: addr,
          paymentMethod: 'COD'
        }
      })
    ).body.order;

    for (const s of ['confirmed', 'preparing', 'out_for_delivery']) {
      await callController(updateOrderStatus, {
        user: fx.vendor1,
        params: { id: order._id },
        body: { status: s }
      });
    }
    const custView = await callController(getOrderById, {
      user: { ...fx.customer.toObject(), id: String(fx.customer._id) },
      params: { id: order._id }
    });
    const deliveredRes = await callController(verifyDeliveryOtpAndComplete, {
      user: fx.vendor1,
      params: { id: order._id },
      body: { otp: custView.body.order.deliveryOtp }
    });
    assert.equal(deliveredRes.statusCode, 200);
    assert.equal(deliveredRes.body.order.orderStatus, 'delivered');

    const entries = await LedgerEntry.find({ orderId: order._id }).lean();
    assert.equal(entries.length, 1);
    assert.equal(entries[0].type, 'commission_due');
    assert.equal(entries[0].paymentCollection, 'vendor_direct');
    assert.equal(entries[0].commissionRate, 0);
    assert.equal(entries[0].commissionOwed, 0);
    assert.equal(entries[0].netAmount, 0);

    // Vendor CANNOT withdraw COD revenue from platform
    const payoutRes = await callController(requestVendorPayout, {
      user: fx.vendor1,
      body: { amount: 100, upiId: 'chaat@upi' }
    });
    assert.equal(payoutRes.statusCode, 400);

    const analytics = await callController(getVendorAnalytics, {
      user: fx.vendor1,
      query: {}
    });
    assert.equal(analytics.body.stats.totalRevenue, 500);
    assert.equal(analytics.body.stats.directCollectionRevenue, 500);
    assert.equal(analytics.body.stats.commissionOwed, 0);
    assert.equal(analytics.body.stats.availableBalance, 0);
  });

  it('records 10% commission owed BY vendor (negative netAmount) when rate is 10%', async () => {
    await Restaurant.findByIdAndUpdate(fx.rest1._id, { commissionRate: 10 });

    const order = (
      await callController(createOrder, {
        user: fx.customer,
        body: {
          restaurantId: fx.rest1._id,
          items: [{ menuItemId: fx.dish._id, quantity: 1 }],
          deliveryAddress: addr,
          paymentMethod: 'UPI'
        }
      })
    ).body.order;

    for (const s of ['confirmed', 'preparing', 'out_for_delivery']) {
      await callController(updateOrderStatus, {
        user: fx.vendor1,
        params: { id: order._id },
        body: { status: s }
      });
    }
    const custView = await callController(getOrderById, {
      user: { ...fx.customer.toObject(), id: String(fx.customer._id) },
      params: { id: order._id }
    });
    const deliveredRes = await callController(verifyDeliveryOtpAndComplete, {
      user: fx.vendor1,
      params: { id: order._id },
      body: { otp: custView.body.order.deliveryOtp }
    });
    assert.equal(deliveredRes.statusCode, 200);
    assert.equal(deliveredRes.body.order.orderStatus, 'delivered');

    const entry = await LedgerEntry.findOne({ orderId: order._id }).lean();
    assert.equal(entry.type, 'commission_due');
    assert.equal(entry.commissionRate, 10);
    assert.equal(entry.platformCommission, 50);
    assert.equal(entry.commissionOwed, 50);
    assert.equal(entry.netAmount, -50);

    const analytics = await callController(getVendorAnalytics, {
      user: fx.vendor1,
      query: {}
    });
    assert.equal(analytics.body.stats.commissionOwed, 50);
    assert.equal(analytics.body.stats.availableBalance, 0);
  });

  it('appends correcting adjustment entry for legacy COD order_credit WITHOUT mutating old entry', async () => {
    const legacyOrder = await Order.create({
      orderNumber: 'QB-88801',
      customerId: fx.customer._id,
      restaurantId: fx.rest1._id,
      items: [{ name: 'Paneer Roll', price: 500, quantity: 1 }],
      subtotal: 500,
      totalAmount: 500,
      deliveryAddress: addr,
      paymentMethod: 'COD',
      paymentCollection: 'vendor_direct',
      paymentStatus: 'paid',
      orderStatus: 'delivered'
    });

    const oldEntry = await LedgerEntry.create({
      restaurantId: fx.rest1._id,
      orderId: legacyOrder._id,
      orderNumber: legacyOrder.orderNumber,
      type: 'order_credit',
      grossFoodAmount: 500,
      commissionRate: 10,
      platformCommission: 50,
      netAmount: 450,
      note: 'Legacy wrong credit'
    });

    const firstRun = await appendLegacyDirectCorrectionEntries({ restaurantId: fx.rest1._id });
    assert.equal(firstRun.createdCount, 1);

    // Second run must be idempotent (0 duplicates)
    const secondRun = await appendLegacyDirectCorrectionEntries({ restaurantId: fx.rest1._id });
    assert.equal(secondRun.createdCount, 0);
    assert.equal(secondRun.skippedCount, 1);

    // Original entry untouched
    const reloadedOld = await LedgerEntry.findById(oldEntry._id).lean();
    assert.equal(reloadedOld.netAmount, 450);
    assert.equal(reloadedOld.type, 'order_credit');

    // Sum of old (+450) + adjustment (-500) = -50 (exact ₹50 commission owed BY vendor!)
    const all = await LedgerEntry.find({ orderId: legacyOrder._id }).lean();
    assert.equal(all.length, 2);
    const totalNet = all.reduce((sum, e) => sum + e.netAmount, 0);
    assert.equal(totalNet, -50);
  });
});

describe('Phase 1: Atomic one-time wallet refund on reject & cancel', () => {
  it('refunds legacy WALLET order EXACTLY ONCE under concurrent reject + cancel', async () => {
    const order = await Order.create({
      orderNumber: 'QB-77701',
      customerId: fx.customer._id,
      restaurantId: fx.rest1._id,
      items: [{ name: 'Paneer Roll', price: 500, quantity: 1 }],
      subtotal: 500,
      totalAmount: 500,
      deliveryAddress: addr,
      paymentMethod: 'WALLET',
      paymentCollection: 'platform',
      paymentStatus: 'paid',
      orderStatus: 'placed'
    });
    // Simulate initial debit
    await User.findByIdAndUpdate(fx.customer._id, { $inc: { walletBalance: -500 } });

    const results = await Promise.all([
      callController(rejectOrder, {
        user: fx.vendor1,
        params: { id: order._id },
        body: { reason: 'Out of stock' }
      }),
      callController(rejectOrder, {
        user: fx.vendor1,
        params: { id: order._id },
        body: { reason: 'Out of stock dup' }
      }),
      callController(cancelOrder, {
        user: fx.customer,
        params: { id: order._id },
        body: { reason: 'Customer cancel race' }
      })
    ]);

    const successes = results.filter((r) => r.statusCode === 200);
    assert.equal(successes.length, 1, 'Only ONE concurrent reject/cancel should win');

    const buyer = await User.findById(fx.customer._id).lean();
    assert.equal(buyer.walletBalance, 1000, 'Wallet must be refunded EXACTLY once (1000, not 1500!)');
    const refundTxs = (buyer.walletTransactions || []).filter((t) => t.type === 'credit');
    assert.equal(refundTxs.length, 1);

    const freshOrder = await Order.findById(order._id).lean();
    assert.equal(freshOrder.paymentStatus, 'refunded');
  });

  it('allows platform-collected WALLET payout and saves upiId as accountLabel', async () => {
    await Order.create({
      orderNumber: 'QB-77702',
      customerId: fx.customer._id,
      restaurantId: fx.rest1._id,
      items: [{ name: 'Paneer Roll', price: 500, quantity: 1 }],
      subtotal: 500,
      totalAmount: 500,
      deliveryAddress: addr,
      paymentMethod: 'WALLET',
      paymentCollection: 'platform',
      paymentStatus: 'paid',
      orderStatus: 'delivered'
    });

    // Payout now requires 6-digit OTP verification
    const noOtpRes = await callController(requestVendorPayout, {
      user: fx.vendor1,
      body: { amount: 200, upiId: 'chaat-payout@okaxis' }
    });
    assert.equal(noOtpRes.statusCode, 400);

    const otpRes = await callController(sendVendorPayoutOtp, { user: fx.vendor1, body: {} });
    assert.equal(otpRes.statusCode, 200);
    assert.ok(otpRes.body.devOtp);

    const payoutRes = await callController(requestVendorPayout, {
      user: fx.vendor1,
      body: { amount: 200, upiId: 'chaat-payout@okaxis', otp: otpRes.body.devOtp }
    });
    assert.equal(payoutRes.statusCode, 200);
    assert.equal(payoutRes.body.payout.accountLabel, 'chaat-payout@okaxis');
    assert.equal(payoutRes.body.availableBalance, 300);
  });
});

describe('Phase 1.1: Strict safeguards (uncorrected COD, overdrawn visibility, UPI-only payment-received, dry-run reconcile)', () => {
  it('gives availableBalance = 0 for legacy COD order_credit with NO correction entry', async () => {
    const legacyCod = await Order.create({
      orderNumber: 'QB-66601',
      customerId: fx.customer._id,
      restaurantId: fx.rest1._id,
      items: [{ name: 'Paneer Roll', price: 500, quantity: 1 }],
      subtotal: 500,
      totalAmount: 500,
      deliveryAddress: addr,
      paymentMethod: 'COD',
      paymentCollection: 'vendor_direct',
      paymentStatus: 'paid',
      orderStatus: 'delivered'
    });
    await LedgerEntry.create({
      restaurantId: fx.rest1._id,
      orderId: legacyCod._id,
      orderNumber: legacyCod.orderNumber,
      type: 'order_credit',
      grossFoodAmount: 500,
      commissionRate: 10,
      platformCommission: 50,
      netAmount: 450,
      note: 'Legacy uncorrected COD credit'
    });

    const analytics = await callController(getVendorAnalytics, {
      user: fx.vendor1,
      query: {}
    });
    assert.equal(analytics.body.stats.availableBalance, 0);
    assert.equal(analytics.body.stats.directCollectionRevenue, 500);

    const payoutAttempt = await callController(requestVendorPayout, {
      user: fx.vendor1,
      body: { amount: 100, upiId: 'chaat@upi' }
    });
    assert.equal(payoutAttempt.statusCode, 400);
  });

  it('exposes over-withdrawn amount to Admin when vendor already withdrew legacy COD money', async () => {
    await Restaurant.findByIdAndUpdate(fx.rest1._id, {
      commissionRate: 10,
      withdrawnAmount: 450
    });
    const legacyCod = await Order.create({
      orderNumber: 'QB-66602',
      customerId: fx.customer._id,
      restaurantId: fx.rest1._id,
      items: [{ name: 'Paneer Roll', price: 500, quantity: 1 }],
      subtotal: 500,
      totalAmount: 500,
      deliveryAddress: addr,
      paymentMethod: 'COD',
      paymentCollection: 'vendor_direct',
      paymentStatus: 'paid',
      orderStatus: 'delivered'
    });
    await LedgerEntry.create({
      restaurantId: fx.rest1._id,
      orderId: legacyCod._id,
      orderNumber: legacyCod.orderNumber,
      type: 'order_credit',
      grossFoodAmount: 500,
      commissionRate: 10,
      platformCommission: 50,
      netAmount: 450,
      note: 'Legacy COD credit before withdrawal'
    });

    // Run correction (old +450 untouched, new adjustment -500 appended)
    const adjRes = await appendLegacyDirectCorrectionEntries({ restaurantId: fx.rest1._id });
    assert.equal(adjRes.createdCount, 1);

    const adminRests = await callController(getAllRestaurantsAdmin, { query: {} });
    const row = adminRests.body.restaurants.find((r) => String(r._id) === String(fx.rest1._id));
    assert.equal(row.availableBalance, 0);
    assert.equal(row.rawBalance, -500);
    assert.equal(row.overdrawnAmount, 500);
    assert.equal(row.commissionOwed, 50);

    const adminAnalytics = await callController(getAdminAnalytics, { query: {} });
    assert.equal(adminAnalytics.body.metrics.totalOverdrawnAmount, 500);
    const vRow = adminAnalytics.body.vendorEarningsBreakdown.find(
      (v) => String(v._id) === String(fx.rest1._id)
    );
    assert.equal(vRow.rawBalance, -500);
    assert.equal(vRow.overdrawnAmount, 500);
  });

  it('refuses payment-received for cancelled, rejected, and non-UPI orders', async () => {
    const codOrder = await Order.create({
      orderNumber: 'QB-66603',
      customerId: fx.customer._id,
      restaurantId: fx.rest1._id,
      items: [{ name: 'Paneer Roll', price: 500, quantity: 1 }],
      subtotal: 500,
      totalAmount: 500,
      deliveryAddress: addr,
      paymentMethod: 'COD',
      paymentCollection: 'vendor_direct',
      paymentStatus: 'pending',
      orderStatus: 'out_for_delivery'
    });
    const cancelledUpi = await Order.create({
      orderNumber: 'QB-66604',
      customerId: fx.customer._id,
      restaurantId: fx.rest1._id,
      items: [{ name: 'Paneer Roll', price: 500, quantity: 1 }],
      subtotal: 500,
      totalAmount: 500,
      deliveryAddress: addr,
      paymentMethod: 'UPI',
      paymentCollection: 'vendor_direct',
      paymentStatus: 'pending',
      orderStatus: 'cancelled'
    });
    const rejectedUpi = await Order.create({
      orderNumber: 'QB-66605',
      customerId: fx.customer._id,
      restaurantId: fx.rest1._id,
      items: [{ name: 'Paneer Roll', price: 500, quantity: 1 }],
      subtotal: 500,
      totalAmount: 500,
      deliveryAddress: addr,
      paymentMethod: 'UPI',
      paymentCollection: 'vendor_direct',
      paymentStatus: 'pending',
      orderStatus: 'rejected'
    });
    const walletOrder = await Order.create({
      orderNumber: 'QB-66606',
      customerId: fx.customer._id,
      restaurantId: fx.rest1._id,
      items: [{ name: 'Paneer Roll', price: 500, quantity: 1 }],
      subtotal: 500,
      totalAmount: 500,
      deliveryAddress: addr,
      paymentMethod: 'WALLET',
      paymentCollection: 'platform',
      paymentStatus: 'pending',
      orderStatus: 'placed'
    });

    for (const bad of [codOrder, cancelledUpi, rejectedUpi, walletOrder]) {
      const res = await callController(markOrderPaymentReceived, {
        user: fx.vendor1,
        params: { id: bad._id }
      });
      assert.equal(res.statusCode, 400, `Expected 400 for ${bad.paymentMethod}/${bad.orderStatus}`);
    }
  });

  it('supports reconcile-direct dryRun mode without writing any ledger entries', async () => {
    const legacyCod = await Order.create({
      orderNumber: 'QB-66607',
      customerId: fx.customer._id,
      restaurantId: fx.rest1._id,
      items: [{ name: 'Paneer Roll', price: 500, quantity: 1 }],
      subtotal: 500,
      totalAmount: 500,
      deliveryAddress: addr,
      paymentMethod: 'COD',
      paymentCollection: 'vendor_direct',
      paymentStatus: 'paid',
      orderStatus: 'delivered'
    });
    await LedgerEntry.create({
      restaurantId: fx.rest1._id,
      orderId: legacyCod._id,
      orderNumber: legacyCod.orderNumber,
      type: 'order_credit',
      grossFoodAmount: 500,
      commissionRate: 10,
      platformCommission: 50,
      netAmount: 450,
      note: 'Legacy credit for dry run test'
    });

    const dryRes = await callController(reconcileDirectLedgerAdmin, {
      body: { restaurantId: fx.rest1._id, dryRun: true },
      query: {}
    });
    assert.equal(dryRes.statusCode, 200);
    assert.equal(dryRes.body.dryRun, true);
    assert.equal(dryRes.body.createdCount, 0);
    assert.equal(dryRes.body.wouldCreateCount, 1);
    assert.equal(dryRes.body.wouldCreate[0].netAmount, -500);
    assert.equal(dryRes.body.wouldCreate[0].orderNumber, 'QB-66607');

    // Confirm NOTHING was written to MongoDB
    assert.equal(await LedgerEntry.countDocuments({ type: 'adjustment' }), 0);

    // Real run writes the adjustment entry once
    const realRes = await callController(reconcileDirectLedgerAdmin, {
      body: { restaurantId: fx.rest1._id, dryRun: false },
      query: {}
    });
    assert.equal(realRes.body.createdCount, 1);
    assert.equal(await LedgerEntry.countDocuments({ type: 'adjustment' }), 1);
  });
});
