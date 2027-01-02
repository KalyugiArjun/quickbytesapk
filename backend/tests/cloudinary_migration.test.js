import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import Restaurant from '../models/Restaurant.js';
import MenuItem from '../models/MenuItem.js';
import Category from '../models/Category.js';
import User from '../models/User.js';
import {
  isBase64ImageUri,
  validateImageUrlField,
  toCloudinaryThumbUrl,
  uploadBufferToCloudinary
} from '../utils/cloudinary.js';
import { runImageMigration } from '../utils/migrateImagesToCloudinary.js';
import { getAllMenuItems, createMenuItem, updateMenuItem } from '../controllers/menuController.js';
import { updateRestaurant } from '../controllers/restaurantController.js';
import { createCategory } from '../controllers/categoryController.js';
import { register, updateProfile } from '../controllers/authController.js';
import { validateMemoryImage } from '../middleware/upload.js';

const VALID_PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52
]);
const VALID_PNG_DATA_URI = `data:image/png;base64,${VALID_PNG_BYTES.toString('base64')}`;

const makeMockRes = () => {
  const res = {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) { res.headers[k] = v; },
    status(c) { res.statusCode = c; return res; },
    json(b) { res.body = b; return res; }
  };
  return res;
};

let mongo;
let origFetch;
let origCloudinaryUrl;

describe('Cloudinary helpers, base64 rejection, migration & distance-first limit', () => {
  before(async () => {
    origFetch = globalThis.fetch;
    origCloudinaryUrl = process.env.CLOUDINARY_URL;
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-cloudinary';
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
  });

  after(async () => {
    globalThis.fetch = origFetch;
    if (origCloudinaryUrl === undefined) delete process.env.CLOUDINARY_URL;
    else process.env.CLOUDINARY_URL = origCloudinaryUrl;
    await mongoose.disconnect();
    await mongo.stop();
  });

  beforeEach(async () => {
    await Promise.all([
      Restaurant.deleteMany({}),
      MenuItem.deleteMany({}),
      Category.deleteMany({}),
      User.deleteMany({})
    ]);
    // Set dummy local-only Cloudinary URL for mocked fetch tests
    process.env.CLOUDINARY_URL = 'cloudinary://testkey123:testsecret456@demo-cloud';
  });

  it('validates image URLs, blocks base64 & unsafe schemes, and transforms Cloudinary thumbs', () => {
    assert.equal(isBase64ImageUri(VALID_PNG_DATA_URI), true);
    assert.equal(isBase64ImageUri('https://res.cloudinary.com/demo/image/upload/v1/a.jpg'), false);

    assert.equal(validateImageUrlField(VALID_PNG_DATA_URI, 'image').ok, false);
    assert.equal(validateImageUrlField('javascript:alert(1)', 'image').ok, false);
    assert.equal(validateImageUrlField('http://insecure.example/a.jpg', 'image').ok, false);
    assert.equal(validateImageUrlField('https://res.cloudinary.com/demo/image/upload/v1/a.jpg', 'image').ok, true);
    assert.equal(validateImageUrlField('/uploads/legacy.jpg', 'image').ok, true);
    assert.equal(validateImageUrlField('', 'image').ok, true);

    const raw = 'https://res.cloudinary.com/demo/image/upload/v123/thequickbites/dishes/abc.jpg';
    const thumb = toCloudinaryThumbUrl(raw, 400);
    assert.equal(thumb, 'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_400/v123/thequickbites/dishes/abc.jpg');
    assert.equal(toCloudinaryThumbUrl(thumb, 400), thumb);
    assert.equal(toCloudinaryThumbUrl(VALID_PNG_DATA_URI, 400), VALID_PNG_DATA_URI);
  });

  it('never leaks CLOUDINARY_URL or secrets when upload fails or is unconfigured', async () => {
    delete process.env.CLOUDINARY_URL;
    await assert.rejects(
      () => uploadBufferToCloudinary(VALID_PNG_BYTES),
      (err) => err.statusCode === 503 && !/cloudinary:\/\//i.test(err.message)
    );
  });

  it('validates magic bytes on in-memory uploads', () => {
    const res = makeMockRes();
    let nextCalled = false;
    validateMemoryImage(
      { file: { buffer: Buffer.from('<script>alert(1)</script>') } },
      res,
      () => { nextCalled = true; }
    );
    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 400);

    const okRes = makeMockRes();
    validateMemoryImage(
      { file: { buffer: VALID_PNG_BYTES } },
      okRes,
      () => { nextCalled = true; }
    );
    assert.equal(nextCalled, true);
  });

  it('rejects new base64 images on menu, restaurant, category, profile, and register APIs', async () => {
    const vendor = await User.create({
      name: 'V', email: 'v@cloud.test', password: 'password123', role: 'vendor', phone: '9999999999'
    });
    const rest = await Restaurant.create({
      ownerId: vendor._id, name: 'Stall', isApproved: true, verificationStatus: 'verified', isOpen: true
    });
    const item = await MenuItem.create({
      restaurantId: rest._id, name: 'Legacy Dish', description: 'Tasty legacy dish', price: 100, image: VALID_PNG_DATA_URI
    });

    const r1 = makeMockRes();
    await createMenuItem({ user: vendor, body: { name: 'New', price: 50, image: VALID_PNG_DATA_URI } }, r1, (e) => { throw e; });
    assert.equal(r1.statusCode, 400);

    const r2 = makeMockRes();
    await updateMenuItem({ user: vendor, params: { id: item._id }, body: { image: VALID_PNG_DATA_URI } }, r2, (e) => { throw e; });
    assert.equal(r2.statusCode, 400);

    const r3 = makeMockRes();
    await updateRestaurant({ user: vendor, body: { bannerImage: VALID_PNG_DATA_URI } }, r3, (e) => { throw e; });
    assert.equal(r3.statusCode, 400);

    const r4 = makeMockRes();
    await createCategory({ body: { name: 'Chaat', image: VALID_PNG_DATA_URI } }, r4, (e) => { throw e; });
    assert.equal(r4.statusCode, 400);

    const r5 = makeMockRes();
    await updateProfile({ user: { id: vendor._id }, body: { avatar: VALID_PNG_DATA_URI } }, r5, (e) => { throw e; });
    assert.equal(r5.statusCode, 400);

    const r6 = makeMockRes();
    await register({
      body: { name: 'New V', email: 'nv@cloud.test', role: 'vendor', restaurantName: 'S2', bannerImage: VALID_PNG_DATA_URI }
    }, r6, (e) => { throw e; });
    assert.equal(r6.statusCode, 400);

    // Existing legacy base64 record still returns cleanly in GET /api/menu!
    const rList = makeMockRes();
    await getAllMenuItems({ query: {} }, rList, (e) => { throw e; });
    assert.equal(rList.statusCode, 200);
    assert.equal(rList.body.items[0].image, VALID_PNG_DATA_URI);
  });

  it('uploads vendor registration multipart banner to Cloudinary and stores HTTPS URL', async () => {
    let uploadCalls = 0;
    globalThis.fetch = async (url, init) => {
      assert.match(String(url), /api\.cloudinary\.com\/v1_1\/demo-cloud\/image\/upload/);
      uploadCalls += 1;
      return new Response(
        JSON.stringify({
          secure_url: 'https://res.cloudinary.com/demo-cloud/image/upload/v1/thequickbites/restaurants/reg1.png',
          public_id: 'thequickbites/restaurants/reg1',
          width: 720, height: 360, format: 'png', bytes: VALID_PNG_BYTES.length
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const res = makeMockRes();
    await register(
      {
        body: { name: 'New Vendor', email: 'vendor.new@cloud.test', role: 'vendor', restaurantName: 'Cloud Stall', phone: '9876543210' },
        file: { buffer: VALID_PNG_BYTES, mimetype: 'image/png', originalname: 'banner.png' }
      },
      res,
      (e) => { throw e; }
    );
    assert.equal(res.statusCode, 201);
    assert.equal(uploadCalls, 1);
    const created = await Restaurant.findOne({ email: 'vendor.new@cloud.test' }).lean();
    assert.equal(created.bannerImage, 'https://res.cloudinary.com/demo-cloud/image/upload/v1/thequickbites/restaurants/reg1.png');

    // Duplicate email must NOT trigger a Cloudinary upload!
    const dupRes = makeMockRes();
    await register(
      {
        body: { name: 'Dup', email: 'vendor.new@cloud.test', role: 'vendor', restaurantName: 'Dup Stall' },
        file: { buffer: VALID_PNG_BYTES, mimetype: 'image/png', originalname: 'banner.png' }
      },
      dupRes,
      (e) => { throw e; }
    );
    assert.equal(dupRes.statusCode, 400);
    assert.equal(uploadCalls, 1);
  });

  it('migration script dry-runs safely, refuses unverified URLs, migrates on HTTP 200, and is idempotent', async () => {
    const owner = await User.create({
      name: 'Owner', email: 'o@cloud.test', password: 'password123', role: 'vendor', avatar: VALID_PNG_DATA_URI
    });
    const rest = await Restaurant.create({
      ownerId: owner._id, name: 'Old Stall', bannerImage: VALID_PNG_DATA_URI, isApproved: true, isOpen: true
    });
    const dish = await MenuItem.create({
      restaurantId: rest._id, name: 'Old Dish', description: 'Old base64 dish', price: 99, image: VALID_PNG_DATA_URI
    });
    const cat = await Category.create({ name: 'Momos', image: VALID_PNG_DATA_URI });

    let uploads = 0;
    const silent = { log() {}, error() {} };
    globalThis.fetch = async () => { throw new Error('Must not call fetch in dry-run!'); };

    // 1. Dry-run: zero uploads, zero DB writes
    const dry = await runImageMigration({ apply: false, logger: silent });
    assert.equal(dry.scanned, 4);
    assert.equal(dry.migrated, 0);
    assert.equal((await MenuItem.findById(dish._id).lean()).image, VALID_PNG_DATA_URI);

    // 2. Apply when URL verification returns 404 -> DB must remain untouched
    globalThis.fetch = async (url, init) => {
      if (String(url).includes('api.cloudinary.com')) {
        uploads += 1;
        return new Response(
          JSON.stringify({ secure_url: `https://res.cloudinary.com/demo-cloud/image/upload/v1/x${uploads}.png`, public_id: `x${uploads}`, bytes: 16 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('', { status: 404 });
    };
    const failRun = await runImageMigration({ apply: true, logger: silent });
    assert.equal(failRun.failed, 4);
    assert.equal(failRun.migrated, 0);
    assert.equal((await MenuItem.findById(dish._id).lean()).image, VALID_PNG_DATA_URI);

    // 3. Apply when verification returns 200 -> replaces all 4 DB fields with HTTPS URLs
    uploads = 0;
    globalThis.fetch = async (url, init) => {
      if (String(url).includes('api.cloudinary.com')) {
        uploads += 1;
        return new Response(
          JSON.stringify({ secure_url: `https://res.cloudinary.com/demo-cloud/image/upload/v1/ok_${uploads}.png`, public_id: `ok_${uploads}`, bytes: 16 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('', { status: 200 });
    };
    const okRun = await runImageMigration({ apply: true, logger: silent });
    assert.equal(okRun.migrated, 4);
    assert.equal(okRun.failed, 0);
    assert.match((await MenuItem.findById(dish._id).lean()).image, /^https:\/\/res\.cloudinary\.com\//);
    assert.match((await Restaurant.findById(rest._id).lean()).bannerImage, /^https:\/\/res\.cloudinary\.com\//);
    assert.match((await Category.findById(cat._id).lean()).image, /^https:\/\/res\.cloudinary\.com\//);
    assert.match((await User.findById(owner._id).lean()).avatar, /^https:\/\/res\.cloudinary\.com\//);

    // 4. Re-run is completely idempotent (0 scanned, 0 uploaded)
    uploads = 0;
    const rerun = await runImageMigration({ apply: true, logger: silent });
    assert.equal(rerun.scanned, 0);
    assert.equal(uploads, 0);
  });

  it('sorts GET /api/menu by restaurant distance BEFORE applying limit=1', async () => {
    const u = await User.create({ name: 'U', email: 'u@geo.test', password: 'password123', role: 'vendor' });
    const nearRest = await Restaurant.create({
      ownerId: u._id, name: 'Near Stall', isApproved: true, isOpen: true, latitude: 26.8505, longitude: 80.9905
    });
    const farRest = await Restaurant.create({
      ownerId: u._id, name: 'Far Stall', isApproved: true, isOpen: true, latitude: 26.9500, longitude: 81.1000
    });
    await MenuItem.create({ restaurantId: farRest._id, name: 'Far Priority Dish', description: 'Far dish', price: 100, homePriority: 999, isAvailable: true, showOnHome: true });
    await MenuItem.create({ restaurantId: nearRest._id, name: 'Near Dish', description: 'Near dish', price: 80, homePriority: 1, isAvailable: true, showOnHome: true });

    const res = makeMockRes();
    await getAllMenuItems(
      { query: { homeOnly: 'true', limit: '1', lat: '26.8500', lng: '80.9900' } },
      res,
      (e) => { throw e; }
    );
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.items.length, 1);
    assert.equal(res.body.items[0].name, 'Near Dish');
    assert.equal(res.body.total, 2);
    assert.equal(res.body.hasMore, true);
  });
});
