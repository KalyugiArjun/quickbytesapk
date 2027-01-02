import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema({
  menuItemId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MenuItem'
  },
  name: {
    type: String,
    required: true
  },
  price: {
    type: Number,
    required: true
  },
  quantity: {
    type: Number,
    required: true,
    min: 1
  },
  image: String,
  isVeg: Boolean,
  selectedAddOns: [
    {
      name: String,
      price: Number
    }
  ],
  specialInstructions: String
});

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    restaurantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: true
    },
    items: [orderItemSchema],
    subtotal: {
      type: Number,
      required: true
    },
    deliveryType: {
      type: String,
      enum: ['delivery', 'pickup'],
      default: 'delivery'
    },
    deliveryFee: {
      type: Number,
      default: 0
    },
    packagingCharges: {
      type: Number,
      default: 0
    },
    restaurantDiscount: {
      type: Number,
      default: 0
    },
    platformDiscount: {
      type: Number,
      default: 0
    },
    tax: {
      type: Number,
      default: 0
    },
    discount: {
      type: Number,
      default: 0
    },
    totalAmount: {
      type: Number,
      required: true
    },
    appliedCoupon: {
      code: String,
      discount: Number
    },
    deliveryAddress: {
      street: { type: String, required: true },
      city: { type: String, required: true },
      state: { type: String, default: 'Maharashtra' },
      zipCode: { type: String, required: true },
      phone: { type: String, required: true },
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null }
    },
    paymentMethod: {
      type: String,
      enum: ['COD', 'CARD', 'UPI', 'WALLET'],
      default: 'COD'
    },
    paymentCollection: {
      type: String,
      enum: ['vendor_direct', 'platform'],
      default: 'vendor_direct'
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded'],
      default: 'pending'
    },
    paymentReceivedAt: {
      type: Date,
      default: null
    },
    paymentReceivedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    refundedAt: {
      type: Date,
      default: null
    },
    refundRef: {
      type: String,
      default: undefined
    },
    orderStatus: {
      type: String,
      enum: ['placed', 'confirmed', 'rejected', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'cancelled'],
      default: 'placed'
    },
    idempotencyKey: {
      type: String,
      default: undefined
    },
    statusHistory: [
      {
        status: String,
        timestamp: { type: Date, default: Date.now },
        comment: String
      }
    ],
    orderNotes: {
      type: String,
      default: ''
    },
    cancellationReason: {
      type: String,
      default: ''
    },
    driverInfo: {
      name: { type: String, default: '' },
      phone: { type: String, default: '' },
      vehicleNumber: { type: String, default: '' }
    },
    // Secure 4-digit delivery verification OTP (hashed for verification, AES-256-GCM encrypted only for customer display)
    deliveryOtpHash: {
      type: String,
      select: false,
      default: undefined
    },
    deliveryOtpEnc: {
      type: String,
      select: false,
      default: undefined
    },
    deliveryOtpExpiry: {
      type: Date,
      default: undefined
    },
    deliveryOtpAttempts: {
      type: Number,
      default: 0
    },
    deliveryOtpVerified: {
      type: Boolean,
      default: false
    },
    deliveryOtpVerifiedAt: {
      type: Date,
      default: undefined
    },
    // Active vendor live GPS coordinates (only populated during out_for_delivery, cleared on delivered/cancelled)
    vendorLiveLocation: {
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null },
      heading: { type: Number, default: null },
      speed: { type: Number, default: null },
      accuracy: { type: Number, default: null },
      recordedAt: { type: Date, default: null },
      updatedAt: { type: Date, default: null }
    },
    estimatedDeliveryTime: {
      type: Date
    }
  },
  { timestamps: true }
);

orderSchema.index({ customerId: 1, createdAt: -1 });
orderSchema.index({ restaurantId: 1, orderStatus: 1, createdAt: -1 });
orderSchema.index({ restaurantId: 1, orderStatus: 1, 'vendorLiveLocation.updatedAt': -1 });
orderSchema.index(
  { customerId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

const Order = mongoose.model('Order', orderSchema);
export default Order;
