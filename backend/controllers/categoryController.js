import Category from '../models/Category.js';
import { validateImageUrlField } from '../utils/cloudinary.js';

// @desc    Get all categories
// @route   GET /api/categories
// @access  Public
export const getCategories = async (req, res, next) => {
  try {
    const categories = await Category.find({ isActive: true })
      .select('-__v')
      .sort({ displayOrder: 1, name: 1 })
      .lean();
    res.setHeader('Cache-Control', 'public, max-age=30');
    res.status(200).json({
      success: true,
      count: categories.length,
      categories
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Create new category (Admin)
// @route   POST /api/categories
// @access  Private (Admin only)
export const createCategory = async (req, res, next) => {
  try {
    const { name, image, description, displayOrder } = req.body;
    const imgCheck = validateImageUrlField(image, 'image');
    if (!imgCheck.ok) {
      return res.status(400).json({ success: false, message: imgCheck.message });
    }
    const category = await Category.create({
      name,
      image: imgCheck.value !== undefined ? imgCheck.value : image,
      description,
      displayOrder: displayOrder || 0
    });

    res.status(201).json({
      success: true,
      message: 'Category created',
      category
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update category
// @route   PUT /api/categories/:id
// @access  Private (Admin only)
export const updateCategory = async (req, res, next) => {
  try {
    if (req.body.image !== undefined) {
      const imgCheck = validateImageUrlField(req.body.image, 'image');
      if (!imgCheck.ok) {
        return res.status(400).json({ success: false, message: imgCheck.message });
      }
    }
    const category = await Category.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    if (!category) {
      return res.status(404).json({ success: false, message: 'Category not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Category updated',
      category
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Admin: Bulk reorder categories (Drag & Drop)
// @route   PUT /api/categories/reorder
// @access  Private (Admin only)
export const reorderCategories = async (req, res, next) => {
  try {
    const { orderedIds } = req.body;
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      return res.status(400).json({ success: false, message: 'orderedIds array is required' });
    }

    const ops = orderedIds.map((id, idx) => ({
      updateOne: {
        filter: { _id: id },
        update: { $set: { displayOrder: idx + 1 } }
      }
    }));

    await Category.bulkWrite(ops);
    res.status(200).json({ success: true, message: 'Category order saved!' });
  } catch (err) {
    next(err);
  }
};

// @desc    Delete category
// @route   DELETE /api/categories/:id
// @access  Private (Admin only)
export const deleteCategory = async (req, res, next) => {
  try {
    const category = await Category.findByIdAndDelete(req.params.id);
    if (!category) {
      return res.status(404).json({ success: false, message: 'Category not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Category removed'
    });
  } catch (err) {
    next(err);
  }
};
