import { Document, Types } from "mongoose";

export interface ICategory extends Document {
  name: string;
  slug: string;
  parent_id?: Types.ObjectId;
  is_active: boolean;
  is_featured: boolean;
  category_image?: string;
  created_at: Date;
  updated_at: Date;
}

export interface ICategoryWithChildren extends Omit<ICategory, 'children'> {
  children?: ICategoryWithChildren[];
}

export interface ICategoryDto {
  name: string;
  slug: string;
  parent_id?: Types.ObjectId;
  is_active?: boolean;
  is_featured?: boolean;
  category_image?: string;
}


export interface ICategoryUpdateDto {
  name: string;
  is_active: boolean;
  is_featured?: boolean;
  category_image?: string;
}
