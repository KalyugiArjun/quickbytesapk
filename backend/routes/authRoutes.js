import express from 'express';
import {
  register,
  login,
  sendLoginOtp,
  verifyLoginOtp,
  googleLogin,
  getMe,
  updateProfile,
  changePassword,
  addAddress,
  setDefaultAddress,
  deleteAddress,
  topupWallet,
  submitFeedback,
  forgotPassword,
  resetPassword,
  sendDeleteAccountOtp,
  deleteMyAccount
} from '../controllers/authController.js';
import { protect, authorize } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/security.js';
import { optionalVendorRegisterImage } from '../middleware/upload.js';

const router = express.Router();

router.post('/register', authRateLimiter, optionalVendorRegisterImage, register);
router.post('/login', authRateLimiter, login);
router.post('/login-otp/send', authRateLimiter, sendLoginOtp);
router.post('/login-otp/verify', authRateLimiter, verifyLoginOtp);
router.post('/google', authRateLimiter, googleLogin);
router.post('/forgot-password', authRateLimiter, forgotPassword);
router.put('/reset-password/:token', authRateLimiter, resetPassword);
router.get('/me', protect, getMe);
router.put('/profile', protect, updateProfile);
router.put('/change-password', protect, changePassword);
router.post('/address', protect, addAddress);
router.patch('/address/:addressId/default', protect, setDefaultAddress);
router.delete('/address/:addressId', protect, deleteAddress);
router.post('/wallet/topup', protect, authorize('admin'), topupWallet);
router.post('/feedback', protect, submitFeedback);
router.post('/delete-account/send-otp', protect, authRateLimiter, sendDeleteAccountOtp);
router.delete('/delete-account', protect, authRateLimiter, deleteMyAccount);

export default router;
