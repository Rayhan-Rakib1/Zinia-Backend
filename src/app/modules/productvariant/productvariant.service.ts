import { ProductVariantModel } from "./productvariant.model";
import { IProductVariant } from "./productvariant.interface";

/** Create a new Productvariant */
const createProductvariant = async (data: IProductVariant) => {
  return await ProductVariantModel.create(data);
};

/** Get a Productvariant by ID */
const getProductvariantById = async (id: string) => {
  return await ProductVariantModel.findById(id);
};

/** Get all Productvariants */
const getAllProductvariant = async (query: any) => {
  return await ProductVariantModel.find(query);
};

export const productvariantServices = {
  createProductvariant,
  getProductvariantById,
  getAllProductvariant,
};