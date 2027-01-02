import express from 'express';
import {
  createOrder,
  getCustomerOrders,
  getOrderById,
  updateOrderStatus,
  acceptOrder,
  rejectOrder,
  markOrderPaymentReceived,
  updateVendorDeliveryLocation,
  getOrderDeliveryLocation,
  verifyDeliveryOtpAndComplete,
  getVendorOrders,
  getAllOrdersAdmin,
  cancelOrder,
  streamOrderEvents
} from '../controllers/orderController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

router.get('/stream', streamOrderEvents);
router.post('/', protect, createOrder);
router.get('/my-orders', protect, getCustomerOrders);
router.get('/vendor/orders', protect, authorize('vendor'), getVendorOrders);
router.get('/admin/all', protect, authorize('admin'), getAllOrdersAdmin);

// Dedicated vendor-managed delivery endpoints
router.post('/:id/accept', protect, authorize('vendor'), acceptOrder);
router.post('/:id/reject', protect, authorize('vendor'), rejectOrder);
router.patch('/:id/payment-received', protect, authorize('vendor', 'admin'), markOrderPaymentReceived);
router.post('/:id/payment-received', protect, authorize('vendor', 'admin'), markOrderPaymentReceived);
router.patch('/:id/location', protect, authorize('vendor'), updateVendorDeliveryLocation);
router.get('/:id/location', protect, getOrderDeliveryLocation);
router.post('/:id/verify-delivery-otp', protect, authorize('vendor'), verifyDeliveryOtpAndComplete);

router.get('/:id', protect, getOrderById);
router.patch('/:id/status', protect, authorize('vendor', 'admin'), updateOrderStatus);
router.post('/:id/cancel', protect, cancelOrder);

export default router;
