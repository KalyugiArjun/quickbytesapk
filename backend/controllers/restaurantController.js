import Restaurant from '../models/Restaurant.js';
import MenuItem from '../models/MenuItem.js';
import Order from '../models/Order.js';
import Coupon from '../models/Coupon.js';
import Review from '../models/Review.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import LedgerEntry from '../models/LedgerEntry.js';
import crypto from 'crypto';
import { sendEmail } from '../utils/emailService.js';
import { sendWhatsAppMessage } from '../utils/whatsappService.js';
import {
  computeVendorFinancialSummary,
  resolveCommissionRate
} from '../utils/ledgerService.js';
import {
  isValidCoordinates,
  calculateHaversineKm,
  getBoundingBox,
  formatDistance
} from '../utils/geo.js';
import { validateImageUrlField } from '../utils/cloudinary.js';

// Strict allowlist for public restaurant endpoints.
// Never expose payouts, withdrawnAmount, balances, commissionRate, KYC, upiId, email, ownerId, or verificationNotes.
export const PUBLIC_RESTAURANT_FIELDS = [
  '_id',
  'name',
  'tagline',
  'description',
  'cuisineType',
  'address',
  'latitude',
  'longitude',
  'location',
  'phone',
  'bannerImage',
  'logo',
  'rating',
  'totalReviews',
  'isOpen',
  'isAcceptingOrders',
  'isApproved',
  'verificationStatus',
  'deliveryFee',
  'minOrderValue',
  'deliveryTimeMinutes',
  'distanceKm',
  'offerText',
  'isPureVeg',
  'isFeatured',
  'priorityOrder',
  'openingHours',
  'announcement',
  'supportsSelfPickup',
  'hygieneVerified'
];
const PUBLIC_RESTAURANT_SELECT = PUBLIC_RESTAURANT_FIELDS.join(' ');

export const toPublicRestaurant = (doc) => {
  const src = doc && typeof doc.toObject === 'function' ? doc.toObject() : doc || {};
  const out = {};
  for (const field of PUBLIC_RESTAURANT_FIELDS) {
    if (src[field] !== undefined) out[field] = src[field];
  }
  return out;
};

// @desc    Get all restaurants with filters, search, GPS bounding-box + Haversine sorting
// @route   GET /api/restaurants
// @access  Public
export const getAllRestaurants = async (req, res, next) => {
  try {
    const { search, cuisine, isPureVeg, sort, rating, lat, lng, radiusKm, openOnly, includeClosed, compact, page, limit } = req.query;
    const query = { isApproved: true, verificationStatus: { $ne: 'rejected' } };

    const hasValidUserGeo = isValidCoordinates(lat, lng);
    const parsedRadius = Math.min(100, Math.max(0.5, Number(radiusKm) || 15));

    if (openOnly === 'true' || (hasValidUserGeo && includeClosed !== 'true')) {
      query.isOpen = true;
    }

    if (hasValidUserGeo) {
      const box = getBoundingBox(Number(lat), Number(lng), parsedRadius);
      query.latitude = { $gte: box.minLat, $lte: box.maxLat };
      query.longitude = { $gte: box.minLng, $lte: box.maxLng };
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { cuisineType: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    if (cuisine && cuisine !== 'All') {
      query.cuisineType = { $regex: cuisine, $options: 'i' };
    }

    if (isPureVeg === 'true') {
      query.isPureVeg = true;
    }

    if (rating) {
      query.rating = { $gte: Number(rating) };
    }

    let sortOption = { priorityOrder: -1, isFeatured: -1, rating: -1 }; // default: admin priority first
    if (sort === 'deliveryTime') {
      sortOption = { deliveryTimeMinutes: 1 };
    } else if (sort === 'deliveryFee') {
      sortOption = { deliveryFee: 1 };
    } else if (sort === 'rating') {
      sortOption = { rating: -1 };
    }

    const useCompact = compact === '1' || compact === 'true';
    // Strict allowlist — compact=1 returns a smaller subset of PUBLIC_RESTAURANT_FIELDS.
    // Never expose payouts, withdrawnAmount, balances, commissionRate, KYC, upiId, email, ownerId, or verificationNotes.
    const publicSelect = useCompact
      ? 'name cuisineType bannerImage rating totalReviews isOpen isAcceptingOrders isApproved verificationStatus deliveryTimeMinutes distanceKm latitude longitude offerText isPureVeg isFeatured priorityOrder minOrderValue address.city address.street'
      : PUBLIC_RESTAURANT_SELECT;

    const parsedLimit = limit ? Math.min(100, Math.max(1, Number(limit) || 20)) : 0;
    const parsedPage = page ? Math.max(1, Number(page) || 1) : 1;

    const rawRestaurants = await Restaurant.find(query).select(publicSelect).sort(sortOption).lean();

    let restaurants = rawRestaurants.map((rest) => toPublicRestaurant(rest));
    if (hasValidUserGeo) {
      const userLat = Number(lat);
      const userLng = Number(lng);
      restaurants = restaurants
        .filter((rest) => isValidCoordinates(rest.latitude, rest.longitude))
        .map((obj) => {
          const dist = Number(calculateHaversineKm(userLat, userLng, obj.latitude, obj.longitude).toFixed(3));
          obj.distanceKm = dist;
          obj.distanceLabel = formatDistance(dist);
          obj.distanceType = 'geographical';
          return obj;
        })
        .filter((rest) => rest.distanceKm <= parsedRadius)
        .sort((a, b) => {
          if (a.distanceKm !== b.distanceKm) return a.distanceKm - b.distanceKm;
          return (b.priorityOrder || 0) - (a.priorityOrder || 0);
        });
    }

    const total = restaurants.length;
    if (parsedLimit > 0) {
      const start = (parsedPage - 1) * parsedLimit;
      restaurants = restaurants.slice(start, start + parsedLimit);
    }

    res.status(200).json({
      success: true,
      count: restaurants.length,
      ...(parsedLimit > 0
        ? { page: parsedPage, limit: parsedLimit, total, hasMore: parsedPage * parsedLimit < total }
        : {}),
      geoFiltered: hasValidUserGeo,
      radiusKm: hasValidUserGeo ? parsedRadius : null,
      distanceType: hasValidUserGeo ? 'geographical' : null,
      data: restaurants
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single restaurant by ID with its menu categories & items
// @route   GET /api/restaurants/:id
// @access  Public
export const getRestaurantById = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findById(req.params.id).select(PUBLIC_RESTAURANT_SELECT);
    if (!restaurant || !restaurant.isApproved) {
      return res.status(404).json({ success: false, message: 'Restaurant not found or pending admin verification' });
    }

    const menuItems =
      restaurant.isApproved && restaurant.isOpen
        ? await MenuItem.find({ restaurantId: restaurant._id, isAvailable: true })
        : [];
    const restObj = toPublicRestaurant(restaurant);

    const { lat, lng } = req.query || {};
    if (isValidCoordinates(lat, lng) && isValidCoordinates(restaurant.latitude, restaurant.longitude)) {
      const dist = Number(
        calculateHaversineKm(Number(lat), Number(lng), restaurant.latitude, restaurant.longitude).toFixed(3)
      );
      restObj.distanceKm = dist;
      restObj.distanceLabel = formatDistance(dist);
      restObj.distanceType = 'geographical';
    }

    res.status(200).json({
      success: true,
      restaurant: restObj,
      menuItems
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get current vendor's restaurant
// @route   GET /api/restaurants/vendor/me
// @access  Private (Vendor only)
export const getVendorRestaurant = async (req, res, next) => {
  try {
    let restaurant = await Restaurant.findOne({ ownerId: req.user._id });

    if (!restaurant) {
      // Auto-create if not exists
      restaurant = await Restaurant.create({
        ownerId: req.user._id,
        name: `${req.user.name}'s Kitchen`,
        email: req.user.email,
        isApproved: false,
        verificationStatus: 'pending',
        isOpen: false,
        isAcceptingOrders: false
      });
    }

    res.status(200).json({
      success: true,
      restaurant
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update restaurant details
// @route   PUT /api/restaurants/vendor/me
// @access  Private (Vendor only)
export const updateRestaurant = async (req, res, next) => {
  try {
    let restaurant = await Restaurant.findOne({ ownerId: req.user._id });
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found' });
    }

    const allowedUpdates = [
      'name', 'tagline', 'description', 'cuisineType', 'address', 'phone',
      'email', 'bannerImage', 'logo', 'isOpen', 'isAcceptingOrders', 'deliveryFee', 'minOrderValue',
      'deliveryTimeMinutes', 'distanceKm', 'latitude', 'longitude', 'offerText',
      'isPureVeg', 'isFeatured', 'openingHours', 'announcement',
      'supportsSelfPickup', 'hygieneVerified', 'upiId',
      'bankAccountHolder', 'bankAccountNumber', 'bankIfsc', 'bankName'
    ];

    if (req.body.bannerImage !== undefined) {
      const bannerCheck = validateImageUrlField(req.body.bannerImage, 'bannerImage');
      if (!bannerCheck.ok) {
        return res.status(400).json({ success: false, message: bannerCheck.message });
      }
    }
    if (req.body.logo !== undefined) {
      const logoCheck = validateImageUrlField(req.body.logo, 'logo');
      if (!logoCheck.ok) {
        return res.status(400).json({ success: false, message: logoCheck.message });
      }
    }

    if (req.body.latitude !== undefined || req.body.longitude !== undefined) {
      const nextLat = req.body.latitude !== undefined ? req.body.latitude : restaurant.latitude;
      const nextLng = req.body.longitude !== undefined ? req.body.longitude : restaurant.longitude;
      if (!isValidCoordinates(nextLat, nextLng)) {
        return res.status(400).json({
          success: false,
          message: 'Please provide valid stall latitude (-90 to 90) and longitude (-180 to 180).'
        });
      }
    }

    allowedUpdates.forEach(key => {
      if (req.body[key] !== undefined) {
        if (key === 'deliveryFee' || key === 'minOrderValue') {
          restaurant[key] = Math.max(0, Number(req.body[key]) || 0);
        } else if (key === 'deliveryTimeMinutes') {
          restaurant[key] = Math.max(1, Number(req.body[key]) || 10);
        } else if (key === 'distanceKm') {
          restaurant[key] = Math.max(0.05, Number(req.body[key]) || 0.5);
        } else if (key === 'bankAccountNumber') {
          const digits = String(req.body[key] || '').replace(/\D/g, '');
          if (digits) {
            if (digits.length < 6 || digits.length > 20) {
              return res.status(400).json({
                success: false,
                message: 'Please enter a valid bank account number (6–20 digits).'
              });
            }
            restaurant.bankAccountNumber = digits;
            restaurant.bankAccountLast4 = digits.slice(-4);
          }
        } else if (key === 'bankIfsc') {
          const ifsc = String(req.body[key] || '').trim().toUpperCase();
          if (ifsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
            return res.status(400).json({
              success: false,
              message: 'Please enter a valid 11-character IFSC code (e.g. HDFC0001234).'
            });
          }
          restaurant.bankIfsc = ifsc;
        } else {
          restaurant[key] = req.body[key];
        }
      }
    });

    // Vendors cannot go live before Admin approves/verifies their stall,
    // but they can freely fill & save all stall details and menu items.
    if (!restaurant.isApproved || restaurant.verificationStatus !== 'verified') {
      restaurant.isOpen = false;
      restaurant.isAcceptingOrders = false;
    }

    await restaurant.save();

    const isPending = !restaurant.isApproved;
    res.status(200).json({
      success: true,
      message: isPending
        ? 'Stall details saved! Admin verification pending before going live to customers.'
        : 'Stall profile & HomePage display updated!',
      restaurant
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Vendor: Send 6-digit OTP to registered email (future SMS-ready) before withdrawal
// @route   POST /api/restaurants/vendor/payout/send-otp
// @access  Private (Vendor only)
export const sendVendorPayoutOtp = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('+payoutOtpHash +payoutOtpExpire +payoutOtpAttempts');
    if (!user) {
      return res.status(404).json({ success: false, message: 'Vendor account not found' });
    }

    const otp = crypto.randomInt(100000, 999999).toString();
    user.payoutOtpHash = crypto.createHash('sha256').update(otp).digest('hex');
    user.payoutOtpExpire = new Date(Date.now() + 5 * 60 * 1000);
    user.payoutOtpAttempts = 0;
    await user.save({ validateBeforeSave: false });

    const hasEmailProvider = Boolean(
      (process.env.BREVO_API_KEY || '').trim() ||
      (process.env.RESEND_API_KEY || '').trim() ||
      ((process.env.SMTP_USER || process.env.EMAIL_USER || '').trim() &&
        (process.env.SMTP_USER || process.env.EMAIL_USER || '').trim() !== 'test' &&
        (process.env.SMTP_PASS || process.env.EMAIL_PASS || '').trim())
    );
    const hasWhatsAppProvider = Boolean(
      (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim() &&
      (process.env.WHATSAPP_ACCESS_TOKEN || '').trim()
    );

    const dispatchEmail = () =>
      sendEmail({
        to: user.email,
        subject: `${otp} is your TheQuickBites Payout Verification OTP`,
        text: `Hi ${user.name}, your OTP to verify your withdrawal request is ${otp}. Valid for 5 minutes. Do not share it with anyone.`,
        html: `<div style="font-family:Arial,sans-serif;padding:20px;background:#FAF8F3;color:#1C1C1C;border-radius:12px;">
          <h2 style="color:#123524;margin:0 0 8px;">Payout Withdrawal Verification</h2>
          <p>Hi ${user.name}, enter this 6-digit OTP to submit your withdrawal request:</p>
          <div style="font-size:28px;font-weight:800;letter-spacing:6px;color:#FF8A00;background:#fff;padding:12px 20px;border-radius:10px;display:inline-block;border:1px solid #EAE6DC;">${otp}</div>
          <p style="font-size:12px;color:#666;margin-top:14px;">Valid for 5 minutes. Never share this OTP with anyone.</p>
        </div>`
      });

    const dispatchSmsOrWa = () =>
      user.phone
        ? sendWhatsAppMessage({
            to: user.phone,
            message: `*TheQuickBites Payout OTP*\nYour 6-digit withdrawal verification OTP is: *${otp}*\nValid for 5 minutes.`
          })
        : Promise.resolve({ success: false, skipped: true });

    if (hasEmailProvider || hasWhatsAppProvider) {
      Promise.allSettled([dispatchEmail(), dispatchSmsOrWa()]);
      return res.status(200).json({
        success: true,
        channel: 'email',
        email: user.email,
        message: `6-digit verification OTP sent to ${user.email}.`
      });
    }

    if (process.env.NODE_ENV === 'production') {
      user.payoutOtpHash = undefined;
      user.payoutOtpExpire = undefined;
      user.payoutOtpAttempts = 0;
      await user.save({ validateBeforeSave: false });
      return res.status(503).json({
        success: false,
        message: 'OTP delivery service is temporarily unavailable. Please try again later.'
      });
    }

    await Promise.allSettled([dispatchEmail(), dispatchSmsOrWa()]);
    return res.status(200).json({
      success: true,
      mocked: true,
      channel: 'email',
      email: user.email,
      devOtp: otp,
      message: `Verification OTP generated (dev mode).`
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Vendor: Request payout of platform-collected balance (OTP verified)
// @route   POST /api/restaurants/vendor/payout
// @access  Private (Vendor only)
export const requestVendorPayout = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findOne({ ownerId: req.user._id }).select('+bankAccountLast4');
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Stall profile not found' });
    }

    const completedOrders = await Order.find({
      restaurantId: restaurant._id,
      orderStatus: 'delivered'
    }).lean();
    const fin = computeVendorFinancialSummary(restaurant, completedOrders);
    const availableBalance = fin.availableBalance;

    const requestedAmount = Number(req.body?.amount);
    if (!Number.isFinite(requestedAmount) || requestedAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Please enter a valid payout amount' });
    }
    if (requestedAmount > availableBalance) {
      return res.status(400).json({
        success: false,
        message: `Requested amount exceeds available platform-collected balance (₹${availableBalance.toFixed(2)}). COD / direct UPI earnings are already received directly by you.`
      });
    }

    // Verify 6-digit payout OTP (timing-safe, max 5 attempts)
    const providedOtp = String(req.body?.otp || '').trim();
    if (!providedOtp) {
      return res.status(400).json({
        success: false,
        message: 'Please verify your identity with the 6-digit OTP sent to your email before withdrawing.'
      });
    }
    const vendorUser = await User.findById(req.user._id).select('+payoutOtpHash +payoutOtpExpire +payoutOtpAttempts');
    if (!vendorUser || !vendorUser.payoutOtpHash || !vendorUser.payoutOtpExpire || vendorUser.payoutOtpExpire <= Date.now()) {
      return res.status(401).json({
        success: false,
        message: 'Payout OTP is invalid or expired. Please request a new OTP.'
      });
    }
    const MAX_PAYOUT_OTP_ATTEMPTS = 5;
    const providedHash = crypto.createHash('sha256').update(providedOtp).digest('hex');
    const aBuf = Buffer.from(String(vendorUser.payoutOtpHash), 'hex');
    const bBuf = Buffer.from(providedHash, 'hex');
    const otpOk = aBuf.length === bBuf.length && crypto.timingSafeEqual(aBuf, bBuf);
    if (!otpOk) {
      const nextAttempts = (vendorUser.payoutOtpAttempts || 0) + 1;
      if (nextAttempts >= MAX_PAYOUT_OTP_ATTEMPTS) {
        vendorUser.payoutOtpHash = undefined;
        vendorUser.payoutOtpExpire = undefined;
        vendorUser.payoutOtpAttempts = 0;
        await vendorUser.save({ validateBeforeSave: false });
        return res.status(429).json({
          success: false,
          message: 'Too many invalid OTP attempts. Please request a new OTP.'
        });
      }
      vendorUser.payoutOtpAttempts = nextAttempts;
      await vendorUser.save({ validateBeforeSave: false });
      return res.status(401).json({
        success: false,
        message: `Invalid OTP. ${MAX_PAYOUT_OTP_ATTEMPTS - nextAttempts} attempt(s) remaining.`
      });
    }

    const useBank = String(req.body?.method || '').toLowerCase() === 'bank';
    const bankLabel = restaurant.bankAccountLast4
      ? `${restaurant.bankName || 'Bank'} ••••${restaurant.bankAccountLast4}${restaurant.bankIfsc ? ` (${restaurant.bankIfsc})` : ''}`
      : '';
    const rawLabel =
      (useBank && bankLabel) ||
      (typeof req.body?.accountLabel === 'string' && req.body.accountLabel.trim()) ||
      (typeof req.body?.upiId === 'string' && req.body.upiId.trim()) ||
      restaurant.upiId ||
      bankLabel ||
      '';
    if (!rawLabel) {
      return res.status(400).json({
        success: false,
        message: 'Please add your UPI ID or Bank Account details before requesting a withdrawal.'
      });
    }
    const accountLabel = rawLabel;

    // Clear OTP once verified
    vendorUser.payoutOtpHash = undefined;
    vendorUser.payoutOtpExpire = undefined;
    vendorUser.payoutOtpAttempts = 0;
    await vendorUser.save({ validateBeforeSave: false });

    const rawPayoutKey = req.body?.idempotencyKey || req.headers?.['idempotency-key'];
    const cleanPayoutKey =
      typeof rawPayoutKey === 'string' && rawPayoutKey.trim()
        ? rawPayoutKey.trim().slice(0, 128)
        : undefined;

    if (cleanPayoutKey) {
      const existingPayout = (restaurant.payouts || []).find(
        (p) => p.idempotencyKey && p.idempotencyKey === cleanPayoutKey
      );
      if (existingPayout) {
        return res.status(200).json({
          success: true,
          idempotent: true,
          message: 'Withdrawal request already submitted.',
          payout: existingPayout
        });
      }
    }

    const payoutEntry = {
      payoutId: `PAY-${Math.floor(1000 + Math.random() * 9000)}`,
      amount: Number(requestedAmount.toFixed(2)),
      accountLabel,
      status: 'Pending',
      ...(cleanPayoutKey ? { idempotencyKey: cleanPayoutKey } : {}),
      createdAt: new Date()
    };

    const withdrawnAmount = Number(restaurant.withdrawnAmount || 0);
    restaurant.withdrawnAmount = Number((withdrawnAmount + payoutEntry.amount).toFixed(2));
    restaurant.payouts.unshift(payoutEntry);
    await restaurant.save();

    // Immutable ledger debit entry for payout reconciliation
    try {
      await LedgerEntry.create({
        restaurantId: restaurant._id,
        payoutId: payoutEntry.payoutId,
        type: 'payout_debit',
        paymentCollection: 'platform',
        netAmount: -payoutEntry.amount,
        note: `Withdrawal requested to ${accountLabel}`
      });
    } catch (ledgerErr) {
      if (ledgerErr?.code !== 11000) {
        console.error('Payout ledger entry error:', ledgerErr.message);
      }
    }

    res.status(200).json({
      success: true,
      message: `₹${payoutEntry.amount.toFixed(0)} payout processed!`,
      payout: payoutEntry,
      withdrawnAmount: restaurant.withdrawnAmount,
      availableBalance: Math.max(
        0,
        Number((fin.platformCreditTotal - restaurant.withdrawnAmount - fin.commissionOwed).toFixed(2))
      ),
      payouts: restaurant.payouts
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Admin: Get all restaurants (including unapproved) with live earnings stats
// @route   GET /api/restaurants/admin/all
// @access  Private (Admin only)
export const getAllRestaurantsAdmin = async (req, res, next) => {
  try {
    const restaurants = await Restaurant.find()
      .populate('ownerId', 'name email phone status')
      .sort({ priorityOrder: -1, createdAt: -1 })
      .lean();

    const [orderAgg, deliveredOrders] = await Promise.all([
      Order.aggregate([
        {
          $group: {
            _id: '$restaurantId',
            totalOrders: { $sum: 1 },
            completedOrders: {
              $sum: { $cond: [{ $eq: ['$orderStatus', 'delivered'] }, 1, 0] }
            },
            grossRevenue: {
              $sum: { $cond: [{ $eq: ['$orderStatus', 'delivered'] }, '$totalAmount', 0] }
            }
          }
        }
      ]),
      Order.find({ orderStatus: 'delivered' })
        .select('restaurantId totalAmount subtotal restaurantDiscount packagingCharges paymentMethod paymentCollection')
        .lean()
    ]);
    const statsMap = new Map(orderAgg.map((o) => [String(o._id), o]));
    const deliveredByRest = new Map();
    for (const d of deliveredOrders) {
      const k = String(d.restaurantId);
      if (!deliveredByRest.has(k)) deliveredByRest.set(k, []);
      deliveredByRest.get(k).push(d);
    }

    const enriched = restaurants.map((r) => {
      const s = statsMap.get(String(r._id)) || { totalOrders: 0, completedOrders: 0, grossRevenue: 0 };
      const fin = computeVendorFinancialSummary(r, deliveredByRest.get(String(r._id)) || []);
      return {
        ...r,
        commissionRate: fin.commissionRate,
        totalOrders: s.totalOrders,
        completedOrders: s.completedOrders,
        grossRevenue: fin.grossRevenue,
        directCollectionRevenue: fin.directCollectionRevenue,
        platformCollectedGross: fin.platformCollectedGross,
        commissionEarned: fin.commissionPaid,
        commissionOwed: fin.commissionOwed,
        netEarnings: fin.netEarnings,
        rawBalance: fin.rawBalance,
        overdrawnAmount: fin.overdrawnAmount,
        availableBalance: fin.availableBalance
      };
    });

    res.status(200).json({
      success: true,
      count: enriched.length,
      restaurants: enriched
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Admin: Update restaurant approval, priority, featured, and commission
// @route   PUT /api/restaurants/admin/:id/status
// @access  Private (Admin only)
export const updateRestaurantStatusAdmin = async (req, res, next) => {
  try {
    const { isApproved, commissionRate, isOpen, isFeatured, priorityOrder, isPureVeg } = req.body;
    const restaurant = await Restaurant.findById(req.params.id);

    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found' });
    }

    if (isApproved !== undefined) {
      const nextApproved = Boolean(isApproved);
      restaurant.isApproved = nextApproved;
      if (nextApproved) {
        restaurant.verificationStatus = 'verified';
        if (isOpen === undefined) {
          restaurant.isOpen = true;
          restaurant.isAcceptingOrders = true;
        }
      } else {
        if (restaurant.verificationStatus === 'verified') {
          restaurant.verificationStatus = 'pending';
        }
        restaurant.isOpen = false;
        restaurant.isAcceptingOrders = false;
      }
    }
    if (commissionRate !== undefined) restaurant.commissionRate = Math.max(0, Number(commissionRate) || 0);
    if (isOpen !== undefined) restaurant.isOpen = Boolean(isOpen);
    if (isFeatured !== undefined) restaurant.isFeatured = Boolean(isFeatured);
    if (priorityOrder !== undefined) restaurant.priorityOrder = Number(priorityOrder) || 0;
    if (isPureVeg !== undefined) restaurant.isPureVeg = Boolean(isPureVeg);

    await restaurant.save();

    res.status(200).json({
      success: true,
      message: 'Vendor updated by admin',
      restaurant
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Admin: Bulk reorder vendor priority (Drag & Drop)
// @route   PUT /api/restaurants/admin/reorder
// @access  Private (Admin only)
export const reorderRestaurantsAdmin = async (req, res, next) => {
  try {
    const { orderedIds } = req.body;
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      return res.status(400).json({ success: false, message: 'orderedIds array is required' });
    }

    const total = orderedIds.length;
    const ops = orderedIds.map((id, idx) => ({
      updateOne: {
        filter: { _id: id },
        update: { $set: { priorityOrder: (total - idx) * 10 } }
      }
    }));

    await Restaurant.bulkWrite(ops);
    res.status(200).json({
      success: true,
      message: 'Vendor priority order saved!'
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Admin: Permanently remove vendor & its menu items
// @route   DELETE /api/restaurants/admin/:id
// @access  Private (Admin only)
export const deleteRestaurantAdmin = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findById(req.params.id);
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Vendor not found' });
    }

    const ownerId = restaurant.ownerId;
    await Promise.all([
      MenuItem.deleteMany({ restaurantId: restaurant._id }),
      Coupon.deleteMany({ restaurantId: restaurant._id }),
      Review.deleteMany({ restaurantId: restaurant._id }),
      Restaurant.findByIdAndDelete(restaurant._id)
    ]);

    // Also remove the vendor user account if they don't own any other stall (and aren't admin)
    if (ownerId) {
      const remainingStalls = await Restaurant.countDocuments({ ownerId });
      if (remainingStalls === 0) {
        const ownerUser = await User.findById(ownerId);
        if (ownerUser && ownerUser.role === 'vendor') {
          await Notification.deleteMany({ userId: ownerId });
          await User.findByIdAndDelete(ownerId);
        }
      }
    }

    res.status(200).json({
      success: true,
      message: `Vendor "${restaurant.name}", dishes, and account removed.`
    });
  } catch (err) {
    next(err);
  }
};
