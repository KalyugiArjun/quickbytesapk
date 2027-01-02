import mongoose from 'mongoose';

const orderStatusHistorySchema = new mongoose.Schema(
  {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      index: true
    },
    previousStatus: {
      type: String,
      default: null
    },
    newStatus: {
      type: String,
      required: true
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    updatedByRole: {
      type: String,
      enum: ['customer', 'vendor', 'admin', 'system'],
      required: true
    },
    comment: {
      type: String,
      default: ''
    },
    timestamp: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: false }
);

orderStatusHistorySchema.index({ orderId: 1, timestamp: -1 });
orderStatusHistorySchema.index({ updatedBy: 1, timestamp: -1 });

const OrderStatusHistory = mongoose.model('OrderStatusHistory', orderStatusHistorySchema);
export default OrderStatusHistory;
