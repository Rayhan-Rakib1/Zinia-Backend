// import { Document } from "mongoose";

// export type AdminStatus = "ACTIVE" | "SUSPENDED";

// export interface IAdmin extends Document {
//   email: string;
//   password: string;
//   name: string;
//   status: AdminStatus;
//   last_login_at?: Date;
//   created_at: Date;
//   updated_at: Date;
// };

// export interface TAdminDto {
//   email: string;
//   password: string;
// }
import { Document } from "mongoose";

export type AdminStatus = "ACTIVE" | "SUSPENDED";

export interface IAdmin extends Document {
  email: string;
  password: string;
  name: string;
  status: AdminStatus;
  last_login_at?: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface TAdminDto {
  email: string;
  password: string;
}