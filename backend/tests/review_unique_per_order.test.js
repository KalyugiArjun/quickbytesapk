import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import User from '../models/User.js';
import Restaurant from '../models/Restaurant.js';
import Order from '../models/Order.js';
import Review from '../models/Review.js';
import { createReview } from '../controllers/reviewController.js';
import { getCustomerOrders, getOrderById } from '../controllers/orderController.js';

const makeRes = () => {
  const res = {
    statusCode: 200,
    body: null,
    status(c) { res.statusCode = c; return res; },
    json(b) { res.body = b; return res; }
  };
  return res;
};

let mongo;

describe('Duplicate review guard & order hasReviewed attachment', () => {
  before(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
  });

  after(async () => {
    await mongoose.disconnect();
    await mongo.stop();
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Restaurant.deleteMany({}),
      Order.deleteMany({}),
      Review.deleteMany({})
    ]);
  });

  it('allows exactly 1 review per order, blocks duplicate (409) & other users (403), and marks hasReviewed', async () => {
    const cust = await User.create({ name: 'C1', email: 'c1@rev.test', password: 'password123', role: 'customer' });
    const other = await User.create({ name: 'C2', email: 'c2@rev.test', password: 'password123', role: 'customer' });
    const rest = await Restaurant.create({ ownerId: cust._id, name: 'Stall', isApproved: true, isOpen: true });
    const order = await Order.create({
      orderNumber: 'QB-REV1',
      customerId: cust._id,
      restaurantId: rest._id,
      items: [{ menuItemId: new mongoose.Types.ObjectId(), name: 'Momos', price: 80, quantity: 1 }],
      subtotal: 80,
      deliveryFee: 0,
      tax: 0,
      totalAmount: 80,
      deliveryAddress: { street: 'Main', city: 'Lucknow', zipCode: '226010', phone: '9876543210' },
      paymentMethod: 'COD',
      orderStatus: 'delivered'
    });

    // Other user cannot review someone else's order
    const forbidden = makeRes();
    await createReview(
      { user: other, body: { restaurantId: rest._id, orderId: order._id, rating: 1, comment: 'Fake!' } },
      forbidden,
      (e) => { throw e; }
    );
    assert.equal(forbidden.statusCode, 403);

    // First review succeeds
    const ok = makeRes();
    await createReview(
      { user: cust, body: { restaurantId: rest._id, orderId: order._id, rating: 5, comment: 'Delicious!' } },
      ok,
      (e) => { throw e; }
    );
    assert.equal(ok.statusCode, 201);

    // Second review on same order -> 409 Conflict
    const dup = makeRes();
    await createReview(
      { user: cust, body: { restaurantId: rest._id, orderId: order._id, rating: 4, comment: 'Again!' } },
      dup,
      (e) => { throw e; }
    );
    assert.equal(dup.statusCode, 409);
    assert.equal(dup.body.alreadyReviewed, true);

    // getCustomerOrders includes hasReviewed & reviewRating
    const listRes = makeRes();
    await getCustomerOrders({ user: cust }, listRes, (e) => { throw e; });
    assert.equal(listRes.body.orders[0].hasReviewed, true);
    assert.equal(listRes.body.orders[0].reviewRating, 5);

    // getOrderById includes hasReviewed & reviewRating
    const detailRes = makeRes();
    await getOrderById({ user: cust, params: { id: order._id } }, detailRes, (e) => { throw e; });
    assert.equal(detailRes.body.order.hasReviewed, true);
    assert.equal(detailRes.body.order.reviewRating, 5);
  });
});
