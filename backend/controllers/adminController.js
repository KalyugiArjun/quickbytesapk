import User from '../models/User.js';
import Order from '../models/Order.js';
import SiteConfig from '../models/SiteConfig.js';
import Feedback from '../models/Feedback.js';
import Notification from '../models/Notification.js';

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
    await User.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'User removed from platform' });
  } catch (err) {
    next(err);
  }
};

// @desc    Get global site visibility & banner config
// @route   GET /api/admin/site-config
// @access  Public
export const getSiteConfig = async (req, res, next) => {
  try {
    let config = await SiteConfig.findOne({ key: 'global' });
    if (!config) {
      config = await SiteConfig.create({ key: 'global' });
    }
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
