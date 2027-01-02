import Order from '../models/Order.js';
import Restaurant from '../models/Restaurant.js';
import User from '../models/User.js';
import MenuItem from '../models/MenuItem.js';
import {
  computeVendorFinancialSummary,
  resolveCommissionRate
} from '../utils/ledgerService.js';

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
        .select('orderNumber orderStatus totalAmount subtotal restaurantDiscount packagingCharges items createdAt paymentMethod paymentCollection paymentStatus')
        .sort({ createdAt: -1 })
        .lean(),
      MenuItem.countDocuments({ restaurantId: restaurant._id })
    ]);
    const totalOrders = orders.length;
    const completedOrders = orders.filter(o => o.orderStatus === 'delivered');
    const cancelledOrders = orders.filter(o => o.orderStatus === 'cancelled' || o.orderStatus === 'rejected');
    const activeOrders = orders.filter(o => !['delivered', 'cancelled', 'rejected'].includes(o.orderStatus));

    const fin = computeVendorFinancialSummary(restaurant, completedOrders);
    const totalRevenue = fin.grossRevenue;
    const commissionRate = fin.commissionRate;
    const commissionPaid = fin.commissionPaid;
    const netEarnings = fin.netEarnings;
    const withdrawnAmount = fin.withdrawnAmount;
    const availableBalance = fin.availableBalance;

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

    // Period-based Vendor Sales Report (day | week | month)
    const rawPeriod = String(req.query?.period || 'week').toLowerCase();
    const period = ['day', 'week', 'month'].includes(rawPeriod) ? rawPeriod : 'week';
    const now = new Date();
    const periodStart = new Date(now);
    periodStart.setHours(0, 0, 0, 0);
    if (period === 'week') {
      periodStart.setDate(periodStart.getDate() - 6);
    } else if (period === 'month') {
      periodStart.setDate(periodStart.getDate() - 29);
    }

    const periodOrders = orders.filter((o) => new Date(o.createdAt) >= periodStart);
    const periodDelivered = periodOrders.filter((o) => o.orderStatus === 'delivered');
    const periodCancelled = periodOrders.filter((o) => o.orderStatus === 'cancelled');
    const periodGross = Number(
      periodDelivered.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0).toFixed(2)
    );
    const periodCommission = Number(((periodGross * commissionRate) / 100).toFixed(2));
    const periodNet = Number((periodGross - periodCommission).toFixed(2));

    const periodItemsMap = {};
    let totalPlatesSold = 0;
    periodOrders
      .filter((o) => o.orderStatus !== 'cancelled')
      .forEach((order) => {
        (order.items || []).forEach((item) => {
          const qty = Number(item.quantity || 0);
          const lineRev = Number(item.price || 0) * qty;
          totalPlatesSold += qty;
          if (!periodItemsMap[item.name]) {
            periodItemsMap[item.name] = { name: item.name, qty: 0, revenue: 0 };
          }
          periodItemsMap[item.name].qty += qty;
          periodItemsMap[item.name].revenue += lineRev;
        });
      });

    const itemsSold = Object.values(periodItemsMap)
      .map((i) => ({ ...i, revenue: Math.round(i.revenue) }))
      .sort((a, b) => b.qty - a.qty);

    const timeline = [];
    if (period === 'day') {
      const buckets = [
        { label: 'Morning', start: 0, end: 12 },
        { label: 'Noon', start: 12, end: 16 },
        { label: 'Evening', start: 16, end: 20 },
        { label: 'Night', start: 20, end: 24 }
      ];
      for (const b of buckets) {
        const rev = periodDelivered
          .filter((o) => {
            const hr = new Date(o.createdAt).getHours();
            return hr >= b.start && hr < b.end;
          })
          .reduce((s, o) => s + (Number(o.totalAmount) || 0), 0);
        timeline.push({ label: b.label, revenue: Math.round(rev) });
      }
    } else if (period === 'week') {
      for (const d of dailyRevenue) {
        timeline.push({ label: d.day, revenue: d.revenue });
      }
    } else {
      // Group 30 days into 5 clean 6-day blocks so chart stays readable on mobile
      for (let chunk = 4; chunk >= 0; chunk -= 1) {
        const endD = new Date(now);
        endD.setHours(23, 59, 59, 999);
        endD.setDate(now.getDate() - chunk * 6);
        const startD = new Date(endD);
        startD.setHours(0, 0, 0, 0);
        startD.setDate(startD.getDate() - 5);
        const rev = periodDelivered
          .filter((o) => {
            const dt = new Date(o.createdAt);
            return dt >= startD && dt <= endD;
          })
          .reduce((s, o) => s + (Number(o.totalAmount) || 0), 0);
        const label = `${startD.getDate()}-${endD.getDate()}`;
        timeline.push({ label, revenue: Math.round(rev) });
      }
    }

    const report = {
      period,
      summary: {
        totalOrders: periodOrders.length,
        deliveredOrders: periodDelivered.length,
        cancelledOrders: periodCancelled.length,
        grossSales: periodGross,
        commissionRate,
        commissionAmount: periodCommission,
        netEarnings: periodNet,
        totalPlatesSold
      },
      itemsSold,
      timeline,
      orders: periodOrders.slice(0, 50).map((o) => ({
        _id: o._id,
        orderNumber: o.orderNumber,
        orderStatus: o.orderStatus,
        paymentMethod: o.paymentMethod,
        totalAmount: o.totalAmount,
        createdAt: o.createdAt,
        items: (o.items || []).map((i) => ({
          name: i.name,
          quantity: i.quantity,
          price: i.price
        }))
      }))
    };

    res.status(200).json({
      success: true,
      stats: {
        totalRevenue,
        directCollectionRevenue: fin.directCollectionRevenue,
        platformCollectedGross: fin.platformCollectedGross,
        commissionRate,
        commissionPaid,
        commissionOwed: fin.commissionOwed,
        netEarnings,
        withdrawnAmount,
        rawBalance: fin.rawBalance,
        overdrawnAmount: fin.overdrawnAmount,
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
      dailyRevenue,
      report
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
      (o) => !['delivered', 'cancelled', 'rejected'].includes(o.orderStatus)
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
        commissionRate: resolveCommissionRate(v),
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

    const deliveredByRest = new Map();
    for (const o of completedOrders) {
      const k = String(o.restaurantId);
      if (!deliveredByRest.has(k)) deliveredByRest.set(k, []);
      deliveredByRest.get(k).push(o);
    }

    const vendorEarningsBreakdown = Array.from(vendorStatsMap.values()).map((v) => {
      const restDoc = vendorMap.get(String(v._id));
      const fin = computeVendorFinancialSummary(restDoc, deliveredByRest.get(String(v._id)) || []);
      return {
        ...v,
        grossRevenue: Number(v.grossRevenue.toFixed(2)),
        commissionEarned: Number(v.commissionEarned.toFixed(2)),
        netEarnings: Number(v.netEarnings.toFixed(2)),
        directCollectionRevenue: fin.directCollectionRevenue,
        commissionOwed: fin.commissionOwed,
        withdrawnAmount: fin.withdrawnAmount,
        rawBalance: fin.rawBalance,
        overdrawnAmount: fin.overdrawnAmount,
        availableBalance: fin.availableBalance
      };
    });
    const totalOverdrawnAmount = Number(
      vendorEarningsBreakdown.reduce((sum, v) => sum + (Number(v.overdrawnAmount) || 0), 0).toFixed(2)
    );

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
        platformCommissionEarned: Number(platformCommissionEarned.toFixed(2)),
        totalOverdrawnAmount
      },
      vendorEarningsBreakdown,
      recentOrders
    });
  } catch (err) {
    next(err);
  }
};
