import { customerServices } from "./customer.service";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";

/** Create a new Customer */
const createCustomer = catchAsync(async (req, res) => {
  const result = await customerServices.createCustomer(req.body);
  sendResponse(res, { message: "New Customer created successfully", data: result });
});

/** Get a single Customer by ID */
const getSingleCustomer = catchAsync(async (req, res) => {
  const result = await customerServices.getCustomerById(req.params.id as string);
  sendResponse(res, { message: "Customer retrieved successfully", data: result });
});

/** Get all Customers */
const getAllCustomer = catchAsync(async (req, res) => {
  const result = await customerServices.getAllCustomer(req.query);
  sendResponse(res, { message: "Customers retrieved successfully", data: result });
});

/** Update a customer's account status */
const updateCustomerStatus = catchAsync(async (req, res) => {
  const result = await customerServices.updateCustomerStatus(
    req.params.id as string,
    req.body.status
  );
  sendResponse(res, {
    message: result.status === "BLOCKED" ? "Customer blocked successfully" : "Customer unblocked successfully",
    data: result,
  });
});

export const customerControllers = {
  createCustomer,
  getSingleCustomer,
  getAllCustomer,
  updateCustomerStatus,
};
