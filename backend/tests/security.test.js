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
import {
  createOrder,
  getOrderById,
  updateOrderStatus,
  cancelOrder
} from '../controllers/orderController.js';
import { toggleAvailability } from '../controllers/menuController.js';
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
    deliveryFee: 40,
    deliveryTimeMinutes: 25
  });

  const rest2 = await Restaurant.create({
    ownerId: vendor2._id,
    name: 'Rest Two',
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

    // Expected server math:
    // dish1 effective price = 250 + Extra Cheese 50 = 300, qty 2 => subtotal = 600
    // deliveryFee = rest1.deliveryFee = 40
    // tax = Math.round(600 * 0.05) = 30
    // coupon SAVE20 = 20% of 600 = 120, capped at maxDiscount = 100
    // total = 600 + 40 + 30 - 100 = 570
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
    assert.equal(body.order.deliveryFee, 40);
    assert.equal(body.order.tax, 30);
    assert.equal(body.order.discount, 100);
    assert.equal(body.order.totalAmount, 570);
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
    assert.equal(body.order.tax, 13);
    assert.equal(body.order.totalAmount, 263);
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

describe('Fix 2: Online/UPI payment status stays pending until verified', () => {
  it('marks UPI, CARD, and COD orders as pending', async () => {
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
  });

  it('deducts server-calculated total from WALLET and rejects tampered low balance bypass', async () => {
    const { rest1, dish1, customerA, customerB } = fixtures;

    // Server total for 1x dish1 (250) + delivery (40) + tax (13) = 303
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
    assert.equal(updatedA.walletBalance, 1000 - 303);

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

    for (const nextStatus of ['confirmed', 'preparing', 'out_for_delivery', 'delivered']) {
      await callController(updateOrderStatus, {
        user: vendor1,
        params: { id: upiOrder._id },
        body: { status: nextStatus }
      });
    }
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

    for (const nextStatus of ['confirmed', 'preparing', 'out_for_delivery', 'delivered']) {
      await callController(updateOrderStatus, {
        user: vendor1,
        params: { id: codOrder._id },
        body: { status: nextStatus }
      });
    }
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

    // Valid step-by-step sequence
    for (const s of ['confirmed', 'preparing', 'out_for_delivery', 'delivered']) {
      const r = await callController(updateOrderStatus, {
        user: vendor1,
        params: { id: order._id },
        body: { status: s }
      });
      assert.equal(r.statusCode, 200);
      assert.equal(r.body.order.orderStatus, s);
    }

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

  it('blocks double cancellation and refunds wallet only once', async () => {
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
