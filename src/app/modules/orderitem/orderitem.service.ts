import { OrderItemModel } from "./orderitem.model";
import { IOrderItem } from "./orderitem.interface";

/** Create a new Orderitem */
const createOrderitem = async (data: IOrderItem) => {
  return await OrderItemModel.create(data);
};

/** Get a Orderitem by ID */
const getOrderitemById = async (id: string) => {
  return await OrderItemModel.findById(id);
};

/** Get all Orderitems */
const getAllOrderitem = async (query: any) => {
  return await OrderItemModel.find(query);
};

export const orderitemServices = {
  createOrderitem,
  getOrderitemById,
  getAllOrderitem,
};