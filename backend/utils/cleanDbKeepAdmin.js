import dotenv from 'dotenv';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Restaurant from '../models/Restaurant.js';
import MenuItem from '../models/MenuItem.js';
import Category from '../models/Category.js';
import Coupon from '../models/Coupon.js';
import Order from '../models/Order.js';
import OrderStatusHistory from '../models/OrderStatusHistory.js';
import LedgerEntry from '../models/LedgerEntry.js';
import Review from '../models/Review.js';
import Notification from '../models/Notification.js';
import Feedback from '../models/Feedback.js';
import SiteConfig from '../models/SiteConfig.js';

dotenv.config();

/**
 * Safely cleans ALL test/app collections for a fresh launch/testing reset
 * while strictly PRESERVING all `role: 'admin'` User accounts.
 *
 * SAFETY GUARANTEES:
 * - Dry-run by default: lists exact counts and preserved admin emails; writes NOTHING.
 * - Requires explicit `--confirm-wipe` flag to delete.
 * - Aborts immediately if 0 admin accounts exist (never locks you out).
 * - Never prints or logs MONGODB_URI.
 *
 * Usage:
 *   Preview: node utils/cleanDbKeepAdmin.js
 *   Wipe:    node utils/cleanDbKeepAdmin.js --confirm-wipe
 */
const COLLECTIONS = [
  ['restaurants', Restaurant],
  ['menuItems', MenuItem],
  ['categories', Category],
  ['coupons', Coupon],
  ['orders', Order],
  ['orderStatusHistory', OrderStatusHistory],
  ['ledgerEntries', LedgerEntry],
  ['reviews', Review],
  ['notifications', Notification],
  ['feedbacks', Feedback],
  ['siteConfigs', SiteConfig]
];

const run = async () => {
  const confirmWipe = process.argv.includes('--confirm-wipe');
  const mongoUri = String(process.env.MONGODB_URI || '').trim();
  if (!mongoUri) {
    console.error('ERROR: MONGODB_URI environment variable is not set.');
    process.exit(1);
  }

  await mongoose.connect(mongoUri);
  try {
    console.log(`Connected DB name: ${mongoose.connection.name}`);
    console.log(`Mode: ${confirmWipe ? 'CONFIRM-WIPE (deleting non-admin data)' : 'DRY-RUN (no deletes)'}`);

    const admins = await User.find({ role: 'admin' }).select('_id name email').lean();
    const nonAdminCount = await User.countDocuments({ role: { $ne: 'admin' } });

    console.log(`\nAdmin accounts PRESERVED (${admins.length}):`);
    for (const a of admins) {
      console.log(`  [KEEP] ${a.name || 'Admin'} <${a.email}> (${a._id})`);
    }
    if (admins.length === 0) {
      console.error('\nABORT: 0 admin accounts found! Refusing to wipe database.');
      process.exitCode = 1;
      return;
    }

    console.log(`\nDocuments to DELETE:`);
    console.log(`  - users (role != 'admin'): ${nonAdminCount}`);
    for (const [label, Model] of COLLECTIONS) {
      const count = await Model.countDocuments();
      console.log(`  - ${label}: ${count}`);
    }

    if (!confirmWipe) {
      console.log('\nDry-run complete. Zero documents deleted.');
      console.log('Re-run with --confirm-wipe ONLY after verifying the DB name & counts above.');
      return;
    }

    const userDel = await User.deleteMany({ role: { $ne: 'admin' } });
    console.log(`\nDeleted non-admin users: ${userDel.deletedCount}`);
    for (const [label, Model] of COLLECTIONS) {
      const res = await Model.deleteMany({});
      console.log(`Deleted ${label}: ${res.deletedCount}`);
    }

    const remainingAdmins = await User.countDocuments({ role: 'admin' });
    console.log(`\nClean complete! Remaining admin accounts: ${remainingAdmins}`);
  } finally {
    await mongoose.disconnect();
  }
};

run().catch((err) => {
  console.error('Failed:', err.message);
  process.exit(1);
});
