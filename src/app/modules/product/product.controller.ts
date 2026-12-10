import { productServices } from "./product.service";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { uploadImageToR2 } from "../../utils/r2Storage";

const getFilesByField = (files: unknown, fieldName: string): Express.Multer.File[] => {
  if (!files || Array.isArray(files)) return [];
  const filesByField = files as Record<string, Express.Multer.File[] | undefined>;
  return filesByField[fieldName] || [];
};

// Helper function to parse JSON string fields from form-data
const parseJsonField = (value: unknown): unknown => {
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return value; // Return as-is if not valid JSON
    }
  }
  return value;
};

const parseStringArrayField = (value: unknown): unknown => {
  const parsedValue = parseJsonField(value);
  if (Array.isArray(parsedValue)) {
    return parsedValue.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof parsedValue === "string") {
    return parsedValue.split(",").map((item) => item.trim()).filter(Boolean);
  }
  return parsedValue;
};

// Helper to clean 'null'/'undefined' string values to actual undefined
const cleanNullStrings = (obj: Record<string, unknown>, fields: string[]) => {
  fields.forEach((field) => {
    if (obj[field] === 'null' || obj[field] === 'undefined' || obj[field] === '') {
      delete obj[field];
    }
  });
};

/** Create a new Product */
const createProduct = catchAsync(async (req, res) => {
  // Parse variants JSON string if sent as form-data
  if (req.body.variants) {
    req.body.variants = parseJsonField(req.body.variants);
  }

  if (req.body.specification) {
    req.body.specification = parseJsonField(req.body.specification);
  }

  // Parse meta_keywords JSON string if sent as form-data
  if (req.body.meta_keywords) {
    req.body.meta_keywords = parseStringArrayField(req.body.meta_keywords);
  }
  if (req.body.tag) {
    req.body.tag = parseStringArrayField(req.body.tag);
  }

  const imageFiles = getFilesByField(req.files, "images");
  const metaImageFiles = getFilesByField(req.files, "meta_image");
  const imageUrls = await Promise.all(
    imageFiles.map((file) => uploadImageToR2(file, "products"))
  );
  const metaImageUrl = metaImageFiles[0]
    ? await uploadImageToR2(metaImageFiles[0], "product-meta-images")
    : undefined;

  if (imageUrls.length > 0) {
    req.body.images = imageUrls;
  }
  if (metaImageUrl) {
    req.body.meta_image = metaImageUrl;
  }

  const result = await productServices.createProduct(req.body);
  sendResponse(res, { message: "New Product created successfully", data: result });
});

/** Update a Product */
const updateProduct = catchAsync(async (req, res) => {
  // Clean 'null' string values from numeric fields before validation
  cleanNullStrings(req.body, ['cost_price', 'price', 'compare_at_price', 'stock_quantity', 'low_stock_threshold']);

  // Parse variants JSON string if sent as form-data
  if (req.body.variants) {
    req.body.variants = parseJsonField(req.body.variants);
  }

  if (req.body.specification) {
    req.body.specification = parseJsonField(req.body.specification);
  }

  // Parse meta_keywords JSON string if sent as form-data
  if (req.body.meta_keywords) {
    req.body.meta_keywords = parseStringArrayField(req.body.meta_keywords);
  }
  if (req.body.tag) {
    req.body.tag = parseStringArrayField(req.body.tag);
  }
  if (req.body.existing_images) {
    req.body.existing_images = parseJsonField(req.body.existing_images);
  }
  if (req.body.removed_images) {
    req.body.removed_images = parseJsonField(req.body.removed_images);
  }

  const imageFiles = getFilesByField(req.files, "images");
  const metaImageFiles = getFilesByField(req.files, "meta_image");
  const imageUrls = await Promise.all(
    imageFiles.map((file) => uploadImageToR2(file, "products"))
  );
  const metaImageUrl = metaImageFiles[0]
    ? await uploadImageToR2(metaImageFiles[0], "product-meta-images")
    : undefined;

  if (imageUrls.length > 0) {
    req.body.images = imageUrls;
  }
  if (metaImageUrl) {
    req.body.meta_image = metaImageUrl;
  }

  const result = await productServices.updateProduct(req.params.id as string, req.body);
  sendResponse(res, { message: "Product updated successfully", data: result });
});

/** Get a single Product by ID */
const getSingleProduct = catchAsync(async (req, res) => {
  const result = await productServices.getProductById(req.params.id as string);
  sendResponse(res, { message: "Product retrieved successfully", data: result });
});

/** Get all Products */
const getAllProduct = catchAsync(async (req, res) => {
  const result = await productServices.getAllProduct(req.query);
  if (Array.isArray(result)) {
    sendResponse(res, { message: "Products retrieved successfully", data: result });
    return;
  }

  sendResponse(res, {
    message: "Products retrieved successfully",
    data: result.data,
    meta: result.meta,
  });
});

/** Toggle featured status of a Product */
const toggleFeatured = catchAsync(async (req, res) => {
  const result = await productServices.toggleFeatured(req.params.id as string);
  sendResponse(res, { message: "Product featured status toggled successfully", data: result });
});

/** Delete a Product */
const deleteProduct = catchAsync(async (req, res) => {
  const result = await productServices.deleteProduct(req.params.id as string);
  sendResponse(res, { message: "Product deleted successfully", data: result });
});

/** Get all featured products (public endpoint) */
const getFeaturedProducts = catchAsync(async (req, res) => {
  const result = await productServices.getFeaturedProducts();
  sendResponse(res, { message: "Featured products retrieved successfully", data: result });
});

/** Get New Arrival products (public endpoint) */
const getNewArrivalProducts = catchAsync(async (req, res) => {
  const result = await productServices.getNewArrivalProducts(Number(req.query.limit));
  sendResponse(res, { message: "New Arrival products retrieved successfully", data: result });
});

/** Get suggested products based on search query (public endpoint) */
const getSuggestedProducts = catchAsync(async (req, res) => {
  const { query, q, limit } = req.query;
  const result = await productServices.getSuggestedProducts(
    (query || q) as string,
    Number(limit)
  );
  sendResponse(res, { message: "Suggested products retrieved successfully", data: result });
});

/** Get a single Product by slug (public endpoint) */
const getProductBySlug = catchAsync(async (req, res) => {
  const result = await productServices.getProductBySlug(req.params.slug as string);
  sendResponse(res, { message: "Product retrieved successfully", data: result });
});

export const productControllers = {
  createProduct,
  updateProduct,
  getSingleProduct,
  getAllProduct,
  toggleFeatured,
  deleteProduct,
  getFeaturedProducts,
  getNewArrivalProducts,
  getSuggestedProducts,
  getProductBySlug,
};
