import { Schema, model } from "mongoose";
import { ICustomer } from "./customer.interface";
import bcrypt from "bcrypt";

const CustomerSchema = new Schema<ICustomer>(
  {
    email: { type: String, unique: true, sparse: true, index: true, lowercase: true, trim: true },
    password: { type: String, required: false, default: null },
    google_id: { type: String, required: false, default: null, sparse: true, index: true },
    auth_provider: { type: String, enum: ["EMAIL_PASSWORD", "GOOGLE"], required: true, default: "EMAIL_PASSWORD" },
    profile_picture: { type: String, default: null },
    name: { type: String, required: true },
    phone: { type: String, default: null, index: true, trim: true },
    status: { type: String, enum: ["ACTIVE", "BLOCKED"], default: "ACTIVE" },
    last_login_at: { type: Date, default: null },
  },
  { timestamps: { createdAt: "created_at", updatedAt: "updated_at" }, versionKey: false }
);

// Pre-save middleware to hash password before saving
CustomerSchema.pre("save", async function () {
  // Only hash the password if it has been modified (or is new)
  if (!this.isModified("password") || !this.password) {
    return;
  }

  try {
    // Hash the password with salt rounds of 10
    const hashedPassword = await bcrypt.hash(this.password, 10);
    this.password = hashedPassword;
  } catch (error: any) {
    throw error;
  }
});

export const CustomerModel = model<ICustomer>("Customer", CustomerSchema);
