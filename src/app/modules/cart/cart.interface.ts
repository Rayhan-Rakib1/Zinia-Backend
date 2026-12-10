import { Document, Types } from "mongoose";

export interface ICart extends Document {
  session_id?: string | null;
  customer_id?: Types.ObjectId | null;
  items: {
    product: Types.ObjectId;
    variant?: Types.ObjectId | null;
    quantity: number;
  }[];
  created_at: Date;
  updated_at: Date;
}
