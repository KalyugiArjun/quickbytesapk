import Order from '../models/Order.js';
import Restaurant from '../models/Restaurant.js';
import User from '../models/User.js';
import MenuItem from '../models/MenuItem.js';

// @desc    Vendor Analytics (Sales, orders, top dishes)
// @route   GET /api/analytics/vendor
// @access  Private (Vendor)
export const getVendorAnalytics = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findOne({ ownerId: req.user._id }).lean();
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found' });
    }

    const [orders, totalMenuItems] = await Promise.all([
      Order.find({ restaurantId: restaurant._id })
        .select('orderStatus totalAmount items createdAt')
        .lean(),
      MenuItem.countDocuments({ restaurantId: restaurant._id })
    ]);
    const totalOrders = orders.length;
    const completedOrders = orders.filter(o => o.orderStatus === 'delivered');
    const cancelledOrders = orders.filter(o => o.orderStatus === 'cancelled');
    const activeOrders = orders.filter(o => !['delivered', 'cancelled'].includes(o.orderStatus));

    const totalRevenue = Number(
      completedOrders.reduce((acc, curr) => acc + (Number(curr.totalAmount) || 0), 0).toFixed(2)
    );
    const commissionRate = Number(restaurant.commissionRate ?? 10);
    const commissionPaid = Number(((totalRevenue * commissionRate) / 100).toFixed(2));
    const netEarnings = Number((totalRevenue - commissionPaid).toFixed(2));
    const withdrawnAmount = Number(restaurant.withdrawnAmount || 0);
    const availableBalance = Math.max(0, Number((netEarnings - withdrawnAmount).toFixed(2)));

    // Item popularity calculation
    const itemSales = {};
    orders
      .filter((o) => o.orderStatus !== 'cancelled')
      .forEach((order) => {
        order.items.forEach((item) => {
          if (!itemSales[item.name]) {
            itemSales[item.name] = { count: 0, revenue: 0 };
          }
          itemSales[item.name].count += item.quantity;
          itemSales[item.name].revenue += item.price * item.quantity;
        });
      });

    const popularDishes = Object.keys(itemSales)
      .map((name) => ({ name, ...itemSales[name] }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // Real last 7 days revenue from MongoDB orders
    const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dailyRevenue = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - offset);
      const nextD = new Date(d);
      nextD.setDate(d.getDate() + 1);

      const dayTotal = completedOrders
        .filter((o) => {
          const dt = new Date(o.createdAt);
          return dt >= d && dt < nextD;
        })
        .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);

      dailyRevenue.push({
        day: dayLabels[d.getDay()],
        revenue: Math.round(dayTotal)
      });
    }

    res.status(200).json({
      success: true,
      stats: {
        totalRevenue,
        commissionRate,
        commissionPaid,
        netEarnings,
        withdrawnAmount,
        availableBalance,
        totalOrders,
        activeOrdersCount: activeOrders.length,
        completedOrdersCount: completedOrders.length,
        cancelledOrdersCount: cancelledOrders.length,
        totalMenuItems,
        restaurantRating: restaurant.rating,
        totalReviews: restaurant.totalReviews
      },
      payouts: restaurant.payouts || [],
      popularDishes,
      dailyRevenue
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Admin Analytics (Platform metrics)
// @route   GET /api/analytics/admin
// @access  Private (Admin)
export const getAdminAnalytics = async (req, res, next) => {
  try {
    const [
      totalUsers,
      totalCustomers,
      vendors,
      totalDishes,
      homeDishes,
      allOrders
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'customer' }),
      Restaurant.find().sort({ priorityOrder: -1 }).lean(),
      MenuItem.countDocuments(),
      MenuItem.countDocuments({ showOnHome: { $ne: false }, isAvailable: true }),
      Order.find().lean()
    ]);

    const totalVendors = vendors.length;
    const approvedVendors = vendors.filter((v) => v.isApproved).length;
    const pendingVendors = vendors.filter((v) => !v.isApproved).length;
    const openVendors = vendors.filter((v) => v.isApproved && v.isOpen).length;

    const totalOrders = allOrders.length;
    const completedOrders = allOrders.filter((o) => o.orderStatus === 'delivered');
    const activeOrders = allOrders.filter(
      (o) => !['delivered', 'cancelled'].includes(o.orderStatus)
    );

    const grossMerchandiseValue = Number(
      completedOrders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0).toFixed(2)
    );

    const vendorMap = new Map(vendors.map((v) => [String(v._id), v]));
    const vendorStatsMap = new Map();
    for (const v of vendors) {
      vendorStatsMap.set(String(v._id), {
        _id: v._id,
        name: v.name,
        logo: v.logo,
        commissionRate: Number(v.commissionRate ?? 10),
        priorityOrder: Number(v.priorityOrder ?? 100),
        isApproved: Boolean(v.isApproved),
        isOpen: Boolean(v.isOpen),
        orderCount: 0,
        deliveredCount: 0,
        grossRevenue: 0,
        commissionEarned: 0,
        netEarnings: 0
      });
    }

    let platformCommissionEarned = 0;
    for (const o of allOrders) {
      const vid = String(o.restaurantId);
      const entry = vendorStatsMap.get(vid);
      if (!entry) continue;
      entry.orderCount += 1;
      if (o.orderStatus === 'delivered') {
        const amt = Number(o.totalAmount) || 0;
        const rate = entry.commissionRate;
        const comm = (amt * rate) / 100;
        entry.deliveredCount += 1;
        entry.grossRevenue += amt;
        entry.commissionEarned += comm;
        entry.netEarnings += amt - comm;
        platformCommissionEarned += comm;
      }
    }

    const vendorEarningsBreakdown = Array.from(vendorStatsMap.values()).map((v) => ({
      ...v,
      grossRevenue: Number(v.grossRevenue.toFixed(2)),
      commissionEarned: Number(v.commissionEarned.toFixed(2)),
      netEarnings: Number(v.netEarnings.toFixed(2))
    }));

    const recentOrders = await Order.find()
      .populate('customerId', 'name email phone')
      .populate('restaurantId', 'name')
      .sort({ createdAt: -1 })
      .limit(25);

    res.status(200).json({
      success: true,
      metrics: {
        totalUsers,
        totalCustomers,
        totalVendors,
        approvedVendors,
        pendingVendors,
        openVendors,
        totalDishes,
        homeDishes,
        totalOrders,
        completedOrdersCount: completedOrders.length,
        activeOrdersCount: activeOrders.length,
        grossMerchandiseValue,
        platformCommissionEarned: Number(platformCommissionEarned.toFixed(2))
      },
      vendorEarningsBreakdown,
      recentOrders
    });
  } catch (err) {
    next(err);
  }
};
