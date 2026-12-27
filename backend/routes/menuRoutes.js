import express from 'express';
import {
  getAllMenuItems,
  getMenuByRestaurant,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
  toggleAvailability,
  toggleBestsellerAdmin,
  updateMenuItemAdmin,
  reorderMenuAdmin,
  deleteMenuItemAdmin
} from '../controllers/menuController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

router.get('/', getAllMenuItems);
router.get('/restaurant/:restaurantId', getMenuByRestaurant);
router.post('/', protect, authorize('vendor'), createMenuItem);
router.put('/:id', protect, authorize('vendor'), updateMenuItem);
router.delete('/:id', protect, authorize('vendor'), deleteMenuItem);
router.patch('/:id/toggle-availability', protect, authorize('vendor'), toggleAvailability);
router.put('/admin/reorder', protect, authorize('admin'), reorderMenuAdmin);
router.patch('/admin/:id/bestseller', protect, authorize('admin'), toggleBestsellerAdmin);
router.patch('/admin/:id', protect, authorize('admin'), updateMenuItemAdmin);
router.delete('/admin/:id', protect, authorize('admin'), deleteMenuItemAdmin);

export default router;
