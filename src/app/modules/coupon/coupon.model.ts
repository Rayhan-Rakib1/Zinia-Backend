import { Schema, model } from "mongoose";
import { ICoupon } from "./coupon.interface";

const CouponSchema = new Schema<ICoupon>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },

    description: {
      type: String,
      default: null,
    },

    type: {
      type: String,
      enum: ["PERCENTAGE", "FIXED", "FREE_SHIPPING"],
      required: true,
      index: true,
    },

    // ========================
    // DISCOUNT RULE
    // ========================

    discount_value: {
      type: Number,
      default: null,
      min: 0,
    },

    max_discount_amount: {
      type: Number,
      default: null,
      min: 0,
    },

    min_purchase_amount: {
      type: Number,
      default: 0,
      min: 0,
    },

    // ========================
    // APPLICABILITY
    // ========================

    applicable_products: [
      {
        type: Schema.Types.ObjectId,
        ref: "Product",
      },
    ],

    applicable_categories: [
      {
        type: Schema.Types.ObjectId,
        ref: "Category",
      },
    ],

    // ========================
    // USAGE CONTROL
    // ========================

    usage_limit: {
      type: Number,
      default: null, // null = unlimited
      min: 1,
    },

    used_count: {
      type: Number,
      default: 0,
      min: 0,
    },

    per_user_limit: {
      type: Number,
      default: 1,
      min: 1,
    },

    // ========================
    // VALIDITY
    // ========================

    start_date: {
      type: Date,
      required: true,
      index: true,
    },

    end_date: {
      type: Date,
      required: true,
      index: true,
    },

    is_active: {
      type: Boolean,
      default: true,
      index: true,
    },

    is_featured: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: { createdAt: "created_at", updatedAt: "updated_at" },
    versionKey: false,
  }
);




CouponSchema.pre("save", async function () {
  // FREE_SHIPPING rules
  if (this.type === "FREE_SHIPPING") {
    this.discount_value = null;
    this.max_discount_amount = null;
  }

  // PERCENTAGE rules
  if (this.type === "PERCENTAGE") {
    if (this.discount_value === null || this.discount_value > 100) {
      throw new Error("Invalid percentage value");
    }
  }

  // FIXED rules
  if (this.type === "FIXED") {
    if (this.discount_value === null) {
      throw new Error("Fixed discount must have value");
    }
  }

  // date validation
  if (this.start_date >= this.end_date) {
    throw new Error("Invalid date range");
  }
});



// Efficient lookup for valid coupons
CouponSchema.index({
  code: 1,
  is_active: 1,
  start_date: 1,
  end_date: 1,
});

export const CouponModel = model<ICoupon>("Coupon", CouponSchema);