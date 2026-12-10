import { Document, Types } from "mongoose";

export type CouponType = "PERCENTAGE" | "FIXED" | "FREE_SHIPPING";

export type CouponStatus = "ACTIVE" | "INACTIVE" | "EXPIRED" | "SCHEDULED";

export type ApplicableType = "ALL" | "PRODUCTS" | "CATEGORIES";

export interface ICoupon {
  _id?: Types.ObjectId;
  code: string;

  description?: string | null;

  type: CouponType;

  // rule definition
  discount_value: number | null; // % or fixed amount, null for FREE_SHIPPING
  max_discount_amount?: number | null; // only for percentage

  min_purchase_amount: number;

  applicable_products?: (Types.ObjectId | string)[];     // ObjectId[]
  applicable_categories?: (Types.ObjectId | string)[];   // ObjectId[]

  // usage control
  usage_limit?: number | null;  // global limit
  used_count: number;

  per_user_limit: number;

  // validity
  start_date: Date;
  end_date: Date;

  is_active: boolean;

  is_featured: boolean;

  created_at?: Date;
  updated_at?: Date;
}
export interface ICouponValidationResult {
  valid: boolean;
  coupon?: ICoupon;
  message: string;
  discount_amount?: number;
  shipping_discount_amount?: number;
  total_discount_amount?: number;
  eligible_subtotal?: number;
}

export interface IApplyCouponInput {
  code: string;
  user_id?: Types.ObjectId;
  subtotal: number;
  shipping_cost?: number;
  product_ids?: Types.ObjectId[];
  category_ids?: Types.ObjectId[];
  items?: {
    product_id: Types.ObjectId | string;
    category_id?: Types.ObjectId | string | null;
    subtotal: number;
  }[];
}
