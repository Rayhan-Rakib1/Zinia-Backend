import { Schema, model } from "mongoose";
import { ALL_BANNER_POSITIONS, IBanner } from "./banner.interface";

const BannerSchema = new Schema<IBanner>(
  {
    title: { type: String, required: true },
    image: { type: String, required: true },
    image_desktop: { type: String, default: null },
    link: { type: String, default: null },
    position: { type: String, enum: ALL_BANNER_POSITIONS, required: true, index: true },
    display_order: { type: Number, default: 0 },
    is_active: { type: Boolean, default: true, index: true },
    start_date: { type: Date, default: null },
    end_date: { type: Date, default: null },
  },
  { timestamps: { createdAt: "created_at", updatedAt: "updated_at" }, versionKey: false }
);

BannerSchema.index({ start_date: 1, end_date: 1 });
BannerSchema.index({ position: 1, is_active: 1, display_order: 1 });

export const BannerModel = model<IBanner>("Banner", BannerSchema);
