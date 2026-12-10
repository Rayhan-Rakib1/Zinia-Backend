import { Router } from "express";
import { customerControllers } from "./customer.controller";
import validateRequest from "../../middlewares/validateRequest";
import { customerValidation } from "./customer.validation";
import AuthorizeRequest from "../../middlewares/auth";
import { USERROLE } from "../user/user.const";

const router = Router();

/** Create a new Customer */
router.post(
  "/create-customer",
  validateRequest(customerValidation.createCustomerSchema),
  customerControllers.createCustomer
);

/** Get all Customers - Admin only */
router.get(
  "/all",
  AuthorizeRequest(USERROLE.ADMIN),
  validateRequest(customerValidation.customerQuerySchema),
  customerControllers.getAllCustomer
);

/** Update a Customer status - Admin only */
router.patch(
  "/:id/status",
  AuthorizeRequest(USERROLE.ADMIN),
  validateRequest(customerValidation.updateCustomerStatusSchema),
  customerControllers.updateCustomerStatus
);

/** Get a single Customer by ID - Admin only */
router.get(
  "/:id",
  AuthorizeRequest(USERROLE.ADMIN),
  customerControllers.getSingleCustomer
);

export const customerRoutes = router;
