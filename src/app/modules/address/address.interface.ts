import { Document, Types } from "mongoose";

export interface IAddress extends Document {
  session_id?: string | null;
  customer?: Types.ObjectId | null;
  label: string;
  full_name: string;
  phone: string;
  district: string;
  city: string;
  area?: string | null;
  address_line: string;
  is_default: boolean;
  created_at: Date;
  updated_at: Date;
}
