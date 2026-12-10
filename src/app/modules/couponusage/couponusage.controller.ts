import { couponusageServices } from "./couponusage.service";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";

/** Create a new Couponusage */
const createCouponusage = catchAsync(async (req, res) => {
  const result = await couponusageServices.createCouponusage(req.body);
  sendResponse(res, { message: "New Couponusage created successfully", data: result });
});

/** Get a single Couponusage by ID */
const getSingleCouponusage = catchAsync(async (req, res) => {
  const result = await couponusageServices.getCouponusageById(req.params.id as string);
  sendResponse(res, { message: "Couponusage retrieved successfully", data: result });
});

/** Get all Couponusages */
const getAllCouponusage = catchAsync(async (req, res) => {
  const result = await couponusageServices.getAllCouponusage(req.query);
  sendResponse(res, { message: "Couponusages retrieved successfully", data: result });
});

export const couponusageControllers = {
  createCouponusage,
  getSingleCouponusage,
  getAllCouponusage,
};
