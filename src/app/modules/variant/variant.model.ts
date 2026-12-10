import { Schema, model, Document } from "mongoose";
import { IVariant } from "./variant.interface";

/** Variant schema definition */
const VariantSchema = new Schema<IVariant>(
  {
    name: { type: String, required: true, unique: true },
    values: { type: [String], required: true }
  },
  { timestamps: true, versionKey: false }
);

export const VariantModel = model<IVariant>(
  "Variant",
  VariantSchema
);