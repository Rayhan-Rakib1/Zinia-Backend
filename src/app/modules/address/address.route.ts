import { Router } from "express";
import { addressControllers } from "./address.controller";
import validateRequest from "../../middlewares/validateRequest";
import { addressValidation } from "./address.validation";
import AuthorizeRequest, { RejectBlockedCustomerToken } from "../../middlewares/auth";
import { USERROLE } from "../user/user.const";

const router = Router();

router.get("/my-addresses", RejectBlockedCustomerToken, addressControllers.getMyAddresses);

router.post(
  "/my-addresses",
  AuthorizeRequest(USERROLE.CUSTOMER),
  validateRequest(addressValidation.createAddressSchema),
  addressControllers.createMyAddress
);

router.patch(
  "/my-addresses/:id",
  AuthorizeRequest(USERROLE.CUSTOMER),
  validateRequest(addressValidation.updateAddressSchema),
  addressControllers.updateMyAddress
);

router.patch(
  "/my-addresses/:id/default",
  AuthorizeRequest(USERROLE.CUSTOMER),
  addressControllers.makeMyAddressDefault
);

router.delete(
  "/my-addresses/:id",
  AuthorizeRequest(USERROLE.CUSTOMER),
  addressControllers.deleteMyAddress
);

router.post(
  "/checkout-address",
  RejectBlockedCustomerToken,
  validateRequest(addressValidation.createAddressSchema),
  addressControllers.saveCheckoutAddress
);

/** Create a new Address */
router.post(
  "/create-address",
  validateRequest(addressValidation.createAddressSchema),
  addressControllers.createAddress
);

export const addressRoutes = router;
