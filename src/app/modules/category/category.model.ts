import { Schema, model } from "mongoose";
import { ICategory } from "./category.interface";

const CategorySchema = new Schema<ICategory>(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true, index: true },
    parent_id: { type: Schema.Types.ObjectId, ref: "Category", default: null },
    is_active: { type: Boolean, default: true },
    is_featured: { type: Boolean, default: false },
    category_image: { type: String, default: null },
  },
  { timestamps: { createdAt: "created_at", updatedAt: "updated_at" }, versionKey: false }
);

export const CategoryModel = model<ICategory>("Category", CategorySchema);
