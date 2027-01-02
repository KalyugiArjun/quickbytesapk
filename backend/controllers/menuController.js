import MenuItem from '../models/MenuItem.js';
import Restaurant from '../models/Restaurant.js';
import { validateImageUrlField } from '../utils/cloudinary.js';
import { isValidCoordinates, calculateHaversineKm } from '../utils/geo.js';

// @desc    Get all menu items across restaurants (with optional filters & pagination)
// @route   GET /api/menu
// @access  Public
export const getAllMenuItems = async (req, res, next) => {
  try {
    const { isVeg, search, category, includeUnavailable, homeOnly, compact, page, limit, lat, lng } = req.query;
    const filter = {};
    const hasValidUserGeo = isValidCoordinates(lat, lng);
    const vendorDistanceById = new Map();

    if (includeUnavailable !== 'true') {
      filter.isAvailable = true;
      const activeVendors = await Restaurant.find({ isApproved: true, isOpen: true })
        .select('_id latitude longitude')
        .lean();
      if (hasValidUserGeo) {
        const userLat = Number(lat);
        const userLng = Number(lng);
        for (const v of activeVendors) {
          if (isValidCoordinates(v.latitude, v.longitude)) {
            vendorDistanceById.set(
              String(v._id),
              calculateHaversineKm(userLat, userLng, v.latitude, v.longitude)
            );
          }
        }
      }
      filter.restaurantId = { $in: activeVendors.map((v) => v._id) };
    }

    if (homeOnly === 'true') {
      filter.showOnHome = { $ne: false };
    }

    if (isVeg === 'true') {
      filter.isVeg = true;
    }

    if (category && category !== 'All') {
      filter.categoryName = { $regex: category, $options: 'i' };
    }

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { categoryName: { $regex: search, $options: 'i' } }
      ];
    }

    const useCompact = compact === '1' || compact === 'true';
    const projection = useCompact
      ? 'name description price discountPrice portionSize image isVeg isAvailable preparationTime categoryName rating isBestseller showOnHome homePriority restaurantId variants addOns'
      : '-__v';
    const restPopFields = useCompact
      ? 'name deliveryTimeMinutes isOpen isAcceptingOrders isPureVeg isApproved priorityOrder'
      : 'name logo deliveryTimeMinutes deliveryFee isOpen isPureVeg isApproved priorityOrder';

    const parsedLimit = limit ? Math.min(100, Math.max(1, Number(limit) || 20)) : 0;
    const parsedPage = page ? Math.max(1, Number(page) || 1) : 1;

    let items;
    let total = null;
    if (hasValidUserGeo && vendorDistanceById.size > 0) {
      // Sort ALL candidate dishes by restaurant distance BEFORE applying limit
      // so nearby stalls' dishes are never hidden by limit=24 on Home!
      const allItems = await MenuItem.find(filter)
        .select(projection)
        .populate('restaurantId', restPopFields)
        .sort({ homePriority: -1, isBestseller: -1, rating: -1, createdAt: -1 })
        .lean();
      allItems.sort((a, b) => {
        const aid = String(a.restaurantId?._id || a.restaurantId || '');
        const bid = String(b.restaurantId?._id || b.restaurantId || '');
        const da = vendorDistanceById.has(aid) ? vendorDistanceById.get(aid) : Infinity;
        const db = vendorDistanceById.has(bid) ? vendorDistanceById.get(bid) : Infinity;
        if (da !== db) return da - db;
        return (b.homePriority || 0) - (a.homePriority || 0);
      });
      total = allItems.length;
      if (parsedLimit > 0) {
        const start = (parsedPage - 1) * parsedLimit;
        items = allItems.slice(start, start + parsedLimit);
      } else {
        items = allItems;
      }
    } else {
      let query = MenuItem.find(filter)
        .select(projection)
        .populate('restaurantId', restPopFields)
        .sort({ homePriority: -1, isBestseller: -1, rating: -1, createdAt: -1 });

      if (parsedLimit > 0) {
        total = await MenuItem.countDocuments(filter);
        query = query.skip((parsedPage - 1) * parsedLimit).limit(parsedLimit);
      }

      items = await query.lean();
    }

    res.status(200).json({
      success: true,
      count: items.length,
      ...(parsedLimit > 0
        ? { page: parsedPage, limit: parsedLimit, total, hasMore: parsedPage * parsedLimit < total }
        : {}),
      items
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get menu items for a restaurant
// @route   GET /api/menu/restaurant/:restaurantId
// @access  Public
export const getMenuByRestaurant = async (req, res, next) => {
  try {
    const { isVeg, search, category, includeUnavailable } = req.query;
    const filter = { restaurantId: req.params.restaurantId };

    if (includeUnavailable !== 'true') {
      const restaurant = await Restaurant.findById(req.params.restaurantId).select('isApproved isOpen').lean();
      if (!restaurant || !restaurant.isApproved || !restaurant.isOpen) {
        return res.status(200).json({
          success: true,
          count: 0,
          items: []
        });
      }
      filter.isAvailable = true;
    }

    if (isVeg === 'true') {
      filter.isVeg = true;
    }

    if (category && category !== 'All') {
      filter.categoryName = category;
    }

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    const items = await MenuItem.find(filter).select('-__v').sort({ categoryName: 1, name: 1 }).lean();

    res.status(200).json({
      success: true,
      count: items.length,
      items
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Create menu item (Vendor)
// @route   POST /api/menu
// @access  Private (Vendor only)
export const createMenuItem = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findOne({ ownerId: req.user._id });
    if (!restaurant) {
      return res.status(403).json({ success: false, message: 'Vendor restaurant profile not found' });
    }

    const {
      name,
      description,
      price,
      discountPrice,
      portionSize,
      image,
      isVeg,
      categoryName,
      spicyLevel,
      preparationTime,
      variants,
      addOns,
      isBestseller
    } = req.body;

    const imgCheck = validateImageUrlField(image, 'image');
    if (!imgCheck.ok) {
      return res.status(400).json({ success: false, message: imgCheck.message });
    }

    const item = await MenuItem.create({
      restaurantId: restaurant._id,
      name,
      description,
      price: Math.max(1, Number(price) || 1),
      discountPrice: discountPrice ? Math.max(1, Number(discountPrice)) : null,
      portionSize: typeof portionSize === 'string' && portionSize.trim() ? portionSize.trim() : '1 Plate',
      image: imgCheck.value || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&q=80',
      isVeg: Boolean(isVeg),
      categoryName: categoryName || 'Chef Special',
      spicyLevel: spicyLevel || 'medium',
      preparationTime: Math.max(1, Number(preparationTime) || 20),
      variants: Array.isArray(variants) ? variants : [],
      addOns: Array.isArray(addOns) ? addOns : [],
      isBestseller: Boolean(isBestseller)
    });

    res.status(201).json({
      success: true,
      message: 'Menu item created successfully',
      item
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update menu item
// @route   PUT /api/menu/:id
// @access  Private (Vendor only)
export const updateMenuItem = async (req, res, next) => {
  try {
    const item = await MenuItem.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Menu item not found' });
    }

    const restaurant = await Restaurant.findOne({ ownerId: req.user._id });
    if (!restaurant || item.restaurantId.toString() !== restaurant._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to edit this item' });
    }

    if (req.body.image !== undefined) {
      const imgCheck = validateImageUrlField(req.body.image, 'image');
      if (!imgCheck.ok) {
        return res.status(400).json({ success: false, message: imgCheck.message });
      }
    }

    const ALLOWED_ITEM_FIELDS = [
      'name',
      'description',
      'price',
      'discountPrice',
      'portionSize',
      'image',
      'isVeg',
      'categoryName',
      'spicyLevel',
      'preparationTime',
      'variants',
      'addOns',
      'isBestseller',
      'isAvailable'
    ];
    const safeUpdates = {};
    for (const key of ALLOWED_ITEM_FIELDS) {
      if (req.body[key] !== undefined) {
        if (key === 'price') {
          safeUpdates.price = Math.max(1, Number(req.body.price) || 1);
        } else if (key === 'discountPrice') {
          safeUpdates.discountPrice = req.body.discountPrice ? Math.max(1, Number(req.body.discountPrice)) : null;
        } else if (key === 'portionSize') {
          safeUpdates.portionSize = String(req.body.portionSize || '').trim() || '1 Plate';
        } else if (key === 'preparationTime') {
          safeUpdates.preparationTime = Math.max(1, Number(req.body.preparationTime) || 10);
        } else {
          safeUpdates[key] = req.body[key];
        }
      }
    }

    const updated = await MenuItem.findByIdAndUpdate(req.params.id, safeUpdates, {
      new: true,
      runValidators: true
    });

    res.status(200).json({
      success: true,
      message: 'Item updated successfully',
      item: updated
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Delete menu item
// @route   DELETE /api/menu/:id
// @access  Private (Vendor only)
export const deleteMenuItem = async (req, res, next) => {
  try {
    const item = await MenuItem.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Menu item not found' });
    }

    const restaurant = await Restaurant.findOne({ ownerId: req.user._id });
    if (!restaurant || item.restaurantId.toString() !== restaurant._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this item' });
    }

    await MenuItem.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Menu item deleted'
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Toggle item availability (in stock / out of stock)
// @route   PATCH /api/menu/:id/toggle-availability
// @access  Private (Vendor only)
export const toggleAvailability = async (req, res, next) => {
  try {
    const item = await MenuItem.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Item not found' });
    }

    const restaurant = await Restaurant.findOne({ ownerId: req.user._id });
    if (!restaurant || item.restaurantId.toString() !== restaurant._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to update availability for this item' });
    }

    item.isAvailable = !item.isAvailable;
    await item.save();

    res.status(200).json({
      success: true,
      message: `Item marked as ${item.isAvailable ? 'Available' : 'Out of Stock'}`,
      item
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Admin: Toggle dish bestseller status
// @route   PATCH /api/menu/admin/:id/bestseller
// @access  Private (Admin only)
export const toggleBestsellerAdmin = async (req, res, next) => {
  try {
    const item = await MenuItem.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Menu item not found' });
    }
    item.isBestseller = !item.isBestseller;
    await item.save();

    res.status(200).json({
      success: true,
      message: item.isBestseller ? 'Dish boosted as Bestseller' : 'Dish removed from Bestseller',
      item
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Admin: Update dish HomePage visibility, priority, bestseller, or availability
// @route   PATCH /api/menu/admin/:id
// @access  Private (Admin only)
export const updateMenuItemAdmin = async (req, res, next) => {
  try {
    const item = await MenuItem.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Menu item not found' });
    }

    const { showOnHome, homePriority, isBestseller, isAvailable, price, discountPrice } = req.body;
    if (showOnHome !== undefined) item.showOnHome = Boolean(showOnHome);
    if (homePriority !== undefined) item.homePriority = Number(homePriority) || 0;
    if (isBestseller !== undefined) item.isBestseller = Boolean(isBestseller);
    if (isAvailable !== undefined) item.isAvailable = Boolean(isAvailable);
    if (price !== undefined) item.price = Math.max(0, Number(price) || 0);
    if (discountPrice !== undefined) item.discountPrice = discountPrice ? Number(discountPrice) : null;

    await item.save();
    res.status(200).json({
      success: true,
      message: 'Dish updated by admin',
      item
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Admin: Bulk reorder HomePage dishes (Drag & Drop)
// @route   PUT /api/menu/admin/reorder
// @access  Private (Admin only)
export const reorderMenuAdmin = async (req, res, next) => {
  try {
    const { orderedIds } = req.body;
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      return res.status(400).json({ success: false, message: 'orderedIds array is required' });
    }

    const total = orderedIds.length;
    const ops = orderedIds.map((id, idx) => ({
      updateOne: {
        filter: { _id: id },
        update: { $set: { homePriority: (total - idx) * 10 } }
      }
    }));

    await MenuItem.bulkWrite(ops);
    res.status(200).json({
      success: true,
      message: 'HomePage food priority saved!'
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Admin: Remove inappropriate menu item
// @route   DELETE /api/menu/admin/:id
// @access  Private (Admin only)
export const deleteMenuItemAdmin = async (req, res, next) => {
  try {
    const item = await MenuItem.findByIdAndDelete(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Menu item not found' });
    }
    res.status(200).json({
      success: true,
      message: 'Menu item removed by admin'
    });
  } catch (err) {
    next(err);
  }
};
