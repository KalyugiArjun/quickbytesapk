import mongoose from 'mongoose';

/**
 * Immutable financial ledger for TheQuickBites vendor settlements.
 * Duplicate entries for the same order/payout + type are blocked by unique partial indexes.
 */
const ledgerEntrySchema = new mongoose.Schema(
  {
    restaurantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: true,
      index: true
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: undefined
    },
    orderNumber: {
      type: String,
      default: ''
    },
    payoutId: {
      type: String,
      default: undefined
    },
    type: {
      type: String,
      enum: ['order_credit', 'commission_due', 'order_refund', 'payout_debit', 'adjustment'],
      required: true
    },
    paymentCollection: {
      type: String,
      enum: ['vendor_direct', 'platform'],
      default: 'platform'
    },
    // Detailed financial breakdown (all computed server-side)
    grossFoodAmount: { type: Number, default: 0 },
    packagingCharges: { type: Number, default: 0 },
    restaurantDiscount: { type: Number, default: 0 },
    platformDiscount: { type: Number, default: 0 },
    commissionRate: { type: Number, default: 0 },
    platformCommission: { type: Number, default: 0 },
    commissionTax: { type: Number, default: 0 },
    commissionOwed: { type: Number, default: 0 },
    refundDeduction: { type: Number, default: 0 },
    netAmount: { type: Number, required: true }, // + for platform payout credit, - for debit/commission owed/refund
    note: { type: String, default: '' }
  },
  {
    timestamps: { createdAt: true, updatedAt: false } // Append-only immutable timestamps
  }
);

ledgerEntrySchema.index(
  { orderId: 1, type: 1 },
  { unique: true, partialFilterExpression: { orderId: { $type: 'objectId' } } }
);
ledgerEntrySchema.index(
  { payoutId: 1, type: 1 },
  { unique: true, partialFilterExpression: { payoutId: { $type: 'string' } } }
);
ledgerEntrySchema.index({ restaurantId: 1, createdAt: -1 });

const LedgerEntry = mongoose.model('LedgerEntry', ledgerEntrySchema);
export default LedgerEntry;
