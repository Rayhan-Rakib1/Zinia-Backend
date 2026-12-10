import mongoose from "mongoose";
import config from "../app/config";
import { AdminModel } from "../app/modules/admin/admin.model";
import { hashInfo } from "../app/utils/hashInfo";

const seedAdmin = async () => {
  try {
    const email = "shabbirhrifat@gmail.com";
    const password = "arafat1Aa@";

    // Connect to database
    await mongoose.connect(config.database_url as string);
    console.log("Database connected successfully");

    // Hash the password
    const hashedPassword = await hashInfo(password);

    const admin = await AdminModel.findOneAndUpdate(
      { email },
      {
        email,
        password: hashedPassword,
        name: "Super Admin",
        status: "ACTIVE",
      },
      { returnDocument: "after", upsert: true, setDefaultsOnInsert: true }
    );

    console.log("Super admin seeded successfully:", {
      email: admin.email,
      name: admin.name,
    });

    await mongoose.disconnect();
    console.log("Database disconnected");
    process.exit(0);
  } catch (error) {
    console.error("Error seeding admin:", error);
    await mongoose.disconnect();
    process.exit(1);
  }
};

seedAdmin();
