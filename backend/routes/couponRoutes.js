import express from 'express';
import {
  validateCoupon,
  getCoupons,
  getVendorCoupons,
  createVendorCoupon,
  deleteVendorCoupon,
  createCoupon,
  deleteCoupon
} from '../controllers/couponController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

router.get('/', getCoupons);
router.post('/validate', validateCoupon);
router.get('/vendor/my', protect, authorize('vendor'), getVendorCoupons);
router.post('/vendor', protect, authorize('vendor'), createVendorCoupon);
router.delete('/vendor/:id', protect, authorize('vendor'), deleteVendorCoupon);
router.post('/', protect, authorize('admin'), createCoupon);
router.delete('/:id', protect, authorize('admin'), deleteCoupon);

export default router;
