import { Document, Types } from "mongoose";

export interface IWishlist extends Document {
  session_id?: string | null;
  customer_id?: Types.ObjectId | null;
  product: Types.ObjectId;
  variant?: Types.ObjectId | null;
  created_at: Date;
  updated_at: Date;
}
