import { Router } from "express";
import { orderControllers } from "./order.controller";
import validateRequest from "../../middlewares/validateRequest";
import { orderValidation } from "./order.validation";
import AuthorizeRequest, { RejectBlockedCustomerToken } from "../../middlewares/auth";
import { USERROLE } from "../user/user.const";

const router = Router();

/** Preview checkout totals and items */
router.post(
  "/preview",
  RejectBlockedCustomerToken,
  validateRequest(orderValidation.previewOrderSchema),
  orderControllers.previewOrder
);

router.post(
  "/track",
  validateRequest(orderValidation.guestTrackOrderSchema),
  orderControllers.trackGuestOrder
);

/** Create a new Order */
router.post(
  "/",
  RejectBlockedCustomerToken,
  validateRequest(orderValidation.createOrderSchema),
  orderControllers.createOrder
);

router.post(
  "/create-order",
  RejectBlockedCustomerToken,
  validateRequest(orderValidation.createOrderSchema),
  orderControllers.createOrder
);

router.get(
  "/admin/all",
  AuthorizeRequest(USERROLE.ADMIN),
  orderControllers.getAllOrder
);

router.post(
  "/admin/create",
  AuthorizeRequest(USERROLE.ADMIN),
  validateRequest(orderValidation.adminCreateOrderSchema),
  orderControllers.createAdminOrder
);

router.get(
  "/admin/:id",
  AuthorizeRequest(USERROLE.ADMIN),
  orderControllers.getSingleOrder
);

router.patch(
  "/admin/:id/status",
  AuthorizeRequest(USERROLE.ADMIN),
  validateRequest(orderValidation.updateOrderStatusSchema),
  orderControllers.updateOrderStatus
);

router.patch(
  "/admin/:id/payment-status",
  AuthorizeRequest(USERROLE.ADMIN),
  validateRequest(orderValidation.updatePaymentStatusSchema),
  orderControllers.updatePaymentStatus
);

router.get(
  "/my-orders",
  AuthorizeRequest(USERROLE.CUSTOMER),
  orderControllers.getMyOrders
);

router.get(
  "/my-orders/:id",
  AuthorizeRequest(USERROLE.CUSTOMER),
  validateRequest(orderValidation.orderIdParamSchema),
  orderControllers.getMySingleOrder
);

export const orderRoutes = router;
