import { CouponModel } from "./coupon.model";
import { ICoupon, IApplyCouponInput, ICouponValidationResult } from "./coupon.interface";
import { Types } from "mongoose";
import { ProductModel } from "../product/product.model";
import { CategoryModel } from "../category/category.model";


const validateObjectIds = (ids: Array<string | Types.ObjectId>, fieldName: string) => {
  const uniqueIds = [...new Set(ids.map((id) => id.toString()))];

  const invalidIds = uniqueIds.filter((id) => !Types.ObjectId.isValid(id));
  if (invalidIds.length) {
    throw new Error(`Invalid ${fieldName} ObjectIds: ${invalidIds.join(", ")}`);
  }

  return uniqueIds.map((id) => new Types.ObjectId(id));
};

const validateReferences = async (
  ids: Array<string | Types.ObjectId>,
  model: any,
  fieldName: string
) => {
  if (!ids || ids.length === 0) return;

  // Prevent abuse
  if (ids.length > 100) {
    throw new Error(`${fieldName} limit exceeded (max 100)`);
  }

  const objectIds = validateObjectIds(ids, fieldName);

  const count = await model.countDocuments({
    _id: { $in: objectIds },
  });

  if (count !== objectIds.length) {
    throw new Error(`Invalid ${fieldName}`);
  }
};



/** Create a new Coupon */
const createCoupon = async (data: ICoupon) => {
  const code = data.code.toUpperCase();

  const existing = await CouponModel.findOne({ code });
  if (existing) throw new Error("Coupon code already exists");

  // Date validation
  if (new Date(data.end_date) <= new Date(data.start_date)) {
    throw new Error("Invalid date range");
  }

  // Discount validation
  if (data.type === "PERCENTAGE" && (data.discount_value! > 100)) {
    throw new Error("Percentage cannot exceed 100");
  }

  if (data.type === "FREE_SHIPPING") {
    data.discount_value = null;
    data.max_discount_amount = null;
  }

  if (
    data.usage_limit &&
    data.per_user_limit > data.usage_limit
  ) {
    throw new Error("per_user_limit cannot exceed usage_limit");
  }

  // validate only what's present
  if (data.applicable_products?.length) {
    await validateReferences(data.applicable_products!, ProductModel, "product");
  }

  if (data.applicable_categories?.length) {
    await validateReferences(data.applicable_categories!, CategoryModel, "category");
  }

  return await CouponModel.create({
    ...data,
    code,
  });
};
/** Get a Coupon by ID */
const getCouponById = async (id: string) => {
  return await CouponModel.findById(id);
};

/** Get a Coupon by code */
const getCouponByCode = async (code: string) => {
  return await CouponModel.findOne({ code: code.toUpperCase() });
};

/** Get all Coupons (Public - active only) */
const getAllCoupons = async (query: any) => {
  const { search, type, page = 1, limit = 10, ...filters } = query;

  const buildQuery: any = { is_active: true };

  // Search by code or description
  if (search) {
    buildQuery.$or = [
      { code: { $regex: search, $options: "i" } },
      { description: { $regex: search, $options: "i" } },
    ];
  }

  // Filter by type
  if (type) {
    buildQuery.type = type;
  }

  // Apply additional filters
  Object.assign(buildQuery, filters);

  const skip = (parseInt(page) - 1) * parseInt(limit);

  const [data, total] = await Promise.all([
    CouponModel.find(buildQuery)
      .sort({ created_at: -1 })
      .skip(skip)
      .limit(parseInt(limit)),
    CouponModel.countDocuments(buildQuery),
  ]);

  return {
    data,
    meta: {
      total,
      page: parseInt(page),
      limit: parseInt(limit),
      totalPages: Math.ceil(total / parseInt(limit)),
    },
  };
};

/** Get all Coupons (Admin - all statuses) */
const getAllCouponsAdmin = async (query: any) => {
  const { search, status, type, is_active, page = 1, limit = 10, ...filters } = query;

  const buildQuery: any = {};

  // Search by code or description
  if (search) {
    buildQuery.$or = [
      { code: { $regex: search, $options: "i" } },
      { description: { $regex: search, $options: "i" } },
    ];
  }

  // Filter by status
  if (status) {
    buildQuery.status = status;
  }

  // Filter by is_active
  if (is_active !== undefined) {
    buildQuery.is_active = is_active === "true" || is_active === true;
  }

  // Filter by type
  if (type) {
    buildQuery.type = type;
  }

  // Apply additional filters
  Object.assign(buildQuery, filters);

  const skip = (parseInt(page) - 1) * parseInt(limit);

  const [data, total] = await Promise.all([
    CouponModel.find(buildQuery)
      .sort({ created_at: -1 })
      .populate("applicable_products")
      .populate("applicable_categories")
      .skip(skip)
      .limit(parseInt(limit)),
    CouponModel.countDocuments(buildQuery),
  ]);

  return {
    data,
    meta: {
      total,
      page: parseInt(page),
      limit: parseInt(limit),
      totalPages: Math.ceil(total / parseInt(limit)),
    },
  };
};

/** Update a Coupon */
const updateCoupon = async (id: string, data: Partial<ICoupon>) => {
  const coupon = await CouponModel.findById(id);
  if (!coupon) {
    throw new Error("Coupon not found");
  }

  // Check if new code conflicts with existing
  if (data.code && data.code !== coupon.code) {
    const existingCoupon = await CouponModel.findOne({ code: data.code });
    if (existingCoupon) {
      throw new Error("Coupon code already exists");
    }
  }

  // Validate dates if provided
  if (data.start_date || data.end_date) {
    const startDate = data.start_date || coupon.start_date;
    const endDate = data.end_date || coupon.end_date;
    if (new Date(endDate) <= new Date(startDate)) {
      throw new Error("End date must be after start date");
    }
  }

  // Validate applicable_products if being updated
  if (data.applicable_products && data.applicable_products.length > 0) {
    const productIds = data.applicable_products.map((id) => new Types.ObjectId(id));
    const existingProducts = await ProductModel.find({ _id: { $in: productIds } });

    if (existingProducts.length !== productIds.length) {
      const foundIds = existingProducts.map((p) => p._id.toString());
      const invalidIds = data.applicable_products.filter((id) => !foundIds.includes(id.toString()));
      throw new Error(`Invalid product IDs: ${invalidIds.join(", ")}`);
    }
  }

  // Validate applicable_categories if being updated
  if (data.applicable_categories && data.applicable_categories.length > 0) {
    const categoryIds = data.applicable_categories.map((id) => new Types.ObjectId(id));
    const existingCategories = await CategoryModel.find({ _id: { $in: categoryIds } });

    if (existingCategories.length !== categoryIds.length) {
      const foundIds = existingCategories.map((c) => c._id.toString());
      const invalidIds = data.applicable_categories.filter((id) => !foundIds.includes(id.toString()));
      throw new Error(`Invalid category IDs: ${invalidIds.join(", ")}`);
    }
  }

  return await CouponModel.findByIdAndUpdate(id, data, { new: true });
};

/** Toggle coupon featured status */
const toggleFeatured = async (id: string) => {
  const coupon = await CouponModel.findById(id);
  if (!coupon) {
    throw new Error("Coupon not found");
  }

  return await CouponModel.findByIdAndUpdate(
    id,
    { is_featured: !coupon.is_featured },
    { new: true }
  );
};

/** Delete a Coupon */
const deleteCoupon = async (id: string) => {
  const coupon = await CouponModel.findById(id);
  if (!coupon) {
    throw new Error("Coupon not found");
  }

  // Check if coupon has been used
  if (coupon.used_count > 0) {
    throw new Error("Cannot delete coupon that has been used");
  }

  return await CouponModel.findByIdAndDelete(id);
};

/** Validate and apply a coupon */
const validateAndApplyCoupon = async (
  input: IApplyCouponInput
): Promise<ICouponValidationResult> => {
  const {
    code,
    subtotal,
    shipping_cost = 0,
    product_ids = [],
    category_ids = [],
    items = [],
  } = input;

  // Find coupon by code
  const coupon = await CouponModel.findOne({ code: code.toUpperCase() });
  if (!coupon) {
    return { valid: false, message: "Invalid coupon code" };
  }

  // Check if coupon is active
  if (!coupon.is_active) {
    return { valid: false, message: "Coupon is not active" };
  }

  // Check if coupon is within valid date range
  const now = new Date();
  if (now < coupon.start_date) {
    return { valid: false, message: "Coupon is not yet valid" };
  }
  if (now > coupon.end_date) {
    return { valid: false, message: "Coupon has expired" };
  }

  // Check if usage limit has been reached
  if (coupon.usage_limit && coupon.used_count >= coupon.usage_limit) {
    return { valid: false, message: "Coupon usage limit has been reached" };
  }

  // Check minimum purchase amount
  if (coupon.min_purchase_amount && subtotal < coupon.min_purchase_amount) {
    return {
      valid: false,
      message: `Minimum purchase amount of ${coupon.min_purchase_amount} required`,
    };
  }

  const couponProductIds = new Set((coupon.applicable_products || []).map((id) => id.toString()));
  const couponCategoryIds = new Set((coupon.applicable_categories || []).map((id) => id.toString()));
  const hasProductScope = couponProductIds.size > 0;
  const hasCategoryScope = couponCategoryIds.size > 0;
  const hasScope = hasProductScope || hasCategoryScope;

  let eligibleSubtotal = subtotal;

  if (hasScope) {
    if (items.length > 0) {
      eligibleSubtotal = items.reduce((sum, item) => {
        const productMatches = hasProductScope && couponProductIds.has(item.product_id.toString());
        const categoryMatches = Boolean(
          hasCategoryScope && item.category_id && couponCategoryIds.has(item.category_id.toString())
        );

        return productMatches || categoryMatches ? sum + Number(item.subtotal || 0) : sum;
      }, 0);
    } else {
      const hasEligibleProduct = product_ids.some((productId) => couponProductIds.has(productId.toString()));
      const hasEligibleCategory = category_ids.some((categoryId) => couponCategoryIds.has(categoryId.toString()));
      eligibleSubtotal = hasEligibleProduct || hasEligibleCategory ? subtotal : 0;
    }

    if (eligibleSubtotal <= 0) {
      return { valid: false, message: "Coupon is not applicable to items in checkout" };
    }
  }

  // Calculate discount amount
  let discountAmount = 0;
  let shippingDiscountAmount = 0;

  switch (coupon.type) {
    case "PERCENTAGE":
      discountAmount = (eligibleSubtotal * (coupon.discount_value ?? 0)) / 100;
      if (coupon.max_discount_amount) {
        discountAmount = Math.min(discountAmount, coupon.max_discount_amount);
      }
      break;
    case "FIXED":
      discountAmount = Math.min(coupon.discount_value ?? 0, eligibleSubtotal);
      break;
    case "FREE_SHIPPING":
      shippingDiscountAmount = Math.max(0, shipping_cost);
      discountAmount = 0;
      break;
  }

  return {
    valid: true,
    coupon,
    message: "Coupon applied successfully",
    discount_amount: discountAmount,
    shipping_discount_amount: shippingDiscountAmount,
    total_discount_amount: discountAmount + shippingDiscountAmount,
    eligible_subtotal: eligibleSubtotal,
  };
};

/** Increment coupon usage count */
const incrementCouponUsage = async (couponId: string, session?: any) => {
  return await CouponModel.findOneAndUpdate(
    {
      _id: couponId,
      $or: [
        { usage_limit: null },
        { usage_limit: { $exists: false } },
        { $expr: { $lt: ["$used_count", "$usage_limit"] } },
      ],
    },
    { $inc: { used_count: 1 } },
    { new: true, session }
  );
};

/** Get active coupons for public display */
const getActiveCoupons = async () => {
  const now = new Date();
  return await CouponModel.find({
    status: "ACTIVE",
    start_date: { $lte: now },
    end_date: { $gte: now },
  })
    .sort({ created_at: -1 })
    .limit(10);
};

/** Update coupon status based on date */
const updateExpiredCoupons = async () => {
  const now = new Date();
  return await CouponModel.updateMany(
    {
      status: "ACTIVE",
      end_date: { $lt: now },
    },
    { status: "EXPIRED" }
  );
};

export const couponServices = {
  createCoupon,
  getCouponById,
  getCouponByCode,
  getAllCoupons,
  getAllCouponsAdmin,
  updateCoupon,
  toggleFeatured,
  deleteCoupon,
  validateAndApplyCoupon,
  incrementCouponUsage,
  getActiveCoupons,
  updateExpiredCoupons,
};
