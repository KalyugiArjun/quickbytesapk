import dotenv from 'dotenv';
import mongoose from 'mongoose';
import Restaurant from '../models/Restaurant.js';

dotenv.config();

/**
 * Sets `commissionRate: 0` for existing Restaurant documents that currently have
 * a non-zero (or missing) commissionRate.
 *
 * SAFETY GUARANTEES:
 * - Dry-run by default: lists affected restaurants and writes NOTHING.
 * - Pass `--apply` explicitly to update Restaurant documents.
 * - NEVER touches LedgerEntry, Order, User, or any other collection.
 * - Uses process.env.MONGODB_URI (no hardcoded credentials).
 *
 * Usage:
 *   Dry-run: node utils/setZeroCommission.js
 *   Apply:   node utils/setZeroCommission.js --apply
 */
const apply = process.argv.includes('--apply');
const mongoUri = (process.env.MONGODB_URI || '').trim();

if (!mongoUri) {
  console.error('ERROR: MONGODB_URI environment variable is not set.');
  process.exit(1);
}

const run = async () => {
  try {
    await mongoose.connect(mongoUri);
    const affected = await Restaurant.find({ commissionRate: { $ne: 0 } })
      .select('_id name commissionRate isApproved verificationStatus')
      .sort({ name: 1 })
      .lean();

    console.log(`Mode: ${apply ? 'APPLY (writing changes)' : 'DRY-RUN (no writes)'}`);
    console.log(`Restaurants with commissionRate != 0: ${affected.length}`);

    for (const r of affected) {
      console.log(
        `  - ${r._id} | ${r.name} | commissionRate: ${r.commissionRate ?? 'unset'} -> 0 | approved=${Boolean(r.isApproved)} (${r.verificationStatus || 'unknown'})`
      );
    }

    if (!apply) {
      console.log('\nDry-run complete. Re-run with --apply to update these restaurants.');
      console.log('LedgerEntry and all other collections remain completely untouched.');
      return;
    }

    if (affected.length === 0) {
      console.log('\nNothing to update — all restaurants already have commissionRate = 0.');
      return;
    }

    const result = await Restaurant.updateMany(
      { _id: { $in: affected.map((r) => r._id) } },
      { $set: { commissionRate: 0 } }
    );
    console.log(`\nUpdated ${result.modifiedCount} restaurant(s) to commissionRate: 0.`);
    console.log('LedgerEntry and all other collections were NOT touched.');
  } finally {
    await mongoose.disconnect();
  }
};

run().catch((err) => {
  console.error('Failed:', err.message);
  process.exit(1);
});
