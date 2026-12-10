import { productvariantServices } from "./productvariant.service";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";

/** Create a new Productvariant */
const createProductvariant = catchAsync(async (req, res) => {
  const result = await productvariantServices.createProductvariant(req.body);
  sendResponse(res, { message: "New Productvariant created successfully", data: result });
});

/** Get a single Productvariant by ID */
const getSingleProductvariant = catchAsync(async (req, res) => {
  const result = await productvariantServices.getProductvariantById(req.params.id as string);
  sendResponse(res, { message: "Productvariant retrieved successfully", data: result });
});

/** Get all Productvariants */
const getAllProductvariant = catchAsync(async (req, res) => {
  const result = await productvariantServices.getAllProductvariant(req.query);
  sendResponse(res, { message: "Productvariants retrieved successfully", data: result });
});

export const productvariantControllers = {
  createProductvariant,
  getSingleProductvariant,
  getAllProductvariant,
};