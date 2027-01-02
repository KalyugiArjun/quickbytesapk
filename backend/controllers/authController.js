import User from '../models/User.js';
import Restaurant from '../models/Restaurant.js';
import MenuItem from '../models/MenuItem.js';
import Coupon from '../models/Coupon.js';
import Review from '../models/Review.js';
import Notification from '../models/Notification.js';
import Feedback from '../models/Feedback.js';
import { sendEmail } from '../utils/emailService.js';
import { sendWhatsAppMessage } from '../utils/whatsappService.js';
import { isValidCoordinates } from '../utils/geo.js';
import { uploadBufferToCloudinary, validateImageUrlField } from '../utils/cloudinary.js';
import crypto from 'crypto';

// Helper to send token response
const sendTokenResponse = (user, statusCode, res, message = 'Success', extra = {}) => {
  const token = user.getSignedJwtToken();

  const userObj = {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    avatar: user.avatar,
    addresses: user.addresses,
    walletBalance: user.walletBalance,
    walletTransactions: user.walletTransactions || [],
    status: user.status
  };

  res.status(statusCode).json({
    success: true,
    message,
    token,
    user: userObj,
    ...extra
  });
};

// @desc    Register user (Customer or Vendor)
// @route   POST /api/auth/register
// @access  Public
export const register = async (req, res, next) => {
  try {
    const {
      name,
      email,
      password,
      phone,
      role,
      restaurantName,
      cuisineType,
      street,
      city,
      state,
      zipCode,
      latitude,
      longitude,
      bannerImage,
      logo,
      isPureVeg,
      openingHours,
      tagline
    } = req.body;

    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!name || !normalizedEmail) {
      return res.status(400).json({
        success: false,
        message: 'Name and valid email are required'
      });
    }
    const safePassword =
      password && String(password).length >= 6
        ? password
        : crypto.randomBytes(24).toString('hex');

    const userExists = await User.findOne({ email: normalizedEmail });
    if (userExists) {
      return res.status(400).json({ success: false, message: 'An account with this email already exists' });
    }

    // Default to 'customer' unless explicit vendor role
    const userRole = role === 'vendor' ? 'vendor' : 'customer';

    // Validate image URLs before creating user/stall (reject base64 payloads!)
    let resolvedBannerUrl = '';
    let resolvedLogoUrl = '';
    if (userRole === 'vendor') {
      if (bannerImage !== undefined && String(bannerImage).trim()) {
        const bCheck = validateImageUrlField(bannerImage, 'bannerImage');
        if (!bCheck.ok) {
          return res.status(400).json({ success: false, message: bCheck.message });
        }
        resolvedBannerUrl = bCheck.value || '';
      }
      if (logo !== undefined && String(logo).trim()) {
        const lCheck = validateImageUrlField(logo, 'logo');
        if (!lCheck.ok) {
          return res.status(400).json({ success: false, message: lCheck.message });
        }
        resolvedLogoUrl = lCheck.value || '';
      }
      // Multipart banner image upload ONLY for verified unique vendor registration
      if (req.file && req.file.buffer) {
        const uploaded = await uploadBufferToCloudinary(req.file.buffer, {
          mimeType: req.file.mimetype || 'image/jpeg',
          folder: 'thequickbites/restaurants',
          filename: req.file.originalname || 'stall-banner.jpg'
        });
        resolvedBannerUrl = uploaded.url;
      }
    }

    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password: safePassword,
      phone: phone || '+91 98765 43210',
      role: userRole,
      addresses: street ? [{
        label: 'Home',
        street,
        city: city || 'Mumbai',
        zipCode: zipCode || '400001',
        isDefault: true
      }] : []
    });

    // If registering as vendor, automatically initialize a complete stall profile
    if (userRole === 'vendor') {
      const parsedCuisines = Array.isArray(cuisineType)
        ? cuisineType.map((c) => String(c).trim()).filter(Boolean)
        : typeof cuisineType === 'string' && cuisineType.trim()
        ? cuisineType.split(',').map((c) => c.trim()).filter(Boolean)
        : ['Street Food', 'Fast Food'];

      const hasCoords = isValidCoordinates(latitude, longitude);
      const stallData = {
        ownerId: user._id,
        name: (restaurantName || `${name}'s Stall`).trim(),
        tagline: typeof tagline === 'string' ? tagline.trim() : '',
        cuisineType: parsedCuisines,
        address: {
          street: (street || '').trim() || 'Local Market Lane',
          city: (city || '').trim() || 'Lucknow',
          state: (state || '').trim() || 'Uttar Pradesh',
          zipCode: (zipCode || '').trim() || '226010'
        },
        phone: (phone || '').trim() || '+91 98200 11223',
        email: normalizedEmail,
        isPureVeg: Boolean(isPureVeg),
        openingHours: typeof openingHours === 'string' && openingHours.trim() ? openingHours.trim() : '09:00 AM - 10:30 PM',
        isApproved: false,
        verificationStatus: 'pending',
        isOpen: false,
        isAcceptingOrders: false
      };

      if (hasCoords) {
        stallData.latitude = Number(latitude);
        stallData.longitude = Number(longitude);
      }
      if (resolvedBannerUrl) {
        stallData.bannerImage = resolvedBannerUrl;
      }
      if (resolvedLogoUrl) {
        stallData.logo = resolvedLogoUrl;
      }

      await Restaurant.create(stallData);
    }

    sendTokenResponse(user, 201, res, 'Registration successful! Welcome to QuickBite.');
  } catch (err) {
    next(err);
  }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide both email and password' });
    }

    const user = await User.findOne({ email }).select('+password');

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password credentials' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password credentials' });
    }

    if (user.status === 'blocked') {
      return res.status(403).json({ success: false, message: 'Your account has been suspended. Please contact administrator.' });
    }

    sendTokenResponse(user, 200, res, 'Welcome back to QuickBite!');
  } catch (err) {
    next(err);
  }
};

// @desc    Step 1: Verify email & password and send 6-digit login OTP to email
// @route   POST /api/auth/login-otp/send
// @access  Public
export const sendLoginOtp = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address'
      });
    }

    let user = await User.findOne({ email: cleanEmail }).select('+password');
    let isNewUser = false;

    if (!user) {
      // Do not auto-create an account if caller attempted a password (e.g., typo on Admin Portal login)
      if (password) {
        return res.status(401).json({
          success: false,
          message: 'No account found with this email address'
        });
      }

      const derivedName =
        cleanEmail
          .split('@')[0]
          .replace(/[._+-]+/g, ' ')
          .trim()
          .split(' ')
          .filter(Boolean)
          .map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase())
          .join(' ')
          .slice(0, 50) || 'QuickBite Customer';

      user = await User.create({
        name: derivedName,
        email: cleanEmail,
        password: crypto.randomBytes(24).toString('hex'),
        phone: '',
        role: 'customer',
        isVerified: false,
        addresses: []
      });
      isNewUser = true;
    } else if (user.isVerified === false) {
      isNewUser = true;
    }

    // Admin accounts ALWAYS require password verification
    if (user.role === 'admin') {
      if (!password) {
        return res.status(401).json({
          success: false,
          message: 'Admin login requires password. Please use the Admin Portal.'
        });
      }
      const isMatch = await user.comparePassword(password);
      if (!isMatch) {
        return res.status(401).json({
          success: false,
          message: 'Incorrect password. Please try again.'
        });
      }
    } else if (password) {
      // Optional backward-compat check if caller explicitly supplied a password
      const isMatch = await user.comparePassword(password);
      if (!isMatch) {
        return res.status(401).json({
          success: false,
          message: 'Incorrect password. Please try again.'
        });
      }
    }

    if (user.status === 'blocked') {
      return res.status(403).json({
        success: false,
        message: 'Your account has been suspended. Please contact administrator.'
      });
    }

    // Direct verified login for Admin account (Laptop-only guard enforced on frontend)
    if (user.role === 'admin') {
      return sendTokenResponse(user, 200, res, 'Welcome back, Admin!');
    }

    const otp = crypto.randomInt(100000, 999999).toString();
    user.loginOtpHash = crypto.createHash('sha256').update(otp).digest('hex');
    user.loginOtpExpire = new Date(Date.now() + 5 * 60 * 1000);
    user.loginOtpAttempts = 0;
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
        subject: `${otp} is your TheQuickBites Login OTP`,
        text: `Hi ${user.name}, your TheQuickBites login OTP is ${otp}. Valid for 5 minutes. Do not share it with anyone.`,
        html: `
          <div style="font-family: Arial, sans-serif; background: #FAF8F3; color: #1C1C1C; padding: 24px; border-radius: 12px;">
            <h2 style="color: #123524; margin: 0 0 8px 0;">TheQuickBites Login Verification</h2>
            <p style="margin: 0 0 16px 0;">Hi ${user.name}, use the 6-digit OTP below to complete your login:</p>
            <div style="font-size: 28px; font-weight: 800; letter-spacing: 6px; color: #FF8A00; background: #FFFFFF; padding: 12px 20px; border-radius: 10px; display: inline-block; border: 1px solid #EAE6DC;">
              ${otp}
            </div>
            <p style="font-size: 12px; color: #666666; margin-top: 16px;">This OTP is valid for 5 minutes. Do not share it with anyone.</p>
          </div>
        `
      });

    const dispatchWhatsApp = () =>
      user.phone
        ? sendWhatsAppMessage({
            to: user.phone,
            message: `*TheQuickBites Login OTP*\n\nHi ${user.name}, your 6-digit OTP is: *${otp}*\nValid for 5 minutes. Do not share it with anyone.`
          })
        : Promise.resolve({ success: false, skipped: true });

    if (process.env.NODE_ENV !== 'production') {
      console.log(`[TheQuickBites OTP] Login OTP for ${user.email}: ${otp}`);
    }

    // Fast path: when a live provider is configured, respond immediately so the OTP screen opens instantly!
    if (hasEmailProvider || hasWhatsAppProvider) {
      Promise.allSettled([dispatchEmail(), dispatchWhatsApp()]).then((results) => {
        const emailRes = results[0]?.status === 'fulfilled' ? results[0].value : null;
        if (emailRes && !emailRes.success) {
          console.warn(`[TheQuickBites OTP Email Background Failed]: ${emailRes.error || 'Unknown error'}`);
        }
      });

      return res.status(200).json({
        success: true,
        mocked: false,
        isNewUser,
        message: isNewUser
          ? '6-digit OTP sent to your email! Verify to join TheQuickBites.'
          : '6-digit OTP is on its way to your email!',
        email: user.email
      });
    }

    // Never expose OTP in production responses when providers are missing
    if (process.env.NODE_ENV === 'production') {
      user.loginOtpHash = undefined;
      user.loginOtpExpire = undefined;
      user.loginOtpAttempts = 0;
      await user.save({ validateBeforeSave: false });
      return res.status(503).json({
        success: false,
        message: 'OTP delivery service is temporarily unavailable. Please try again later.'
      });
    }

    // Mock / dev fallback when no provider keys are set (non-production only)
    await Promise.allSettled([dispatchEmail(), dispatchWhatsApp()]);
    return res.status(200).json({
      success: true,
      mocked: true,
      isNewUser,
      devOtp: otp,
      message: `Email/WhatsApp not configured yet. Dev OTP: ${otp}`,
      email: user.email
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Step 2: Verify 6-digit email OTP and issue JWT
// @route   POST /api/auth/login-otp/verify
// @access  Public
export const verifyLoginOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        message: 'Email and 6-digit OTP are required'
      });
    }

    const MAX_OTP_ATTEMPTS = 5;
    const normalizedEmail = String(email).trim().toLowerCase();
    const otpHash = crypto.createHash('sha256').update(String(otp).trim()).digest('hex');

    const user = await User.findOne({ email: normalizedEmail }).select(
      '+loginOtpHash +loginOtpExpire +loginOtpAttempts'
    );

    if (!user || !user.loginOtpHash || !user.loginOtpExpire || user.loginOtpExpire <= Date.now()) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired OTP. Please request a new OTP.'
      });
    }

    if ((user.loginOtpAttempts || 0) >= MAX_OTP_ATTEMPTS) {
      user.loginOtpHash = undefined;
      user.loginOtpExpire = undefined;
      user.loginOtpAttempts = 0;
      await user.save({ validateBeforeSave: false });
      return res.status(429).json({
        success: false,
        message: 'Too many invalid OTP attempts. Please request a new OTP.'
      });
    }

    const storedBuf = Buffer.from(String(user.loginOtpHash), 'hex');
    const providedBuf = Buffer.from(otpHash, 'hex');
    const isMatch =
      storedBuf.length === providedBuf.length &&
      crypto.timingSafeEqual(storedBuf, providedBuf);

    if (!isMatch) {
      const nextAttempts = (user.loginOtpAttempts || 0) + 1;
      if (nextAttempts >= MAX_OTP_ATTEMPTS) {
        user.loginOtpHash = undefined;
        user.loginOtpExpire = undefined;
        user.loginOtpAttempts = 0;
        await user.save({ validateBeforeSave: false });
        return res.status(429).json({
          success: false,
          message: 'Too many invalid OTP attempts. OTP has been invalidated; please request a new one.'
        });
      }
      user.loginOtpAttempts = nextAttempts;
      await user.save({ validateBeforeSave: false });
      return res.status(401).json({
        success: false,
        message: `Invalid OTP. ${MAX_OTP_ATTEMPTS - nextAttempts} attempt(s) remaining.`
      });
    }

    if (user.status === 'blocked') {
      return res.status(403).json({
        success: false,
        message: 'Your account has been suspended. Please contact administrator.'
      });
    }

    const wasNewUser = user.isVerified === false;
    user.isVerified = true;
    user.loginOtpHash = undefined;
    user.loginOtpExpire = undefined;
    user.loginOtpAttempts = 0;
    await user.save({ validateBeforeSave: false });

    sendTokenResponse(
      user,
      200,
      res,
      wasNewUser ? 'Welcome to TheQuickBites!' : `Welcome back, ${user.name}!`,
      { isNewUser: wasNewUser }
    );
  } catch (err) {
    next(err);
  }
};

// @desc    Google OAuth Login / Auto-Register
// @route   POST /api/auth/google
// @access  Public
export const googleLogin = async (req, res, next) => {
  try {
    const { credential, accessToken } = req.body;
    if (!credential && !accessToken) {
      return res.status(400).json({ success: false, message: 'Google token is required' });
    }

    let profile = null;
    if (credential) {
      const verifyRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
      );
      if (!verifyRes.ok) {
        return res.status(401).json({ success: false, message: 'Invalid Google credential' });
      }
      const data = await verifyRes.json();
      if (process.env.GOOGLE_CLIENT_ID && data.aud !== process.env.GOOGLE_CLIENT_ID) {
        return res.status(401).json({ success: false, message: 'Google client mismatch' });
      }
      if (!data.email || (data.email_verified !== 'true' && data.email_verified !== true)) {
        return res.status(401).json({ success: false, message: 'Google email is not verified' });
      }
      profile = {
        email: data.email.toLowerCase(),
        name: data.name || data.email.split('@')[0],
        avatar: data.picture
      };
    } else {
      const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (!userRes.ok) {
        return res.status(401).json({ success: false, message: 'Invalid Google access token' });
      }
      const data = await userRes.json();
      if (!data.email || !data.email_verified) {
        return res.status(401).json({ success: false, message: 'Google email is not verified' });
      }
      profile = {
        email: data.email.toLowerCase(),
        name: data.name || data.email.split('@')[0],
        avatar: data.picture
      };
    }

    let user = await User.findOne({ email: profile.email });
    if (!user) {
      user = await User.create({
        name: profile.name,
        email: profile.email,
        password: crypto.randomBytes(24).toString('hex'),
        role: 'customer',
        avatar: profile.avatar
      });
    }

    if (user.status === 'blocked') {
      return res.status(403).json({
        success: false,
        message: 'Your account has been suspended. Please contact administrator.'
      });
    }

    sendTokenResponse(user, 200, res, `Welcome, ${user.name}!`);
  } catch (err) {
    next(err);
  }
};

// @desc    Get current logged in user
// @route   GET /api/auth/me
// @access  Private
export const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    let restaurant = null;

    if (user.role === 'vendor') {
      restaurant = await Restaurant.findOne({ ownerId: user._id });
    }

    res.status(200).json({
      success: true,
      user,
      restaurant
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update profile
// @route   PUT /api/auth/profile
// @access  Private
export const updateProfile = async (req, res, next) => {
  try {
    const { name, phone, avatar } = req.body;
    const fieldsToUpdate = {};
    if (name) fieldsToUpdate.name = name;
    if (phone) fieldsToUpdate.phone = phone;
    if (avatar !== undefined) {
      const avCheck = validateImageUrlField(avatar, 'avatar');
      if (!avCheck.ok) {
        return res.status(400).json({ success: false, message: avCheck.message });
      }
      fieldsToUpdate.avatar = avCheck.value !== undefined ? avCheck.value : '';
    }

    const user = await User.findByIdAndUpdate(req.user.id, fieldsToUpdate, {
      new: true,
      runValidators: true
    });

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      user
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Change password
// @route   PUT /api/auth/change-password
// @access  Private
export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user.id).select('+password');

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Current password does not match' });
    }

    user.password = newPassword;
    await user.save();

    sendTokenResponse(user, 200, res, 'Password changed successfully!');
  } catch (err) {
    next(err);
  }
};

// @desc    Add address
// @route   POST /api/auth/address
// @access  Private
export const addAddress = async (req, res, next) => {
  try {
    const { label, street, city, state, zipCode, isDefault } = req.body;
    const user = await User.findById(req.user.id);

    if (isDefault) {
      user.addresses.forEach(a => a.isDefault = false);
    }

    user.addresses.push({
      label: label || 'Home',
      street,
      city: city || 'Mumbai',
      state: state || 'Maharashtra',
      zipCode,
      isDefault: isDefault || user.addresses.length === 0
    });

    await user.save();
    res.status(200).json({ success: true, message: 'Address saved successfully', addresses: user.addresses });
  } catch (err) {
    next(err);
  }
};

// @desc    Delete address
// @route   DELETE /api/auth/address/:addressId
// @access  Private
export const deleteAddress = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    user.addresses = user.addresses.filter(a => a._id.toString() !== req.params.addressId);
    await user.save();
    res.status(200).json({ success: true, message: 'Address removed', addresses: user.addresses });
  } catch (err) {
    next(err);
  }
};

// @desc    Set default address
// @route   PATCH /api/auth/address/:addressId/default
// @access  Private
export const setDefaultAddress = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    let found = false;
    user.addresses.forEach((a) => {
      const match = a._id.toString() === req.params.addressId;
      a.isDefault = match;
      if (match) found = true;
    });

    if (!found) {
      return res.status(404).json({ success: false, message: 'Address not found' });
    }

    await user.save();
    res.status(200).json({ success: true, message: 'Default address updated', addresses: user.addresses });
  } catch (err) {
    next(err);
  }
};

// @desc    Top up QuickBites Wallet balance
// @route   POST /api/auth/wallet/topup
// @access  Private
export const topupWallet = async (req, res, next) => {
  try {
    if (req.user?.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Self-service wallet top-up is disabled until payment gateway verification is connected.'
      });
    }

    const amount = Number(req.body?.amount);
    if (!Number.isFinite(amount) || amount < 50 || amount > 10000) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid top-up amount between ₹50 and ₹10,000'
      });
    }

    const targetUserId = req.body?.userId || req.user.id;
    const roundedAmount = Number(amount.toFixed(2));
    const user = await User.findByIdAndUpdate(
      targetUserId,
      {
        $inc: { walletBalance: roundedAmount },
        $push: {
          walletTransactions: {
            $each: [
              {
                type: 'credit',
                amount: roundedAmount,
                note: req.body?.note || 'Wallet Top-up',
                createdAt: new Date()
              }
            ],
            $position: 0,
            $slice: 30
          }
        }
      },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.status(200).json({
      success: true,
      message: `₹${roundedAmount} added to TheQuickBites Money!`,
      user,
      walletBalance: user.walletBalance,
      walletTransactions: user.walletTransactions || []
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Submit customer feedback
// @route   POST /api/auth/feedback
// @access  Private
export const submitFeedback = async (req, res, next) => {
  try {
    const { rating, topic, message } = req.body;
    const cleanMessage = typeof message === 'string' ? message.trim() : '';
    if (!cleanMessage) {
      return res.status(400).json({ success: false, message: 'Please write your feedback message' });
    }

    const user = await User.findById(req.user.id);
    const numRating = Math.min(5, Math.max(1, Number(rating) || 5));

    const feedback = await Feedback.create({
      userId: req.user.id,
      userName: user?.name || 'Customer',
      userEmail: user?.email || '',
      rating: numRating,
      topic: typeof topic === 'string' && topic.trim() ? topic.trim() : 'App Experience',
      message: cleanMessage
    });

    res.status(201).json({
      success: true,
      message: 'Thank you! Your feedback has been submitted.',
      feedback
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Forgot Password
// @route   POST /api/auth/forgot-password
// @access  Public
export const forgotPassword = async (req, res, next) => {
  try {
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(404).json({ success: false, message: 'No account registered with that email' });
    }

    const resetToken = crypto.randomBytes(20).toString('hex');
    user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    user.resetPasswordExpire = Date.now() + 10 * 60 * 1000; // 10 minutes
    await user.save();

    const resetUrl = `${process.env.CLIENT_URL || 'http://localhost:5173'}/reset-password/${resetToken}`;
    const message = `You requested a password reset for QuickBite.\nPlease visit this link to reset your password:\n\n${resetUrl}\n\nIf you did not make this request, please ignore this email.`;

    await sendEmail({
      to: user.email,
      subject: 'QuickBite Password Reset Request',
      text: message
    });

    res.status(200).json({ success: true, message: 'Password reset link sent to your email.' });
  } catch (err) {
    next(err);
  }
};

// @desc    Reset Password using email token
// @route   PUT /api/auth/reset-password/:token
// @access  Public
export const resetPassword = async (req, res, next) => {
  try {
    const rawToken = req.params?.token;
    const newPassword = req.body?.password;

    if (!rawToken || !newPassword || String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Valid reset token and a new password (minimum 6 characters) are required'
      });
    }

    const hashedToken = crypto
      .createHash('sha256')
      .update(String(rawToken).trim())
      .digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: Date.now() }
    }).select('+resetPasswordToken +resetPasswordExpire');

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Password reset link is invalid or has expired'
      });
    }

    user.password = String(newPassword);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    sendTokenResponse(user, 200, res, 'Password reset successful! You are now logged in.');
  } catch (err) {
    next(err);
  }
};

// @desc    Step 1: Send 6-digit OTP to logged-in user's email before permanent account deletion
// @route   POST /api/auth/delete-account/send-otp
// @access  Private (Customer or Vendor; Admin blocked)
export const sendDeleteAccountOtp = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select(
      '+deleteAccountOtpHash +deleteAccountOtpExpire +deleteAccountOtpAttempts'
    );
    if (!user) {
      return res.status(404).json({ success: false, message: 'Account not found.' });
    }
    if (user.role === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin accounts cannot be self-deleted from the app.'
      });
    }

    const otp = crypto.randomInt(100000, 999999).toString();
    user.deleteAccountOtpHash = crypto.createHash('sha256').update(otp).digest('hex');
    user.deleteAccountOtpExpire = new Date(Date.now() + 5 * 60 * 1000);
    user.deleteAccountOtpAttempts = 0;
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
        subject: `${otp} is your TheQuickBites Account Deletion OTP`,
        text: `Hi ${user.name}, your OTP to permanently delete your TheQuickBites account (${user.email}) is ${otp}. Valid for 5 minutes. If you did not request this, ignore this email.`,
        html: `<div style="font-family:Arial,sans-serif;padding:20px;background:#FAF8F3;color:#1C1C1C;border-radius:12px;">
          <h2 style="color:#E23744;margin:0 0 8px;">Confirm Account Deletion</h2>
          <p>Hi ${user.name}, enter this 6-digit OTP to permanently delete your account (<b>${user.email}</b>):</p>
          <div style="font-size:28px;font-weight:800;letter-spacing:6px;color:#E23744;background:#fff;padding:12px 20px;border-radius:10px;display:inline-block;border:1px solid #EAE6DC;">${otp}</div>
          <p style="font-size:12px;color:#666;margin-top:14px;">Valid for 5 minutes. After deletion, your email is removed so you can re-register anytime.</p>
        </div>`
      });

    if (hasEmailProvider || hasWhatsAppProvider) {
      Promise.allSettled([dispatchEmail()]);
      return res.status(200).json({
        success: true,
        email: user.email,
        message: `6-digit deletion OTP sent to ${user.email}.`
      });
    }

    if (process.env.NODE_ENV === 'production') {
      user.deleteAccountOtpHash = undefined;
      user.deleteAccountOtpExpire = undefined;
      user.deleteAccountOtpAttempts = 0;
      await user.save({ validateBeforeSave: false });
      return res.status(503).json({
        success: false,
        message: 'OTP delivery service is temporarily unavailable. Please try again later.'
      });
    }

    await Promise.allSettled([dispatchEmail()]);
    return res.status(200).json({
      success: true,
      mocked: true,
      email: user.email,
      devOtp: otp,
      message: 'Deletion OTP generated (dev mode).'
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Step 2: Verify OTP & permanently delete user/vendor account (frees email for re-signup)
// @route   DELETE /api/auth/delete-account
// @access  Private (Customer or Vendor; Admin blocked)
export const deleteMyAccount = async (req, res, next) => {
  try {
    const providedOtp = String(req.body?.otp || '').trim();
    if (!providedOtp) {
      return res.status(400).json({
        success: false,
        message: 'Please enter the 6-digit OTP sent to your email to confirm account deletion.'
      });
    }

    const user = await User.findById(req.user._id).select(
      '+deleteAccountOtpHash +deleteAccountOtpExpire +deleteAccountOtpAttempts'
    );
    if (!user) {
      return res.status(404).json({ success: false, message: 'Account not found.' });
    }
    if (user.role === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin accounts cannot be self-deleted from the app.'
      });
    }

    if (!user.deleteAccountOtpHash || !user.deleteAccountOtpExpire || user.deleteAccountOtpExpire <= Date.now()) {
      return res.status(401).json({
        success: false,
        message: 'Deletion OTP is invalid or expired. Please request a new OTP.'
      });
    }

    const MAX_ATTEMPTS = 5;
    const providedHash = crypto.createHash('sha256').update(providedOtp).digest('hex');
    const aBuf = Buffer.from(String(user.deleteAccountOtpHash), 'hex');
    const bBuf = Buffer.from(providedHash, 'hex');
    const otpOk = aBuf.length === bBuf.length && crypto.timingSafeEqual(aBuf, bBuf);

    if (!otpOk) {
      const nextAttempts = (user.deleteAccountOtpAttempts || 0) + 1;
      if (nextAttempts >= MAX_ATTEMPTS) {
        user.deleteAccountOtpHash = undefined;
        user.deleteAccountOtpExpire = undefined;
        user.deleteAccountOtpAttempts = 0;
        await user.save({ validateBeforeSave: false });
        return res.status(429).json({
          success: false,
          message: 'Too many invalid OTP attempts. Please request a new OTP.'
        });
      }
      user.deleteAccountOtpAttempts = nextAttempts;
      await user.save({ validateBeforeSave: false });
      return res.status(401).json({
        success: false,
        message: `Invalid OTP. ${MAX_ATTEMPTS - nextAttempts} attempt(s) remaining.`
      });
    }

    // Cascade-delete vendor stall, dishes, coupons, reviews, and user notifications.
    // Historical Orders & immutable LedgerEntries are kept for financial integrity.
    const ownedRestaurants = await Restaurant.find({ ownerId: user._id }).select('_id').lean();
    const restIds = ownedRestaurants.map((r) => r._id);

    await Promise.all([
      restIds.length ? MenuItem.deleteMany({ restaurantId: { $in: restIds } }) : Promise.resolve(),
      restIds.length ? Coupon.deleteMany({ restaurantId: { $in: restIds } }) : Promise.resolve(),
      restIds.length ? Review.deleteMany({ restaurantId: { $in: restIds } }) : Promise.resolve(),
      restIds.length ? Restaurant.deleteMany({ _id: { $in: restIds } }) : Promise.resolve(),
      Notification.deleteMany({ userId: user._id }),
      User.findByIdAndDelete(user._id)
    ]);

    return res.status(200).json({
      success: true,
      message: 'Your account and email have been permanently removed. You can re-register anytime with the same email.'
    });
  } catch (err) {
    next(err);
  }
};
