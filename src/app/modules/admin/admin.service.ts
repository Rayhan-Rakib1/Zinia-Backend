import config from "../../config";
import AppError from "../../errors/AppError";
import generateToken from "../../utils/generateToken";
import { TAdminDto } from "./admin.interface";
import { AdminModel } from "./admin.model";
import bcrypt from 'bcrypt';


const loginAdmin = async (payload: TAdminDto) => {
  const { email, password } = payload;

// console.log("Admin found:", !!admin);
// console.log("Collection:", AdminModel.collection.name);
// console.log("Password exists:", !!admin?.password);
  const admin = await AdminModel.findOne({ email }).select('+password');
  if (!admin) {
    throw new Error('Invalid email or password');
  }
  const isPasswordMatch = await bcrypt.compare(password, admin.password);
  if (!isPasswordMatch) {
    throw new Error('Invalid email or password');
  }
  const token = generateToken({ id: admin._id, role: "admin" }, config.jwt_access_secret!, config.jwt_access_expires!);
  return token;
}

const getAdminProfile = async (adminId: string) => {
  const admin = await AdminModel.findById(adminId).select("name email status").lean();

  if (!admin) {
    throw new AppError(404, "Admin not found");
  }

  return {
    id: admin._id,
    name: admin.name,
    email: admin.email,
    status: admin.status,
    role: "admin",
  };
}


export const adminServices = {
  loginAdmin,
  getAdminProfile,
};
