import { Document, Types } from "mongoose";

export type ProductStatus = "DRAFT" | "ACTIVE" | "OUT_OF_STOCK" | "DISCONTINUED";
export type ProductType = "SIMPLE" | "VARIABLE";

export interface IVariantItem {
  name: string;
  value: string;
}

export interface IProductSpecification {
  key: string;
  value: string;
}

export interface IProductVariantInput {
  sku?: string;
  cost_price: number;
  compare_at_price?: number;
  price: number;
  stock_quantity?: number;
  variant: IVariantItem[];
  is_active?: boolean;
}

export interface IProduct extends Document {
  name: string;
  slug: string;
  description: string;
  type: ProductType;
  status: ProductStatus;
  category: Types.ObjectId;
  specification: IProductSpecification[];
  meta_title?: string;
  meta_description?: string;
  meta_keywords: string[];
  tag: string[];
  meta_image?: string;
  images: string[];
  cost_price?: number;
  compare_at_price?: number;
  price?: number;
  sku?: string;
  stock_quantity?: number;
  low_stock_threshold: number;
  rating_avg: number;
  review_count: number;
  is_featured: boolean;
  is_new_arrival: boolean;
  new_arrival_start?: Date | null;
  new_arrival_end?: Date | null;
  new_arrival_sort_order: number;
  arrival_date?: Date | null;
  created_by_id?: Types.ObjectId;
  created_at: Date;
  updated_at: Date;
  variants?: Types.DocumentArray<IProductVariantInput>; // Virtual field populated conditionally
}
