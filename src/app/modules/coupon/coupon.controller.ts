import { couponServices } from "./coupon.service";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";

/** Create a new Coupon */
const createCoupon = catchAsync(async (req, res) => {
  const result = await couponServices.createCoupon(req.body);
  sendResponse(res, {
    message: "New Coupon created successfully",
    data: result,
  });
});

/** Get a single Coupon by ID */
const getSingleCoupon = catchAsync(async (req, res) => {
  const result = await couponServices.getCouponById(req.params.id as string);
  if (!result) {
    return sendResponse(res, {
      message: "Coupon not found",
      data: null,
    });
  }
  sendResponse(res, { message: "Coupon retrieved successfully", data: result });
});

/** Get all Coupons (Public - active only) */
const getAllCoupons = catchAsync(async (req, res) => {
  const result = await couponServices.getAllCoupons(req.query);
  sendResponse(res, { message: "Coupons retrieved successfully", data: result });
});

/** Get all Coupons (Admin - all statuses) */
const getAllCouponsAdmin = catchAsync(async (req, res) => {
  const result = await couponServices.getAllCouponsAdmin(req.query);
  sendResponse(res, { message: "All coupons retrieved successfully", data: result });
});

/** Update a Coupon */
const updateCoupon = catchAsync(async (req, res) => {
  const result = await couponServices.updateCoupon(req.params.id as string, req.body);
  sendResponse(res, { message: "Coupon updated successfully", data: result });
});

/** Delete a Coupon */
const deleteCoupon = catchAsync(async (req, res) => {
  const result = await couponServices.deleteCoupon(req.params.id as string);
  sendResponse(res, { message: "Coupon deleted successfully", data: result });
});

/** Toggle coupon featured status */
const toggleFeatured = catchAsync(async (req, res) => {
  const result = await couponServices.toggleFeatured(req.params.id as string);
  sendResponse(res, {
    message: `Coupon ${result?.is_featured ? "featured" : "unfeatured"} successfully`,
    data: result,
  });
});

/** Validate and apply a coupon */
const applyCoupon = catchAsync(async (req, res) => {
  const result = await couponServices.validateAndApplyCoupon(req.body);
  sendResponse(res, {
    message: result.message,
    data: result,
  });
});

/** Get active coupons for public display */
const getActiveCoupons = catchAsync(async (req, res) => {
  const result = await couponServices.getActiveCoupons();
  sendResponse(res, {
    message: "Active coupons retrieved successfully",
    data: result,
  });
});


export const couponControllers = {
  createCoupon,
  getSingleCoupon,
  getAllCoupons,
  getAllCouponsAdmin,
  updateCoupon,
  toggleFeatured,
  deleteCoupon,
  applyCoupon,
  getActiveCoupons,
};
