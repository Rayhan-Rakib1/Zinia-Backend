import { orderitemServices } from "./orderitem.service";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";

/** Create a new Orderitem */
const createOrderitem = catchAsync(async (req, res) => {
  const result = await orderitemServices.createOrderitem(req.body);
  sendResponse(res, { message: "New Orderitem created successfully", data: result });
});

/** Get a single Orderitem by ID */
const getSingleOrderitem = catchAsync(async (req, res) => {
  const result = await orderitemServices.getOrderitemById(req.params.id as string);
  sendResponse(res, { message: "Orderitem retrieved successfully", data: result });
});

/** Get all Orderitems */
const getAllOrderitem = catchAsync(async (req, res) => {
  const result = await orderitemServices.getAllOrderitem(req.query);
  sendResponse(res, { message: "Orderitems retrieved successfully", data: result });
});

export const orderitemControllers = {
  createOrderitem,
  getSingleOrderitem,
  getAllOrderitem,
};