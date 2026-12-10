import { Document, Types } from "mongoose";

export interface IOrderItem extends Document {
  order_id: Types.ObjectId;
  product_id?: Types.ObjectId;
  variant_id?: Types.ObjectId;
  product_name: string;
  variant_name?: string;
  product_image?: string;
  attributes?: Record<string, unknown>;
  unit_price: number;
  compare_at_price?: number;
  quantity: number;
  subtotal: number;
  discount: number;
  total: number;
  created_at: Date;
}
