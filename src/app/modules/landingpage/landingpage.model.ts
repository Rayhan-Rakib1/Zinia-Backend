import { Schema, model } from "mongoose";
import { ILandingPage, ILandingPageSubmission } from "./landingpage.interface";

const LandingPageOfferSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    variant: { type: Schema.Types.ObjectId, ref: "ProductVariant", default: null },
    title: { type: String, default: null, trim: true },
    subtitle: { type: String, default: null, trim: true },
    badge: { type: String, default: null, trim: true },
    quantity: { type: Number, required: true, min: 1, default: 1 },
    unit_price: { type: Number, default: null },
    compare_at_price: { type: Number, default: null },
    is_default: { type: Boolean, default: false },
    sort_order: { type: Number, default: 0 },
  },
  { timestamps: false }
);

const LandingPageSchema = new Schema<ILandingPage>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    status: { type: String, enum: ["DRAFT", "ACTIVE", "PAUSED", "ARCHIVED"], default: "DRAFT", index: true },
    hero_title: { type: String, required: true, trim: true },
    hero_subtitle: { type: String, default: null, trim: true },
    offer_badge: { type: String, default: null, trim: true },
    description: { type: String, default: null, trim: true },
    cta_label: { type: String, default: "Order Now", trim: true },
    video_url: { type: String, default: null, trim: true },
    proof_image_url: { type: String, default: null, trim: true },
    guarantee_text: { type: String, default: null, trim: true },
    benefits: { type: [{ type: String, trim: true }], default: [] },
    warnings: { type: [{ type: String, trim: true }], default: [] },
    offers: { type: [LandingPageOfferSchema], default: [] },
    delivery_charge_type: { type: String, enum: ["FIXED", "FREE"], default: "FIXED" },
    delivery_charge: { type: Number, default: 130, min: 0 },
    starts_at: { type: Date, default: null, index: true },
    ends_at: { type: Date, default: null, index: true },
    max_orders_per_session: { type: Number, default: 3, min: 1 },
    min_submit_interval_seconds: { type: Number, default: 90, min: 30 },
    created_by: { type: Schema.Types.ObjectId, ref: "Admin", default: null },
  },
  { timestamps: { createdAt: "created_at", updatedAt: "updated_at" }, versionKey: false }
);

LandingPageSchema.index({ status: 1, starts_at: 1, ends_at: 1 });

const LandingPageSubmissionSchema = new Schema<ILandingPageSubmission>(
  {
    landing_page: { type: Schema.Types.ObjectId, ref: "LandingPage", required: true, index: true },
    offer_id: { type: Schema.Types.ObjectId, default: null },
    order: { type: Schema.Types.ObjectId, ref: "Order", default: null },
    session_id: { type: String, required: true, index: true },
    phone_hash: { type: String, required: true, index: true },
    ip_hash: { type: String, default: null, index: true },
    user_agent: { type: String, default: null },
  },
  { timestamps: { createdAt: "created_at", updatedAt: false }, versionKey: false }
);

LandingPageSubmissionSchema.index({ landing_page: 1, session_id: 1, created_at: -1 });
LandingPageSubmissionSchema.index({ landing_page: 1, phone_hash: 1, created_at: -1 });
LandingPageSubmissionSchema.index({ landing_page: 1, ip_hash: 1, created_at: -1 });

export const LandingPageModel = model<ILandingPage>("LandingPage", LandingPageSchema);
export const LandingPageSubmissionModel = model<ILandingPageSubmission>(
  "LandingPageSubmission",
  LandingPageSubmissionSchema
);
