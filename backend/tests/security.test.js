import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

import User from '../models/User.js';
import Restaurant from '../models/Restaurant.js';
import MenuItem from '../models/MenuItem.js';
import Coupon from '../models/Coupon.js';
import Order from '../models/Order.js';
import Review from '../models/Review.js';
import { protect } from '../middleware/auth.js';
import { register, topupWallet, resetPassword } from '../controllers/authController.js';
import crypto from 'crypto';
import { sanitizeInput, securityHeaders, createRateLimiter } from '../middleware/security.js';
import errorHandler from '../middleware/errorHandler.js';
import { hasValidImageMagicBytes, validateUploadedImage } from '../middleware/upload.js';
import {
  isValidCoordinates,
  calculateHaversineKm,
  getBoundingBox,
  formatDistance
} from '../utils/geo.js';
import { getAllRestaurants, getRestaurantById } from '../controllers/restaurantController.js';
import {
  createOrder,
  getOrderById,
  updateOrderStatus,
  cancelOrder,
  verifyDeliveryOtpAndComplete
} from '../controllers/orderController.js';
import {
  toggleAvailability,
  getAllMenuItems,
  getMenuByRestaurant,
  updateMenuItem
} from '../controllers/menuController.js';
import { replyToReview } from '../controllers/reviewController.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '..');
const projectRoot = path.resolve(backendRoot, '..');

// Minimal mock Express req/res/next helper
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

  const next = (err) => {
    if (err) nextErr = err;
  };

  await handler(req, res, next);
  if (nextErr) throw nextErr;
  return { statusCode, body };
};

let mongod;
let fixtures;

before(async () => {
  process.env.JWT_SECRET = 'test_secret_for_security_suite_only';
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
});

after(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Restaurant.deleteMany({}),
    MenuItem.deleteMany({}),
    Coupon.deleteMany({}),
    Order.deleteMany({}),
    Review.deleteMany({})
  ]);

  const admin = await User.create({
    name: 'Admin User',
    email: 'admin@test.com',
    password: 'password123',
    role: 'admin'
  });

  const customerA = await User.create({
    name: 'Customer A',
    email: 'customera@test.com',
    password: 'password123',
    role: 'customer',
    walletBalance: 1000
  });

  const customerB = await User.create({
    name: 'Customer B',
    email: 'customerb@test.com',
    password: 'password123',
    role: 'customer',
    walletBalance: 100
  });

  const vendor1 = await User.create({
    name: 'Vendor One',
    email: 'vendor1@test.com',
    password: 'password123',
    role: 'vendor'
  });

  const vendor2 = await User.create({
    name: 'Vendor Two',
    email: 'vendor2@test.com',
    password: 'password123',
    role: 'vendor'
  });

  const rest1 = await Restaurant.create({
    ownerId: vendor1._id,
    name: 'Rest One',
    isApproved: true,
    verificationStatus: 'verified',
    isOpen: true,
    isAcceptingOrders: true,
    deliveryFee: 40,
    deliveryTimeMinutes: 25
  });

  const rest2 = await Restaurant.create({
    ownerId: vendor2._id,
    name: 'Rest Two',
    isApproved: true,
    verificationStatus: 'verified',
    isOpen: true,
    isAcceptingOrders: true,
    deliveryFee: 50,
    deliveryTimeMinutes: 30
  });

  const dish1 = await MenuItem.create({
    restaurantId: rest1._id,
    name: 'Margherita Pizza',
    description: 'Fresh cheese pizza',
    price: 300,
    discountPrice: 250,
    isVeg: true,
    isAvailable: true,
    addOns: [{ name: 'Extra Cheese', price: 50 }]
  });

  const unavailableDish = await MenuItem.create({
    restaurantId: rest1._id,
    name: 'Sold Out Pasta',
    description: 'Out of stock',
    price: 200,
    isAvailable: false
  });

  const dish2 = await MenuItem.create({
    restaurantId: rest2._id,
    name: 'Royal Biryani',
    description: 'Dum biryani',
    price: 400,
    isAvailable: true
  });

  const coupon = await Coupon.create({
    code: 'SAVE20',
    discountType: 'percentage',
    discountValue: 20,
    minOrderValue: 200,
    maxDiscount: 100,
    usageLimit: 10,
    usedCount: 0,
    isActive: true
  });

  const review1 = await Review.create({
    customerId: customerA._id,
    customerName: customerA.name,
    restaurantId: rest1._id,
    rating: 5,
    comment: 'Great pizza!'
  });

  fixtures = {
    admin,
    customerA,
    customerB,
    vendor1,
    vendor2,
    rest1,
    rest2,
    dish1,
    unavailableDish,
    dish2,
    coupon,
    review1
  };
});

describe('Fix 1: Server-side order pricing calculation', () => {
  it('ignores tampered client prices, tax, deliveryFee, discount, and totalAmount', async () => {
    const { rest1, dish1, customerA, coupon } = fixtures;

    // Expected server math (Zero Hidden Charges Policy):
    // dish1 effective price = 250 + Extra Cheese 50 = 300, qty 2 => subtotal = 600
    // deliveryFee = 0, tax = 0 (zero hidden/extra charges)
    // coupon SAVE20 = 20% of 600 = 120, capped at maxDiscount = 100
    // total = 600 - 100 = 500
    const { statusCode, body } = await callController(createOrder, {
      user: customerA,
      body: {
        restaurantId: rest1._id,
        items: [
          {
            menuItemId: dish1._id,
            name: 'Hacked Free Pizza',
            price: 1,
            quantity: 2,
            selectedAddOns: [{ name: 'Extra Cheese', price: 0 }]
          }
        ],
        subtotal: 2,
        deliveryFee: 0,
        tax: 0,
        discount: 999,
        totalAmount: 1,
        appliedCoupon: { code: coupon.code, discount: 999 },
        deliveryType: 'delivery',
        deliveryAddress: { street: '123 Main', city: 'Mumbai', zipCode: '400001', phone: '9999999999' },
        paymentMethod: 'COD'
      }
    });

    assert.equal(statusCode, 201);
    assert.equal(body.order.subtotal, 600);
    assert.equal(body.order.deliveryFee, 0);
    assert.equal(body.order.tax, 0);
    assert.equal(body.order.discount, 100);
    assert.equal(body.order.totalAmount, 500);
    assert.equal(body.order.items[0].name, 'Margherita Pizza');
    assert.equal(body.order.items[0].price, 300);
    assert.equal(body.order.items[0].selectedAddOns[0].price, 50);
  });

  it('sets deliveryFee to 0 for pickup orders', async () => {
    const { rest1, dish1, customerA } = fixtures;
    const { statusCode, body } = await callController(createOrder, {
      user: customerA,
      body: {
        restaurantId: rest1._id,
        items: [{ menuItemId: dish1._id, quantity: 1 }],
        deliveryType: 'pickup',
        deliveryAddress: { street: 'Pickup', city: 'Mumbai', zipCode: '400001', phone: '9999999999' },
        paymentMethod: 'COD'
      }
    });

    assert.equal(statusCode, 201);
    assert.equal(body.order.subtotal, 250);
    assert.equal(body.order.deliveryFee, 0);
    assert.equal(body.order.tax, 0);
    assert.equal(body.order.totalAmount, 250);
  });

  it('rejects items from another restaurant and unavailable items', async () => {
    const { rest1, dish2, unavailableDish, customerA } = fixtures;

    const wrongRest = await callController(createOrder, {
      user: customerA,
      body: {
        restaurantId: rest1._id,
        items: [{ menuItemId: dish2._id, quantity: 1 }],
        deliveryAddress: { street: '123', city: 'Mumbai', zipCode: '400001', phone: '9999999999' },
        paymentMethod: 'COD'
      }
    });
    assert.equal(wrongRest.statusCode, 400);

    const outOfStock = await callController(createOrder, {
      user: customerA,
      body: {
        restaurantId: rest1._id,
        items: [{ menuItemId: unavailableDish._id, quantity: 1 }],
        deliveryAddress: { street: '123', city: 'Mumbai', zipCode: '400001', phone: '9999999999' },
        paymentMethod: 'COD'
      }
    });
    assert.equal(outOfStock.statusCode, 400);
  });
});

const completeViaOtp = async (orderId, customer, vendor) => {
  const custView = await callController(getOrderById, {
    user: { ...customer.toObject(), id: String(customer._id) },
    params: { id: orderId }
  });
  const otp = custView.body.order.deliveryOtp;
  assert.ok(otp, 'Customer should receive a 4-digit deliveryOtp before delivery completion');
  return callController(verifyDeliveryOtpAndComplete, {
    user: vendor,
    params: { id: orderId },
    body: { otp }
  });
};

describe('Fix 2: Online/UPI payment status stays pending until verified', () => {
  it('marks UPI, CARD, and COD orders as pending', async () => {
    const prevOnline = process.env.ENABLE_ONLINE_PAYMENTS;
    process.env.ENABLE_ONLINE_PAYMENTS = 'true';
    try {
      const { rest1, dish1, customerA } = fixtures;

      for (const method of ['UPI', 'CARD', 'COD']) {
        const { statusCode, body } = await callController(createOrder, {
          user: customerA,
          body: {
            restaurantId: rest1._id,
            items: [{ menuItemId: dish1._id, quantity: 1 }],
            deliveryAddress: { street: '123', city: 'Mumbai', zipCode: '400001', phone: '9999999999' },
            paymentMethod: method
          }
        });
        assert.equal(statusCode, 201);
        assert.equal(body.order.paymentStatus, 'pending', `${method} should start as pending`);
      }
    } finally {
      if (prevOnline === undefined) delete process.env.ENABLE_ONLINE_PAYMENTS;
      else process.env.ENABLE_ONLINE_PAYMENTS = prevOnline;
    }
  });

  it('deducts server-calculated total from WALLET and rejects tampered low balance bypass', async () => {
    const prevOnline = process.env.ENABLE_ONLINE_PAYMENTS;
    process.env.ENABLE_ONLINE_PAYMENTS = 'true';
    try {
      const { rest1, dish1, customerA, customerB } = fixtures;

      // Server total for 1x dish1 (250) with Zero Hidden Charges = 250
      const okRes = await callController(createOrder, {
        user: customerA,
        body: {
          restaurantId: rest1._id,
          items: [{ menuItemId: dish1._id, quantity: 1 }],
          totalAmount: 1, // ignored
          deliveryAddress: { street: '123', city: 'Mumbai', zipCode: '400001', phone: '9999999999' },
          paymentMethod: 'WALLET'
        }
      });
      assert.equal(okRes.statusCode, 201);
      assert.equal(okRes.body.order.paymentStatus, 'paid');
      const updatedA = await User.findById(customerA._id);
      assert.equal(updatedA.walletBalance, 1000 - 250);

      // customerB only has 100, cannot bypass by sending totalAmount: 1
      const failRes = await callController(createOrder, {
        user: customerB,
        body: {
          restaurantId: rest1._id,
          items: [{ menuItemId: dish1._id, quantity: 1 }],
          totalAmount: 1,
          deliveryAddress: { street: '123', city: 'Mumbai', zipCode: '400001', phone: '9999999999' },
          paymentMethod: 'WALLET'
        }
      });
      assert.equal(failRes.statusCode, 400);
      const updatedB = await User.findById(customerB._id);
      assert.equal(updatedB.walletBalance, 100);
    } finally {
      if (prevOnline === undefined) delete process.env.ENABLE_ONLINE_PAYMENTS;
      else process.env.ENABLE_ONLINE_PAYMENTS = prevOnline;
    }
  });

  it('does not auto-mark UPI order as paid on delivery, only COD', async () => {
    const { rest1, dish1, customerA, vendor1 } = fixtures;

    const upiOrder = (
      await callController(createOrder, {
        user: customerA,
        body: {
          restaurantId: rest1._id,
          items: [{ menuItemId: dish1._id, quantity: 1 }],
          deliveryAddress: { street: '123', city: 'Mumbai', zipCode: '400001', phone: '9999999999' },
          paymentMethod: 'UPI'
        }
      })
    ).body.order;

    for (const nextStatus of ['confirmed', 'preparing', 'out_for_delivery']) {
      await callController(updateOrderStatus, {
        user: vendor1,
        params: { id: upiOrder._id },
        body: { status: nextStatus }
      });
    }
    const upiDelivered = await completeViaOtp(upiOrder._id, customerA, vendor1);
    assert.equal(upiDelivered.statusCode, 200);
    assert.equal(upiDelivered.body.order.orderStatus, 'delivered');
    const freshUpi = await Order.findById(upiOrder._id);
    assert.equal(freshUpi.paymentStatus, 'pending');

    const codOrder = (
      await callController(createOrder, {
        user: customerA,
        body: {
          restaurantId: rest1._id,
          items: [{ menuItemId: dish1._id, quantity: 1 }],
          deliveryAddress: { street: '123', city: 'Mumbai', zipCode: '400001', phone: '9999999999' },
          paymentMethod: 'COD'
        }
      })
    ).body.order;

    for (const nextStatus of ['confirmed', 'preparing', 'out_for_delivery']) {
      await callController(updateOrderStatus, {
        user: vendor1,
        params: { id: codOrder._id },
        body: { status: nextStatus }
      });
    }
    const codDelivered = await completeViaOtp(codOrder._id, customerA, vendor1);
    assert.equal(codDelivered.statusCode, 200);
    assert.equal(codDelivered.body.order.orderStatus, 'delivered');
    const freshCod = await Order.findById(codOrder._id);
    assert.equal(freshCod.paymentStatus, 'paid');
  });
});

describe('Fix 3: Ownership checks on order view/status, menu toggle, and review reply', () => {
  it('enforces order view ownership for customers and vendors', async () => {
    const { rest1, dish1, customerA, customerB, vendor1, vendor2, admin } = fixtures;
    const order = (
      await callController(createOrder, {
        user: customerA,
        body: {
          restaurantId: rest1._id,
          items: [{ menuItemId: dish1._id, quantity: 1 }],
          deliveryAddress: { street: '123', city: 'Mumbai', zipCode: '400001', phone: '9999999999' },
          paymentMethod: 'COD'
        }
      })
    ).body.order;

    assert.equal((await callController(getOrderById, { user: customerA, params: { id: order._id } })).statusCode, 200);
    assert.equal((await callController(getOrderById, { user: vendor1, params: { id: order._id } })).statusCode, 200);
    assert.equal((await callController(getOrderById, { user: admin, params: { id: order._id } })).statusCode, 200);
    assert.equal((await callController(getOrderById, { user: customerB, params: { id: order._id } })).statusCode, 403);
    assert.equal((await callController(getOrderById, { user: vendor2, params: { id: order._id } })).statusCode, 403);
  });

  it('enforces order status update ownership for vendors', async () => {
    const { rest1, dish1, customerA, vendor1, vendor2 } = fixtures;
    const order = (
      await callController(createOrder, {
        user: customerA,
        body: {
          restaurantId: rest1._id,
          items: [{ menuItemId: dish1._id, quantity: 1 }],
          deliveryAddress: { street: '123', city: 'Mumbai', zipCode: '400001', phone: '9999999999' },
          paymentMethod: 'COD'
        }
      })
    ).body.order;

    const denied = await callController(updateOrderStatus, {
      user: vendor2,
      params: { id: order._id },
      body: { status: 'confirmed' }
    });
    assert.equal(denied.statusCode, 403);

    const allowed = await callController(updateOrderStatus, {
      user: vendor1,
      params: { id: order._id },
      body: { status: 'confirmed' }
    });
    assert.equal(allowed.statusCode, 200);
  });

  it('enforces menu toggle ownership for vendors', async () => {
    const { dish1, vendor1, vendor2 } = fixtures;

    const denied = await callController(toggleAvailability, {
      user: vendor2,
      params: { id: dish1._id }
    });
    assert.equal(denied.statusCode, 403);

    const allowed = await callController(toggleAvailability, {
      user: vendor1,
      params: { id: dish1._id }
    });
    assert.equal(allowed.statusCode, 200);
    assert.equal(allowed.body.item.isAvailable, false);
  });

  it('enforces review reply ownership for vendors', async () => {
    const { review1, vendor1, vendor2 } = fixtures;

    const denied = await callController(replyToReview, {
      user: vendor2,
      params: { id: review1._id },
      body: { comment: 'Spoofed reply' }
    });
    assert.equal(denied.statusCode, 403);

    const allowed = await callController(replyToReview, {
      user: vendor1,
      params: { id: review1._id },
      body: { comment: 'Thank you!' }
    });
    assert.equal(allowed.statusCode, 200);
    assert.equal(allowed.body.review.vendorReply.comment, 'Thank you!');
  });
});

describe('Fix 4: Strict order status transitions', () => {
  it('blocks skipping stages and reversing terminal statuses', async () => {
    const { rest1, dish1, customerA, vendor1 } = fixtures;
    const order = (
      await callController(createOrder, {
        user: customerA,
        body: {
          restaurantId: rest1._id,
          items: [{ menuItemId: dish1._id, quantity: 1 }],
          deliveryAddress: { street: '123', city: 'Mumbai', zipCode: '400001', phone: '9999999999' },
          paymentMethod: 'COD'
        }
      })
    ).body.order;

    // Cannot jump placed -> delivered or placed -> preparing
    assert.equal(
      (await callController(updateOrderStatus, { user: vendor1, params: { id: order._id }, body: { status: 'delivered' } })).statusCode,
      400
    );
    assert.equal(
      (await callController(updateOrderStatus, { user: vendor1, params: { id: order._id }, body: { status: 'preparing' } })).statusCode,
      400
    );

    // Valid step-by-step sequence (delivery completed via OTP flow)
    for (const s of ['confirmed', 'preparing', 'out_for_delivery']) {
      const r = await callController(updateOrderStatus, {
        user: vendor1,
        params: { id: order._id },
        body: { status: s }
      });
      assert.equal(r.statusCode, 200);
      assert.equal(r.body.order.orderStatus, s);
    }
    const deliveredRes = await completeViaOtp(order._id, customerA, vendor1);
    assert.equal(deliveredRes.statusCode, 200);
    assert.equal(deliveredRes.body.order.orderStatus, 'delivered');

    // Cannot transition after delivered
    assert.equal(
      (await callController(updateOrderStatus, { user: vendor1, params: { id: order._id }, body: { status: 'cancelled' } })).statusCode,
      400
    );
    assert.equal(
      (await callController(updateOrderStatus, { user: vendor1, params: { id: order._id }, body: { status: 'preparing' } })).statusCode,
      400
    );
  });

  it('blocks vendor from marking a delivery order delivered without OTP', async () => {
    const { rest1, dish1, customerA, vendor1 } = fixtures;
    const order = (
      await callController(createOrder, {
        user: customerA,
        body: {
          restaurantId: rest1._id,
          items: [{ menuItemId: dish1._id, quantity: 1 }],
          deliveryType: 'delivery',
          deliveryAddress: { street: '123', city: 'Mumbai', zipCode: '400001', phone: '9999999999' },
          paymentMethod: 'COD'
        }
      })
    ).body.order;

    for (const s of ['confirmed', 'preparing', 'out_for_delivery']) {
      const r = await callController(updateOrderStatus, {
        user: vendor1,
        params: { id: order._id },
        body: { status: s }
      });
      assert.equal(r.statusCode, 200);
    }

    const bypass = await callController(updateOrderStatus, {
      user: vendor1,
      params: { id: order._id },
      body: { status: 'delivered' }
    });
    assert.equal(bypass.statusCode, 400);
    assert.match(bypass.body.message, /OTP/i);
    assert.equal((await Order.findById(order._id)).orderStatus, 'out_for_delivery');
  });

  it('blocks double cancellation and refunds wallet only once', async () => {
    const prevOnline = process.env.ENABLE_ONLINE_PAYMENTS;
    process.env.ENABLE_ONLINE_PAYMENTS = 'true';
    try {
      const { rest1, dish1, customerA } = fixtures;
      const order = (
        await callController(createOrder, {
          user: customerA,
          body: {
            restaurantId: rest1._id,
            items: [{ menuItemId: dish1._id, quantity: 1 }],
            deliveryAddress: { street: '123', city: 'Mumbai', zipCode: '400001', phone: '9999999999' },
            paymentMethod: 'WALLET'
          }
        })
      ).body.order;

      const first = await callController(cancelOrder, {
        user: customerA,
        params: { id: order._id },
        body: { reason: 'Changed mind' }
      });
      assert.equal(first.statusCode, 200);
      assert.equal((await User.findById(customerA._id)).walletBalance, 1000);

      const second = await callController(cancelOrder, {
        user: customerA,
        params: { id: order._id },
        body: { reason: 'Double cancel' }
      });
      assert.equal(second.statusCode, 400);
      assert.equal((await User.findById(customerA._id)).walletBalance, 1000);
    } finally {
      if (prevOnline === undefined) delete process.env.ENABLE_ONLINE_PAYMENTS;
      else process.env.ENABLE_ONLINE_PAYMENTS = prevOnline;
    }
  });
});

describe('Fix 5: No JWT_SECRET fallback; fail fast on missing secret', () => {
  it('server exits with non-zero code when JWT_SECRET is missing', () => {
    const result = spawnSync(process.execPath, ['server.js'], {
      cwd: backendRoot,
      env: { ...process.env, JWT_SECRET: '' },
      encoding: 'utf8',
      timeout: 20000
    });
    assert.equal(result.status, 1);
    assert.match(`${result.stderr}${result.stdout}`, /JWT_SECRET/i);
  });

  it('User.getSignedJwtToken throws when JWT_SECRET is missing', () => {
    const saved = process.env.JWT_SECRET;
    try {
      delete process.env.JWT_SECRET;
      assert.throws(() => fixtures.customerA.getSignedJwtToken(), /JWT_SECRET/);
    } finally {
      process.env.JWT_SECRET = saved;
    }
  });

  it('protect middleware rejects with 401 when JWT_SECRET is missing', async () => {
    const saved = process.env.JWT_SECRET;
    try {
      delete process.env.JWT_SECRET;
      const res = await callController(protect, {
        headers: { authorization: 'Bearer fake.token.here' }
      });
      assert.equal(res.statusCode, 401);
    } finally {
      process.env.JWT_SECRET = saved;
    }
  });
});

describe('Fix 6: CheckoutPage catch block shows real error instead of fake success', () => {
  it('does not clearCart, trigger confetti, or navigate on API error', () => {
    const checkoutPath = path.join(projectRoot, 'frontend', 'src', 'pages', 'customer', 'CheckoutPage.jsx');
    const source = fs.readFileSync(checkoutPath, 'utf8');
    const catchMatch = source.match(/\}\s*catch\s*\(err\)\s*\{([\s\S]*?)\}\s*finally\s*\{/);
    assert.ok(catchMatch, 'catch block should exist in handlePlaceOrder');
    const catchBody = catchMatch[1];

    assert.doesNotMatch(catchBody, /confetti\s*\(/);
    assert.doesNotMatch(catchBody, /clearCart\s*\(/);
    assert.doesNotMatch(catchBody, /navigate\s*\(/);
    assert.match(catchBody, /showToast\s*\([\s\S]*'error'\s*\)/);
  });
});

describe('Phase 3: Production Security Hardening', () => {
  it('strips NoSQL operators ($) and dotted keys from body and query', () => {
    const req = {
      body: { email: { $ne: '' }, 'nested.key': 'x', safe: 'ok' },
      query: { $where: '1==1', page: '1' },
      params: { id: '123' }
    };
    let nextCalled = false;
    sanitizeInput(req, {}, () => { nextCalled = true; });
    assert.equal(nextCalled, true);
    assert.deepEqual(req.body, { email: {}, safe: 'ok' });
    assert.equal('$ne' in req.body.email, false);
    assert.deepEqual(req.query, { page: '1' });
  });

  it('enforces rate limiting with 429 and Retry-After header', () => {
    const limiter = createRateLimiter({ windowMs: 60000, max: 2, keyPrefix: 'test-rl' });
    const makeRes = () => {
      const headers = {};
      return {
        statusCode: 200,
        body: null,
        headers,
        setHeader(k, v) { headers[k] = v; },
        status(c) { this.statusCode = c; return this; },
        json(b) { this.body = b; return this; }
      };
    };

    const req = { ip: '10.0.0.1' };
    let nextCount = 0;
    limiter(req, makeRes(), () => { nextCount += 1; });
    limiter(req, makeRes(), () => { nextCount += 1; });
    const thirdRes = makeRes();
    limiter(req, thirdRes, () => { nextCount += 1; });

    assert.equal(nextCount, 2);
    assert.equal(thirdRes.statusCode, 429);
    assert.ok(thirdRes.headers['Retry-After']);
  });

  it('sets HTTP security headers and HSTS in production', () => {
    const savedEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const headers = {};
      const res = { setHeader: (k, v) => { headers[k] = v; } };
      let nextCalled = false;
      securityHeaders({}, res, () => { nextCalled = true; });
      assert.equal(nextCalled, true);
      assert.equal(headers['X-Content-Type-Options'], 'nosniff');
      assert.equal(headers['X-Frame-Options'], 'DENY');
      assert.ok(headers['Strict-Transport-Security']);
    } finally {
      process.env.NODE_ENV = savedEnv;
    }
  });

  it('masks internal 500 error messages when NODE_ENV is production', () => {
    const savedEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      let statusCode = 200;
      let payload = null;
      const res = {
        status(c) { statusCode = c; return this; },
        json(b) { payload = b; return this; }
      };
      errorHandler(new Error('mongodb://secret-uri leaked'), {}, res, () => {});
      assert.equal(statusCode, 500);
      assert.equal(payload.message, 'Internal server error. Please try again later.');
    } finally {
      process.env.NODE_ENV = savedEnv;
    }
  });

  it('validates image magic bytes and deletes spoofed uploads', async () => {
    const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    assert.equal(hasValidImageMagicBytes(pngBytes), true);
    assert.equal(hasValidImageMagicBytes(Buffer.from('<script>alert(1)</script>')), false);

    const tmpFile = path.join(backendRoot, 'uploads', `spoof-test-${Date.now()}.png`);
    fs.mkdirSync(path.dirname(tmpFile), { recursive: true });
    fs.writeFileSync(tmpFile, '<script>alert(1)</script>');

    let statusCode = 200;
    let body = null;
    const res = {
      status(c) { statusCode = c; return this; },
      json(b) { body = b; return this; }
    };
    await validateUploadedImage({ file: { path: tmpFile } }, res, () => {});
    assert.equal(statusCode, 400);
    assert.equal(body.success, false);
    assert.equal(fs.existsSync(tmpFile), false);
  });

  it('prevents admin role escalation during public registration', async () => {
    const res = await callController(register, {
      body: {
        name: 'Sneaky User',
        email: 'sneaky@test.com',
        password: 'password123',
        role: 'admin'
      }
    });
    assert.equal(res.statusCode, 201);
    assert.equal(res.body.user.role, 'customer');
  });
});

describe('Phase 4: GPS & Nearby Vendor Discovery (No Paid APIs)', () => {
  it('validates coordinates, calculates accurate Haversine distances, and formats m/km', () => {
    assert.equal(isValidCoordinates(26.8548, 81.0017), true);
    assert.equal(isValidCoordinates(0, 0), false);
    assert.equal(isValidCoordinates(95, 81), false);
    assert.equal(isValidCoordinates('abc', 81), false);

    // ~1.11 km per 0.01 deg latitude
    const dist = calculateHaversineKm(26.85, 81.0, 26.86, 81.0);
    assert.ok(dist > 1.0 && dist < 1.25, `Expected ~1.11 km, got ${dist}`);
    assert.equal(formatDistance(0.5), '500 m');
    assert.equal(formatDistance(1.24), '1.2 km');

    const box = getBoundingBox(26.85, 81.0, 5);
    assert.ok(box.minLat < 26.85 && box.maxLat > 26.85);
    assert.ok(box.minLng < 81.0 && box.maxLng > 81.0);
  });

  it('returns nearby open vendors sorted nearest-first and excludes closed/invalid-coord stalls', async () => {
    const owner = fixtures.vendor1;
    // User at (26.8500, 81.0000)
    const nearOpen = await Restaurant.create({
      ownerId: owner._id,
      name: 'Near Open Stall',
      isApproved: true,
      isOpen: true,
      latitude: 26.8545, // ~500m north
      longitude: 81.0
    });
    const farOpen = await Restaurant.create({
      ownerId: owner._id,
      name: 'Far Open Stall',
      isApproved: true,
      isOpen: true,
      latitude: 26.8635, // ~1.5km north
      longitude: 81.0
    });
    await Restaurant.create({
      ownerId: owner._id,
      name: 'Closed Nearby Stall',
      isApproved: true,
      isOpen: false,
      latitude: 26.851,
      longitude: 81.0
    });
    await Restaurant.create({
      ownerId: owner._id,
      name: 'No Coords Stall',
      isApproved: true,
      isOpen: true
    });
    await Restaurant.create({
      ownerId: owner._id,
      name: 'Out Of Radius Stall',
      isApproved: true,
      isOpen: true,
      latitude: 27.2, // ~39 km away
      longitude: 81.0
    });

    const res = await callController(getAllRestaurants, {
      query: { lat: '26.8500', lng: '81.0000', radiusKm: '10' }
    });

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.geoFiltered, true);
    assert.equal(res.body.distanceType, 'geographical');
    assert.equal(res.body.data.length, 2);
    assert.equal(res.body.data[0]._id.toString(), nearOpen._id.toString());
    assert.equal(res.body.data[1]._id.toString(), farOpen._id.toString());
    assert.ok(res.body.data[0].distanceKm < res.body.data[1].distanceKm);
    assert.match(res.body.data[0].distanceLabel, /m$/);
    assert.match(res.body.data[1].distanceLabel, /km$/);

    const detailRes = await callController(getRestaurantById, {
      params: { id: nearOpen._id.toString() },
      query: { lat: '26.8500', lng: '81.0000' }
    });
    assert.equal(detailRes.statusCode, 200);
    assert.equal(detailRes.body.restaurant.distanceType, 'geographical');
    assert.ok(detailRes.body.restaurant.distanceKm > 0.4 && detailRes.body.restaurant.distanceKm < 0.6);
  });
});

describe('Phase 5: Vendor Management & Real-Time Availability', () => {
  it('excludes closed-stall and unavailable items from customer menu queries', async () => {
    const openMenuRes = await callController(getAllMenuItems, { query: {} });
    assert.equal(openMenuRes.statusCode, 200);
    assert.ok(openMenuRes.body.items.some((i) => i._id.toString() === fixtures.dish1._id.toString()));
    assert.equal(
      openMenuRes.body.items.some((i) => i._id.toString() === fixtures.unavailableDish._id.toString()),
      false
    );

    // Close rest1 and verify its items are immediately excluded
    await Restaurant.findByIdAndUpdate(fixtures.rest1._id, { isOpen: false });
    const afterCloseRes = await callController(getAllMenuItems, { query: {} });
    assert.equal(
      afterCloseRes.body.items.some((i) => i._id.toString() === fixtures.dish1._id.toString()),
      false
    );

    const byRestRes = await callController(getMenuByRestaurant, {
      params: { restaurantId: fixtures.rest1._id.toString() },
      query: {}
    });
    assert.equal(byRestRes.body.items.length, 0);

    const restDetailRes = await callController(getRestaurantById, {
      params: { id: fixtures.rest1._id.toString() },
      query: {}
    });
    assert.equal(restDetailRes.body.menuItems.length, 0);
  });

  it('prevents mass-assignment tampering on updateMenuItem and saves portionSize', async () => {
    const res = await callController(updateMenuItem, {
      user: fixtures.vendor1,
      params: { id: fixtures.dish1._id.toString() },
      body: {
        portionSize: '12 Pieces',
        restaurantId: fixtures.rest2._id.toString(),
        homePriority: 9999,
        rating: 5.0
      }
    });

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.item.portionSize, '12 Pieces');
    assert.equal(res.body.item.restaurantId.toString(), fixtures.rest1._id.toString());
    assert.notEqual(res.body.item.homePriority, 9999);

    // Vendor2 cannot edit Vendor1's item
    const crossVendorRes = await callController(updateMenuItem, {
      user: fixtures.vendor2,
      params: { id: fixtures.dish1._id.toString() },
      body: { price: 1 }
    });
    assert.equal(crossVendorRes.statusCode, 403);
  });
});

describe('Phase 6 & 7: Zero Hidden Charges & Closed-Stall Order Guard', () => {
  it('blocks orders when the stall is closed', async () => {
    await Restaurant.findByIdAndUpdate(fixtures.rest1._id, { isOpen: false });
    const closedRes = await callController(createOrder, {
      user: fixtures.customerA,
      body: {
        restaurantId: fixtures.rest1._id,
        items: [{ menuItemId: fixtures.dish1._id, quantity: 1 }],
        deliveryAddress: { street: '123 Main', city: 'Lucknow', zipCode: '226010', phone: '9999999999' },
        paymentMethod: 'COD'
      }
    });
    assert.equal(closedRes.statusCode, 400);
    assert.match(closedRes.body.message, /closed/i);
  });
});

describe('Phase 8: Secure Order Management (Idempotency & Ready Lifecycle)', () => {
  it('prevents duplicate order submission and double wallet debit via idempotencyKey', async () => {
    const prevOnline = process.env.ENABLE_ONLINE_PAYMENTS;
    process.env.ENABLE_ONLINE_PAYMENTS = 'true';
    try {
      const key = `idem-test-${Date.now()}`;
      const payload = {
        restaurantId: fixtures.rest1._id,
        items: [{ menuItemId: fixtures.dish1._id, quantity: 1 }],
        deliveryAddress: { street: '123 Main', city: 'Lucknow', zipCode: '226010', phone: '9999999999' },
        paymentMethod: 'WALLET',
        idempotencyKey: key
      };

      const first = await callController(createOrder, { user: fixtures.customerA, body: payload });
      assert.equal(first.statusCode, 201);

      const second = await callController(createOrder, { user: fixtures.customerA, body: payload });
      assert.equal(second.statusCode, 200);
      assert.equal(second.body.idempotent, true);
      assert.equal(second.body.order._id.toString(), first.body.order._id.toString());

      const updatedUser = await User.findById(fixtures.customerA._id);
      assert.equal(updatedUser.walletBalance, 1000 - 250);
    } finally {
      if (prevOnline === undefined) delete process.env.ENABLE_ONLINE_PAYMENTS;
      else process.env.ENABLE_ONLINE_PAYMENTS = prevOnline;
    }
  });

  it('supports placed -> confirmed -> preparing -> ready -> delivered lifecycle', async () => {
    const created = await callController(createOrder, {
      user: fixtures.customerA,
      body: {
        restaurantId: fixtures.rest1._id,
        items: [{ menuItemId: fixtures.dish1._id, quantity: 1 }],
        deliveryAddress: { street: 'Pickup', city: 'Lucknow', zipCode: '226010', phone: '9999999999' },
        paymentMethod: 'COD'
      }
    });
    const orderId = created.body.order._id.toString();

    for (const nextStatus of ['confirmed', 'preparing', 'ready']) {
      const stepRes = await callController(updateOrderStatus, {
        user: fixtures.vendor1,
        params: { id: orderId },
        body: { status: nextStatus }
      });
      assert.equal(stepRes.statusCode, 200);
      assert.equal(stepRes.body.order.orderStatus, nextStatus);
    }
    const deliveredRes = await completeViaOtp(orderId, fixtures.customerA, fixtures.vendor1);
    assert.equal(deliveredRes.statusCode, 200);
    assert.equal(deliveredRes.body.order.orderStatus, 'delivered');
  });
});

describe('Final Gap Fixes: Wallet Topup Lock & Reset Password', () => {
  it('blocks non-admin self-service wallet topup with 403', async () => {
    const res = await callController(topupWallet, {
      user: fixtures.customerA,
      body: { amount: 5000 }
    });
    assert.equal(res.statusCode, 403);
    const unchanged = await User.findById(fixtures.customerA._id);
    assert.equal(unchanged.walletBalance, 1000);
  });

  it('resets password with valid token and rejects invalid/expired token', async () => {
    const rawToken = 'valid-reset-token-123';
    const hashed = crypto.createHash('sha256').update(rawToken).digest('hex');
    await User.findByIdAndUpdate(fixtures.customerA._id, {
      resetPasswordToken: hashed,
      resetPasswordExpire: Date.now() + 10 * 60 * 1000
    });

    const badRes = await callController(resetPassword, {
      params: { token: 'wrong-token' },
      body: { password: 'newpassword123' }
    });
    assert.equal(badRes.statusCode, 400);

    const okRes = await callController(resetPassword, {
      params: { token: rawToken },
      body: { password: 'newpassword123' }
    });
    assert.equal(okRes.statusCode, 200);
    assert.ok(okRes.body.token);

    const updated = await User.findById(fixtures.customerA._id).select('+password');
    assert.equal(await updated.comparePassword('newpassword123'), true);
    assert.equal(updated.resetPasswordToken, undefined);
  });
});
