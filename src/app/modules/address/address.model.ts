import { Schema, model } from "mongoose";
import { IAddress } from "./address.interface";

const AddressSchema = new Schema<IAddress>(
  {
    session_id: { type: String, default: null },
    customer: { type: Schema.Types.ObjectId, ref: "Customer", default: null, index: true },
    label: { type: String, required: true },
    full_name: { type: String, required: true },
    phone: { type: String, required: true },
    district: { type: String, required: true, index: true },
    city: { type: String, required: true },
    area: { type: String, default: null },
    address_line: { type: String, required: true },
    is_default: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: "created_at", updatedAt: "updated_at" }, versionKey: false }
);

AddressSchema.index(
  { updated_at: 1 },
  {
    expireAfterSeconds: 15 * 24 * 60 * 60,
    partialFilterExpression: { customer: null },
  }
);
AddressSchema.index({ session_id: 1, customer: 1 });
AddressSchema.index({ customer: 1, is_default: 1 });

export const AddressModel = model<IAddress>("Address", AddressSchema);
