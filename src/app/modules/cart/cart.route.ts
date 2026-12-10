import { Router } from "express";
import { cartControllers } from "./cart.controller";
import validateRequest from "../../middlewares/validateRequest";
import { cartValidation } from "./cart.validation";
import { RejectBlockedCustomerToken } from "../../middlewares/auth";

const router = Router();

/** Add item to cart with cookie handling */
router.post(
  "/add-item",
  RejectBlockedCustomerToken,
  validateRequest(cartValidation.addToCartSchema),
  cartControllers.addToCart
);

/** Get cart items with populated products and variants */
router.get(
  "/my-cart",
  RejectBlockedCustomerToken,
  cartControllers.getCartItems
);

/** Remove item from cart */
router.delete(
  "/remove-item",
  RejectBlockedCustomerToken,
  validateRequest(cartValidation.removeFromCartSchema),
  cartControllers.removeFromCart
);

/** Update cart item quantity */
router.patch(
  "/update-quantity",
  RejectBlockedCustomerToken,
  validateRequest(cartValidation.updateQuantitySchema),
  cartControllers.updateItemQuantity
);

export const cartRoutes = router;
