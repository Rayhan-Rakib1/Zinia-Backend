import { CustomerModel } from "../customer/customer.model";
import { ICustomer } from "../customer/customer.interface";
import generateToken from "../../utils/generateToken";
import config from "../../config";
import AppError from "../../errors/AppError";
import bcrypt from "bcrypt";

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

const assertCustomerCanAuthenticate = (customer: ICustomer) => {
  if (customer.status === "BLOCKED") {
    throw new AppError(403, "Your account has been blocked. Please contact support.");
  }
};

/** Generate auth tokens for a customer */
const generateAuthTokens = async (customer: ICustomer) => {
  const accessToken = await generateToken(
    { id: customer._id.toString(), role: "customer" },
    config.jwt_access_secret as string,
    config.jwt_access_expires as string
  );
  return { accessToken };
};

/** Register a new customer */
const register = async (data: Partial<ICustomer>) => {
  const email = normalizeEmail(data.email);
  const phone = normalizePhone(data.phone) || data.phone?.trim();
  const phoneLookupValues = getPhoneLookupValues(data.phone);

  // Check if customer already exists by email first, then phone fallback.
  const existingCustomer =
    (email ? await CustomerModel.findOne({ email }).select("+password") : null) ||
    (phoneLookupValues.length ? await CustomerModel.findOne({ phone: { $in: phoneLookupValues } }).select("+password") : null);

  if (existingCustomer) {
    assertCustomerCanAuthenticate(existingCustomer);

    if (existingCustomer.auth_provider === "GOOGLE") {
      throw new Error("This email is already registered with Google. Please use Google login instead.");
    }

    if (existingCustomer.password) {
      throw new Error("Customer with this email already exists");
    }

    existingCustomer.email = existingCustomer.email || email;
    existingCustomer.phone = existingCustomer.phone || phone;
    existingCustomer.name = data.name || existingCustomer.name;
    existingCustomer.password = data.password;
    existingCustomer.auth_provider = "EMAIL_PASSWORD";
    await existingCustomer.save();

    const customerObject = existingCustomer.toObject();
    delete customerObject.password;

    const tokens = await generateAuthTokens(existingCustomer);
    return { customer: customerObject, tokens };
  }

  // Create new customer (password will be hashed automatically by pre-save hook)
  const customer = await CustomerModel.create({
    email,
    password: data.password,
    name: data.name,
    phone,
    auth_provider: "EMAIL_PASSWORD",
    status: "ACTIVE",
  });

  // Return customer without password
  const customerObject = customer.toObject();
  delete customerObject.password;

  const tokens = await generateAuthTokens(customer);

  return { customer: customerObject, tokens };
};

/** Login customer */
const login = async (data: { email: string; password: string }) => {
  const customer = await CustomerModel.findOne({ email: normalizeEmail(data.email) }).select("+password");
  if (!customer) {
    throw new Error("Invalid email or password");
  }

  assertCustomerCanAuthenticate(customer);

  if (customer.auth_provider === "GOOGLE") {
    throw new Error("This email is registered with Google. Please use Google login instead.");
  }

  if (!customer.password) {
    throw new Error("No password set for this account");
  }

  // Verify password using bcrypt
  const isPasswordValid = await bcrypt.compare(data.password, customer.password);
  if (!isPasswordValid) {
    throw new Error("Invalid email or password");
  }

  // Return customer without password
  const customerObject = customer.toObject();
  delete customerObject.password;

  // Update last login
  await CustomerModel.findByIdAndUpdate(customer._id, { last_login_at: new Date() });

  const tokens = await generateAuthTokens(customer);

  return { customer: customerObject, tokens };
};

/** Social login - Google OAuth */
const socialLogin = async (customer: ICustomer) => {
  assertCustomerCanAuthenticate(customer);

  // Update last login
  await CustomerModel.findByIdAndUpdate(customer._id, { last_login_at: new Date() });

  const customerObject = customer.toObject();
  delete customerObject.password;

  const tokens = await generateAuthTokens(customer);

  return { customer: customerObject, tokens };
};

/** Forgot password - send OTP */
const forgotPassword = async (data: { email: string }) => {
  const customer = await CustomerModel.findOne({ email: data.email });
  if (!customer) {
    throw new Error("Customer not found");
  }

  if (customer.auth_provider === "GOOGLE") {
    throw new Error("Password reset is not available for Google authenticated accounts.");
  }

  // Generate and send OTP logic here
  // For now, just return success message
  return { message: "OTP sent to your email" };
};

/** Verify OTP */
const verifyOTP = async (data: { email: string; otp: string }) => {
  const customer = await CustomerModel.findOne({ email: data.email });
  if (!customer) {
    throw new Error("Customer not found");
  }

  // Add OTP verification logic here
  return { message: "OTP verified successfully" };
};

/** Reset password */
const resetPassword = async (data: { email: string; otp: string; newPassword: string }) => {
  const customer = await CustomerModel.findOne({ email: data.email });
  if (!customer) {
    throw new Error("Customer not found");
  }

  if (customer.auth_provider === "GOOGLE") {
    throw new Error("Password reset is not available for Google authenticated accounts.");
  }

  // Add OTP verification and password update logic here
  // For now, just update the password directly (will be hashed by pre-save hook)
  await CustomerModel.findByIdAndUpdate(customer._id, { password: data.newPassword });

  return { message: "Password reset successfully" };
};

export const authServices = {
  register,
  login,
  socialLogin,
  forgotPassword,
  verifyOTP,
  resetPassword,
};
