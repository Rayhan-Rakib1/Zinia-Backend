import { Router } from "express";
import { reviewControllers } from "./review.controller";
import validateRequest from "../../middlewares/validateRequest";
import { reviewValidation } from "./review.validation";

const router = Router();

/** Create a new Review */
router.post(
  "/create-review",
  validateRequest(reviewValidation.createReviewSchema),
  reviewControllers.createReview
);

export const reviewRoutes = router;