import { AddressModel } from "./address.model";
import { IAddress } from "./address.interface";
import jwt, { JwtPayload } from "jsonwebtoken";
import { Types } from "mongoose";
import config from "../../config";
import AppError from "../../errors/AppError";
import { CustomerModel } from "../customer/customer.model";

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
    return { customer: new Types.ObjectId(customerId) };
  }

  if (sessionId) {
    return { session_id: sessionId, customer: null };
  }

  return null;
};

const normalizeAddressInput = (data: Partial<IAddress>) => ({
  label: data.label?.trim() || "Default",
  full_name: data.full_name?.trim() || "",
  phone: data.phone?.trim() || "",
  district: data.district?.trim() || "",
  city: data.city?.trim() || data.district?.trim() || "",
  area: data.area?.trim() || null,
  address_line: data.address_line?.trim() || "",
  is_default: data.is_default ?? true,
});

const getAddressFingerprint = (address: Partial<IAddress>) =>
  [
    address.full_name,
    address.phone,
    address.district,
    address.city,
    address.area,
    address.address_line,
  ]
    .map((value) => String(value || "").trim().toLowerCase())
    .join("|");

const ensureLastSavedAddressIsDefault = async (ownerFilter: Record<string, unknown>) => {
  const latestAddress = await AddressModel.findOne(ownerFilter).sort({ updated_at: -1 });
  if (!latestAddress) return;

  latestAddress.is_default = true;
  await latestAddress.save();

  await AddressModel.updateMany(
    { ...ownerFilter, _id: { $ne: latestAddress._id } },
    { $set: { is_default: false } }
  );
};

const hasDefaultAddress = async (ownerFilter: Record<string, unknown>) => {
  return Boolean(await AddressModel.exists({ ...ownerFilter, is_default: true }));
};

const setAddressAsDefault = async (ownerFilter: Record<string, unknown>, addressId: string) => {
  if (!Types.ObjectId.isValid(addressId)) {
    throw new AppError(400, "Invalid address id");
  }

  const address = await AddressModel.findOne({ ...ownerFilter, _id: addressId });
  if (!address) {
    throw new AppError(404, "Address not found");
  }

  await AddressModel.updateMany(
    { ...ownerFilter, _id: { $ne: address._id } },
    { $set: { is_default: false } }
  );

  address.is_default = true;
  await address.save();
  return address;
};

/** Create a new Address */
const createAddress = async (data: IAddress) => {
  return await AddressModel.create(data);
};

/** Get a Address by ID */
const getAddressById = async (id: string) => {
  return await AddressModel.findById(id);
};

/** Get all Addresss */
const getAllAddress = async (query: Record<string, unknown>) => {
  return await AddressModel.find(query);
};

const getMyAddresses = async (sessionId?: string, accessToken?: string) => {
  const customerId = await getActiveCustomerIdFromToken(accessToken);
  const identityFilter = getIdentityFilter(customerId, sessionId);

  if (!identityFilter) return [];

  await ensureLastSavedAddressIsDefault(identityFilter);

  return await AddressModel.find(identityFilter).sort({ is_default: -1, updated_at: -1 });
};

const createMyAddress = async (customerId: string, data: Partial<IAddress>) => {
  if (!Types.ObjectId.isValid(customerId)) {
    throw new AppError(401, "Unauthorized Access");
  }

  const ownerFilter = { customer: new Types.ObjectId(customerId) };
  const normalized = normalizeAddressInput(data);
  const shouldBeDefault = normalized.is_default || !(await hasDefaultAddress(ownerFilter));

  const address = await AddressModel.create({
    ...ownerFilter,
    session_id: null,
    ...normalized,
    is_default: shouldBeDefault,
  });

  if (shouldBeDefault) {
    await setAddressAsDefault(ownerFilter, address._id.toString());
  }

  return address;
};

const updateMyAddress = async (customerId: string, addressId: string, data: Partial<IAddress>) => {
  if (!Types.ObjectId.isValid(customerId)) {
    throw new AppError(401, "Unauthorized Access");
  }

  if (!Types.ObjectId.isValid(addressId)) {
    throw new AppError(400, "Invalid address id");
  }

  const ownerFilter = { customer: new Types.ObjectId(customerId) };
  const address = await AddressModel.findOne({ ...ownerFilter, _id: addressId });
  if (!address) {
    throw new AppError(404, "Address not found");
  }

  if (data.label !== undefined) address.label = data.label?.trim() || "Default";
  if (data.full_name !== undefined) address.full_name = data.full_name.trim();
  if (data.phone !== undefined) address.phone = data.phone.trim();
  if (data.district !== undefined) address.district = data.district.trim();
  if (data.city !== undefined) address.city = data.city?.trim() || address.district;
  if (data.area !== undefined) address.area = data.area?.trim() || null;
  if (data.address_line !== undefined) address.address_line = data.address_line.trim();

  if (data.is_default === true) {
    await address.save();
    return await setAddressAsDefault(ownerFilter, address._id.toString());
  }

  await address.save();

  if (!(await hasDefaultAddress(ownerFilter))) {
    await setAddressAsDefault(ownerFilter, address._id.toString());
  }

  return address;
};

const makeMyAddressDefault = async (customerId: string, addressId: string) => {
  if (!Types.ObjectId.isValid(customerId)) {
    throw new AppError(401, "Unauthorized Access");
  }

  return await setAddressAsDefault({ customer: new Types.ObjectId(customerId) }, addressId);
};

const deleteMyAddress = async (customerId: string, addressId: string) => {
  if (!Types.ObjectId.isValid(customerId)) {
    throw new AppError(401, "Unauthorized Access");
  }

  if (!Types.ObjectId.isValid(addressId)) {
    throw new AppError(400, "Invalid address id");
  }

  const ownerFilter = { customer: new Types.ObjectId(customerId) };
  const address = await AddressModel.findOne({ ...ownerFilter, _id: addressId });
  if (!address) {
    throw new AppError(404, "Address not found");
  }

  const wasDefault = address.is_default;
  await AddressModel.deleteOne({ _id: address._id });

  if (wasDefault) {
    await ensureLastSavedAddressIsDefault(ownerFilter);
  }

  return { deleted: true };
};

const saveCheckoutAddress = async (
  data: Partial<IAddress>,
  sessionId?: string,
  accessToken?: string
) => {
  const customerId = await getActiveCustomerIdFromToken(accessToken);
  const identityFilter = getIdentityFilter(customerId, sessionId);

  if (!identityFilter) {
    throw new AppError(400, "session_id is required");
  }

  const normalized = normalizeAddressInput(data);
  const ownerFilter = identityFilter;

  const existing = await AddressModel.findOne({
    ...ownerFilter,
    full_name: normalized.full_name,
    phone: normalized.phone,
    district: normalized.district,
    city: normalized.city,
    area: normalized.area,
    address_line: normalized.address_line,
  });

  if (existing) {
    existing.label = normalized.label;
    existing.is_default = true;
    await existing.save();
    await ensureLastSavedAddressIsDefault(ownerFilter);
    return existing;
  }

  const createdAddress = await AddressModel.create({
    ...ownerFilter,
    ...normalized,
    is_default: true,
  });
  await ensureLastSavedAddressIsDefault(ownerFilter);
  return createdAddress;
};

const mergeSessionAddressesIntoCustomer = async (sessionId: string | undefined, customerId: string) => {
  if (!sessionId || !Types.ObjectId.isValid(customerId)) return;

  const customerObjectId = new Types.ObjectId(customerId);
  const guestAddresses = await AddressModel.find({
    session_id: sessionId,
    customer: null,
  }).sort({ is_default: -1, updated_at: -1 });

  if (!guestAddresses.length) return;

  const customerAddresses = await AddressModel.find({ customer: customerObjectId });
  const customerFingerprints = new Set(customerAddresses.map(getAddressFingerprint));

  for (const address of guestAddresses) {
    const fingerprint = getAddressFingerprint(address);

    if (customerFingerprints.has(fingerprint)) {
      await AddressModel.deleteOne({ _id: address._id });
      continue;
    }

    address.customer = customerObjectId;
    address.session_id = null;
    await address.save();
    customerFingerprints.add(fingerprint);
  }

  await ensureLastSavedAddressIsDefault({ customer: customerObjectId });
};

export const addressServices = {
  createAddress,
  getAddressById,
  getAllAddress,
  getMyAddresses,
  createMyAddress,
  updateMyAddress,
  makeMyAddressDefault,
  deleteMyAddress,
  saveCheckoutAddress,
  mergeSessionAddressesIntoCustomer,
};
