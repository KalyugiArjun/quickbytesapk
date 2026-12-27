import express from 'express';
import {
  getAllUsersAdmin,
  updateUserAdmin,
  deleteUserAdmin,
  getSiteConfig,
  updateSiteConfig,
  getFeedbacksAdmin,
  updateFeedbackStatusAdmin,
  broadcastNotificationAdmin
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

export default router;
