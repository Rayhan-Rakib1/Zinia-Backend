import { ReviewModel } from "./review.model";
import { IReview } from "./review.interface";

/** Create a new Review */
const createReview = async (data: IReview) => {
  return await ReviewModel.create(data);
};

/** Get a Review by ID */
const getReviewById = async (id: string) => {
  return await ReviewModel.findById(id);
};

/** Get all Reviews */
const getAllReview = async (query: any) => {
  return await ReviewModel.find(query);
};

export const reviewServices = {
  createReview,
  getReviewById,
  getAllReview,
};