import express from 'express';
import {
  getAllRestaurants,
  getRestaurantById,
  getVendorRestaurant,
  updateRestaurant,
  sendVendorPayoutOtp,
  requestVendorPayout,
  getAllRestaurantsAdmin,
  reorderRestaurantsAdmin,
  updateRestaurantStatusAdmin,
  deleteRestaurantAdmin
} from '../controllers/restaurantController.js';
import { protect, authorize } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/security.js';

const router = express.Router();

router.get('/', getAllRestaurants);
router.get('/vendor/me', protect, authorize('vendor'), getVendorRestaurant);
router.put('/vendor/me', protect, authorize('vendor'), updateRestaurant);
router.post('/vendor/payout/send-otp', protect, authorize('vendor'), authRateLimiter, sendVendorPayoutOtp);
router.post('/vendor/payout', protect, authorize('vendor'), requestVendorPayout);
router.get('/admin/all', protect, authorize('admin'), getAllRestaurantsAdmin);
router.put('/admin/reorder', protect, authorize('admin'), reorderRestaurantsAdmin);
router.put('/admin/:id/status', protect, authorize('admin'), updateRestaurantStatusAdmin);
router.delete('/admin/:id', protect, authorize('admin'), deleteRestaurantAdmin);
router.get('/:id', getRestaurantById);

export default router;
