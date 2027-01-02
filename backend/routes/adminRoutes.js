import express from 'express';
import {
  getAllUsersAdmin,
  updateUserAdmin,
  deleteUserAdmin,
  getSiteConfig,
  updateSiteConfig,
  getFeedbacksAdmin,
  updateFeedbackStatusAdmin,
  broadcastNotificationAdmin,
  getAllPayoutsAdmin,
  updatePayoutStatusAdmin,
  getLedgerEntriesAdmin,
  reconcileDirectLedgerAdmin,
  getVendorsKycAdmin,
  updateVendorVerificationAdmin,
  testWhatsAppAdmin
} from '../controllers/adminController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

router.get('/site-config', getSiteConfig);
router.put('/site-config', protect, authorize('admin'), updateSiteConfig);
router.get('/users', protect, authorize('admin'), getAllUsersAdmin);
router.patch('/users/:id', protect, authorize('admin'), updateUserAdmin);
router.delete('/users/:id', protect, authorize('admin'), deleteUserAdmin);
router.get('/feedbacks', protect, authorize('admin'), getFeedbacksAdmin);
router.patch('/feedbacks/:id', protect, authorize('admin'), updateFeedbackStatusAdmin);
router.post('/broadcast', protect, authorize('admin'), broadcastNotificationAdmin);
router.get('/payouts', protect, authorize('admin'), getAllPayoutsAdmin);
router.patch('/payouts/:restaurantId/:payoutId', protect, authorize('admin'), updatePayoutStatusAdmin);
router.get('/ledger', protect, authorize('admin'), getLedgerEntriesAdmin);
router.post('/ledger/reconcile-direct', protect, authorize('admin'), reconcileDirectLedgerAdmin);
router.get('/vendors-kyc', protect, authorize('admin'), getVendorsKycAdmin);
router.patch('/vendors/:id/verify', protect, authorize('admin'), updateVendorVerificationAdmin);
router.post('/whatsapp-test', protect, authorize('admin'), testWhatsAppAdmin);

export default router;
