import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import Restaurant from '../models/Restaurant.js';
import MenuItem from '../models/MenuItem.js';
import User from '../models/User.js';
import Review from '../models/Review.js';
import {
  getAllRestaurants,
  getRestaurantById,
  getVendorRestaurant,
  getAllRestaurantsAdmin
} from '../controllers/restaurantController.js';
import { getAllMenuItems } from '../controllers/menuController.js';
import { getRestaurantReviews } from '../controllers/reviewController.js';

const FORBIDDEN_PUBLIC_FIELDS = [
  'payouts',
  'withdrawnAmount',
  'commissionRate',
  'fssaiNumber',
  'panNumber',
  'bankAccountLast4',
  'upiId',
  'email',
  'ownerId',
  'verificationNotes'
];

const assertNoPrivateFields = (obj, label) => {
  for (const field of FORBIDDEN_PUBLIC_FIELDS) {
    assert.equal(
      Object.prototype.hasOwnProperty.call(obj, field),
      false,
      `${label} must NOT expose private field "${field}"`
    );
  }
};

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

describe('Public restaurant field allowlist hotfix', () => {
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
      Restaurant.deleteMany({}),
      MenuItem.deleteMany({}),
      User.deleteMany({}),
      Review.deleteMany({})
    ]);
  });

  it('strips payouts, withdrawnAmount, balances, commission, KYC, upiId, email, ownerId from all public endpoints while keeping owner/admin intact', async () => {
    const owner = await User.create({
      name: 'Owner',
      email: 'owner@hotfix.test',
      password: 'password123',
      role: 'vendor',
      phone: '9876543210'
    });
    const customer = await User.create({
      name: 'Cust',
      email: 'cust@hotfix.test',
      password: 'password123',
      role: 'customer',
      phone: '9123456789'
    });
    const rest = await Restaurant.create({
      ownerId: owner._id,
      name: 'Secret Kitchen',
      email: 'secret@kitchen.test',
      upiId: 'secret@okhdfc',
      commissionRate: 10,
      withdrawnAmount: 1500,
      payouts: [{ payoutId: 'PO-1', amount: 1500, status: 'Completed' }],
      fssaiNumber: 'FSSAI1234567890',
      panNumber: 'ABCDE1234F',
      bankAccountLast4: '4321',
      verificationNotes: 'Internal KYC note',
      isApproved: true,
      verificationStatus: 'verified',
      isOpen: true,
      isAcceptingOrders: true,
      latitude: 26.85,
      longitude: 80.99
    });
    await MenuItem.create({
      restaurantId: rest._id,
      name: 'Paneer Tikka',
      description: 'Smoky paneer tikka',
      price: 180,
      isAvailable: true
    });
    await Review.create({
      restaurantId: rest._id,
      customerId: customer._id,
      customerName: 'Cust',
      rating: 5,
      comment: 'Great!'
    });

    // 1. Public GET /api/restaurants (non-geo)
    const listRes = makeRes();
    await getAllRestaurants({ query: {} }, listRes, (e) => { throw e; });
    assert.equal(listRes.statusCode, 200);
    assert.equal(listRes.body.data.length, 1);
    assertNoPrivateFields(listRes.body.data[0], 'GET /api/restaurants');
    assert.equal(listRes.body.data[0].name, 'Secret Kitchen');

    // 2. Public GET /api/restaurants (with geo)
    const geoRes = makeRes();
    await getAllRestaurants({ query: { lat: '26.85', lng: '80.99' } }, geoRes, (e) => { throw e; });
    assert.equal(geoRes.statusCode, 200);
    assert.equal(geoRes.body.data.length, 1);
    assertNoPrivateFields(geoRes.body.data[0], 'GET /api/restaurants?lat=&lng=');
    assert.equal(typeof geoRes.body.data[0].distanceKm, 'number');

    // 3. Public GET /api/restaurants/:id
    const detailRes = makeRes();
    await getRestaurantById({ params: { id: rest._id }, query: { lat: '26.85', lng: '80.99' } }, detailRes, (e) => { throw e; });
    assert.equal(detailRes.statusCode, 200);
    assertNoPrivateFields(detailRes.body.restaurant, 'GET /api/restaurants/:id');
    assert.equal(detailRes.body.restaurant.name, 'Secret Kitchen');

    // 4. Public GET /api/menu (populated restaurantId)
    const menuRes = makeRes();
    await getAllMenuItems({ query: {} }, menuRes, (e) => { throw e; });
    assert.equal(menuRes.statusCode, 200);
    assert.equal(menuRes.body.items.length, 1);
    assertNoPrivateFields(menuRes.body.items[0].restaurantId, 'GET /api/menu populated restaurantId');

    // 5. Public GET /api/reviews/restaurant/:restaurantId
    const reviewRes = makeRes();
    await getRestaurantReviews({ params: { restaurantId: rest._id } }, reviewRes, (e) => { throw e; });
    assert.equal(reviewRes.statusCode, 200);
    assert.equal(reviewRes.body.reviews.length, 1);
    assertNoPrivateFields(reviewRes.body.reviews[0], 'GET /api/reviews/restaurant/:id');

    // 6. Owner endpoint MUST still work and return payouts/withdrawnAmount/commissionRate
    const ownerRes = makeRes();
    await getVendorRestaurant({ user: owner }, ownerRes, (e) => { throw e; });
    assert.equal(ownerRes.statusCode, 200);
    assert.equal(ownerRes.body.restaurant.withdrawnAmount, 1500);
    assert.equal(ownerRes.body.restaurant.payouts.length, 1);
    assert.equal(ownerRes.body.restaurant.commissionRate, 10);

    // 7. Admin endpoint MUST still work and return payouts/withdrawnAmount/commissionRate
    const adminRes = makeRes();
    await getAllRestaurantsAdmin({ query: {} }, adminRes, (e) => { throw e; });
    assert.equal(adminRes.statusCode, 200);
    assert.equal(adminRes.body.restaurants[0].withdrawnAmount, 1500);
    assert.equal(adminRes.body.restaurants[0].payouts.length, 1);
  });
});
