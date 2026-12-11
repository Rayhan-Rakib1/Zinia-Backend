// import { Schema, model } from "mongoose";
// import { IAdmin } from "./admin.interface";

// const AdminSchema = new Schema<IAdmin>(
//   {
//     email: { type: String, required: true, unique: true, index: true },
//     password: { type: String, required: true },
//     name: { type: String, required: true },
//     status: { type: String, enum: ["ACTIVE", "SUSPENDED"], default: "ACTIVE", index: true },
//     last_login_at: { type: Date, default: null },
//   },
//   { timestamps: { createdAt: "created_at", updatedAt: "updated_at" }, versionKey: false }
// );

// export const AdminModel = model<IAdmin>("Admin", AdminSchema);


import { Schema, model } from "mongoose";
import { IAdmin } from "./admin.interface";

const AdminSchema = new Schema<IAdmin>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      index: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      select: false,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ["ACTIVE", "SUSPENDED"],
      default: "ACTIVE",
      index: true,
    },
    last_login_at: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: {
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
    versionKey: false,
  }
);

export const AdminModel = model<IAdmin>(
  "Admin",
  AdminSchema,
  "admins"
);
