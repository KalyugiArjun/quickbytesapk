import User from '../models/User.js';
import Order from '../models/Order.js';
import SiteConfig from '../models/SiteConfig.js';
import Feedback from '../models/Feedback.js';
import Notification from '../models/Notification.js';
import Restaurant from '../models/Restaurant.js';
import MenuItem from '../models/MenuItem.js';
import Coupon from '../models/Coupon.js';
import Review from '../models/Review.js';
import LedgerEntry from '../models/LedgerEntry.js';
import { sendEmail } from '../utils/emailService.js';
import { sendWhatsAppMessage, sendWhatsAppTemplate } from '../utils/whatsappService.js';
import { pushOrderEventToUser } from '../utils/realtimeHub.js';
import { appendLegacyDirectCorrectionEntries } from '../utils/ledgerService.js';

// @desc    Admin: Get all platform users with order & spend summary
// @route   GET /api/admin/users
// @access  Private (Admin)
export const getAllUsersAdmin = async (req, res, next) => {
  try {
    const users = await User.find().sort({ createdAt: -1 }).lean();
    const orderStats = await Order.aggregate([
      {
        $group: {
          _id: '$customerId',
          orderCount: { $sum: 1 },
          totalSpent: {
            $sum: {
              $cond: [{ $ne: ['$orderStatus', 'cancelled'] }, '$totalAmount', 0]
            }
          }
        }
      }
    ]);

    const statsMap = new Map(orderStats.map((s) => [String(s._id), s]));
    const enriched = users.map((u) => {
      const s = statsMap.get(String(u._id));
      return {
        ...u,
        orderCount: s?.orderCount || 0,
        totalSpent: Number((s?.totalSpent || 0).toFixed(2))
      };
    });

    res.status(200).json({
      success: true,
      count: enriched.length,
      users: enriched
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Admin: Update user status, walletBalance, or role
// @route   PATCH /api/admin/users/:id
// @access  Private (Admin)
export const updateUserAdmin = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const { status, walletBalance, role } = req.body;
    if (status && ['active', 'blocked'].includes(status)) {
      if (user.role === 'admin' && status === 'blocked') {
        return res.status(400).json({ success: false, message: 'Cannot block an admin account' });
      }
      user.status = status;
    }

    if (walletBalance !== undefined && Number.isFinite(Number(walletBalance))) {
      user.walletBalance = Math.max(0, Number(walletBalance));
    }

    if (role && ['customer', 'vendor', 'admin'].includes(role)) {
      user.role = role;
    }

    await user.save();
    res.status(200).json({
      success: true,
      message: 'User updated by Admin',
      user
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Admin: Delete a non-admin user
// @route   DELETE /api/admin/users/:id
// @access  Private (Admin)
export const deleteUserAdmin = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    if (user.role === 'admin') {
      return res.status(400).json({ success: false, message: 'Cannot delete admin user' });
    }
    // Cascade delete any vendor stalls, dishes, coupons, reviews & notifications belonging to this user
    const ownedRestaurants = await Restaurant.find({ ownerId: user._id }).select('_id').lean();
    if (ownedRestaurants.length > 0) {
      const restIds = ownedRestaurants.map((r) => r._id);
      await Promise.all([
        MenuItem.deleteMany({ restaurantId: { $in: restIds } }),
        Coupon.deleteMany({ restaurantId: { $in: restIds } }),
        Review.deleteMany({ restaurantId: { $in: restIds } }),
        Restaurant.deleteMany({ _id: { $in: restIds } })
      ]);
    }
    await Notification.deleteMany({ userId: user._id });
    await User.findByIdAndDelete(req.params.id);
    res.status(200).json({
      success: true,
      message: ownedRestaurants.length > 0
        ? 'Vendor account, stall, and dishes removed from platform'
        : 'User removed from platform'
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get global site visibility & banner config
// @route   GET /api/admin/site-config
// @access  Public
export const getSiteConfig = async (req, res, next) => {
  try {
    let config = await SiteConfig.findOne({ key: 'global' }).lean();
    if (!config) {
      config = await SiteConfig.create({ key: 'global' });
    }
    res.setHeader('Cache-Control', 'public, max-age=30');
    res.status(200).json({ success: true, config });
  } catch (err) {
    next(err);
  }
};

// @desc    Admin: Update global site visibility & banner config
// @route   PUT /api/admin/site-config
// @access  Private (Admin)
export const updateSiteConfig = async (req, res, next) => {
  try {
    let config = await SiteConfig.findOne({ key: 'global' });
    if (!config) {
      config = new SiteConfig({ key: 'global' });
    }

    const fields = [
      'announcementBanner',
      'showHeroSpotlight',
      'showCategoriesSection',
      'showDealsSection',
      'showVendorsSection',
      'showDishesSection',
      'maintenanceMode',
      'maintenanceMessage',
      'defaultCommissionRate'
    ];

    fields.forEach((f) => {
      if (req.body[f] !== undefined) {
        config[f] = req.body[f];
      }
    });

    await config.save();
    res.status(200).json({
      success: true,
      message: 'Platform configuration saved!',
      config
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Admin: Get all customer feedbacks
// @route   GET /api/admin/feedbacks
// @access  Private (Admin)
export const getFeedbacksAdmin = async (req, res, next) => {
  try {
    const feedbacks = await Feedback.find().sort({ createdAt: -1 }).limit(100);
    res.status(200).json({ success: true, feedbacks });
  } catch (err) {
    next(err);
  }
};

// @desc    Admin: Mark feedback reviewed
// @route   PATCH /api/admin/feedbacks/:id
// @access  Private (Admin)
export const updateFeedbackStatusAdmin = async (req, res, next) => {
  try {
    const fb = await Feedback.findByIdAndUpdate(
      req.params.id,
      { status: req.body?.status === 'new' ? 'new' : 'reviewed' },
      { new: true }
    );
    if (!fb) {
      return res.status(404).json({ success: false, message: 'Feedback not found' });
    }
    res.status(200).json({ success: true, message: 'Feedback updated', feedback: fb });
  } catch (err) {
    next(err);
  }
};

// @desc    Admin: Broadcast announcement notification to customers/vendors
// @route   POST /api/admin/broadcast
// @access  Private (Admin)
export const broadcastNotificationAdmin = async (req, res, next) => {
  try {
    const { targetRole, title, message } = req.body;
    if (!title?.trim() || !message?.trim()) {
      return res.status(400).json({ success: false, message: 'Title and message are required' });
    }

    const userFilter = { status: 'active' };
    if (targetRole === 'customer' || targetRole === 'vendor') {
      userFilter.role = targetRole;
    } else {
      userFilter.role = { $in: ['customer', 'vendor'] };
    }

    const users = await User.find(userFilter).select('_id').lean();
    if (users.length > 0) {
      await Notification.insertMany(
        users.map((u) => ({
          userId: u._id,
          title: title.trim(),
          message: message.trim(),
          type: 'system',
          link: '/'
        }))
      );
    }

    res.status(201).json({
      success: true,
      message: `Broadcast sent to ${users.length} accounts!`,
      sentCount: users.length
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Admin: Get all vendor payout requests across platform
// @route   GET /api/admin/payouts
// @access  Private (Admin)
export const getAllPayoutsAdmin = async (req, res, next) => {
  try {
    const restaurants = await Restaurant.find({ 'payouts.0': { $exists: true } })
      .populate('ownerId', 'name email phone')
      .select('name ownerId upiId withdrawnAmount payouts commissionRate')
      .lean();

    const payouts = [];
    for (const r of restaurants) {
      for (const p of r.payouts || []) {
        payouts.push({
          _id: p._id,
          payoutId: p.payoutId,
          restaurantId: r._id,
          restaurantName: r.name,
          ownerName: r.ownerId?.name || 'Vendor',
          ownerEmail: r.ownerId?.email || '',
          amount: Number(p.amount || 0),
          accountLabel: p.accountLabel || r.upiId || 'UPI / Bank',
          status: p.status || 'Pending',
          createdAt: p.createdAt
        });
      }
    }
    payouts.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.status(200).json({
      success: true,
      count: payouts.length,
      payouts
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Admin: Update vendor payout status (Pending -> Processing -> Completed / Rejected)
// @route   PATCH /api/admin/payouts/:restaurantId/:payoutId
// @access  Private (Admin)
export const updatePayoutStatusAdmin = async (req, res, next) => {
  try {
    const { restaurantId, payoutId } = req.params;
    const { status } = req.body;
    const allowed = ['Pending', 'Processing', 'Completed', 'Rejected'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid payout status' });
    }

    const restaurant = await Restaurant.findById(restaurantId);
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Vendor stall not found' });
    }

    const payout = (restaurant.payouts || []).find((p) => p.payoutId === payoutId);
    if (!payout) {
      return res.status(404).json({ success: false, message: 'Payout request not found' });
    }

    const prevStatus = payout.status;
    if (prevStatus === status) {
      return res.status(200).json({ success: true, message: 'Status unchanged', payout });
    }
    if (prevStatus === 'Completed' || prevStatus === 'Rejected') {
      return res.status(400).json({
        success: false,
        message: `Cannot modify a payout that is already ${prevStatus}.`
      });
    }

    payout.status = status;

    // Restore vendor available balance if admin rejects the payout request
    if (status === 'Rejected') {
      restaurant.withdrawnAmount = Math.max(
        0,
        Number(((restaurant.withdrawnAmount || 0) - Number(payout.amount || 0)).toFixed(2))
      );
      try {
        await LedgerEntry.create({
          restaurantId: restaurant._id,
          payoutId: `${payout.payoutId}-REJECTED`,
          type: 'adjustment',
          netAmount: Number(payout.amount || 0),
          note: `Payout #${payout.payoutId} rejected — balance restored`
        });
      } catch (ledgerErr) {
        if (ledgerErr?.code !== 11000) {
          console.error('Payout rejection ledger error:', ledgerErr.message);
        }
      }
    }

    await restaurant.save();

    // Notify vendor via in-app notification & email
    await Notification.create({
      userId: restaurant.ownerId,
      title: `Payout #${payout.payoutId}: ${status}`,
      message: `Your withdrawal of ₹${Math.round(payout.amount)} is now ${status}.`,
      type: 'system',
      link: '/vendor/earnings'
    });

    const ownerUser = await User.findById(restaurant.ownerId).select('email name').lean();
    if (ownerUser?.email) {
      sendEmail({
        to: ownerUser.email,
        subject: `Payout #${payout.payoutId} is now ${status} - TheQuickBites`,
        text: `Hi ${ownerUser.name || 'Partner'}, your payout request #${payout.payoutId} for Rs.${payout.amount} has been updated to ${status}.`
      }).catch(console.error);
    }

    res.status(200).json({
      success: true,
      message: `Payout #${payout.payoutId} marked ${status}`,
      payout
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Admin: Get immutable financial ledger entries
// @route   GET /api/admin/ledger
// @access  Private (Admin)
export const getLedgerEntriesAdmin = async (req, res, next) => {
  try {
    const entries = await LedgerEntry.find()
      .populate('restaurantId', 'name')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.status(200).json({
      success: true,
      count: entries.length,
      entries
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Admin: Append-only correction entries for legacy direct-to-vendor (COD/UPI) credits
//          Pass { dryRun: true } (or ?dryRun=true) to preview without inserting anything.
// @route   POST /api/admin/ledger/reconcile-direct
// @access  Private (Admin)
export const reconcileDirectLedgerAdmin = async (req, res, next) => {
  try {
    const restaurantId = req.body?.restaurantId || req.query?.restaurantId || undefined;
    const dryRun =
      req.body?.dryRun === true ||
      req.body?.dryRun === 'true' ||
      req.query?.dryRun === 'true';
    const result = await appendLegacyDirectCorrectionEntries({ restaurantId, dryRun });
    res.status(200).json({
      success: true,
      message: dryRun
        ? `Dry run complete: would add ${result.wouldCreateCount} correcting ledger entr${result.wouldCreateCount === 1 ? 'y' : 'ies'} (${result.skippedCount} skipped). Nothing was written.`
        : `Added ${result.createdCount} correcting ledger entr${result.createdCount === 1 ? 'y' : 'ies'} (${result.skippedCount} skipped). Old entries untouched.`,
      ...result
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Admin: Get vendors with private KYC fields for verification
// @route   GET /api/admin/vendors-kyc
// @access  Private (Admin)
export const getVendorsKycAdmin = async (req, res, next) => {
  try {
    const vendors = await Restaurant.find()
      .select('+fssaiNumber +panNumber +bankAccountLast4')
      .populate('ownerId', 'name email phone status')
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      count: vendors.length,
      vendors
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Admin: Update vendor verification status & KYC notes
// @route   PATCH /api/admin/vendors/:id/verify
// @access  Private (Admin)
export const updateVendorVerificationAdmin = async (req, res, next) => {
  try {
    const { verificationStatus, verificationNotes, isApproved, fssaiNumber } = req.body;
    const restaurant = await Restaurant.findById(req.params.id).select('+fssaiNumber +panNumber +bankAccountLast4');
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Vendor stall not found' });
    }

    if (verificationStatus && ['pending', 'verified', 'rejected'].includes(verificationStatus)) {
      restaurant.verificationStatus = verificationStatus;
      if (verificationStatus === 'verified') {
        restaurant.isApproved = true;
        restaurant.isOpen = true;
        restaurant.isAcceptingOrders = true;
      }
      if (verificationStatus === 'rejected' || verificationStatus === 'pending') {
        restaurant.isApproved = false;
        restaurant.isOpen = false;
        restaurant.isAcceptingOrders = false;
      }
    }
    if (typeof isApproved === 'boolean') {
      restaurant.isApproved = isApproved;
      if (isApproved) {
        restaurant.verificationStatus = 'verified';
        restaurant.isOpen = true;
        restaurant.isAcceptingOrders = true;
      } else {
        restaurant.isOpen = false;
        restaurant.isAcceptingOrders = false;
      }
    }
    if (typeof verificationNotes === 'string') {
      restaurant.verificationNotes = verificationNotes.trim().slice(0, 300);
    }
    if (typeof fssaiNumber === 'string') {
      restaurant.fssaiNumber = fssaiNumber.trim().slice(0, 40);
    }

    await restaurant.save();

    await Notification.create({
      userId: restaurant.ownerId,
      title: `Stall Verification: ${(restaurant.verificationStatus || 'updated').toUpperCase()}`,
      message:
        restaurant.verificationNotes ||
        (restaurant.verificationStatus === 'verified'
          ? `Congratulations! Your stall "${restaurant.name}" is verified and now live for customers.`
          : `Your stall "${restaurant.name}" verification status is now ${restaurant.verificationStatus}.`),
      type: 'system',
      link: '/vendor/settings'
    });

    pushOrderEventToUser(restaurant.ownerId, 'vendor:verification', {
      isApproved: restaurant.isApproved,
      verificationStatus: restaurant.verificationStatus,
      verificationNotes: restaurant.verificationNotes || ''
    });

    res.status(200).json({
      success: true,
      message: `Vendor verification updated to ${restaurant.verificationStatus}`,
      vendor: restaurant
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Admin: Test live WhatsApp Cloud API delivery (text or template)
// @route   POST /api/admin/whatsapp-test
// @access  Private (Admin)
export const testWhatsAppAdmin = async (req, res, next) => {
  try {
    const { to, message, templateName, languageCode } = req.body || {};
    if (!to) {
      return res.status(400).json({ success: false, message: 'Recipient phone number "to" is required' });
    }

    const configured = Boolean(
      (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim() &&
      (process.env.WHATSAPP_ACCESS_TOKEN || '').trim()
    );

    const result = templateName
      ? await sendWhatsAppTemplate({
          to,
          templateName,
          languageCode: languageCode || process.env.WHATSAPP_TEMPLATE_LANG || 'en_US'
        })
      : await sendWhatsAppMessage({
          to,
          message: message || 'Test alert from TheQuickBites WhatsApp Cloud API!'
        });

    res.status(result.success ? 200 : 502).json({
      success: Boolean(result.success),
      configured,
      apiVersion: (process.env.WHATSAPP_API_VERSION || 'v25.0').trim(),
      ...result
    });
  } catch (err) {
    next(err);
  }
};
