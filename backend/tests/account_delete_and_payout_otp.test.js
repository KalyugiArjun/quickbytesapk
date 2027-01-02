import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import User from '../models/User.js';
import Restaurant from '../models/Restaurant.js';
import MenuItem from '../models/MenuItem.js';
import Order from '../models/Order.js';
import { sendDeleteAccountOtp, deleteMyAccount, register } from '../controllers/authController.js';
import {
  updateRestaurant,
  getAllRestaurants,
  sendVendorPayoutOtp,
  requestVendorPayout
} from '../controllers/restaurantController.js';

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

describe('OTP account deletion & Bank/UPI OTP-verified vendor payout', () => {
  before(async () => {
    process.env.JWT_SECRET = 'test-jwt-secret-del-payout';
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
  });

  after(async () => {
    await mongoose.disconnect();
    await mongo.stop();
  });

  beforeEach(async () => {
    process.env.NODE_ENV = 'test';
    delete process.env.BREVO_API_KEY;
    delete process.env.RESEND_API_KEY;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    await Promise.all([
      User.deleteMany({}),
      Restaurant.deleteMany({}),
      MenuItem.deleteMany({}),
      Order.deleteMany({})
    ]);
  });

  it('requires valid OTP to delete customer account and frees email for re-registration', async () => {
    const cust = await User.create({
      name: 'Abhay',
      email: 'abhay@test.com',
      password: 'password123',
      role: 'customer'
    });

    // Send OTP
    const sendRes = makeRes();
    await sendDeleteAccountOtp({ user: cust, body: {} }, sendRes, (e) => { throw e; });
    assert.equal(sendRes.statusCode, 200);
    const otp = sendRes.body.devOtp;
    assert.ok(otp);

    // Wrong OTP rejected
    const badRes = makeRes();
    await deleteMyAccount({ user: cust, body: { otp: '000000' } }, badRes, (e) => { throw e; });
    assert.equal(badRes.statusCode, 401);
    assert.ok(await User.findById(cust._id));

    // Correct OTP deletes account & frees email
    const delRes = makeRes();
    await deleteMyAccount({ user: cust, body: { otp } }, delRes, (e) => { throw e; });
    assert.equal(delRes.statusCode, 200);
    assert.equal(await User.findOne({ email: 'abhay@test.com' }), null);

    // Same email can now register fresh!
    const reReg = makeRes();
    await register(
      { body: { name: 'Abhay New', email: 'abhay@test.com', phone: '9876543210', role: 'customer' } },
      reReg,
      (e) => { throw e; }
    );
    assert.equal(reReg.statusCode, 201);
  });

  it('cascade-deletes vendor stall & dishes on OTP deletion and blocks admin self-delete', async () => {
    const vendor = await User.create({
      name: 'V', email: 'v@del.test', password: 'password123', role: 'vendor'
    });
    const rest = await Restaurant.create({
      ownerId: vendor._id, name: 'V Stall', isApproved: true, isOpen: true
    });
    await MenuItem.create({
      restaurantId: rest._id, name: 'Samosa', description: 'Crispy', price: 30
    });

    const sendRes = makeRes();
    await sendDeleteAccountOtp({ user: vendor, body: {} }, sendRes, (e) => { throw e; });
    const delRes = makeRes();
    await deleteMyAccount({ user: vendor, body: { otp: sendRes.body.devOtp } }, delRes, (e) => { throw e; });
    assert.equal(delRes.statusCode, 200);
    assert.equal(await User.findById(vendor._id), null);
    assert.equal(await Restaurant.findById(rest._id), null);
    assert.equal(await MenuItem.countDocuments({ restaurantId: rest._id }), 0);

    const admin = await User.create({
      name: 'Admin', email: 'admin@del.test', password: 'password123', role: 'admin'
    });
    const adminRes = makeRes();
    await sendDeleteAccountOtp({ user: admin, body: {} }, adminRes, (e) => { throw e; });
    assert.equal(adminRes.statusCode, 403);
  });

  it('saves Bank/UPI payout details privately (masked, never public) and verifies OTP on bank withdrawal', async () => {
    const vendor = await User.create({
      name: 'Bank Vendor', email: 'bank@vendor.test', password: 'password123', role: 'vendor'
    });
    const rest = await Restaurant.create({
      ownerId: vendor._id, name: 'Bank Stall', isApproved: true, verificationStatus: 'verified', isOpen: true
    });

    const saveRes = makeRes();
    await updateRestaurant(
      {
        user: vendor,
        body: {
          bankAccountHolder: 'Bank Vendor',
          bankAccountNumber: '123456789012',
          bankIfsc: 'hdfc0001234',
          bankName: 'HDFC Bank',
          upiId: 'bank@okhdfc'
        }
      },
      saveRes,
      (e) => { throw e; }
    );
    assert.equal(saveRes.statusCode, 200);
    const saved = await Restaurant.findById(rest._id).select('+bankAccountNumber +bankAccountLast4').lean();
    assert.equal(saved.bankAccountLast4, '9012');
    assert.equal(saved.bankIfsc, 'HDFC0001234');

    // Public list MUST NOT leak bank fields
    const pubRes = makeRes();
    await getAllRestaurants({ query: {} }, pubRes, (e) => { throw e; });
    const pub = pubRes.body.data[0];
    assert.equal('bankAccountNumber' in pub, false);
    assert.equal('bankAccountLast4' in pub, false);
    assert.equal('bankIfsc' in pub, false);
    assert.equal('upiId' in pub, false);

    // Seed delivered platform-collected WALLET order (₹500)
    await Order.create({
      orderNumber: 'QB-BK01',
      customerId: vendor._id,
      restaurantId: rest._id,
      items: [{ menuItemId: new mongoose.Types.ObjectId(), name: 'Thali', price: 500, quantity: 1 }],
      subtotal: 500,
      deliveryFee: 0,
      tax: 0,
      totalAmount: 500,
      deliveryAddress: { street: 'Main', city: 'Lucknow', zipCode: '226010', phone: '9876543210' },
      paymentMethod: 'WALLET',
      paymentCollection: 'platform',
      paymentStatus: 'paid',
      orderStatus: 'delivered'
    });

    // Missing OTP -> 400
    const noOtp = makeRes();
    await requestVendorPayout(
      { user: vendor, body: { amount: 250, method: 'bank' } },
      noOtp,
      (e) => { throw e; }
    );
    assert.equal(noOtp.statusCode, 400);

    // Send OTP -> verify & withdraw to Bank
    const otpRes = makeRes();
    await sendVendorPayoutOtp({ user: vendor, body: {} }, otpRes, (e) => { throw e; });
    assert.equal(otpRes.statusCode, 200);

    const okRes = makeRes();
    await requestVendorPayout(
      { user: vendor, body: { amount: 250, method: 'bank', otp: otpRes.body.devOtp } },
      okRes,
      (e) => { throw e; }
    );
    assert.equal(okRes.statusCode, 200);
    assert.match(okRes.body.payout.accountLabel, /HDFC Bank.*9012.*HDFC0001234/);
    assert.equal(okRes.body.availableBalance, 250);
  });
});
