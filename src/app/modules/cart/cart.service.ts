import jwt, { JwtPayload } from "jsonwebtoken";
import { Types } from "mongoose";
import config from "../../config";
import AppError from "../../errors/AppError";
import { CustomerModel } from "../customer/customer.model";
import { ProductModel } from "../product/product.model";
import { ProductVariantModel } from "../productvariant/productvariant.model";
import { CartModel } from "./cart.model";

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

const sameCartItem = (left: any, right: any) => {
  const leftVariant = left.variant?.toString() || null;
  const rightVariant = right.variant?.toString() || null;

  return left.product.toString() === right.product.toString() && leftVariant === rightVariant;
};

const validateCartQuantity = async (productId: string, quantity: number, variantId?: string | null) => {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new AppError(400, "Quantity must be a positive integer");
  }

  if (!Types.ObjectId.isValid(productId)) {
    throw new AppError(400, "Invalid product");
  }

  const product = await ProductModel.findById(productId).select("_id name type status stock_quantity");
  if (!product || product.status !== "ACTIVE") {
    throw new AppError(400, "Product is unavailable");
  }

  if (product.type === "VARIABLE") {
    if (!variantId || !Types.ObjectId.isValid(variantId)) {
      throw new AppError(400, "Please select an available variant");
    }

    const variant = await ProductVariantModel.findOne({
      _id: variantId,
      product: productId,
      is_active: true,
    }).select("_id stock_quantity");

    if (!variant) {
      throw new AppError(400, "Variant is unavailable");
    }

    if (variant.stock_quantity < quantity) {
      throw new AppError(400, `Only ${variant.stock_quantity} item(s) available for ${product.name}`);
    }

    return;
  }

  if (variantId) {
    throw new AppError(400, "Variant is not valid for this product");
  }

  const availableQuantity = Number(product.stock_quantity ?? 0);
  if (availableQuantity < quantity) {
    throw new AppError(400, `Only ${availableQuantity} item(s) available for ${product.name}`);
  }
};

/** Get a Cart by session_id field */
const getCartBySessionId = async (session_id: string) => {
  return await CartModel.findOne({ session_id, customer_id: null });
};

/** Get a Cart by MongoDB ID */
const getCartById = async (id: string) => {
  return await CartModel.findById(id);
};

/** Get all Carts */
const getAllCart = async (query: any) => {
  return await CartModel.find(query);
};

/** Add item to cart (handles guest session carts and customer carts) */
const addToCart = async (session_id: string | undefined, item: any, accessToken?: string) => {
  const customerId = await getActiveCustomerIdFromToken(accessToken);
  const identityFilter = getIdentityFilter(customerId, session_id);
  const existingCart = await CartModel.findOne(identityFilter);

  if (!existingCart) {
    await validateCartQuantity(item.product, item.quantity, item.variant);

    const newCart = await CartModel.create({
      ...identityFilter,
      items: [item],
    });
    return { cart: newCart, session_id, isNew: true };
  }

  const existingItemIndex = existingCart.items.findIndex((cartItem) =>
    sameCartItem(cartItem, item)
  );
  const requestedQuantity =
    existingItemIndex > -1
      ? existingCart.items[existingItemIndex].quantity + item.quantity
      : item.quantity;

  await validateCartQuantity(item.product, requestedQuantity, item.variant);

  if (existingItemIndex > -1) {
    existingCart.items[existingItemIndex].quantity += item.quantity;
  } else {
    existingCart.items.push(item);
  }

  await existingCart.save();
  return { cart: existingCart, session_id, isNew: false };
};

/** Get cart with populated products and variants (optimized with field selection) */
const getCartWithPopulatedData = async (session_id?: string, accessToken?: string) => {
  const customerId = await getActiveCustomerIdFromToken(accessToken);
  if (!customerId && !session_id) return null;

  const identityFilter = getIdentityFilter(customerId, session_id);

  return await CartModel.findOne(identityFilter)
    .populate({
      path: "items.product",
      select: "_id name slug images type status price compare_at_price stock_quantity",
    })
    .populate({
      path: "items.variant",
      select: "_id variant price compare_at_price stock_quantity is_active",
    });
};

const getCartItemPrice = (item: any) => Math.round(Number(item.variant?.price ?? item.product?.price ?? item.price ?? 0));

const getCartItemCompareAtPrice = (item: any) =>
  Math.round(Number(item.variant?.compare_at_price ?? item.product?.compare_at_price ?? item.compare_at_price ?? 0));

const getCartItemDiscount = (item: any) => {
  const price = getCartItemPrice(item);
  const compareAtPrice = getCartItemCompareAtPrice(item);

  return compareAtPrice > price ? (compareAtPrice - price) * item.quantity : 0;
};

/** Transform cart items to include price and compare_at_price directly */
const transformCartItems = (cart: any) => {
  if (!cart || !cart.items) {
    return {
      items: [],
      total_items: 0,
      subtotal: 0,
      discount: 0,
      total_discount: 0,
      total_price: 0,
    };
  }

  const transformedItems = cart.items
    .filter((item: any) => item.product)
    .map((item: any) => {
      const price = getCartItemPrice(item);
      const compareAtPrice = getCartItemCompareAtPrice(item);
      const originalUnitPrice = compareAtPrice > price ? compareAtPrice : price;
      const lineDiscount = getCartItemDiscount(item);

      return {
        _id: item._id,
        product: item.product,
        variant: item.variant,
        quantity: item.quantity,
        price,
        compare_at_price: compareAtPrice,
        subtotal: originalUnitPrice * item.quantity,
        discount: lineDiscount,
        total: price * item.quantity,
      };
    });

  const total_items = transformedItems.reduce((sum: number, item: any) => sum + item.quantity, 0);
  const subtotal = transformedItems.reduce((sum: number, item: any) => sum + item.subtotal, 0);
  const discount = transformedItems.reduce((sum: number, item: any) => sum + item.discount, 0);
  const total_price = transformedItems.reduce((sum: number, item: any) => sum + item.total, 0);

  return {
    items: transformedItems,
    total_items,
    subtotal,
    discount,
    total_discount: discount,
    total_price,
  };
};

/** Remove item from cart */
const removeFromCart = async (
  session_id: string | undefined,
  product: string,
  variant?: string,
  accessToken?: string
) => {
  const customerId = await getActiveCustomerIdFromToken(accessToken);
  const identityFilter = getIdentityFilter(customerId, session_id);
  const cart = await CartModel.findOne(identityFilter);

  if (!cart) {
    throw new Error("Cart not found");
  }

  const itemIndex = cart.items.findIndex(
    (item) =>
      item.product.toString() === product &&
      ((!variant && !item.variant) || item.variant?.toString() === variant)
  );

  if (itemIndex === -1) {
    throw new Error("Item not found in cart");
  }

  cart.items.splice(itemIndex, 1);
  await cart.save();

  return cart;
};

/** Update item quantity in cart */
const updateCartItemQuantity = async (
  session_id: string | undefined,
  product: string,
  quantity: number,
  variant?: string,
  accessToken?: string
) => {
  const customerId = await getActiveCustomerIdFromToken(accessToken);
  const identityFilter = getIdentityFilter(customerId, session_id);
  const cart = await CartModel.findOne(identityFilter);

  if (!cart) {
    throw new Error("Cart not found");
  }

  const item = cart.items.find(
    (cartItem) =>
      cartItem.product.toString() === product &&
      ((!variant && !cartItem.variant) || cartItem.variant?.toString() === variant)
  );

  if (!item) {
    throw new Error("Item not found in cart");
  }

  if (quantity <= 0) {
    const itemIndex = cart.items.findIndex(
      (cartItem) =>
        cartItem.product.toString() === product &&
        ((!variant && !cartItem.variant) || cartItem.variant?.toString() === variant)
    );
    cart.items.splice(itemIndex, 1);
  } else {
    await validateCartQuantity(product, quantity, variant);
    item.quantity = quantity;
  }

  await cart.save();
  return cart;
};

const mergeSessionCartIntoCustomer = async (sessionId: string | undefined, customerId: string) => {
  if (!sessionId || !Types.ObjectId.isValid(customerId)) return;

  const customerObjectId = new Types.ObjectId(customerId);
  const guestCart = await CartModel.findOne({
    session_id: sessionId,
    customer_id: null,
  });

  if (!guestCart) return;

  const customerCart = await CartModel.findOne({ customer_id: customerObjectId });

  if (!customerCart) {
    guestCart.customer_id = customerObjectId;
    guestCart.session_id = null;
    await guestCart.save();
    return;
  }

  guestCart.items.forEach((guestItem) => {
    const existingCustomerItem = customerCart.items.find((customerItem) =>
      sameCartItem(customerItem, guestItem)
    );

    if (existingCustomerItem) {
      existingCustomerItem.quantity = Math.max(existingCustomerItem.quantity, guestItem.quantity);
    } else {
      customerCart.items.push({
        product: guestItem.product,
        variant: guestItem.variant || null,
        quantity: guestItem.quantity,
      });
    }
  });

  await customerCart.save();
  await CartModel.deleteOne({ _id: guestCart._id });
};

const removeProductFromCarts = async (productId: string | Types.ObjectId) => {
  if (!Types.ObjectId.isValid(productId)) return;

  const product = new Types.ObjectId(productId);
  await CartModel.updateMany(
    { "items.product": product },
    { $pull: { items: { product } } }
  );
  await CartModel.deleteMany({ customer_id: null, items: { $size: 0 } });
};

const removeVariantFromCarts = async (variantId: string | Types.ObjectId) => {
  if (!Types.ObjectId.isValid(variantId)) return;

  const variant = new Types.ObjectId(variantId);
  await CartModel.updateMany(
    { "items.variant": variant },
    { $pull: { items: { variant } } }
  );
  await CartModel.deleteMany({ customer_id: null, items: { $size: 0 } });
};

export const cartServices = {
  getCartBySessionId,
  getCartById,
  getAllCart,
  addToCart,
  getCartWithPopulatedData,
  transformCartItems,
  removeFromCart,
  updateCartItemQuantity,
  mergeSessionCartIntoCustomer,
  removeProductFromCarts,
  removeVariantFromCarts,
};
