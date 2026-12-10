import { variantServices } from "./variant.service";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";

/** Create a new Variant */
const createVariant = catchAsync(async (req, res) => {
  const result = await variantServices.createVariant(req.body);
  sendResponse(res, { message: "New Variant created successfully", data: result });
});

/** Get a single Variant by ID */
const getSingleVariant = catchAsync(async (req, res) => {
  const result = await variantServices.getVariantById(req.params.id as string);
  sendResponse(res, { message: "Variant retrieved successfully", data: result });
});

/** Get all Variants */
const getAllVariant = catchAsync(async (req, res) => {
  const result = await variantServices.getAllVariant(req.query);
  sendResponse(res, { message: "Variants retrieved successfully", data: result });
});


const deleteVariant = catchAsync(async (req, res) => {
  const result = await variantServices.deleteVariant(req.params.id as string);
  sendResponse(res, { message: "Variant deleted successfully", data: result });
})

const editVariant = catchAsync(async (req, res) => {
  const result = await variantServices.editVariants(req.params.id as string, req.body);
  sendResponse(res, { message: "Variant updated successfully", data: result });
})

export const variantControllers = {
  createVariant,
  getSingleVariant,
  getAllVariant,
  deleteVariant,
  editVariant
};