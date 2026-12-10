import { Document } from "mongoose";

export interface IVariant extends Document {
  name: string;
  values: string[]
};