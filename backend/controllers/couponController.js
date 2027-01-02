import Coupon from '../models/Coupon.js';
import Restaurant from '../models/Restaurant.js';

// @desc    Validate coupon code
// @route   POST /api/coupons/validate
// @access  Public
export const validateCoupon = async (req, res, next) => {
  try {
    const { code, cartTotal } = req.body;

    if (!code) {
      return res.status(400).json({ success: false, message: 'Please enter a coupon code' });
    }

    const coupon = await Coupon.findOne({
      code: code.toUpperCase().trim(),
      isActive: true
    });

    if (!coupon) {
      return res.status(404).json({ success: false, message: 'Invalid or inactive coupon code' });
    }

    if (new Date() > new Date(coupon.validUntil)) {
      return res.status(400).json({ success: false, message: 'This coupon has expired' });
    }

    if (coupon.usedCount >= coupon.usageLimit) {
      return res.status(400).json({ success: false, message: 'Coupon usage limit reached' });
    }

    if (cartTotal && cartTotal < coupon.minOrderValue) {
      return res.status(400).json({
        success: false,
        message: `Minimum order value of ₹${coupon.minOrderValue} required for this coupon`
      });
    }

    let discount = 0;
    if (coupon.discountType === 'percentage') {
      discount = (cartTotal * coupon.discountValue) / 100;
      if (coupon.maxDiscount && discount > coupon.maxDiscount) {
        discount = coupon.maxDiscount;
      }
    } else {
      discount = coupon.discountValue;
    }

    discount = Math.min(discount, cartTotal || discount);

    res.status(200).json({
      success: true,
      message: `Coupon '${coupon.code}' applied! You save ₹${discount.toFixed(2)}`,
      coupon: {
        code: coupon.code,
        discount: Number(discount.toFixed(2)),
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        description: coupon.description
      }
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get all active coupons
// @route   GET /api/coupons
// @access  Public
export const getCoupons = async (req, res, next) => {
  try {
    const { restaurantId } = req.query;
    const filter = { isActive: true };
    if (restaurantId) {
      filter.$or = [{ restaurantId: null }, { restaurantId }];
    }
    const coupons = await Coupon.find(filter)
      .select('-__v')
      .sort({ discountValue: -1 })
      .lean();
    res.setHeader('Cache-Control', 'public, max-age=15');
    res.status(200).json({
      success: true,
      count: coupons.length,
      coupons
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Vendor: Get own stall coupons
// @route   GET /api/coupons/vendor/my
// @access  Private (Vendor)
export const getVendorCoupons = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findOne({ ownerId: req.user._id });
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Stall not found' });
    }
    const coupons = await Coupon.find({ restaurantId: restaurant._id }).sort({ createdAt: -1 });
    res.status(200).json({ success: true, coupons });
  } catch (err) {
    next(err);
  }
};

// @desc    Vendor: Create own stall coupon
// @route   POST /api/coupons/vendor
// @access  Private (Vendor)
export const createVendorCoupon = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findOne({ ownerId: req.user._id });
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Stall not found' });
    }

    const { code, title, description, discountType, discountValue, minOrderValue, maxDiscount } = req.body;
    const normalizedCode = String(code || '').toUpperCase().trim();
    if (!normalizedCode || !discountValue) {
      return res.status(400).json({ success: false, message: 'Coupon code & discount value are required' });
    }

    const existing = await Coupon.findOne({ code: normalizedCode });
    if (existing) {
      return res.status(400).json({ success: false, message: `Code "${normalizedCode}" already exists` });
    }

    const val = Math.max(1, Number(discountValue) || 10);
    const coupon = await Coupon.create({
      code: normalizedCode,
      restaurantId: restaurant._id,
      title: title?.trim() || `${restaurant.name} Deal`,
      description:
        description?.trim() ||
        (discountType === 'flat'
          ? `Flat ₹${val} OFF on orders ₹${minOrderValue || 99}+`
          : `${val}% OFF up to ₹${maxDiscount || 100}`),
      discountType: discountType === 'flat' ? 'flat' : 'percentage',
      discountValue: val,
      minOrderValue: Math.max(0, Number(minOrderValue) || 0),
      maxDiscount: Math.max(10, Number(maxDiscount) || 120),
      usedCount: 0,
      isActive: true
    });

    res.status(201).json({
      success: true,
      message: `Promo code ${coupon.code} is now live!`,
      coupon
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Vendor: Delete own stall coupon
// @route   DELETE /api/coupons/vendor/:id
// @access  Private (Vendor)
export const deleteVendorCoupon = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findOne({ ownerId: req.user._id });
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Stall not found' });
    }
    const coupon = await Coupon.findOneAndDelete({
      _id: req.params.id,
      restaurantId: restaurant._id
    });
    if (!coupon) {
      return res.status(404).json({ success: false, message: 'Coupon not found for your stall' });
    }
    res.status(200).json({ success: true, message: 'Stall coupon deleted' });
  } catch (err) {
    next(err);
  }
};

// @desc    Admin: Create coupon
// @route   POST /api/coupons
// @access  Private (Admin)
export const createCoupon = async (req, res, next) => {
  try {
    const { code, title, description, discountType, discountValue, minOrderValue, maxDiscount, validUntil } = req.body;
    const coupon = await Coupon.create({
      code: code.toUpperCase(),
      title,
      description,
      discountType,
      discountValue,
      minOrderValue: minOrderValue || 0,
      maxDiscount: maxDiscount || 500,
      validUntil: validUntil || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    });

    res.status(201).json({
      success: true,
      message: 'Coupon created successfully',
      coupon
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Admin: Toggle or delete coupon
// @route   DELETE /api/coupons/:id
// @access  Private (Admin)
export const deleteCoupon = async (req, res, next) => {
  try {
    await Coupon.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'Coupon deleted' });
  } catch (err) {
    next(err);
  }
};
