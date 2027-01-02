import mongoose from 'mongoose';

const restaurantSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    name: {
      type: String,
      required: [true, 'Please provide restaurant name'],
      trim: true
    },
    tagline: {
      type: String,
      default: 'Authentic tastes, made fresh with love'
    },
    description: {
      type: String,
      default: 'Serving delicious hot meals, signature beverages, and chef specials.'
    },
    cuisineType: {
      type: [String],
      default: ['North Indian', 'Biryani', 'Fast Food']
    },
    address: {
      street: { type: String, default: '104 Food Street, MG Road' },
      city: { type: String, default: 'Mumbai' },
      state: { type: String, default: 'Maharashtra' },
      zipCode: { type: String, default: '400001' }
    },
    latitude: {
      type: Number,
      default: null,
      min: -90,
      max: 90
    },
    longitude: {
      type: Number,
      default: null,
      min: -180,
      max: 180
    },
    location: {
      type: {
        type: String,
        enum: ['Point']
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        default: undefined
      }
    },
    phone: {
      type: String,
      default: '+91 98200 11223'
    },
    email: {
      type: String,
      default: 'orders@quickbiterestaurant.com'
    },
    bannerImage: {
      type: String,
      default: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1200&q=80'
    },
    logo: {
      type: String,
      default: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=300&q=80'
    },
    rating: {
      type: Number,
      default: 4.6,
      min: 1,
      max: 5
    },
    totalReviews: {
      type: Number,
      default: 128
    },
    isOpen: {
      type: Boolean,
      default: false
    },
    isAcceptingOrders: {
      type: Boolean,
      default: false
    },
    isApproved: {
      type: Boolean,
      default: false
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending'
    },
    verificationNotes: {
      type: String,
      default: ''
    },
    // Sensitive KYC fields — excluded by default so never exposed publicly
    fssaiNumber: {
      type: String,
      default: '',
      select: false
    },
    panNumber: {
      type: String,
      default: '',
      select: false
    },
    bankAccountLast4: {
      type: String,
      default: '',
      select: false
    },
    deliveryFee: {
      type: Number,
      default: 0
    },
    minOrderValue: {
      type: Number,
      default: 0
    },
    deliveryTimeMinutes: {
      type: Number,
      default: null
    },
    distanceKm: {
      type: Number,
      default: null
    },
    offerText: {
      type: String,
      default: ''
    },
    commissionRate: {
      type: Number,
      default: 0 // Free launch (0%); configurable via Admin or DEFAULT_COMMISSION_RATE env var
    },
    isPureVeg: {
      type: Boolean,
      default: false
    },
    isFeatured: {
      type: Boolean,
      default: true
    },
    priorityOrder: {
      type: Number,
      default: 100
    },
    openingHours: {
      type: String,
      default: '09:00 AM - 10:30 PM'
    },
    announcement: {
      type: String,
      default: ''
    },
    supportsSelfPickup: {
      type: Boolean,
      default: true
    },
    hygieneVerified: {
      type: Boolean,
      default: true
    },
    upiId: {
      type: String,
      default: ''
    },
    bankAccountHolder: {
      type: String,
      default: ''
    },
    bankAccountNumber: {
      type: String,
      default: '',
      select: false
    },
    bankIfsc: {
      type: String,
      default: ''
    },
    bankName: {
      type: String,
      default: ''
    },
    withdrawnAmount: {
      type: Number,
      default: 0
    },
    payouts: [
      {
        payoutId: { type: String, required: true },
        amount: { type: Number, required: true },
        accountLabel: { type: String, default: 'UPI / Bank Account' },
        status: {
          type: String,
          enum: ['Pending', 'Processing', 'Completed', 'Rejected', 'Settled'],
          default: 'Pending'
        },
        idempotencyKey: { type: String, default: undefined },
        createdAt: { type: Date, default: Date.now }
      }
    ]
  },
  { timestamps: true }
);

// Keep GeoJSON location synced with latitude & longitude for 2dsphere indexing
restaurantSchema.pre('save', function (next) {
  const lat = Number(this.latitude);
  const lng = Number(this.longitude);
  if (
    this.latitude !== null &&
    this.longitude !== null &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  ) {
    this.location = { type: 'Point', coordinates: [lng, lat] };
  } else {
    this.location = undefined;
  }
  next();
});

restaurantSchema.index({ location: '2dsphere' }, { sparse: true });
restaurantSchema.index({ isApproved: 1, isOpen: 1, priorityOrder: -1 });
restaurantSchema.index({ ownerId: 1 });

const Restaurant = mongoose.model('Restaurant', restaurantSchema);
export default Restaurant;
