import { VariantModel } from "./variant.model";
import { IVariant } from "./variant.interface";
import AppError from "../../errors/AppError";

/** Create a new Variant */
const createVariant = async (data: IVariant) => {
  console.log({ data })
  const variant = await VariantModel.create(data);
  console.log({ variant, data })
  return variant;
};

/** Get a Variant by ID */
const getVariantById = async (id: string) => {
  return await VariantModel.findById(id);
};

/** Get all Variants */
const getAllVariant = async (query: any) => {
  return await VariantModel.find(query);
};

const deleteVariant = async (id: string) => {
  const variantExist = await VariantModel.findById(id);
  if (!variantExist) {
    throw new AppError(404, "Variant not found");
  }
  return await VariantModel.findByIdAndDelete(id);
}

const editVariants = async (id: string, data: Pick<IVariant, 'values'>) => {
  const variantExist = await VariantModel.findById(id);
  if (!variantExist) {
    throw new AppError(404, "Variant not found");
  }
  variantExist.values = data.values || variantExist.values;
  return await variantExist.save();
}

export const variantServices = {
  createVariant,
  getVariantById,
  getAllVariant,
  deleteVariant,
  editVariants
};