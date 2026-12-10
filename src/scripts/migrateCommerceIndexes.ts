import mongoose from "mongoose";
import config from "../app/config";
import { CartModel } from "../app/modules/cart/cart.model";
import { WishlistModel } from "../app/modules/wishlist/wishlist.model";

const dropIndexIfExists = async (collection: mongoose.Collection, indexName: string) => {
  try {
    await collection.dropIndex(indexName);
    console.log(`Dropped index ${collection.collectionName}.${indexName}`);
  } catch (error: unknown) {
    const mongoError = error as { codeName?: string; code?: number };
    if (mongoError.codeName !== "IndexNotFound" && mongoError.code !== 27) {
      throw error;
    }
  }
};

const dedupeWishlist = async () => {
  const duplicates = await WishlistModel.aggregate([
    {
      $group: {
        _id: {
          session_id: "$session_id",
          customer_id: "$customer_id",
          product: "$product",
          variant: "$variant",
        },
        ids: { $push: "$_id" },
        count: { $sum: 1 },
      },
    },
    { $match: { count: { $gt: 1 } } },
  ]);

  for (const duplicate of duplicates) {
    const [, ...idsToDelete] = duplicate.ids;
    if (idsToDelete.length > 0) {
      await WishlistModel.deleteMany({ _id: { $in: idsToDelete } });
    }
  }

  console.log(`Deduped ${duplicates.length} wishlist duplicate group(s)`);
};

const migrateCommerceIndexes = async () => {
  try {
    await mongoose.connect(config.database_url as string, config.mongooseOptions as mongoose.ConnectOptions);
    console.log("Database connected successfully");

    await CartModel.updateMany(
      { customer_id: { $exists: false } },
      { $set: { customer_id: null } }
    );
    await WishlistModel.updateMany(
      { customer_id: { $exists: false } },
      { $set: { customer_id: null } }
    );
    await WishlistModel.updateMany(
      { session_id: { $exists: false } },
      { $set: { session_id: null } }
    );

    await dedupeWishlist();

    await Promise.all([
      dropIndexIfExists(CartModel.collection, "updated_at_1"),
      dropIndexIfExists(CartModel.collection, "session_id_1"),
      dropIndexIfExists(CartModel.collection, "customer_id_1"),
      dropIndexIfExists(WishlistModel.collection, "updated_at_1"),
      dropIndexIfExists(WishlistModel.collection, "session_id_1"),
      dropIndexIfExists(WishlistModel.collection, "customer_id_1"),
      dropIndexIfExists(WishlistModel.collection, "customer_id_1_product_1_variant_1"),
      dropIndexIfExists(WishlistModel.collection, "session_id_1_product_1_variant_1"),
    ]);

    await CartModel.syncIndexes();
    await WishlistModel.syncIndexes();

    console.log("Commerce indexes migrated successfully");
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error("Error migrating commerce indexes:", error);
    await mongoose.disconnect();
    process.exit(1);
  }
};

migrateCommerceIndexes();
