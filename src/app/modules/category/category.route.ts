import { Router } from "express";
import { categoryControllers } from "./category.controller";
import validateRequest from "../../middlewares/validateRequest";
import { categoryValidation } from "./category.validation";
import { upload } from "../../utils/multer";
import AuthorizeRequest from "../../middlewares/auth";
import { USERROLE } from "../user/user.const";

const router = Router();

// ==================== Public Routes ====================

/** Get all Categories (active only) */
router.get("/", categoryControllers.getAllCategory);

/** Get all featured categories (public endpoint - no auth required) */
router.get(
  "/featured",
  categoryControllers.getFeaturedCategories
);

/** Get all Categories (including inactive) - Admin only */
router.get(
  "/all",
  AuthorizeRequest(USERROLE.ADMIN),
  categoryControllers.getAllCategoriesForAdmin
);


/** Get a single Category by ID */
router.get("/:id", categoryControllers.getSingleCategory);

// ==================== Admin Routes ====================

/** Create a new Category */
router.post(
  "/",
  AuthorizeRequest(USERROLE.ADMIN),
  upload.single("category_image"),
  validateRequest(categoryValidation.createCategorySchema),
  categoryControllers.createCategory
);


/** Update Category (name and status) - Admin only */
router.patch(
  "/:id",
  AuthorizeRequest(USERROLE.ADMIN),
  upload.single("category_image"),
  validateRequest(categoryValidation.updateCategorySchema),
  categoryControllers.updateCategory
);

/** Delete Category - Admin only */
router.delete(
  "/:id",
  AuthorizeRequest(USERROLE.ADMIN),
  categoryControllers.deleteCategory
);

/** Toggle featured status of a Category (Admin only) */
router.patch(
  "/:id/toggle-featured",
  AuthorizeRequest(USERROLE.ADMIN),
  categoryControllers.toggleFeatured
);

export const categoryRoutes = router;
