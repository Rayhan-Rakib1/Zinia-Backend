import { Document } from "mongoose";

export type CustomerStatus = "ACTIVE" | "BLOCKED";
export type AuthProvider = "EMAIL_PASSWORD" | "GOOGLE";

export interface ICustomer extends Document {
  email?: string;
  password?: string;
  google_id?: string;
  auth_provider: AuthProvider;
  profile_picture?: string;
  name: string;
  phone?: string;
  status: CustomerStatus;
  last_login_at?: Date;
  created_at: Date;
  updated_at: Date;
}