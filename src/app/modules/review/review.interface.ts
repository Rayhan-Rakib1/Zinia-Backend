import { Document, Types } from "mongoose";

export interface IReview extends Document {
  customer_id: Types.ObjectId;
  product_id: Types.ObjectId;
  order_id?: Types.ObjectId;
  rating: number;
  title?: string;
  comment: string;
  images: string[];
  is_verified_purchase: boolean;
  is_visible: boolean;
  created_at: Date;
  updated_at: Date;
}