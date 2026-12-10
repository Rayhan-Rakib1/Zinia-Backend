import jwt, { JwtPayload } from "jsonwebtoken";
import mongoose, { ClientSession, Types } from "mongoose";
import AppError from "../../errors/AppError";
import config from "../../config";
import { AddressModel } from "../address/address.model";
import { CartModel } from "../cart/cart.model";
import { CustomerModel } from "../customer/customer.model";
import { couponServices } from "../coupon/coupon.service";
import { OrderItemModel } from "../orderitem/orderitem.model";
import { ProductModel } from "../product/product.model";
import { ProductVariantModel } from "../productvariant/productvariant.model";
import { IOrder, OrderSource, OrderStatus, PaymentStatus } from "./order.interface";
import { OrderModel } from "./order.model";

type CheckoutSource = "CART" | "BUY_NOW" | "DIRECT";

type BuyNowInput = {
  product: string;
  variant?: string;
  quantity: number;
};

type DirectOrderItemInput = {
  product: string;
  variant?: string;
  quantity: number;
  unit_price?: number;
  compare_at_price?: number;
};

type CheckoutInput = {
  source?: CheckoutSource;
  customer: {
    name: string;
    phone: string;
    email?: string;
  };
  items?: DirectOrderItemInput[];
  buy_now?: BuyNowInput;
  coupon_code?: string;
  notes?: string;
  shipping: {
    label?: string;
    district: string;
    city?: string;
    area?: string;
    address_line: string;
    customer_notes?: string;
  };
  payment_method: "COD";
};

type CheckoutPreviewInput = {
  source?: CheckoutSource;
  buy_now?: BuyNowInput;
  coupon_code?: string;
};

type CreateOrderArgs = {
  data: CheckoutInput;
  sessionId?: string;
  accessToken?: string;
  changedBy?: string;
  initialStatusNote?: string;
  skipAddressSave?: boolean;
  shippingCostOverride?: number;
  orderSource?: OrderSource;
  landingPageId?: string;
};

type PreviewOrderArgs = {
  data: CheckoutPreviewInput;
  sessionId?: string;
  accessToken?: string;
};

type CheckoutLine = {
  product: any;
  variant?: any | null;
  quantity: number;
  unit_price_override?: number;
  compare_at_price_override?: number;
};

const DELIVERY_COST = 130;
const ORDER_CODE_CHARSET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const ORDER_CODE_LENGTH = 4;
const MAX_ORDER_NUMBER_GENERATION_ATTEMPTS = 10;

const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "RETURNED"],
  DELIVERED: ["COMPLETED", "RETURNED"],
  COMPLETED: [],
  CANCELLED: ["REFUNDED"],
  RETURNED: ["REFUNDED"],
  REFUNDED: [],
};

const PAYMENT_STATUS_TRANSITIONS: Record<PaymentStatus, PaymentStatus[]> = {
  UNPAID: ["PAID", "FAILED"],
  PAID: ["REFUND_PENDING"],
  REFUND_PENDING: ["REFUNDED"],
  FAILED: ["UNPAID"],
  REFUNDED: [],
};

type StatusUpdateArgs = {
  id: string;
  status: OrderStatus;
  changedBy?: string;
  note?: string;
};

type PaymentStatusUpdateArgs = {
  id: string;
  paymentStatus: PaymentStatus;
  changedBy?: string;
  note?: string;
};

const normalizePaymentStatus = (status: unknown): PaymentStatus => {
  if (status === "PENDING" || status === "PROCESSING") return "UNPAID";
  return status as PaymentStatus;
};

const getChangedByObjectId = (changedBy?: string) => {
  if (changedBy && Types.ObjectId.isValid(changedBy)) {
    return new Types.ObjectId(changedBy);
  }

  return null;
};

const getAllowedOrderStatuses = (status: OrderStatus, paymentStatus: PaymentStatus) => {
  const allowedStatuses = ORDER_STATUS_TRANSITIONS[status] || [];

  if ((status === "CANCELLED" || status === "RETURNED") && !["PAID", "REFUND_PENDING"].includes(paymentStatus)) {
    return [];
  }

  return allowedStatuses;
};

const assertPaymentStatusFitsOrder = (orderStatus: OrderStatus, paymentStatus: PaymentStatus) => {
  if (orderStatus === "COMPLETED" && paymentStatus !== "PAID") {
    throw new AppError(400, "Completed orders must keep payment status as PAID");
  }

  if (orderStatus === "REFUNDED" && paymentStatus !== "REFUNDED") {
    throw new AppError(400, "Refunded orders must keep payment status as REFUNDED");
  }
};

const addStatusHistory = (
  order: IOrder,
  previousStatus: OrderStatus | null,
  newStatus: OrderStatus,
  changedBy?: string,
  note?: string
) => {
  order.status_history = order.status_history || [];
  order.status_history.push({
    previous_status: previousStatus,
    new_status: newStatus,
    changed_by: getChangedByObjectId(changedBy),
    changed_at: new Date(),
    note: note?.trim() || null,
  });
};

const addPaymentStatusHistory = (
  order: IOrder,
  previousStatus: PaymentStatus | null,
  newStatus: PaymentStatus,
  changedBy?: string,
  note?: string
) => {
  order.payment_status_history = order.payment_status_history || [];
  order.payment_status_history.push({
    previous_status: previousStatus,
    new_status: newStatus,
    changed_by: getChangedByObjectId(changedBy),
    changed_at: new Date(),
    note: note?.trim() || null,
  });
};

const setStatusTimestamp = (order: IOrder, status: OrderStatus) => {
  const now = new Date();

  if (status === "CONFIRMED" && !order.confirmed_at) order.confirmed_at = now;
  if (status === "PROCESSING" && !order.processing_at) order.processing_at = now;
  if (status === "SHIPPED" && !order.shipped_at) order.shipped_at = now;
  if (status === "DELIVERED" && !order.delivered_at) order.delivered_at = now;
  if (status === "COMPLETED" && !order.completed_at) order.completed_at = now;
  if (status === "CANCELLED" && !order.cancelled_at) order.cancelled_at = now;
  if (status === "RETURNED" && !order.returned_at) order.returned_at = now;
  if (status === "REFUNDED" && !order.refunded_at) order.refunded_at = now;
};

const normalizeEmail = (email?: string) => {
  const value = email?.trim().toLowerCase();
  return value || undefined;
};

const normalizePhone = (phone?: string) => {
  const digits = phone?.replace(/\D/g, "");
  if (!digits) return undefined;

  let local = digits;
  if (local.startsWith("880")) local = `0${local.slice(3)}`;
  else if (local.startsWith("88") && local.length === 13) local = local.slice(2);
  else if (local.startsWith("1") && local.length === 10) local = `0${local}`;

  if (!local.startsWith("0")) local = `0${local}`;
  return `+88${local}`;
};

const getPhoneLookupValues = (phone?: string) => {
  const canonical = normalizePhone(phone);
  if (!canonical) return [];

  const local = `0${canonical.slice(4)}`;
  const withoutZero = local.slice(1);
  return [...new Set([canonical, local, withoutZero, canonical.replace("+", "")])];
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

const getAddressOwnerFilter = (customerId?: string, sessionId?: string) => {
  if (customerId && Types.ObjectId.isValid(customerId)) {
    return { customer: new Types.ObjectId(customerId) };
  }

  if (sessionId) {
    return { session_id: sessionId, customer: null };
  }

  throw new AppError(400, "session_id is required");
};

const getCartIdentityFilter = (sessionId?: string, accessToken?: string) => {
  const customerId = getCustomerIdFromToken(accessToken);

  if (customerId && Types.ObjectId.isValid(customerId)) {
    return { customer_id: new Types.ObjectId(customerId) };
  }

  if (sessionId) {
    return { session_id: sessionId, customer_id: null };
  }

  throw new AppError(400, "Cart is empty");
};

const getOrderDatePart = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    year: "2-digit",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value || "00";
  const month = parts.find((part) => part.type === "month")?.value || "00";
  const day = parts.find((part) => part.type === "day")?.value || "00";
  return `${year}${month}${day}`;
};

const generateOrderShortCode = () =>
  Array.from({ length: ORDER_CODE_LENGTH }, () => {
    const index = Math.floor(Math.random() * ORDER_CODE_CHARSET.length);
    return ORDER_CODE_CHARSET[index];
  }).join("");

const normalizeOrderSearchInput = (value?: string) =>
  value?.trim().toUpperCase().replace(/[\s-]+/g, "") || "";

const generateOrderIdentity = () => {
  const datePart = getOrderDatePart();
  const shortCode = generateOrderShortCode();
  const order_number = `ZN-${datePart}-${shortCode}`;
  return {
    order_number,
    order_search_key: normalizeOrderSearchInput(order_number),
    order_short_code: shortCode,
  };
};

const buildOrderSearchFilter = (searchTerm: string) => {
  const rawSearch = searchTerm.trim().toUpperCase();
  const normalizedSearch = normalizeOrderSearchInput(searchTerm);
  if (!normalizedSearch) return null;

  const filters: Record<string, any>[] = [
    { order_search_key: normalizedSearch },
    { order_number: { $regex: rawSearch, $options: "i" } },
    { order_number: { $regex: normalizedSearch, $options: "i" } },
  ];

  if (normalizedSearch.length === ORDER_CODE_LENGTH) {
    filters.push({ order_short_code: normalizedSearch });
  }

  if (normalizedSearch.length >= 10) {
    const maybeShortCode = normalizedSearch.slice(-ORDER_CODE_LENGTH);
    filters.push({ order_short_code: maybeShortCode });
    filters.push({ order_search_key: { $regex: normalizedSearch, $options: "i" } });
  }

  return {
    rawSearch,
    normalizedSearch,
    filters,
  };
};

const getPhoneSearchValues = (phone?: string) => {
  const canonical = normalizePhone(phone);
  if (!canonical) return [];

  const compact = canonical.replace(/\D/g, "");
  const local = `0${canonical.slice(4)}`;
  return [...new Set([canonical, compact, local, local.replace(/^0/, "")])];
};

const getSource = (source?: CheckoutSource) => source || "CART";

const getNumberOverride = (value?: number) => {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  return Math.max(0, Math.round(value));
};

const getUnitPrice = (line: CheckoutLine) =>
  getNumberOverride(line.unit_price_override) ?? Math.round(line.variant?.price ?? line.product.price ?? 0);

const getCompareAtPrice = (line: CheckoutLine) =>
  getNumberOverride(line.compare_at_price_override) ??
  Math.round(line.variant?.compare_at_price ?? line.product.compare_at_price ?? 0);

const getLinePricing = (line: CheckoutLine) => {
  const unitPrice = getUnitPrice(line);
  const compareAtPrice = getCompareAtPrice(line);
  const originalUnitPrice = compareAtPrice > unitPrice ? compareAtPrice : unitPrice;
  const subtotal = originalUnitPrice * line.quantity;
  const discount = (originalUnitPrice - unitPrice) * line.quantity;
  const total = unitPrice * line.quantity;

  return {
    unitPrice,
    compareAtPrice,
    subtotal,
    discount,
    total,
  };
};

const getVariantName = (variant?: any | null) =>
  variant?.variant?.map((option: any) => `${option.name}: ${option.value}`).join(" / ") || null;

const orderItemPopulateOptions = [
  {
    path: "product_id",
    select: "_id name slug images type status price compare_at_price stock_quantity",
  },
  {
    path: "variant_id",
    select: "_id product sku variant price compare_at_price stock_quantity is_active",
  },
];

const normalizeOrderItemSnapshot = (item: any) => {
  if (!item) return null;

  const product = item.product_id || item.product;
  const variant = item.variant_id || item.variant;
  const unitPrice = Number(item.unit_price ?? variant?.price ?? product?.price ?? 0);
  const quantity = Number(item.quantity ?? 0);
  const compareAtPrice = Number(item.compare_at_price ?? variant?.compare_at_price ?? product?.compare_at_price ?? 0);
  const discount = Number(item.discount ?? (compareAtPrice > unitPrice ? (compareAtPrice - unitPrice) * quantity : 0));
  const subtotal = Number(item.subtotal ?? unitPrice * quantity + discount);
  const total = Number(item.total ?? subtotal - discount);

  return {
    _id: item._id?.toString?.() || item._id,
    order_id: item.order_id?.toString?.() || item.order_id,
    product_id: product || null,
    variant_id: variant || null,
    product_name: item.product_name || product?.name || "",
    variant_name: item.variant_name || getVariantName(variant),
    product_image: item.product_image || product?.images?.[0] || null,
    attributes: item.attributes ?? variant?.variant ?? null,
    unit_price: unitPrice,
    compare_at_price: compareAtPrice,
    quantity,
    subtotal,
    discount,
    total,
    created_at: item.created_at,
  };
};

const resolveOrderItems = async (order: any) => {
  const populatedItems = Array.isArray(order?.order_items) ? order.order_items : [];

  if (populatedItems.length > 0) {
    return populatedItems.map(normalizeOrderItemSnapshot).filter(Boolean);
  }

  const legacyItemIds: string[] = Array.isArray(order?.products)
    ? order.products
      .map((productId: any) => productId?.toString?.() || productId)
      .filter((productId: string) => Types.ObjectId.isValid(productId))
    : [];

  if (legacyItemIds.length === 0) {
    return [];
  }

  const legacyItems = await OrderItemModel.find({ _id: { $in: legacyItemIds } })
    .populate(orderItemPopulateOptions)
    .lean();

  const legacyItemMap = new Map(
    legacyItems.map((item: any) => [item._id?.toString?.() || String(item._id), normalizeOrderItemSnapshot(item)])
  );

  return legacyItemIds.map((itemId: string) => legacyItemMap.get(itemId)).filter(Boolean);
};

const withOptionalSession = <T extends { session: (session: ClientSession) => T }>(
  query: T,
  session?: ClientSession
) => {
  if (session) return query.session(session);
  return query;
};

const getOrCreateCheckoutCustomer = async (
  data: CheckoutInput["customer"],
  accessToken: string | undefined,
  session: ClientSession
) => {
  const tokenCustomerId = getCustomerIdFromToken(accessToken);
  const email = normalizeEmail(data.email);
  const phone = normalizePhone(data.phone) || data.phone.trim();
  const phoneLookupValues = getPhoneLookupValues(data.phone);
  const assertCustomerCanOrder = (customer: any) => {
    if (customer.status === "BLOCKED") {
      throw new AppError(403, "Your account has been blocked. Please contact support.");
    }
  };

  if (tokenCustomerId && Types.ObjectId.isValid(tokenCustomerId)) {
    const customer = await CustomerModel.findById(tokenCustomerId).session(session);
    if (customer) {
      assertCustomerCanOrder(customer);
      customer.name = customer.name || data.name.trim();
      customer.phone = customer.phone || phone;
      customer.email = customer.email || email;
      await customer.save({ session });
      return customer;
    }
  }

  const identityQueries: Record<string, string>[] = [];
  if (email) identityQueries.push({ email });
  phoneLookupValues.forEach((lookupPhone) => identityQueries.push({ phone: lookupPhone }));

  const existingCustomer = identityQueries.length
    ? await CustomerModel.findOne({ $or: identityQueries }).session(session)
    : null;

  if (existingCustomer) {
    assertCustomerCanOrder(existingCustomer);
    existingCustomer.name = existingCustomer.name || data.name.trim();
    existingCustomer.email = existingCustomer.email || email;
    existingCustomer.phone = existingCustomer.phone || phone;
    await existingCustomer.save({ session });
    return existingCustomer;
  }

  return await CustomerModel.create(
    [
      {
        email,
        phone,
        name: data.name.trim(),
        auth_provider: "EMAIL_PASSWORD",
        status: "ACTIVE",
      },
    ],
    { session }
  ).then(([customer]) => customer);
};

const assertValidQuantity = (quantity: number) => {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new AppError(400, "Quantity must be at least 1");
  }
};

const assertLineCanBeOrdered = (line: CheckoutLine) => {
  const { product, quantity, variant } = line;

  if (!product || product.status !== "ACTIVE") {
    throw new AppError(400, "Product is unavailable");
  }

  assertValidQuantity(quantity);

  if (product.type === "VARIABLE") {
    if (!variant || !variant.is_active) {
      throw new AppError(400, `${product.name} is no longer available`);
    }

    if (variant.product?.toString?.() !== product._id.toString()) {
      throw new AppError(400, "Selected variant is invalid");
    }

    if (variant.stock_quantity < quantity) {
      throw new AppError(400, `Insufficient stock for ${product.name}`);
    }
  } else if (product.stock_quantity < quantity) {
    throw new AppError(400, `Insufficient stock for ${product.name}`);
  }

  if (getUnitPrice(line) <= 0) {
    throw new AppError(400, `${product.name} cannot be ordered right now`);
  }
};

const getCartCheckoutLines = async (
  sessionId?: string,
  accessToken?: string,
  session?: ClientSession
) => {
  const identityFilter = getCartIdentityFilter(sessionId, accessToken);

  const cart: any = await withOptionalSession(
    CartModel.findOne(identityFilter)
      .populate({
        path: "items.product",
        select: "_id name slug images type status price compare_at_price stock_quantity category",
      })
      .populate({
        path: "items.variant",
        select: "_id product sku variant price compare_at_price stock_quantity is_active",
      }),
    session
  );

  if (!cart || !cart.items.length) {
    throw new AppError(400, "Cart is empty");
  }

  const lines = cart.items.map((item: any) => ({
    product: item.product,
    variant: item.variant,
    quantity: Number(item.quantity),
  }));

  lines.forEach(assertLineCanBeOrdered);
  return { cart, lines };
};

const getBuyNowCheckoutLines = async (buyNow?: BuyNowInput, session?: ClientSession) => {
  if (!buyNow) {
    throw new AppError(400, "Buy now item is required");
  }

  if (!Types.ObjectId.isValid(buyNow.product)) {
    throw new AppError(400, "Invalid product");
  }

  if (buyNow.variant && !Types.ObjectId.isValid(buyNow.variant)) {
    throw new AppError(400, "Invalid variant");
  }

  assertValidQuantity(buyNow.quantity);

  const product: any = await withOptionalSession(
    ProductModel.findById(buyNow.product).select(
      "_id name slug images type status price compare_at_price stock_quantity category"
    ),
    session
  );

  if (!product) {
    throw new AppError(404, "Product not found");
  }

  let variant: any = null;
  if (product.type === "VARIABLE") {
    if (!buyNow.variant) {
      throw new AppError(400, "Please select a variant");
    }

    variant = await withOptionalSession(
      ProductVariantModel.findOne({
        _id: buyNow.variant,
        product: product._id,
      }).select("_id product sku variant price compare_at_price stock_quantity is_active"),
      session
    );

    if (!variant) {
      throw new AppError(400, "Selected variant is invalid");
    }
  } else if (buyNow.variant) {
    throw new AppError(400, "Selected variant is invalid");
  }

  const line = {
    product,
    variant,
    quantity: buyNow.quantity,
  };

  assertLineCanBeOrdered(line);
  return { cart: null, lines: [line] };
};

const getDirectCheckoutLines = async (items?: DirectOrderItemInput[], session?: ClientSession) => {
  if (!items?.length) {
    throw new AppError(400, "At least one product is required");
  }

  const lines: CheckoutLine[] = [];

  for (const item of items) {
    if (!Types.ObjectId.isValid(item.product)) {
      throw new AppError(400, "Invalid product");
    }

    if (item.variant && !Types.ObjectId.isValid(item.variant)) {
      throw new AppError(400, "Invalid variant");
    }

    assertValidQuantity(item.quantity);

    const product: any = await withOptionalSession(
      ProductModel.findById(item.product).select(
        "_id name slug images type status price compare_at_price stock_quantity category"
      ),
      session
    );

    if (!product) {
      throw new AppError(404, "Product not found");
    }

    let variant: any = null;
    if (product.type === "VARIABLE") {
      if (!item.variant) {
        throw new AppError(400, `Please select a variant for ${product.name}`);
      }

      variant = await withOptionalSession(
        ProductVariantModel.findOne({
          _id: item.variant,
          product: product._id,
        }).select("_id product sku variant price compare_at_price stock_quantity is_active"),
        session
      );

      if (!variant) {
        throw new AppError(400, "Selected variant is invalid");
      }
    } else if (item.variant) {
      throw new AppError(400, "Selected variant is invalid");
    }

    const line = {
      product,
      variant,
      quantity: item.quantity,
      unit_price_override: item.unit_price,
      compare_at_price_override: item.compare_at_price,
    };

    assertLineCanBeOrdered(line);
    lines.push(line);
  }

  return { cart: null, lines };
};

const getCheckoutLines = async (
  data: CheckoutPreviewInput | CheckoutInput,
  sessionId?: string,
  accessToken?: string,
  session?: ClientSession
) => {
  if (getSource(data.source) === "BUY_NOW") {
    return getBuyNowCheckoutLines(data.buy_now, session);
  }

  if (getSource(data.source) === "DIRECT") {
    return getDirectCheckoutLines((data as CheckoutInput).items, session);
  }

  return getCartCheckoutLines(sessionId, accessToken, session);
};

const createOrderItemSnapshots = (lines: CheckoutLine[]) => {
  let subtotal = 0;
  let discount = 0;

  const orderItems = lines.map((line) => {
    const pricing = getLinePricing(line);
    subtotal += pricing.subtotal;
    discount += pricing.discount;

    return {
      product_id: line.product._id,
      variant_id: line.variant?._id ?? null,
      product_name: line.product.name,
      variant_name: getVariantName(line.variant),
      product_image: line.product.images?.[0] ?? null,
      attributes: line.variant?.variant ?? null,
      unit_price: pricing.unitPrice,
      compare_at_price: pricing.compareAtPrice,
      quantity: line.quantity,
      subtotal: pricing.subtotal,
      discount: pricing.discount,
      total: pricing.total,
    };
  });

  return { orderItems, subtotal, discount };
};

const getCouponCheckoutItems = (lines: CheckoutLine[]) =>
  lines.map((line) => ({
    product_id: line.product._id,
    category_id: line.product.category ?? null,
    subtotal: getLinePricing(line).total,
  }));

const resolveCouponForCheckout = async (
  lines: CheckoutLine[],
  merchandiseTotal: number,
  shippingCost: number,
  couponCode?: string
) => {
  const normalizedCode = couponCode?.trim();
  if (!normalizedCode) return null;

  const result = await couponServices.validateAndApplyCoupon({
    code: normalizedCode,
    subtotal: merchandiseTotal,
    shipping_cost: shippingCost,
    items: getCouponCheckoutItems(lines),
  });

  if (!result.valid || !result.coupon) {
    throw new AppError(400, result.message || "Coupon is not valid");
  }

  return result;
};

const reserveStock = async (lines: CheckoutLine[], session: ClientSession) => {
  for (const line of lines) {
    const { product, quantity, variant } = line;

    if (product.type === "VARIABLE") {
      const reservedVariant = await ProductVariantModel.findOneAndUpdate(
        {
          _id: variant._id,
          product: product._id,
          is_active: true,
          stock_quantity: { $gte: quantity },
        },
        { $inc: { stock_quantity: -quantity } },
        { new: true, session }
      );

      if (!reservedVariant) {
        throw new AppError(400, `Insufficient stock for ${product.name}`);
      }
    } else {
      const reservedProduct = await ProductModel.findOneAndUpdate(
        {
          _id: product._id,
          status: "ACTIVE",
          stock_quantity: { $gte: quantity },
        },
        { $inc: { stock_quantity: -quantity } },
        { new: true, session }
      );

      if (!reservedProduct) {
        throw new AppError(400, `Insufficient stock for ${product.name}`);
      }
    }
  }
};

const buildPreview = async (lines: CheckoutLine[], couponCode?: string) => {
  const items = lines.map((line) => {
    const pricing = getLinePricing(line);

    return {
      _id: `${line.product._id.toString()}:${line.variant?._id?.toString?.() || "none"}`,
      product: {
        _id: line.product._id,
        name: line.product.name,
        slug: line.product.slug,
        images: line.product.images || [],
        type: line.product.type,
        status: line.product.status,
        stock_quantity: line.product.stock_quantity,
        price: line.product.price,
        compare_at_price: line.product.compare_at_price,
        category: line.product.category,
      },
      variant: line.variant
        ? {
          _id: line.variant._id,
          sku: line.variant.sku,
          price: line.variant.price,
          compare_at_price: line.variant.compare_at_price,
          stock_quantity: line.variant.stock_quantity,
          variant: line.variant.variant,
          is_active: line.variant.is_active,
        }
        : null,
      quantity: line.quantity,
      price: pricing.unitPrice,
      compare_at_price: pricing.compareAtPrice,
      subtotal: pricing.subtotal,
      discount: pricing.discount,
      total: pricing.total,
    };
  });

  const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const baseShippingCost = items.length ? DELIVERY_COST : 0;
  const itemDiscount = items.reduce((sum, item) => sum + item.discount, 0);
  const merchandiseTotal = subtotal - itemDiscount;
  const couponResult = await resolveCouponForCheckout(lines, merchandiseTotal, baseShippingCost, couponCode);
  const couponDiscount = couponResult?.discount_amount || 0;
  const shippingDiscount = couponResult?.shipping_discount_amount || 0;
  const shippingCost = Math.max(0, baseShippingCost - shippingDiscount);
  const discount = itemDiscount + couponDiscount;

  return {
    items,
    total_items: totalItems,
    subtotal,
    shipping_cost: shippingCost,
    base_shipping_cost: baseShippingCost,
    discount,
    item_discount: itemDiscount,
    coupon_discount: couponDiscount,
    shipping_discount: shippingDiscount,
    coupon: couponResult?.coupon
      ? {
        coupon_id: couponResult.coupon._id,
        coupon_code: couponResult.coupon.code,
        coupon_type: couponResult.coupon.type,
        discount_value: couponResult.coupon.discount_value,
        discount_applied: couponDiscount,
        shipping_discount_applied: shippingDiscount,
        max_discount_amount: couponResult.coupon.max_discount_amount || 0,
      }
      : null,
    total: subtotal + shippingCost - discount,
  };
};

/** Preview checkout lines for cart checkout or direct buy now checkout. */
const previewOrder = async ({ data, sessionId, accessToken }: PreviewOrderArgs) => {
  const { lines } = await getCheckoutLines(data, sessionId, accessToken);
  return buildPreview(lines, data.coupon_code);
};

type CouponCheckoutResult = Awaited<ReturnType<typeof resolveCouponForCheckout>>;
type CheckoutCustomerDocument = { _id: Types.ObjectId | string };
type CheckoutOrderDocument = Pick<IOrder, "_id">;
type CheckoutAddressOwnerFilter = ReturnType<typeof getAddressOwnerFilter>;
type NormalizedCheckoutAddress = {
  label: string;
  full_name: string;
  phone: string;
  district: string;
  city: string;
  area: string | null;
  address_line: string;
  is_default: boolean;
};
type MutableCheckoutAddress = {
  _id: Types.ObjectId | string;
  label: string;
  is_default: boolean;
  save: (options: { session: ClientSession }) => Promise<unknown>;
};
type OrderModelCreateMany = {
  create: (docs: unknown[], options: unknown) => Promise<IOrder[]>;
};
type DuplicateKeyError = {
  code?: number;
  keyPattern?: Record<string, unknown>;
  keyValue?: Record<string, unknown>;
};

const buildOrderCouponSnapshot = (
  couponResult: CouponCheckoutResult,
  couponDiscount: number,
  shippingDiscount: number,
  includeUsageState = false
) => {
  if (!couponResult?.coupon) return undefined;

  return {
    coupon_id: couponResult.coupon._id,
    coupon_code: couponResult.coupon.code,
    coupon_type: couponResult.coupon.type,
    discount_value: couponResult.coupon.discount_value,
    discount_applied: couponDiscount,
    shipping_discount_applied: shippingDiscount,
    max_discount_amount: couponResult.coupon.max_discount_amount || 0,
    ...(includeUsageState ? { usage_recorded: false } : {}),
  };
};

const createOrderDocumentWithRetry = async ({
  data,
  customer,
  subtotal,
  shippingCost,
  totalDiscount,
  total,
  couponResult,
  couponDiscount,
  shippingDiscount,
  session,
  changedBy,
  initialStatusNote,
  orderSource,
  landingPageId,
}: {
  data: CheckoutInput;
  customer: CheckoutCustomerDocument;
  subtotal: number;
  shippingCost: number;
  totalDiscount: number;
  total: number;
  couponResult: CouponCheckoutResult;
  couponDiscount: number;
  shippingDiscount: number;
  session: ClientSession;
  changedBy?: string;
  initialStatusNote?: string;
  orderSource?: OrderSource;
  landingPageId?: string;
}) => {
  for (let attempt = 0; attempt < MAX_ORDER_NUMBER_GENERATION_ATTEMPTS; attempt += 1) {
    const identity = generateOrderIdentity();
    const existingOrder = await OrderModel.exists({
      $or: [{ order_number: identity.order_number }, { order_search_key: identity.order_search_key }],
    }).session(session);

    if (existingOrder) continue;

    try {
      const [order] = await (OrderModel as unknown as OrderModelCreateMany).create(
        [
          {
            ...identity,
            source: orderSource || "CHECKOUT",
            landing_page: landingPageId && Types.ObjectId.isValid(landingPageId) ? new Types.ObjectId(landingPageId) : null,
            customer: customer._id,
            order_items: [],
            shipping_full_name: data.customer.name.trim(),
            shipping_phone: normalizePhone(data.customer.phone) || data.customer.phone.trim(),
            shipping_area: data.shipping.area?.trim() || data.shipping.city?.trim() || data.shipping.district.trim(),
            shipping_address_line: data.shipping.address_line.trim(),
            shipping_city: data.shipping.city?.trim() || data.shipping.district.trim(),
            shipping_district: data.shipping.district.trim(),
            subtotal,
            shipping_cost: shippingCost,
            discount: totalDiscount,
            total,
            coupon: buildOrderCouponSnapshot(couponResult, couponDiscount, shippingDiscount, true),
            status: "PENDING",
            payment_method: "COD",
            payment_status: "UNPAID",
            notes: data.notes?.trim() || null,
            customer_notes: data.shipping.customer_notes?.trim() || null,
            status_history: [
              {
                previous_status: null,
                new_status: "PENDING",
                changed_by: getChangedByObjectId(changedBy),
                changed_at: new Date(),
                note: initialStatusNote || "Order placed",
              },
            ],
            payment_status_history: [
              {
                previous_status: null,
                new_status: "UNPAID",
                changed_by: getChangedByObjectId(changedBy),
                changed_at: new Date(),
                note: "Initial payment status",
              },
            ],
          },
        ],
        { session, ordered: true }
      );
      return order;
    } catch (error: unknown) {
      if (!isDuplicateOrderNumberError(error) || attempt === MAX_ORDER_NUMBER_GENERATION_ATTEMPTS - 1) {
        throw error;
      }
    }
  }

  throw new AppError(500, "Failed to generate a unique order number");
};

const isDuplicateOrderNumberError = (error: unknown) => {
  const duplicateError = error as DuplicateKeyError;
  return (
    duplicateError?.code === 11000 &&
    Boolean(
      duplicateError.keyPattern?.order_number ||
      duplicateError.keyPattern?.order_search_key ||
      duplicateError.keyValue?.order_number ||
      duplicateError.keyValue?.order_search_key
    )
  );
};

const recordCouponUsageForOrder = async (couponResult: CouponCheckoutResult, order: CheckoutOrderDocument, session: ClientSession) => {
  if (!couponResult?.coupon?._id) return;

  const updatedCoupon = await couponServices.incrementCouponUsage(couponResult.coupon._id.toString(), session);
  if (!updatedCoupon) {
    throw new AppError(400, "Coupon usage limit has been reached");
  }

  await OrderModel.findByIdAndUpdate(
    order._id,
    { $set: { "coupon.usage_recorded": true } },
    { session }
  );
};

const saveCheckoutAddress = async (
  data: CheckoutInput,
  sessionId: string | undefined,
  accessToken: string | undefined,
  session: ClientSession
) => {
  const tokenCustomerId = getCustomerIdFromToken(accessToken);
  const addressOwnerFilter = getAddressOwnerFilter(tokenCustomerId, sessionId);
  const normalizedAddress = {
    label: data.shipping.label?.trim() || "Saved Address",
    full_name: data.customer.name.trim(),
    phone: normalizePhone(data.customer.phone) || data.customer.phone.trim(),
    district: data.shipping.district.trim(),
    city: data.shipping.city?.trim() || data.shipping.district.trim(),
    area: data.shipping.area?.trim() || null,
    address_line: data.shipping.address_line.trim(),
    is_default: true,
  };

  await AddressModel.updateMany(addressOwnerFilter, { $set: { is_default: false } }).session(session);
  const existingAddress = await AddressModel.findOne({
    ...addressOwnerFilter,
    full_name: normalizedAddress.full_name,
    phone: normalizedAddress.phone,
    district: normalizedAddress.district,
    city: normalizedAddress.city,
    area: normalizedAddress.area,
    address_line: normalizedAddress.address_line,
  }).session(session);

  const savedAddress = existingAddress
    ? await updateExistingCheckoutAddress(existingAddress as MutableCheckoutAddress, normalizedAddress, session)
    : await createCheckoutAddress(addressOwnerFilter, normalizedAddress, session);

  await AddressModel.updateMany(
    { ...addressOwnerFilter, _id: { $ne: savedAddress._id } },
    { $set: { is_default: false } }
  ).session(session);
};

const updateExistingCheckoutAddress = async (
  existingAddress: MutableCheckoutAddress,
  normalizedAddress: NormalizedCheckoutAddress,
  session: ClientSession
) => {
  existingAddress.label = normalizedAddress.label;
  existingAddress.is_default = true;
  await existingAddress.save({ session });
  return existingAddress;
};

const createCheckoutAddress = async (
  addressOwnerFilter: CheckoutAddressOwnerFilter,
  normalizedAddress: NormalizedCheckoutAddress,
  session: ClientSession
) => {
  const [createdAddress] = await AddressModel.create(
    [
      {
        ...addressOwnerFilter,
        ...normalizedAddress,
      },
    ],
    { session, ordered: true }
  );
  return createdAddress as MutableCheckoutAddress;
};

/** Create a new Order from either the current session cart or a direct buy now item. */
const createOrder = async ({
  data,
  sessionId,
  accessToken,
  changedBy,
  initialStatusNote,
  skipAddressSave,
  shippingCostOverride,
  orderSource,
  landingPageId,
}: CreateOrderArgs) => {
  const session = await mongoose.startSession();

  try {
    let createdOrder: IOrder | null = null;

    await session.withTransaction(async () => {
      const source = getSource(data.source);
      const { cart, lines } = await getCheckoutLines(data, sessionId, accessToken, session);

      if (!lines.length) {
        throw new AppError(400, "Cart is empty");
      }

      const customer = await getOrCreateCheckoutCustomer(data.customer, accessToken, session);
      await reserveStock(lines, session);

      const { orderItems, subtotal, discount } = createOrderItemSnapshots(lines);
      const baseShippingCost = getNumberOverride(shippingCostOverride) ?? DELIVERY_COST;
      const merchandiseTotal = subtotal - discount;
      const couponResult = await resolveCouponForCheckout(lines, merchandiseTotal, baseShippingCost, data.coupon_code);
      const couponDiscount = couponResult?.discount_amount || 0;
      const shippingDiscount = couponResult?.shipping_discount_amount || 0;
      const shippingCost = Math.max(0, baseShippingCost - shippingDiscount);
      const totalDiscount = discount + couponDiscount;
      const total = subtotal + shippingCost - totalDiscount;

      const order = await createOrderDocumentWithRetry({
        data,
        customer,
        subtotal,
        shippingCost,
        totalDiscount,
        total,
        couponResult,
        couponDiscount,
        shippingDiscount,
        session,
        changedBy,
        initialStatusNote,
        orderSource,
        landingPageId,
      });

      await recordCouponUsageForOrder(couponResult, order, session);

      const createdOrderItems = await OrderItemModel.insertMany(
        orderItems.map((item) => ({ ...item, order_id: order._id })),
        { session, ordered: true }
      );

      await OrderModel.findByIdAndUpdate(
        order._id,
        { $set: { order_items: createdOrderItems.map((item) => item._id) } },
        { session }
      );

      if (!skipAddressSave) {
        await saveCheckoutAddress(data, sessionId, accessToken, session);
      }

      if (source === "CART" && cart?._id) {
        await CartModel.deleteOne({ _id: cart._id }).session(session);
      }

      createdOrder = order;
    });

    const finalOrder = createdOrder as IOrder | null;
    if (!finalOrder) {
      throw new AppError(500, "Failed to create order");
    }

    return finalOrder;
  } finally {
    await session.endSession();
  }
};

const createAdminOrder = async (data: CheckoutInput, changedBy?: string) => {
  const createdOrder = await createOrder({
    data: {
      ...data,
      source: "DIRECT",
      payment_method: "COD",
    },
    changedBy,
    orderSource: "ADMIN",
    initialStatusNote: "Order created by admin from phone request",
    skipAddressSave: true,
  });

  return getOrderById(createdOrder._id.toString());
};

/** Get a Order by ID */
const getOrderById = async (id: string) => {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid order");
  }

  const order = await OrderModel.findById(id)
    .populate({
      path: "customer",
      select: "_id name email phone profile_picture status created_at updated_at",
    })
    .populate({
      path: "order_items",
      populate: orderItemPopulateOptions,
    })
    .lean({ virtuals: true });

  if (!order) {
    throw new AppError(404, "Order not found");
  }

  const orderItems = await resolveOrderItems(order);

  return {
    ...order,
    order_items: orderItems,
    item_count: orderItems.length,
  };
};

const updateOrderStatus = async ({ id, status, changedBy, note }: StatusUpdateArgs) => {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid order");
  }

  const order = await OrderModel.findById(id);
  if (!order) {
    throw new AppError(404, "Order not found");
  }

  if (order.status === status) {
    return getOrderById(id);
  }

  const currentPaymentStatus = normalizePaymentStatus(order.payment_status);
  order.payment_status = currentPaymentStatus;

  const allowedStatuses = getAllowedOrderStatuses(order.status, currentPaymentStatus);
  if (!allowedStatuses.includes(status)) {
    if ((order.status === "CANCELLED" || order.status === "RETURNED") && status === "REFUNDED") {
      throw new AppError(400, "Order can be refunded only when payment status is PAID or REFUND_PENDING");
    }

    throw new AppError(400, `Order status cannot change from ${order.status} to ${status}`);
  }

  const previousStatus = order.status;
  const previousPaymentStatus = currentPaymentStatus;

  if (status === "COMPLETED" && currentPaymentStatus === "REFUNDED") {
    throw new AppError(400, "Order cannot be completed after payment has been refunded");
  }

  order.status = status;
  setStatusTimestamp(order, status);
  addStatusHistory(order, previousStatus, status, changedBy, note);

  if (status === "COMPLETED" && currentPaymentStatus !== "PAID") {
    order.payment_status = "PAID";
    order.paid_at = order.paid_at || new Date();
    addPaymentStatusHistory(order, previousPaymentStatus, "PAID", changedBy, "Order completed; payment marked paid automatically");
  }

  if (status === "COMPLETED" && order.coupon?.coupon_id && !order.coupon.usage_recorded) {
    const updatedCoupon = await couponServices.incrementCouponUsage(order.coupon.coupon_id.toString());
    if (!updatedCoupon) {
      throw new AppError(400, "Coupon usage limit has been reached");
    }
    order.coupon.usage_recorded = true;
  }

  if (status === "REFUNDED") {
    order.payment_status = "REFUNDED";
    addPaymentStatusHistory(order, previousPaymentStatus, "REFUNDED", changedBy, "Order refunded; payment marked refunded automatically");
  }

  await order.save();
  return getOrderById(id);
};

const updatePaymentStatus = async ({ id, paymentStatus, changedBy, note }: PaymentStatusUpdateArgs) => {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid order");
  }

  const order = await OrderModel.findById(id);
  if (!order) {
    throw new AppError(404, "Order not found");
  }

  const currentPaymentStatus = normalizePaymentStatus(order.payment_status);
  order.payment_status = currentPaymentStatus;

  if (currentPaymentStatus === paymentStatus) {
    return getOrderById(id);
  }

  assertPaymentStatusFitsOrder(order.status, paymentStatus);

  if (order.status === "REFUNDED" && paymentStatus === "REFUNDED") {
    order.payment_status = "REFUNDED";
    addPaymentStatusHistory(order, currentPaymentStatus, paymentStatus, changedBy, note);
    await order.save();
    return getOrderById(id);
  }

  const allowedPaymentStatuses = PAYMENT_STATUS_TRANSITIONS[currentPaymentStatus] || [];
  if (!allowedPaymentStatuses.includes(paymentStatus)) {
    throw new AppError(400, `Payment status cannot change from ${currentPaymentStatus} to ${paymentStatus}`);
  }

  order.payment_status = paymentStatus;

  if (paymentStatus === "PAID" && !order.paid_at) {
    order.paid_at = new Date();
  }

  if (paymentStatus === "REFUNDED" && !order.refunded_at) {
    order.refunded_at = new Date();
  }

  addPaymentStatusHistory(order, currentPaymentStatus, paymentStatus, changedBy, note);

  await order.save();
  return getOrderById(id);
};

/** Get all Orders */
const getAllOrder = async (query: any) => {
  const {
    page = "1",
    limit = "10",
    status,
    searchTerm,
    ...restQuery
  } = query;

  const pageNumber = Math.max(Number(page) || 1, 1);
  const limitNumber = Math.max(Number(limit) || 10, 1);
  const filter: Record<string, any> = { ...restQuery };

  if (typeof status === "string" && status && status !== "ALL") {
    filter.status = status;
  }

  const searchDetails = typeof searchTerm === "string" ? buildOrderSearchFilter(searchTerm) : null;
  if (searchDetails) {
    const customerMatches = await CustomerModel.find({
      $or: [
        { name: { $regex: searchDetails.normalizedSearch, $options: "i" } },
        { email: { $regex: searchDetails.normalizedSearch, $options: "i" } },
        { phone: { $regex: searchDetails.normalizedSearch, $options: "i" } },
      ],
    })
      .select("_id")
      .lean();

    const customerIds = customerMatches.map((customer) => customer._id);
    filter.$or = [
      ...searchDetails.filters,
      { shipping_full_name: { $regex: searchDetails.normalizedSearch, $options: "i" } },
      { shipping_phone: { $regex: searchDetails.normalizedSearch, $options: "i" } },
      { shipping_district: { $regex: searchDetails.normalizedSearch, $options: "i" } },
      ...(customerIds.length > 0 ? [{ customer: { $in: customerIds } }] : []),
    ];
  }

  const total = await OrderModel.countDocuments(filter);
  const totalPage = Math.max(Math.ceil(total / limitNumber), 1);
  const skip = (pageNumber - 1) * limitNumber;

  const orders = await OrderModel.find(filter)
    .populate({
      path: "customer",
      select: "_id name email phone profile_picture status created_at updated_at",
    })
    .populate({
      path: "order_items",
      populate: orderItemPopulateOptions,
    })
    .sort({ created_at: -1 })
    .skip(skip)
    .limit(limitNumber)
    .lean({ virtuals: true });

  const normalizedOrders = await Promise.all(
    orders.map(async (order: any) => {
      const orderItems = await resolveOrderItems(order);

      return {
        ...order,
        order_items: orderItems,
        item_count: orderItems.length,
      };
    })
  );

  return {
    data: normalizedOrders,
    meta: {
      page: pageNumber,
      limit: limitNumber,
      total,
      totalPage,
    },
  };
};

/** Get all orders for a customer with order item snapshots */
const getCustomerOrders = async (customerId: string) => {
  if (!Types.ObjectId.isValid(customerId)) {
    throw new AppError(400, "Invalid customer");
  }

  const orders = await OrderModel.find({ customer: customerId })
    .populate({
      path: "order_items",
      populate: orderItemPopulateOptions,
    })
    .sort({ created_at: -1 })
    .lean();

  return Promise.all(
    orders.map(async (order: any) => {
      const orderItems = await resolveOrderItems(order);

      return {
        ...order,
        order_items: orderItems,
        item_count: orderItems.length,
      };
    })
  );
};

/** Get a single order for a customer with ownership check */
const getCustomerSingleOrder = async (orderId: string, customerId: string) => {
  if (!Types.ObjectId.isValid(orderId)) {
    throw new AppError(400, "Invalid order");
  }

  if (!Types.ObjectId.isValid(customerId)) {
    throw new AppError(400, "Invalid customer");
  }

  const order = await OrderModel.findOne({ _id: orderId, customer: customerId })
    .populate({
      path: "customer",
      select: "_id name email phone profile_picture status created_at updated_at",
    })
    .populate({
      path: "order_items",
      populate: orderItemPopulateOptions,
    })
    .lean({ virtuals: true });

  if (!order) {
    throw new AppError(404, "Order not found");
  }

  const orderItems = await resolveOrderItems(order);

  return {
    ...order,
    order_items: orderItems,
    item_count: orderItems.length,
  };
};

const getGuestOrderBySearch = async (orderReference: string, phone: string) => {
  const normalizedReference = normalizeOrderSearchInput(orderReference);
  const rawReference = orderReference.trim().toUpperCase();
  const phoneValues = getPhoneSearchValues(phone);

  if (!normalizedReference) {
    throw new AppError(400, "Order number or short code is required");
  }

  if (!phoneValues.length) {
    throw new AppError(400, "Phone number is required");
  }

  const searchConditions: Record<string, any>[] = [
    { order_search_key: normalizedReference },
    { order_number: { $regex: rawReference, $options: "i" } },
    { order_number: { $regex: normalizedReference, $options: "i" } },
  ];

  if (normalizedReference.length === ORDER_CODE_LENGTH) {
    searchConditions.push({ order_short_code: normalizedReference });
  }

  if (normalizedReference.length >= 10) {
    searchConditions.push({ order_short_code: normalizedReference.slice(-ORDER_CODE_LENGTH) });
  }

  const order = await OrderModel.findOne({
    $and: [
      {
        $or: [{ shipping_phone: { $in: phoneValues } }],
      },
      { $or: searchConditions },
    ],
  })
    .populate({
      path: "customer",
      select: "_id name email phone profile_picture status created_at updated_at",
    })
    .populate({
      path: "order_items",
      populate: orderItemPopulateOptions,
    })
    .lean({ virtuals: true });

  if (!order) {
    throw new AppError(404, "Order not found");
  }

  const orderItems = await resolveOrderItems(order);

  return {
    ...order,
    order_items: orderItems,
    item_count: orderItems.length,
  };
};

export const orderServices = {
  createOrder,
  createAdminOrder,
  previewOrder,
  getOrderById,
  getGuestOrderBySearch,
  updateOrderStatus,
  updatePaymentStatus,
  getAllOrder,
  getCustomerOrders,
  getCustomerSingleOrder,
};
