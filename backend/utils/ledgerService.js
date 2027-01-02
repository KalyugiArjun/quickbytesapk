import LedgerEntry from '../models/LedgerEntry.js';
import Order from '../models/Order.js';

export const round2 = (n) => Number((Number(n) || 0).toFixed(2));

/**
 * Launch default commission rate is 0% (free launch).
 * Can be raised later via DEFAULT_COMMISSION_RATE env var or per-stall Admin setting
 * without changing any ledger or payout code.
 */
export const getDefaultCommissionRate = () => {
  const raw = process.env.DEFAULT_COMMISSION_RATE;
  if (raw === undefined || raw === null || String(raw).trim() === '') return 0;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= 100 ? parsed : 0;
};

/**
 * Online payment methods (CARD, WALLET) are hidden/disabled at launch
 * until a verified payment gateway is connected.
 * Set ENABLE_ONLINE_PAYMENTS=true in env to re-enable later.
 */
export const isOnlinePaymentsEnabled = () => {
  return String(process.env.ENABLE_ONLINE_PAYMENTS || '').trim().toLowerCase() === 'true';
};

/**
 * Returns true when the customer pays the vendor directly (COD or pay-to-vendor UPI),
 * meaning the platform does NOT hold the order total and must NOT credit payout balance.
 */
export const isDirectToVendorPayment = (order) => {
  if (!order) return true;
  if (order.paymentCollection === 'platform') return false;
  if (order.paymentCollection === 'vendor_direct') return true;
  const method = String(order.paymentMethod || 'COD').toUpperCase();
  return method === 'COD' || method === 'UPI';
};

export const resolveCommissionRate = (restaurant, siteConfigRate) => {
  const restRate = restaurant?.commissionRate;
  if (restRate !== undefined && restRate !== null && Number.isFinite(Number(restRate)) && Number(restRate) >= 0) {
    return Number(restRate);
  }
  if (siteConfigRate !== undefined && siteConfigRate !== null && Number.isFinite(Number(siteConfigRate)) && Number(siteConfigRate) >= 0) {
    return Number(siteConfigRate);
  }
  return getDefaultCommissionRate();
};

/**
 * Appends an immutable LedgerEntry when an order is delivered.
 * - Direct-to-vendor (COD / UPI on delivery): NEVER creates positive payout balance.
 *   Records `type: 'commission_due'` with `commissionOwed: platformCommission`
 *   and `netAmount: -platformCommission` (0 when commission rate is 0%).
 * - Platform-collected (legacy WALLET / future gateway): records `type: 'order_credit'`
 *   with positive vendor net payout balance.
 * Idempotent via unique partial index `{ orderId: 1, type: 1 }`.
 */
export const recordDeliveredOrderLedger = async (order, restaurant, noteSuffix = '') => {
  try {
    const grossFoodAmount = round2(order.subtotal || order.totalAmount || 0);
    const packagingCharges = round2(order.packagingCharges || 0);
    const restaurantDiscount = round2(order.restaurantDiscount || 0);
    const platformDiscount = round2(order.platformDiscount || 0);
    const commissionRate = resolveCommissionRate(restaurant);
    const taxableBase = Math.max(0, grossFoodAmount - restaurantDiscount);
    const platformCommission = round2((taxableBase * commissionRate) / 100);
    const commissionTax = 0;

    const isDirect = isDirectToVendorPayment(order);
    const suffix = noteSuffix ? ` (${noteSuffix})` : '';

    if (isDirect) {
      await LedgerEntry.create({
        restaurantId: order.restaurantId,
        orderId: order._id,
        orderNumber: order.orderNumber,
        type: 'commission_due',
        paymentCollection: 'vendor_direct',
        grossFoodAmount,
        packagingCharges,
        restaurantDiscount,
        platformDiscount,
        commissionRate,
        platformCommission,
        commissionTax,
        commissionOwed: platformCommission,
        refundDeduction: 0,
        netAmount: platformCommission > 0 ? -platformCommission : 0,
        note: `Order #${order.orderNumber} delivered — direct vendor collection (${order.paymentMethod})${suffix}`
      });
      return { isDirect: true, platformCommission, netAmount: platformCommission > 0 ? -platformCommission : 0 };
    }

    const netAmount = round2(
      grossFoodAmount + packagingCharges - restaurantDiscount - platformCommission - commissionTax
    );
    await LedgerEntry.create({
      restaurantId: order.restaurantId,
      orderId: order._id,
      orderNumber: order.orderNumber,
      type: 'order_credit',
      paymentCollection: 'platform',
      grossFoodAmount,
      packagingCharges,
      restaurantDiscount,
      platformDiscount,
      commissionRate,
      platformCommission,
      commissionTax,
      commissionOwed: 0,
      refundDeduction: 0,
      netAmount,
      note: `Order #${order.orderNumber} delivered — platform settled${suffix}`
    });
    return { isDirect: false, platformCommission, netAmount };
  } catch (ledgerErr) {
    if (ledgerErr?.code !== 11000) {
      console.error('Ledger entry creation error:', ledgerErr.message);
    }
    return null;
  }
};

/**
 * Computes vendor earnings, direct collections, commission owed by vendor,
 * and TRUE withdrawable platform payout balance.
 *
 * Direct-to-vendor orders (COD / direct UPI) are NEVER counted as withdrawable payout balance.
 */
export const computeVendorFinancialSummary = (restaurant, deliveredOrders = []) => {
  const commissionRate = resolveCommissionRate(restaurant);
  let grossRevenue = 0;
  let directCollectionRevenue = 0;
  let platformCollectedGross = 0;
  let commissionOwed = 0;
  let commissionOnPlatform = 0;
  let platformCreditTotal = 0;

  for (const o of deliveredOrders) {
    const amt = Number(o.totalAmount) || 0;
    const base = Math.max(0, Number(o.subtotal || amt) - Number(o.restaurantDiscount || 0));
    const comm = round2((base * commissionRate) / 100);
    grossRevenue += amt;

    if (isDirectToVendorPayment(o)) {
      directCollectionRevenue += amt;
      commissionOwed += comm;
    } else {
      platformCollectedGross += amt;
      commissionOnPlatform += comm;
      const pkg = Number(o.packagingCharges || 0);
      const restDisc = Number(o.restaurantDiscount || 0);
      platformCreditTotal += Math.max(0, base + pkg - comm);
      void restDisc;
    }
  }

  grossRevenue = round2(grossRevenue);
  directCollectionRevenue = round2(directCollectionRevenue);
  platformCollectedGross = round2(platformCollectedGross);
  commissionOwed = round2(commissionOwed);
  commissionOnPlatform = round2(commissionOnPlatform);
  const totalCommission = round2(commissionOwed + commissionOnPlatform);
  platformCreditTotal = round2(platformCreditTotal);
  const withdrawnAmount = round2(restaurant?.withdrawnAmount || 0);
  // Signed balance: negative when vendor over-withdrew legacy COD/UPI money or owes commission.
  // Never hide over-withdrawn amounts behind Math.max(0, ...).
  const rawBalance = round2(platformCreditTotal - withdrawnAmount - commissionOwed);
  const overdrawnAmount = rawBalance < 0 ? round2(-rawBalance) : 0;
  const availableBalance = Math.max(0, rawBalance);
  const netEarnings = round2(grossRevenue - totalCommission);

  return {
    commissionRate,
    grossRevenue,
    directCollectionRevenue,
    platformCollectedGross,
    commissionOwed,
    commissionOnPlatform,
    commissionPaid: totalCommission,
    netEarnings,
    platformCreditTotal,
    withdrawnAmount,
    rawBalance,
    overdrawnAmount,
    availableBalance
  };
};

/**
 * Append-only ledger correction for legacy `order_credit` entries that were wrongly
 * created for direct-to-vendor (COD / UPI) orders.
 * NEVER edits or deletes existing LedgerEntry documents.
 * Protected against duplicate runs by the unique `{ orderId: 1, type: 1 }` partial index.
 * Supports `dryRun: true` to preview what would be inserted without modifying MongoDB.
 */
export const appendLegacyDirectCorrectionEntries = async ({ restaurantId, dryRun = false } = {}) => {
  const query = { type: 'order_credit' };
  if (restaurantId) query.restaurantId = restaurantId;

  const creditEntries = await LedgerEntry.find(query).lean();
  let createdCount = 0;
  let skippedCount = 0;
  const createdEntries = [];
  const wouldCreate = [];

  for (const entry of creditEntries) {
    if (!entry.orderId) {
      skippedCount += 1;
      continue;
    }
    const order = await Order.findById(entry.orderId)
      .select('orderNumber paymentMethod paymentCollection')
      .lean();
    if (!order || !isDirectToVendorPayment(order)) {
      skippedCount += 1;
      continue;
    }

    // Reversal math:
    // Old wrong entry credited `+(gross - comm)`.
    // Vendor actually holds `gross` directly, so vendor net ledger position must be `-comm`.
    // Therefore adjustment = `-comm - (gross - comm) = -gross = -(netAmount + comm)`.
    const oldNet = round2(entry.netAmount || 0);
    const oldComm = round2(entry.platformCommission || 0);
    const adjustmentNet = round2(-(oldNet + oldComm));
    const docData = {
      restaurantId: entry.restaurantId,
      orderId: entry.orderId,
      orderNumber: entry.orderNumber || order.orderNumber || '',
      type: 'adjustment',
      paymentCollection: 'vendor_direct',
      grossFoodAmount: round2(entry.grossFoodAmount || 0),
      packagingCharges: round2(entry.packagingCharges || 0),
      restaurantDiscount: round2(entry.restaurantDiscount || 0),
      platformDiscount: round2(entry.platformDiscount || 0),
      commissionRate: Number(entry.commissionRate || 0),
      platformCommission: oldComm,
      commissionTax: round2(entry.commissionTax || 0),
      commissionOwed: oldComm,
      refundDeduction: 0,
      netAmount: adjustmentNet,
      note: `Correction for direct-to-vendor order #${order.orderNumber || entry.orderNumber} (${order.paymentMethod}): reversed payout credit of ₹${oldNet.toFixed(2)}`
    };

    if (dryRun) {
      const existingAdj = await LedgerEntry.findOne({ orderId: entry.orderId, type: 'adjustment' })
        .select('_id')
        .lean();
      if (existingAdj) {
        skippedCount += 1;
      } else {
        wouldCreate.push({
          ...docData,
          paymentMethod: order.paymentMethod,
          oldNetAmount: oldNet
        });
      }
      continue;
    }

    try {
      const adj = await LedgerEntry.create(docData);
      createdCount += 1;
      createdEntries.push(adj);
    } catch (err) {
      if (err?.code === 11000) {
        skippedCount += 1; // Already corrected earlier
      } else {
        throw err;
      }
    }
  }

  return {
    dryRun: Boolean(dryRun),
    createdCount,
    wouldCreateCount: wouldCreate.length,
    skippedCount,
    entries: createdEntries,
    wouldCreate
  };
};
