import { Document, Types } from "mongoose";

export interface IVariant {
  name: string;  // e.g., "Color", "Size", "Material"
  value: string; // e.g., "Red", "M", "Cotton"
}

export interface IProductVariant extends Document {
  product: Types.ObjectId;
  sku?: string;
  cost_price: number;
  compare_at_price?: number;
  price: number;
  stock_quantity: number;
  variant: IVariant[];
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}
