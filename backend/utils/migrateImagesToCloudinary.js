import dotenv from 'dotenv';
import mongoose from 'mongoose';
import Restaurant from '../models/Restaurant.js';
import MenuItem from '../models/MenuItem.js';
import Category from '../models/Category.js';
import User from '../models/User.js';
import { hasValidImageMagicBytes } from '../middleware/upload.js';
import {
  isCloudinaryConfigured,
  parseBase64ImageUri,
  uploadBufferToCloudinary
} from './cloudinary.js';

dotenv.config();

/**
 * Migrates legacy base64 `data:image/*` fields in MongoDB to Cloudinary HTTPS URLs.
 *
 * SAFETY GUARANTEES:
 * - Dry-run by default: lists every matching document/field & byte size, writes NOTHING.
 * - Pass `--apply` explicitly to upload and replace DB fields.
 * - Safe to re-run (idempotent): skips any field that is already an HTTPS/non-data URL,
 *   and uses deterministic Cloudinary public_ids per document + field.
 * - Verifies each uploaded HTTPS URL responds with HTTP 200 BEFORE updating MongoDB.
 * - Never prints or logs MONGODB_URI or CLOUDINARY_URL.
 *
 * Usage:
 *   Dry-run: node utils/migrateImagesToCloudinary.js
 *   Apply:   node utils/migrateImagesToCloudinary.js --apply
 */
const TARGETS = [
  { name: 'restaurants', model: Restaurant, fields: ['bannerImage', 'logo'], folder: 'thequickbites/restaurants', labelField: 'name' },
  { name: 'menuItems', model: MenuItem, fields: ['image'], folder: 'thequickbites/dishes', labelField: 'name' },
  { name: 'categories', model: Category, fields: ['image'], folder: 'thequickbites/categories', labelField: 'name' },
  { name: 'users', model: User, fields: ['avatar'], folder: 'thequickbites/avatars', labelField: 'name' }
];

const DATA_URI_REGEX = /^\s*data:image\//i;

const verifyHttpsUrl = async (url) => {
  try {
    let res = await fetch(url, { method: 'HEAD' });
    if (res.ok) return { ok: true, status: res.status };
    // Some CDNs reject HEAD; fall back to lightweight GET check
    res = await fetch(url, { method: 'GET', headers: { Range: 'bytes=0-15' } });
    return { ok: res.ok || res.status === 206, status: res.status };
  } catch (err) {
    return { ok: false, status: 0, error: err.message };
  }
};

export const runImageMigration = async ({ apply = false, logger = console } = {}) => {
  if (apply && !isCloudinaryConfigured()) {
    throw new Error('CLOUDINARY_URL is not configured in environment.');
  }

  const summary = {
    mode: apply ? 'apply' : 'dry-run',
    scanned: 0,
    migrated: 0,
    skippedInvalid: 0,
    failed: 0,
    totalBase64Bytes: 0,
    items: []
  };

  for (const target of TARGETS) {
    for (const field of target.fields) {
      const docs = await target.model
        .find({ [field]: DATA_URI_REGEX })
        .select(`_id ${target.labelField} ${field}`)
        .lean();

      logger.log(`[${target.name}.${field}] Found ${docs.length} base64 image(s).`);

      for (const doc of docs) {
        summary.scanned += 1;
        const raw = doc[field];
        const parsed = parseBase64ImageUri(raw);
        const label = doc[target.labelField] || String(doc._id);
        if (!parsed || !hasValidImageMagicBytes(parsed.buffer)) {
          summary.skippedInvalid += 1;
          logger.log(`  - SKIP (invalid signature/URI): ${target.name}/${doc._id}.${field} (${label})`);
          continue;
        }

        const kb = (parsed.buffer.length / 1024).toFixed(1);
        summary.totalBase64Bytes += parsed.buffer.length;
        const publicId = `${target.name}_${String(doc._id)}_${field}`;

        if (!apply) {
          summary.items.push({
            collection: target.name,
            id: String(doc._id),
            field,
            label,
            mimeType: parsed.mimeType,
            bytes: parsed.buffer.length,
            publicId
          });
          logger.log(`  - WOULD MIGRATE: ${target.name}/${doc._id}.${field} (${label}) | ${parsed.mimeType} | ${kb} KB -> ${target.folder}/${publicId}`);
          continue;
        }

        try {
          const uploaded = await uploadBufferToCloudinary(parsed.buffer, {
            mimeType: parsed.mimeType,
            folder: target.folder,
            publicId,
            filename: `${publicId}.${parsed.ext}`
          });
          const check = await verifyHttpsUrl(uploaded.url);
          if (!check.ok) {
            summary.failed += 1;
            logger.error(`  - FAIL (verify HTTP ${check.status}): ${target.name}/${doc._id}.${field} — DB untouched.`);
            continue;
          }
          await target.model.updateOne({ _id: doc._id }, { $set: { [field]: uploaded.url } });
          summary.migrated += 1;
          summary.items.push({
            collection: target.name,
            id: String(doc._id),
            field,
            url: uploaded.url,
            bytesBefore: parsed.buffer.length,
            bytesAfter: uploaded.bytes
          });
          logger.log(`  - MIGRATED: ${target.name}/${doc._id}.${field} (${label}) | ${kb} KB -> ${uploaded.url}`);
        } catch (err) {
          summary.failed += 1;
          logger.error(`  - FAIL: ${target.name}/${doc._id}.${field} | ${err.message} — DB untouched.`);
        }
      }
    }
  }

  logger.log(
    `\nDone (${summary.mode}). Scanned: ${summary.scanned}, Migrated: ${summary.migrated}, Invalid skipped: ${summary.skippedInvalid}, Failed: ${summary.failed}, Total decoded size: ${(summary.totalBase64Bytes / 1024).toFixed(1)} KB`
  );
  return summary;
};

const isDirectRun = process.argv[1] && process.argv[1].endsWith('migrateImagesToCloudinary.js');
if (isDirectRun) {
  const apply = process.argv.includes('--apply');
  const mongoUri = String(process.env.MONGODB_URI || '').trim();
  if (!mongoUri) {
    console.error('ERROR: MONGODB_URI environment variable is not set.');
    process.exit(1);
  }
  if (apply && !isCloudinaryConfigured()) {
    console.error('ERROR: CLOUDINARY_URL environment variable is not set.');
    process.exit(1);
  }

  mongoose
    .connect(mongoUri)
    .then(async () => {
      console.log(`Mode: ${apply ? 'APPLY (uploading & updating DB)' : 'DRY-RUN (no uploads, no DB writes)'}`);
      await runImageMigration({ apply });
    })
    .catch((err) => {
      console.error('Migration failed:', err.message);
      process.exitCode = 1;
    })
    .finally(async () => {
      await mongoose.disconnect().catch(() => {});
    });
}
