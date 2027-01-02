import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide your full name'],
      trim: true,
      maxlength: [60, 'Name cannot exceed 60 characters']
    },
    email: {
      type: String,
      required: [true, 'Please provide your email address'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address']
    },
    password: {
      type: String,
      required: [true, 'Please provide a password'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false
    },
    phone: {
      type: String,
      default: '+91 98765 43210'
    },
    role: {
      type: String,
      enum: ['customer', 'vendor', 'admin'],
      default: 'customer'
    },
    avatar: {
      type: String,
      default: ''
    },
    addresses: [
      {
        label: { type: String, default: 'Home' }, // Home, Work, Other
        street: { type: String, required: true },
        city: { type: String, required: true, default: 'Mumbai' },
        state: { type: String, default: 'Maharashtra' },
        zipCode: { type: String, required: true, default: '400001' },
        isDefault: { type: Boolean, default: false }
      }
    ],
    walletBalance: {
      type: Number,
      default: 0
    },
    walletTransactions: [
      {
        type: { type: String, enum: ['credit', 'debit'], required: true },
        amount: { type: Number, required: true },
        note: { type: String, default: '' },
        refId: { type: String, default: undefined },
        createdAt: { type: Date, default: Date.now }
      }
    ],
    isVerified: {
      type: Boolean,
      default: true
    },
    status: {
      type: String,
      enum: ['active', 'blocked'],
      default: 'active'
    },
    resetPasswordToken: String,
    resetPasswordExpire: Date,
    loginOtpHash: {
      type: String,
      select: false
    },
    loginOtpExpire: {
      type: Date,
      select: false
    },
    loginOtpAttempts: {
      type: Number,
      default: 0,
      select: false
    },
    deleteAccountOtpHash: {
      type: String,
      select: false
    },
    deleteAccountOtpExpire: {
      type: Date,
      select: false
    },
    deleteAccountOtpAttempts: {
      type: Number,
      default: 0,
      select: false
    },
    payoutOtpHash: {
      type: String,
      select: false
    },
    payoutOtpExpire: {
      type: Date,
      select: false
    },
    payoutOtpAttempts: {
      type: Number,
      default: 0,
      select: false
    }
  },
  { timestamps: true }
);

// Hash password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) {
    return next();
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Compare password method
userSchema.methods.comparePassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Generate JWT token
userSchema.methods.getSignedJwtToken = function () {
  if (!process.env.JWT_SECRET || !process.env.JWT_SECRET.trim()) {
    throw new Error('JWT_SECRET environment variable is required');
  }
  return jwt.sign(
    { id: this._id, role: this.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || '30d' }
  );
};

userSchema.index({ role: 1, status: 1 });

const User = mongoose.model('User', userSchema);
export default User;
