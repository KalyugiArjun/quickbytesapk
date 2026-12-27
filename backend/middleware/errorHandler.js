// Centralized Error Handler Middleware
const errorHandler = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;

  console.error(`[Error Handler] ${err.name || 'Error'}: ${err.message}`);

  // Mongoose bad ObjectId
  if (err.name === 'CastError') {
    const message = `Resource not found with id ${err.value}`;
    return res.status(404).json({ success: false, message });
  }

  // Mongoose duplicate key
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    const message = `Duplicate value entered for ${field}. Please use another value.`;
    return res.status(400).json({ success: false, message });
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const message = Object.values(err.errors).map((val) => val.message).join(', ');
    return res.status(400).json({ success: false, message });
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({ success: false, message: 'Invalid authentication token' });
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({ success: false, message: 'Authentication token expired' });
  }

  // Multer file upload errors
  if (err.name === 'MulterError') {
    const message = err.code === 'LIMIT_FILE_SIZE'
      ? 'File too large. Maximum allowed image size is 5MB.'
      : err.message;
    return res.status(400).json({ success: false, message });
  }

  // CORS origin rejection
  if (err.statusCode === 403) {
    return res.status(403).json({ success: false, message: err.message || 'Forbidden' });
  }

  const statusCode = error.statusCode || 500;
  const isProd = process.env.NODE_ENV === 'production';
  const safeMessage = statusCode >= 500 && isProd
    ? 'Internal server error. Please try again later.'
    : (error.message || 'Server Error. Please try again later.');

  res.status(statusCode).json({
    success: false,
    message: safeMessage
  });
};

export default errorHandler;
