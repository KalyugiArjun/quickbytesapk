import dotenv from 'dotenv';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Restaurant from '../models/Restaurant.js';
import MenuItem from '../models/MenuItem.js';
import Order from '../models/Order.js';
import Review from '../models/Review.js';
import Notification from '../models/Notification.js';
import Feedback from '../models/Feedback.js';
import Coupon from '../models/Coupon.js';
import Category from '../models/Category.js';
import LedgerEntry from '../models/LedgerEntry.js';

dotenv.config();

const cleanTestData = async () => {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/quickbite';
  console.log('Connecting to MongoDB...');
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 8000 });
  console.log(`Connected: ${mongoose.connection.host}`);

  const results = await Promise.all([
    User.deleteMany({ role: { $ne: 'admin' } }),
    Restaurant.deleteMany({}),
    MenuItem.deleteMany({}),
    Order.deleteMany({}),
    Review.deleteMany({}),
    Notification.deleteMany({}),
    Feedback.deleteMany({}),
    Coupon.deleteMany({}),
    LedgerEntry.deleteMany({})
  ]);

  const [users, restaurants, menuItems, orders, reviews, notifications, feedbacks, coupons, ledgerEntries] = results;
  const adminCount = await User.countDocuments({ role: 'admin' });
  const categoryCount = await Category.countDocuments({});

  console.log('\n=== Database Clean Summary ===');
  console.log(`Deleted non-admin Users: ${users.deletedCount}`);
  console.log(`Deleted Restaurants:     ${restaurants.deletedCount}`);
  console.log(`Deleted MenuItems:       ${menuItems.deletedCount}`);
  console.log(`Deleted Orders:          ${orders.deletedCount}`);
  console.log(`Deleted Reviews:         ${reviews.deletedCount}`);
  console.log(`Deleted Notifications:   ${notifications.deletedCount}`);
  console.log(`Deleted Feedbacks:       ${feedbacks.deletedCount}`);
  console.log(`Deleted Coupons:         ${coupons.deletedCount}`);
  console.log(`Deleted LedgerEntries:   ${ledgerEntries.deletedCount}`);
  console.log(`Preserved Admin accounts: ${adminCount}`);
  console.log(`Preserved Categories:     ${categoryCount}`);

  await mongoose.disconnect();
  process.exit(0);
};

cleanTestData().catch((err) => {
  console.error('Clean failed:', err.message);
  process.exit(1);
});
