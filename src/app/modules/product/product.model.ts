import { Schema, model } from "mongoose";
import { IProduct } from "./product.interface";

const ProductSchema = new Schema<IProduct>(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true, index: true },
    description: { type: String, required: true },
    type: {
      type: String,
      enum: ["SIMPLE", "VARIABLE"],
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["DRAFT", "ACTIVE", "OUT_OF_STOCK", "DISCONTINUED"],
      default: "DRAFT",
      index: true,
    },
    category: { type: Schema.Types.ObjectId, ref: "Category", required: true, index: true },
    specification: [
      {
        _id: false,
        key: { type: String, required: true, trim: true },
        value: { type: String, required: true, trim: true },
      },
    ],
    meta_title: { type: String, default: null },
    meta_description: { type: String, default: null },
    meta_keywords: { type: [{ type: String, trim: true }], default: [] },
    tag: { type: [{ type: String, trim: true }], default: [], index: true },
    meta_image: { type: String, default: null },
    images: [{ type: String }],
    // SIMPLE product fields - optional for VARIABLE products
    cost_price: { type: Number, default: null },
    compare_at_price: { type: Number, default: null },
    price: { type: Number, default: null },
    sku: { type: String, unique: true, sparse: true },
    stock_quantity: { type: Number, default: 0 },
    low_stock_threshold: { type: Number, default: 5 },
    rating_avg: { type: Number, default: 0 },
    review_count: { type: Number, default: 0 },
    is_featured: { type: Boolean, default: false, index: true },
    is_new_arrival: { type: Boolean, default: false, index: true },
    new_arrival_start: { type: Date, default: null, index: true },
    new_arrival_end: { type: Date, default: null, index: true },
    new_arrival_sort_order: { type: Number, default: 0, index: true },
    arrival_date: { type: Date, default: null, index: true },
  },
  {
    timestamps: { createdAt: "created_at", updatedAt: "updated_at" },
    versionKey: false,
    toObject: { virtuals: true },
    toJSON: { virtuals: true },
  }
);

// Virtual to populate variants for VARIABLE products
ProductSchema.virtual("variants", {
  ref: "ProductVariant",
  localField: "_id",
  foreignField: "product",
  match: { is_active: true },
});

export const ProductModel = model<IProduct>("Product", ProductSchema);
