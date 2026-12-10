import { ProductModel } from "./product.model";
import { ProductVariantModel } from "../productvariant/productvariant.model";
import { IProduct, IProductVariantInput } from "./product.interface";
import mongoose, { ClientSession, Types } from "mongoose";
import { CategoryModel } from "../category/category.model";
import AppError from "../../errors/AppError";
import { deleteImageFromR2 } from "../../utils/r2Storage";
import { cartServices } from "../cart/cart.service";
import { wishlistServices } from "../wishlist/wishlist.service";
import { metaServices } from "../meta/meta.service";

type ProductCategoryPathItem = {
  _id: Types.ObjectId | string;
  name: string;
  slug: string;
};

type ProductWithCategoryPath<T> = T & {
  category_path?: ProductCategoryPathItem[];
};

type ProductUpdatePayload = Partial<IProduct> & {
  variants?: IProductVariantInput[];
  existing_images?: string[];
  removed_images?: string[];
};

type NewArrivalPayload = {
  is_new_arrival?: boolean | string;
  new_arrival_start?: Date | string | null;
  new_arrival_end?: Date | string | null;
  new_arrival_sort_order?: number | string;
  arrival_date?: Date | string | null;
};

type MetaCatalogSyncAction = "CREATE" | "UPDATE" | "DELETE";

const NEW_ARRIVAL_DEFAULT_DAYS = 30;

const cleanupImage = async (imagePath?: string | null) => {
  try {
    await deleteImageFromR2(imagePath);
  } catch {
    // Image cleanup should not block the product update that already succeeded.
  }
};

const cleanupVariantsFromCommerce = async (variantIds: Array<Types.ObjectId | string>) => {
  await Promise.all(
    variantIds.map((variantId) =>
      Promise.all([
        cartServices.removeVariantFromCarts(variantId),
        wishlistServices.removeVariantFromWishlists(variantId),
      ])
    )
  );
};

const getStringArray = (value: unknown) => {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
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

const attachCategoryPaths = async <T extends any[]>(products: T): Promise<ProductWithCategoryPath<T[number]>[]> => {
  if (products.length === 0) return products;

  const pathMap = await getCategoryPathMap(products);

  return products.map((product) => {
    const categoryId = (product.category?._id || product.category)?.toString();
    return {
      ...product,
      category_path: categoryId ? pathMap.get(categoryId) || [] : [],
    };
  });
};

const getProductForMetaCatalog = async (id: Types.ObjectId | string) => {
  const product = await ProductModel.findById(id)
    .populate("variants")
    .populate("category", "name slug")
    .lean({ virtuals: true });

  if (!product) return null;

  const [productWithPath] = await attachCategoryPaths([product]);
  return productWithPath;
};

const syncMetaCatalogProduct = async (
  productOrId: Types.ObjectId | string,
  action: MetaCatalogSyncAction
) => {
  try {
    if (action === "DELETE") {
      await metaServices.syncProductToCatalog(productOrId.toString(), action);
      return;
    }

    const product = await getProductForMetaCatalog(productOrId);
    if (!product) return;

    await metaServices.syncProductToCatalog(product, action);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown Meta catalog sync error";
    console.error("[Meta] Product catalog sync failed:", message);
  }
};

const getProductPricing = (product: any) => {
  if (product.type === "VARIABLE" && product.variants?.length) {
    const activeVariants = product.variants.filter((variant: any) => variant.is_active);
    const lowest = activeVariants.reduce(
      (lowestVariant: any, variant: any) => (variant.price < lowestVariant.price ? variant : lowestVariant),
      activeVariants[0]
    );

    if (lowest) {
      return {
        price: lowest.price || 0,
        compare_at_price: lowest.compare_at_price,
      };
    }
  }

  return {
    price: product.price || 0,
    compare_at_price: product.compare_at_price,
  };
};

const productIsInStock = (product: any) => {
  if (product.type === "SIMPLE") {
    return (product.stock_quantity || 0) > 0;
  }

  return product.variants?.some((variant: any) => variant.is_active && variant.stock_quantity > 0) || false;
};

const getDiscount = (product: any) => {
  const pricing = getProductPricing(product);
  if (!pricing.compare_at_price || pricing.compare_at_price <= pricing.price) return 0;

  return Math.round(((pricing.compare_at_price - pricing.price) / pricing.compare_at_price) * 100);
};

const stringArrayIncludes = (values: unknown, searchTerm: string) =>
  Array.isArray(values) &&
  values.some((value) => typeof value === "string" && value.toLowerCase().includes(searchTerm));

const parseBoolean = (value: boolean | string | undefined) => value === true || value === "true";

const normalizeNullableDate = (value: Date | string | null | undefined) => {
  if (value === undefined) return undefined;
  if (value === null || value === "" || value === "null" || value === "undefined") return null;

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
};

const endOfDay = (date: Date) => {
  const result = new Date(date);
  result.setHours(23, 59, 59, 999);
  return result;
};

const addDays = (date: Date, days: number) => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

const normalizeNewArrivalFields = <T extends NewArrivalPayload>(data: T, isCreate = false): T => {
  const isNewArrival =
    data.is_new_arrival === undefined
      ? !isCreate && data.is_new_arrival
      : parseBoolean(data.is_new_arrival);

  if (data.is_new_arrival !== undefined) {
    data.is_new_arrival = isNewArrival;
  }

  const normalizedStart = normalizeNullableDate(data.new_arrival_start);
  const normalizedEnd = normalizeNullableDate(data.new_arrival_end);
  const normalizedArrivalDate = normalizeNullableDate(data.arrival_date);

  if (normalizedStart !== undefined || data.new_arrival_start === null) {
    data.new_arrival_start = normalizedStart ?? null;
  }
  if (normalizedEnd !== undefined || data.new_arrival_end === null) {
    data.new_arrival_end = normalizedEnd ? endOfDay(normalizedEnd) : null;
  }
  if (normalizedArrivalDate !== undefined || data.arrival_date === null) {
    data.arrival_date = normalizedArrivalDate ?? null;
  }
  if (data.new_arrival_sort_order !== undefined) {
    data.new_arrival_sort_order = Number(data.new_arrival_sort_order) || 0;
  }

  if (!isNewArrival) {
    return data;
  }

  const now = new Date();
  const start = normalizedStart ?? now;
  data.new_arrival_start = start;
  data.new_arrival_end = normalizedEnd ? endOfDay(normalizedEnd) : endOfDay(addDays(start, NEW_ARRIVAL_DEFAULT_DAYS));

  data.arrival_date = normalizedArrivalDate ?? start;

  return data;
};

const createProductWithSession = async (
  data: IProduct & { variants?: IProductVariantInput[] },
  session?: ClientSession
) => {
  const { variants, ...productData } = data;
  const categoryQuery = CategoryModel.findById(productData.category);
  if (session) {
    categoryQuery.session(session);
  }
  const category = await categoryQuery;
  if (!category) {
    throw new AppError(404, "Category not found");
  }
  // For SIMPLE products, cost_price and price are required
  if (data.type === "SIMPLE") {
    productData.cost_price = productData.cost_price ?? 0;
    productData.price = productData.price ?? 0;
    productData.stock_quantity = productData.stock_quantity ?? 0;
  }

  normalizeNewArrivalFields(productData, true);

  // Create the product
  const product = await ProductModel.create([productData], session ? { session, ordered: true } : {});

  // For VARIABLE products, create product variants
  if (data.type === "VARIABLE" && variants && variants.length > 0) {
    const variantData = variants.map((v) => ({
      ...v,
      product: product[0]._id,
      stock_quantity: v.stock_quantity ?? 0,
      is_active: v.is_active ?? true,
    }));
    await ProductVariantModel.create(variantData, session ? { session, ordered: true } : {});
  }

  return product[0];
};

/** Create a new Product with variants if type is VARIABLE */
const createProduct = async (data: IProduct & { variants?: IProductVariantInput[] }, session?: ClientSession) => {
  if (session) {
    return createProductWithSession(data, session);
  }

  const transactionSession = await mongoose.startSession();

  try {
    let createdProduct: IProduct | null = null;

    await transactionSession.withTransaction(async () => {
      createdProduct = await createProductWithSession(data, transactionSession);
    });

    const product = createdProduct as IProduct | null;

    if (!product) {
      throw new AppError(500, "Failed to create product");
    }

    await syncMetaCatalogProduct(product._id, "CREATE");

    return product;
  } finally {
    await transactionSession.endSession();
  }
};

/** Update a Product with file deletion support */
const updateProduct = async (
  id: string,
  data: ProductUpdatePayload
) => {
  const product = await ProductModel.findById(id);
  if (!product) {
    throw new AppError(404, "Product not found");
  }

  const {
    variants,
    existing_images,
    removed_images,
    images,
    meta_image,
    ...productFields
  } = data;
  const previousType = product.type;
  normalizeNewArrivalFields(productFields);

  const uploadedImages = getStringArray(images);
  const removedImages = new Set(getStringArray(removed_images));
  const currentImages = product.images || [];

  if (Array.isArray(existing_images) || uploadedImages.length > 0 || removedImages.size > 0) {
    const retainedImages = (Array.isArray(existing_images) ? getStringArray(existing_images) : currentImages)
      .filter((imagePath) => currentImages.includes(imagePath) && !removedImages.has(imagePath));
    const finalImages = [...retainedImages, ...uploadedImages].slice(0, 10);
    const finalImageSet = new Set(finalImages);
    const imagesToDelete = currentImages.filter((imagePath) => !finalImageSet.has(imagePath) || removedImages.has(imagePath));

    product.images = finalImages;
    await Promise.all([...new Set(imagesToDelete)].map((imagePath) => cleanupImage(imagePath)));
  }

  if (meta_image) {
    if (product.meta_image && product.meta_image !== meta_image) {
      await cleanupImage(product.meta_image);
    }
    product.meta_image = meta_image;
  }

  // Update product fields
  Object.assign(product, productFields);

  // Handle type change from VARIABLE to SIMPLE - remove variants
  if (productFields.type === "SIMPLE" && previousType === "VARIABLE") {
    const removedVariants = await ProductVariantModel.find({ product: product._id }).select("_id").lean();
    await ProductVariantModel.deleteMany({ product: product._id });
    await cleanupVariantsFromCommerce(removedVariants.map((variant) => variant._id));
  }

  // Handle type change from SIMPLE to VARIABLE with variants
  if ((productFields.type || product.type) === "VARIABLE" && variants && variants.length > 0) {
    const removedVariants = await ProductVariantModel.find({ product: product._id }).select("_id").lean();
    // Delete existing variants
    await ProductVariantModel.deleteMany({ product: product._id });
    await cleanupVariantsFromCommerce(removedVariants.map((variant) => variant._id));

    // Create new variants
    const variantData = variants.map((v) => ({
      ...v,
      product: product._id,
      stock_quantity: v.stock_quantity ?? 0,
      is_active: v.is_active ?? true,
    }));
    await ProductVariantModel.create(variantData);
  }

  await product.save();

  // Return updated product with variants
  const updatedProduct = await getProductForMetaCatalog(id);
  if (updatedProduct) {
    await metaServices.syncProductToCatalog(updatedProduct, "UPDATE");
  }

  return updatedProduct;
};

/** Get a Product by ID */
const getProductById = async (id: string) => {
  const product = await ProductModel.findById(id).populate("variants").populate("category", "name slug");
  if (!product) return null;
  return product.toObject();
};

const getAllProduct = async (query: any) => {
  const {
    page = "1",
    limit = "10",
    searchTerm,
    sort,
    minPrice,
    maxPrice,
    availability,
    category,
    ...restQuery
  } = query;
  const pageNumber = Math.max(Number(page) || 1, 1);
  const limitNumber = Math.max(Number(limit) || 10, 1);
  const categoryIds =
    typeof category === "string" && category.includes(",")
      ? category.split(",").filter(Boolean)
      : category
        ? [category]
        : [];
  const mongoQuery: Record<string, any> = { ...restQuery };

  if (categoryIds.length > 0) {
    mongoQuery.category = { $in: categoryIds };
  }

  const products = await ProductModel.find(mongoQuery)
    .populate("variants")
    .populate("category", "name slug")
    .lean({ virtuals: true });

  const productsWithPaths = await attachCategoryPaths(products);
  const normalizedSearch = typeof searchTerm === "string" ? searchTerm.trim().toLowerCase() : "";
  const min = minPrice !== undefined && minPrice !== "" ? Number(minPrice) : null;
  const max = maxPrice !== undefined && maxPrice !== "" ? Number(maxPrice) : null;

  const searchAndAvailabilityFilteredProducts = productsWithPaths.filter((product: any) => {
    const pricing = getProductPricing(product);
    const matchesSearch =
      !normalizedSearch ||
      product.name?.toLowerCase().includes(normalizedSearch) ||
      product.description?.toLowerCase().includes(normalizedSearch) ||
      product.meta_title?.toLowerCase().includes(normalizedSearch) ||
      product.meta_description?.toLowerCase().includes(normalizedSearch) ||
      stringArrayIncludes(product.meta_keywords, normalizedSearch) ||
      stringArrayIncludes(product.tag, normalizedSearch) ||
      product.category?.name?.toLowerCase().includes(normalizedSearch) ||
      product.sku?.toLowerCase().includes(normalizedSearch) ||
      product.variants?.some((variant: any) => variant.sku?.toLowerCase().includes(normalizedSearch));
    const inStock = productIsInStock(product);
    const matchesAvailability =
      availability === "in-stock"
        ? inStock
        : availability === "out-of-stock"
          ? !inStock
          : true;

    return matchesSearch && matchesAvailability;
  });
  const availablePrices = searchAndAvailabilityFilteredProducts
    .map((product: any) => getProductPricing(product).price)
    .filter((price: number) => price > 0);
  const priceRange = {
    min: availablePrices.length ? Math.min(...availablePrices) : 0,
    max: availablePrices.length ? Math.max(...availablePrices) : 0,
  };
  const filteredProducts = searchAndAvailabilityFilteredProducts.filter((product: any) => {
    const pricing = getProductPricing(product);
    const matchesMinPrice = min === null || pricing.price >= min;
    const matchesMaxPrice = max === null || pricing.price <= max;

    return matchesMinPrice && matchesMaxPrice;
  });

  filteredProducts.sort((a: any, b: any) => {
    const priceA = getProductPricing(a).price;
    const priceB = getProductPricing(b).price;

    if (sort === "price-asc") return priceA - priceB;
    if (sort === "price-desc") return priceB - priceA;
    if (sort === "discount") return getDiscount(b) - getDiscount(a);
    if (sort === "newest") return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();

    return Number(b.is_featured) - Number(a.is_featured);
  });

  const total = filteredProducts.length;
  const totalPage = Math.max(Math.ceil(total / limitNumber), 1);
  const start = (pageNumber - 1) * limitNumber;

  return {
    data: filteredProducts.slice(start, start + limitNumber),
    meta: {
      page: pageNumber,
      limit: limitNumber,
      total,
      totalPage,
      priceRange,
    },
  };
};

/** Toggle featured status of a Product */
const toggleFeatured = async (id: string) => {
  const product = await ProductModel.findById(id);
  if (!product) {
    throw new AppError(404, "Product not found");
  }

  // Toggle the is_featured status
  product.is_featured = !product.is_featured;
  await product.save();

  return product.toObject();
};

const deleteProduct = async (id: string) => {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid product");
  }

  const product = await ProductModel.findById(id);
  if (!product) {
    throw new AppError(404, "Product not found");
  }

  const variants = await ProductVariantModel.find({ product: product._id }).select("_id").lean();
  const imagePaths = [...new Set([...(product.images || []), product.meta_image].filter(Boolean))];

  await Promise.all(imagePaths.map((imagePath) => cleanupImage(imagePath)));

  await Promise.all([
    cartServices.removeProductFromCarts(product._id),
    wishlistServices.removeProductFromWishlists(product._id),
  ]);

  await ProductVariantModel.deleteMany({ product: product._id });
  await cleanupVariantsFromCommerce(variants.map((variant) => variant._id));
  await ProductModel.deleteOne({ _id: product._id });
  await syncMetaCatalogProduct(product._id, "DELETE");

  return { _id: product._id };
};

/** Get all featured products with active status (public endpoint) */
const getFeaturedProducts = async () => {
  const products = await ProductModel.find({ is_featured: true, status: "ACTIVE" })
    .populate("variants")
    .populate("category", "name slug")
    .lean({ virtuals: true });

  return attachCategoryPaths(products);
};

/** Get merchandising-selected New Arrival products with optional date visibility. */
const getNewArrivalProducts = async (limit = 8) => {
  const safeLimit = Math.min(Math.max(Number(limit) || 8, 1), 24);
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);

  const products = await ProductModel.find({
    status: "ACTIVE",
    is_new_arrival: true,
    $and: [
      { $or: [{ new_arrival_start: null }, { new_arrival_start: { $lte: todayEnd } }] },
      { $or: [{ new_arrival_end: null }, { new_arrival_end: { $gte: todayStart } }] },
    ],
  })
    .populate("variants")
    .populate("category", "name slug")
    .sort({ new_arrival_sort_order: 1, arrival_date: -1, created_at: -1 })
    .lean({ virtuals: true });

  const visibleProducts = products.filter(productIsInStock).slice(0, safeLimit);
  return attachCategoryPaths(visibleProducts);
};

/** Get suggested products based on search query (public endpoint) */
const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getSuggestedProducts = async (query: string, limit = 8) => {
  if (!query || query.trim() === "") {
    return [];
  }

  const searchRegex = new RegExp(escapeRegex(query.trim()), "i");
  const safeLimit = Math.min(Math.max(Number(limit) || 8, 1), 20);
  const categories = await CategoryModel.find({ is_active: true })
    .select("_id name parent_id")
    .lean();
  const matchingCategoryIds = new Set(
    categories
      .filter((category) => searchRegex.test(category.name))
      .map((category) => category._id.toString())
  );
  let addedDescendant = true;

  while (addedDescendant) {
    addedDescendant = false;
    categories.forEach((category) => {
      const parentId = category.parent_id?.toString();
      const categoryId = category._id.toString();

      if (parentId && matchingCategoryIds.has(parentId) && !matchingCategoryIds.has(categoryId)) {
        matchingCategoryIds.add(categoryId);
        addedDescendant = true;
      }
    });
  }

  return await ProductModel.find({
    status: "ACTIVE",
    $or: [
      { name: searchRegex },
      { meta_keywords: searchRegex },
      { tag: searchRegex },
      ...(matchingCategoryIds.size > 0 ? [{ category: { $in: Array.from(matchingCategoryIds) } }] : []),
    ],
  })
    .select("name slug -_id")
    .limit(safeLimit)
    .lean();
};

/** Get a Product by slug (public endpoint) */
const getProductBySlug = async (slug: string) => {
  const product = await ProductModel.findOne({ slug: slug })
    .populate("variants")
    .populate("category", "name slug")
    .lean({ virtuals: true });

  if (!product) {
    throw new AppError(404, "Product not found");
  }

  const [productWithPath] = await attachCategoryPaths([product]);
  return productWithPath;
};

export const productServices = {
  createProduct,
  updateProduct,
  getProductById,
  getAllProduct,
  toggleFeatured,
  deleteProduct,
  getFeaturedProducts,
  getNewArrivalProducts,
  getSuggestedProducts,
  getProductBySlug,
};
