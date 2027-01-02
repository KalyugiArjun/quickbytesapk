import Review from '../models/Review.js';
import Restaurant from '../models/Restaurant.js';
import Order from '../models/Order.js';

// @desc    Add review for restaurant (1 review per order per customer)
// @route   POST /api/reviews
// @access  Private (Customer)
export const createReview = async (req, res, next) => {
  try {
    const { restaurantId, orderId, rating, comment } = req.body;

    const parsedRating = Number(rating);
    if (!Number.isFinite(parsedRating) || parsedRating < 1 || parsedRating > 5) {
      return res.status(400).json({ success: false, message: 'Please provide a rating between 1 and 5.' });
    }
    const cleanComment = typeof comment === 'string' ? comment.trim() : '';
    if (!cleanComment) {
      return res.status(400).json({ success: false, message: 'Please write a short feedback comment.' });
    }

    const restaurant = await Restaurant.findById(restaurantId);
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found' });
    }

    if (orderId) {
      const order = await Order.findById(orderId).select('customerId restaurantId').lean();
      if (!order) {
        return res.status(404).json({ success: false, message: 'Order not found' });
      }
      if (String(order.customerId) !== String(req.user.id)) {
        return res.status(403).json({ success: false, message: 'Not authorized to review this order.' });
      }
      if (String(order.restaurantId) !== String(restaurantId)) {
        return res.status(400).json({ success: false, message: 'Order does not belong to this stall.' });
      }
      const existing = await Review.findOne({ orderId, customerId: req.user.id }).select('_id rating').lean();
      if (existing) {
        return res.status(409).json({
          success: false,
          alreadyReviewed: true,
          reviewRating: existing.rating,
          message: 'You have already reviewed this order.'
        });
      }
    }

    let review;
    try {
      review = await Review.create({
        customerId: req.user.id,
        customerName: req.user.name,
        customerAvatar: req.user.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
        restaurantId,
        ...(orderId ? { orderId } : {}),
        rating: Math.round(parsedRating),
        comment: cleanComment
      });
    } catch (err) {
      if (err && err.code === 11000) {
        return res.status(409).json({
          success: false,
          alreadyReviewed: true,
          message: 'You have already reviewed this order.'
        });
      }
      throw err;
    }

    // Recalculate restaurant average rating
    const reviews = await Review.find({ restaurantId }).select('rating').lean();
    const totalReviews = reviews.length;
    const avgRating = reviews.reduce((acc, curr) => acc + curr.rating, 0) / totalReviews;

    restaurant.rating = Number(avgRating.toFixed(1));
    restaurant.totalReviews = totalReviews;
    await restaurant.save();

    res.status(201).json({
      success: true,
      message: 'Review posted successfully! Thank you for your feedback.',
      review
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get reviews for a restaurant
// @route   GET /api/reviews/restaurant/:restaurantId
// @access  Public
export const getRestaurantReviews = async (req, res, next) => {
  try {
    const reviews = await Review.find({ restaurantId: req.params.restaurantId })
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: reviews.length,
      reviews
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Vendor reply to a review
// @route   POST /api/reviews/:id/reply
// @access  Private (Vendor)
export const replyToReview = async (req, res, next) => {
  try {
    const { comment } = req.body;
    const review = await Review.findById(req.params.id);

    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }

    const restaurant = await Restaurant.findOne({ ownerId: req.user._id });
    if (!restaurant || review.restaurantId.toString() !== restaurant._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to reply to this review' });
    }

    review.vendorReply = {
      comment,
      repliedAt: new Date()
    };

    await review.save();

    res.status(200).json({
      success: true,
      message: 'Reply added successfully',
      review
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Admin: Get all reviews across platform
// @route   GET /api/reviews/admin/all
// @access  Private (Admin)
export const getAllReviewsAdmin = async (req, res, next) => {
  try {
    const reviews = await Review.find()
      .populate('restaurantId', 'name')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: reviews.length,
      reviews
    });
  } catch (err) {
    next(err);
  }
};
