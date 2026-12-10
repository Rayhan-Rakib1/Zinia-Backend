import { Router } from "express";
import { productControllers } from "./product.controller";
import validateRequest from "../../middlewares/validateRequest";
import { productValidation } from "./product.validation";
import { upload } from "../../utils/multer";
import AuthorizeRequest from "../../middlewares/auth";
import { USERROLE } from "../user/user.const";

const router = Router();

/** Create a new Product */
router.post(
  "/",
  AuthorizeRequest(USERROLE.ADMIN),
  upload.fields([{ name: "images", maxCount: 10 }, { name: "meta_image", maxCount: 1 }]),
  (req, res, next) => {
    console.log(req.body, "request body");
    next();
  },
  validateRequest(productValidation.createProductSchema),
  productControllers.createProduct
);

/** Update a Product */
router.patch(
  "/:id",
  AuthorizeRequest(USERROLE.ADMIN),
  upload.fields([{ name: "images", maxCount: 10 }, { name: "meta_image", maxCount: 1 }]),
  (req, res, next) => {
    console.log(req.body);
    next();
  },
  validateRequest(productValidation.updateProductSchema),
  productControllers.updateProduct
);

/** Delete a Product */
router.delete(
  "/:id",
  AuthorizeRequest(USERROLE.ADMIN),
  productControllers.deleteProduct
);

/** Get all Products */
router.get(
  "/",
  productControllers.getAllProduct
);

/** Get all featured products (public endpoint - no auth required) */
router.get(
  "/featured",
  productControllers.getFeaturedProducts
);

/** Get New Arrival products (public endpoint - no auth required) */
router.get(
  "/new-arrivals",
  productControllers.getNewArrivalProducts
);

/** Get suggested products based on search query (public endpoint - no auth required) */
router.get(
  "/suggested",
  productControllers.getSuggestedProducts
);

router.get(
  "/search",
  productControllers.getSuggestedProducts
);

/** Get a single Product by slug (public endpoint - no auth required) */
router.get(
  "/slug/:slug",
  productControllers.getProductBySlug
);


// /** Get a single Product by ID */
router.get(
  "/:id",
  AuthorizeRequest(USERROLE.ADMIN),
  productControllers.getSingleProduct
);


/** Toggle featured status of a Product (Admin only) */
router.patch(
  "/:id/toggle-featured",
  AuthorizeRequest(USERROLE.ADMIN),
  productControllers.toggleFeatured
);

export const productRoutes = router;
