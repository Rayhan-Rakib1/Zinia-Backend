import { reviewServices } from "./review.service";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";

/** Create a new Review */
const createReview = catchAsync(async (req, res) => {
  const result = await reviewServices.createReview(req.body);
  sendResponse(res, { message: "New Review created successfully", data: result });
});

/** Get a single Review by ID */
const getSingleReview = catchAsync(async (req, res) => {
  const result = await reviewServices.getReviewById(req.params.id as string);
  sendResponse(res, { message: "Review retrieved successfully", data: result });
});

/** Get all Reviews */
const getAllReview = catchAsync(async (req, res) => {
  const result = await reviewServices.getAllReview(req.query);
  sendResponse(res, { message: "Reviews retrieved successfully", data: result });
});

export const reviewControllers = {
  createReview,
  getSingleReview,
  getAllReview,
};