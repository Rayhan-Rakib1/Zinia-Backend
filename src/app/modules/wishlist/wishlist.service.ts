import jwt, { JwtPayload } from "jsonwebtoken";
import { Types } from "mongoose";
import AppError from "../../errors/AppError";
import config from "../../config";
import { ProductModel } from "../product/product.model";
import { ProductVariantModel } from "../productvariant/productvariant.model";
import { CategoryModel } from "../category/category.model";
import { CustomerModel } from "../customer/customer.model";
import { WishlistModel } from "./wishlist.model";

type ProductCategoryPathItem = {
  _id: Types.ObjectId | string;
  name: string;
  slug: string;
};

const getCustomerIdFromToken = (accessToken?: string) => {
  if (!accessToken) return undefined;

  try {
    const decoded = jwt.verify(accessToken, config.jwt_access_secret as string) as JwtPayload;
    return typeof decoded.id === "string" ? decoded.id : undefined;
  } catch {
    return undefined;
  }
};

const getActiveCustomerIdFromToken = async (accessToken?: string) => {
  const customerId = getCustomerIdFromToken(accessToken);
  if (!customerId || !Types.ObjectId.isValid(customerId)) return customerId;

  const customer = await CustomerModel.findById(customerId).select("status");
  if (customer?.status === "BLOCKED") {
    throw new AppError(403, "Your account has been blocked. Please contact support.");
  }

  return customerId;
};

const getIdentityFilter = (customerId?: string, sessionId?: string) => {
  if (customerId && Types.ObjectId.isValid(customerId)) {
    return { customer_id: new Types.ObjectId(customerId) };
  }

  if (sessionId) {
    return { session_id: sessionId, customer_id: null };
  }

  throw new AppError(400, "session_id is required");
};

const validateProduct = async (productId: string, variantId?: string | null) => {
  if (!Types.ObjectId.isValid(productId)) {
    throw new AppError(400, "Invalid product");
  }

  const product = await ProductModel.findById(productId).select("_id status type stock_quantity");
  if (!product || product.status !== "ACTIVE") {
    throw new AppError(400, "Product is unavailable");
  }

  if (variantId) {
    if (!Types.ObjectId.isValid(variantId)) {
      throw new AppError(400, "Invalid variant");
    }

    const variant = await ProductVariantModel.findOne({
      _id: variantId,
      product: productId,
      is_active: true,
    }).select("_id stock_quantity");

    if (!variant) {
      throw new AppError(400, "Variant is unavailable");
    }

    if (variant.stock_quantity < 1) {
      throw new AppError(400, "Variant is out of stock");
    }

    return;
  }

  if (product.type === "VARIABLE") {
    throw new AppError(400, "Please select an available variant");
  }

  if (Number(product.stock_quantity ?? 0) < 1) {
    throw new AppError(400, "Product is out of stock");
  }
};

const getCategoryPathMap = async (products: any[]) => {
  const pathMap = new Map<string, ProductCategoryPathItem[]>();
  const categoriesById = new Map<string, any>();
  let pendingIds = [
    ...new Set(
      products
        .map((product) => product.category?._id || product.category)
        .filter(Boolean)
        .map((id) => id.toString())
    ),
  ];

  while (pendingIds.length > 0) {
    const categories = await CategoryModel.find({ _id: { $in: pendingIds } })
      .select("_id name slug parent_id")
      .lean();

    const nextParentIds: string[] = [];

    categories.forEach((category) => {
      const categoryId = category._id.toString();
      categoriesById.set(categoryId, category);

      if (category.parent_id) {
        const parentId = category.parent_id.toString();
        if (!categoriesById.has(parentId)) {
          nextParentIds.push(parentId);
        }
      }
    });

    pendingIds = [...new Set(nextParentIds)];
  }

  products.forEach((product) => {
    const categoryId = (product.category?._id || product.category)?.toString();
    if (!categoryId || pathMap.has(categoryId)) return;

    const selectedCategory = categoriesById.get(categoryId);
    if (!selectedCategory) return;

    let rootCategory = selectedCategory;
    let cursor = selectedCategory;

    while (cursor?.parent_id) {
      const parent = categoriesById.get(cursor.parent_id.toString());
      if (!parent) break;
      rootCategory = parent;
      cursor = parent;
    }

    const slimRoot = {
      _id: rootCategory._id,
      name: rootCategory.name,
      slug: rootCategory.slug,
    };
    const slimSelected = {
      _id: selectedCategory._id,
      name: selectedCategory.name,
      slug: selectedCategory.slug,
    };

    pathMap.set(
      categoryId,
      rootCategory._id.toString() === selectedCategory._id.toString()
        ? [slimRoot]
        : [slimRoot, slimSelected]
    );
  });

  return pathMap;
};

const attachCategoryPathsToWishlistItems = async (items: any[]) => {
  if (items.length === 0) return items;

  const plainItems = items.map((item) => item.toObject());
  const products = plainItems.map((item) => item.product).filter(Boolean);
  const pathMap = await getCategoryPathMap(products);

  return plainItems.map((item) => {
    const categoryId = (item.product?.category?._id || item.product?.category)?.toString();

    return {
      ...item,
      product: item.product
        ? {
            ...item.product,
            category_path: categoryId ? pathMap.get(categoryId) || [] : [],
          }
        : item.product,
    };
  });
};

const getWishlist = async (sessionId?: string, accessToken?: string) => {
  const customerId = await getActiveCustomerIdFromToken(accessToken);
  if (!customerId && !sessionId) {
    return {
      items: [],
      total_items: 0,
    };
  }

  const identityFilter = getIdentityFilter(customerId, sessionId);

  const items = await WishlistModel.find(identityFilter)
    .populate({
      path: "product",
      select: "_id name slug images type status price compare_at_price stock_quantity category",
      populate: [{ path: "category", select: "_id name slug" }],
    })
    .populate({
      path: "variant",
      select: "_id sku variant price compare_at_price stock_quantity is_active",
    })
    .sort({ created_at: -1 });
  const itemsWithCategoryPaths = await attachCategoryPathsToWishlistItems(items);

  return {
    items: itemsWithCategoryPaths,
    total_items: itemsWithCategoryPaths.length,
  };
};

const toggleWishlist = async (
  input: { product: string; variant?: string | null },
  sessionId?: string,
  accessToken?: string
) => {
  const customerId = await getActiveCustomerIdFromToken(accessToken);
  const identityFilter = getIdentityFilter(customerId, sessionId);
  const variant = input.variant || null;

  await validateProduct(input.product, variant);

  const existing = await WishlistModel.findOne({
    ...identityFilter,
    product: input.product,
    variant,
  });

  if (existing) {
    await WishlistModel.deleteOne({ _id: existing._id });
    const wishlist = await getWishlist(sessionId, accessToken);
    return { ...wishlist, is_wishlisted: false };
  }

  await WishlistModel.create({
    ...identityFilter,
    product: input.product,
    variant,
  });

  const wishlist = await getWishlist(sessionId, accessToken);
  return { ...wishlist, is_wishlisted: true };
};

const mergeSessionWishlistIntoCustomer = async (sessionId: string | undefined, customerId: string) => {
  if (!sessionId || !Types.ObjectId.isValid(customerId)) return;

  const guestItems = await WishlistModel.find({
    session_id: sessionId,
    customer_id: null,
  });

  for (const item of guestItems) {
    const existingCustomerItem = await WishlistModel.findOne({
      customer_id: customerId,
      product: item.product,
      variant: item.variant || null,
    });

    if (existingCustomerItem) {
      await WishlistModel.deleteOne({ _id: item._id });
    } else {
      item.customer_id = new Types.ObjectId(customerId);
      item.session_id = null;
      await item.save();
    }
  }
};

const removeProductFromWishlists = async (productId: string | Types.ObjectId) => {
  if (!Types.ObjectId.isValid(productId)) return;

  await WishlistModel.deleteMany({ product: new Types.ObjectId(productId) });
};

const removeVariantFromWishlists = async (variantId: string | Types.ObjectId) => {
  if (!Types.ObjectId.isValid(variantId)) return;

  await WishlistModel.deleteMany({ variant: new Types.ObjectId(variantId) });
};

export const wishlistServices = {
  getWishlist,
  toggleWishlist,
  mergeSessionWishlistIntoCustomer,
  removeProductFromWishlists,
  removeVariantFromWishlists,
};
