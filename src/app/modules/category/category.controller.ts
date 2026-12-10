import { categoryServices } from "./category.service";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { uploadImageToR2 } from "../../utils/r2Storage";

/** Create a new Category */
const createCategory = catchAsync(async (req, res) => {
  if (req.file) {
    req.body.category_image = await uploadImageToR2(req.file, "categories");
  }

  const result = await categoryServices.createCategory(req.body);
  sendResponse(res, { message: "New Category created successfully", data: result });
});

/** Get a single Category by ID */
const getSingleCategory = catchAsync(async (req, res) => {
  const result = await categoryServices.getCategoryById(req.params.id as string);
  sendResponse(res, { message: "Category retrieved successfully", data: result });
});

/** Get all Categories */
const getAllCategory = catchAsync(async (req, res) => {
  const result = await categoryServices.getAllCategories(req.query);
  sendResponse(res, { message: "Categories retrieved successfully", data: result });
});

/** Get all Categories (including inactive) - Admin only */
const getAllCategoriesForAdmin = catchAsync(async (req, res) => {
  const result = await categoryServices.getAllCategoriesForAdmin();
  sendResponse(res, { message: "All categories retrieved successfully", data: result });
});

/** Update Category (only name) */
const updateCategory = catchAsync(async (req, res) => {
  if (req.file) {
    req.body.category_image = await uploadImageToR2(req.file, "categories");
  }

  const result = await categoryServices.updateCategory(req.params.id as string, req.body);
  sendResponse(res, { message: "Category updated successfully", data: result });
});

/** Delete Category */
const deleteCategory = catchAsync(async (req, res) => {
  const result = await categoryServices.deleteCategory(req.params.id as string);
  sendResponse(res, { message: "Category deleted successfully", data: result });
});

/** Toggle featured status of a Category */
const toggleFeatured = catchAsync(async (req, res) => {
  const result = await categoryServices.toggleFeatured(req.params.id as string);
  sendResponse(res, { message: "Category featured status toggled successfully", data: result });
});

/** Get all featured categories (public endpoint) */
const getFeaturedCategories = catchAsync(async (req, res) => {
  const includeChildren = req.query.children !== "false";
  const result = await categoryServices.getFeaturedCategories(includeChildren);
  sendResponse(res, { message: "Featured categories retrieved successfully", data: result });
});

export const categoryControllers = {
  createCategory,
  getSingleCategory,
  getAllCategory,
  getAllCategoriesForAdmin,
  updateCategory,
  deleteCategory,
  toggleFeatured,
  getFeaturedCategories,
};
