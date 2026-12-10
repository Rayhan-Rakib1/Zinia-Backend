import { cartServices } from "./cart.service";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { generateSessionId, getRequestSessionId } from "../../utils/sessionId";

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 15 * 24 * 60 * 60 * 1000,
};

const emptyCart = (session_id: string | null = null) => ({
  items: [],
  session_id,
  total_items: 0,
  subtotal: 0,
  discount: 0,
  total_discount: 0,
  total_price: 0,
});

const ensureSessionId = (req: any, res: any) => {
  const existingSessionId = getRequestSessionId(req.cookies);
  if (existingSessionId) return existingSessionId;

  const sessionId = generateSessionId();
  res.cookie("session_id", sessionId, cookieOptions);
  return sessionId;
};

/** Add item to cart with cookie handling */
const addToCart = catchAsync(async (req, res) => {
  const sessionId = ensureSessionId(req, res);
  const result = await cartServices.addToCart(sessionId, req.body, req.cookies.access_token);

  const populatedCart = await cartServices.getCartWithPopulatedData(result.session_id, req.cookies.access_token);
  if (!populatedCart) {
    return sendResponse(res, {
      message: "Cart not found",
      data: null,
      success: false,
    });
  }

  const { items, total_items, subtotal, discount, total_discount, total_price } = cartServices.transformCartItems(populatedCart);

  res.cookie("session_id", result.session_id, cookieOptions);
  sendResponse(res, {
    message: result.isNew ? "Cart created and item added" : "Item added to existing cart",
    data: {
      _id: populatedCart._id,
      session_id: result.session_id,
      items,
      total_items,
      subtotal,
      discount,
      total_discount,
      total_price,
    },
  });
});

/** Get cart items with populated products and variants */
const getCartItems = catchAsync(async (req, res) => {
  const sessionId = getRequestSessionId(req.cookies);

  if (!sessionId && !req.cookies.access_token) {
    return sendResponse(res, {
      message: "No cart found",
      data: emptyCart(),
    });
  }

  const result = await cartServices.getCartWithPopulatedData(sessionId, req.cookies.access_token);

  if (!result) {
    return sendResponse(res, {
      message: "Cart not found",
      data: emptyCart(),
    });
  }

  const { items, total_items, subtotal, discount, total_discount, total_price } = cartServices.transformCartItems(result);

  sendResponse(res, {
    message: "Cart retrieved successfully",
    data: {
      _id: result._id,
      session_id: sessionId,
      items,
      total_items,
      subtotal,
      discount,
      total_discount,
      total_price,
    },
  });
});

/** Get a single Cart by ID */
const getSingleCart = catchAsync(async (req, res) => {
  const result = await cartServices.getCartById(req.params.id as string);
  sendResponse(res, { message: "Cart retrieved successfully", data: result });
});

/** Get all Carts */
const getAllCart = catchAsync(async (req, res) => {
  const result = await cartServices.getAllCart(req.query);
  sendResponse(res, { message: "Carts retrieved successfully", data: result });
});

/** Remove item from cart */
const removeFromCart = catchAsync(async (req, res) => {
  const sessionId = getRequestSessionId(req.cookies);

  if (!sessionId && !req.cookies.access_token) {
    return sendResponse(res, {
      message: "session_id cookie is required",
      data: null,
      success: false,
    });
  }

  const { product, variant } = req.body;
  await cartServices.removeFromCart(sessionId, product, variant, req.cookies.access_token);

  const populatedCart = await cartServices.getCartWithPopulatedData(sessionId, req.cookies.access_token);

  if (!populatedCart) {
    return sendResponse(res, {
      message: "Item removed from cart successfully",
      data: emptyCart(sessionId),
    });
  }

  const { items, total_items, subtotal, discount, total_discount, total_price } = cartServices.transformCartItems(populatedCart);

  sendResponse(res, {
    message: "Item removed from cart successfully",
    data: {
      _id: populatedCart._id,
      session_id: sessionId,
      items,
      total_items,
      subtotal,
      discount,
      total_discount,
      total_price,
    },
  });
});

/** Update cart item quantity */
const updateItemQuantity = catchAsync(async (req, res) => {
  const sessionId = getRequestSessionId(req.cookies);

  if (!sessionId && !req.cookies.access_token) {
    return sendResponse(res, {
      message: "session_id cookie is required",
      data: null,
      success: false,
    });
  }

  const { product, quantity, variant } = req.body;
  await cartServices.updateCartItemQuantity(sessionId, product, quantity, variant, req.cookies.access_token);

  const populatedCart = await cartServices.getCartWithPopulatedData(sessionId, req.cookies.access_token);

  if (!populatedCart) {
    return sendResponse(res, {
      message: quantity > 0 ? "Item quantity updated" : "Item removed from cart",
      data: emptyCart(sessionId),
    });
  }

  const { items, total_items, subtotal, discount, total_discount, total_price } = cartServices.transformCartItems(populatedCart);

  sendResponse(res, {
    message: quantity > 0 ? "Item quantity updated" : "Item removed from cart",
    data: {
      _id: populatedCart._id,
      session_id: sessionId,
      items,
      total_items,
      subtotal,
      discount,
      total_discount,
      total_price,
    },
  });
});

export const cartControllers = {
  addToCart,
  getCartItems,
  getSingleCart,
  getAllCart,
  removeFromCart,
  updateItemQuantity,
};
