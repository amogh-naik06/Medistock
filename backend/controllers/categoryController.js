const categoryModel = require('../models/categoryModel');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const listCategories = asyncHandler(async (req, res) => {
  const categories = await categoryModel.findAll();
  res.json({ success: true, data: categories });
});

const createCategory = asyncHandler(async (req, res) => {
  const { name, description = null } = req.body;
  const created = await categoryModel.create({
    name: String(name).trim(),
    description: description ? String(description).trim() : null,
  });
  res.status(201).json({ success: true, data: created });
});

const updateCategory = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await categoryModel.findById(id);
  if (!existing) {
    throw new AppError('Category not found.', 404);
  }
  const updated = await categoryModel.update(id, {
    name: req.body.name !== undefined ? String(req.body.name).trim() : undefined,
    description: req.body.description !== undefined ? String(req.body.description).trim() : undefined,
  });
  res.json({ success: true, data: updated });
});

const deleteCategory = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await categoryModel.findById(id);
  if (!existing) {
    throw new AppError('Category not found.', 404);
  }
  await categoryModel.remove(id);
  res.json({ success: true, message: 'Category deleted.' });
});

module.exports = {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};
