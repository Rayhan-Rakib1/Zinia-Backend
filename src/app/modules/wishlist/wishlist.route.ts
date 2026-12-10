import { Router } from "express";
import validateRequest from "../../middlewares/validateRequest";
import { RejectBlockedCustomerToken } from "../../middlewares/auth";
import { wishlistControllers } from "./wishlist.controller";
import { wishlistValidation } from "./wishlist.validation";

const router = Router();

router.get("/my-wishlist", RejectBlockedCustomerToken, wishlistControllers.getMyWishlist);

router.post(
  "/toggle",
  RejectBlockedCustomerToken,
  validateRequest(wishlistValidation.toggleWishlistSchema),
  wishlistControllers.toggleWishlist
);

export const wishlistRoutes = router;
