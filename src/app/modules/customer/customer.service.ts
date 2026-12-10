import { CustomerModel } from "./customer.model";
import { ICustomer } from "./customer.interface";
import AppError from "../../errors/AppError";

/** Create a new Customer */
const createCustomer = async (data: ICustomer) => {
  return await CustomerModel.create(data);
};

/** Get a Customer by ID */
const getCustomerById = async (id: string) => {
  const customer = await CustomerModel.findById(id).select("-password");
  if (!customer) {
    throw new AppError(404, "Customer not found");
  }

  return customer;
};

/** Update a customer's account status */
const updateCustomerStatus = async (id: string, status: ICustomer["status"]) => {
  const customer = await CustomerModel.findByIdAndUpdate(
    id,
    { status },
    { new: true, runValidators: true }
  ).select("-password");

  if (!customer) {
    throw new AppError(404, "Customer not found");
  }

  return customer;
};

/** Get all Customers with pagination and search */
const getAllCustomer = async (query: any) => {
  const {
    page = "1",
    limit = "10",
    searchTerm,
    status,
    ...restQuery
  } = query;

  const pageNumber = Math.max(Number(page) || 1, 1);
  const limitNumber = Math.max(Number(limit) || 10, 1);
  const filter: Record<string, any> = { ...restQuery };

  // Filter by status if provided
  if (typeof status === "string" && status && status !== "ALL") {
    filter.status = status;
  }

  // Search across name, email, and phone
  const normalizedSearch = typeof searchTerm === "string" ? searchTerm.trim() : "";
  if (normalizedSearch) {
    filter.$or = [
      { name: { $regex: normalizedSearch, $options: "i" } },
      { email: { $regex: normalizedSearch, $options: "i" } },
      { phone: { $regex: normalizedSearch, $options: "i" } },
    ];
  }

  const total = await CustomerModel.countDocuments(filter);
  const totalPage = Math.max(Math.ceil(total / limitNumber), 1);
  const skip = (pageNumber - 1) * limitNumber;

  const customers = await CustomerModel.find(filter)
    .select("-password")
    .sort({ created_at: -1 })
    .skip(skip)
    .limit(limitNumber)
    .lean();

  return {
    data: customers,
    meta: {
      page: pageNumber,
      limit: limitNumber,
      total,
      totalPage,
    },
  };
};

export const customerServices = {
  createCustomer,
  getCustomerById,
  getAllCustomer,
  updateCustomerStatus,
};
