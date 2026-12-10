import { CouponusageModel } from "./couponusage.model";
import { ICouponusage } from "./couponusage.interface";

/** Create a new Couponusage */
const createCouponusage = async (data: ICouponusage) => {
  return await CouponusageModel.create(data);
};

/** Get a Couponusage by ID */
const getCouponusageById = async (id: string) => {
  return await CouponusageModel.findById(id);
};

/** Get all Couponusages */
const getAllCouponusage = async (query: any) => {
  return await CouponusageModel.find(query);
};

export const couponusageServices = {
  createCouponusage,
  getCouponusageById,
  getAllCouponusage,
};