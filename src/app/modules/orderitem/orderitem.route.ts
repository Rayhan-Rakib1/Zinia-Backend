import { Router } from "express";
import { orderitemControllers } from "./orderitem.controller";
import validateRequest from "../../middlewares/validateRequest";
import { orderitemValidation } from "./orderitem.validation";

const router = Router();

/** Create a new Orderitem */
router.post(
  "/create-orderitem",
  validateRequest(orderitemValidation.createOrderitemSchema),
  orderitemControllers.createOrderitem
);

export const orderitemRoutes = router;