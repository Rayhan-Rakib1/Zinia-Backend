import mongoose, { Types } from "mongoose";
import dns from "dns";
import config from "../app/config";
import { CategoryModel } from "../app/modules/category/category.model";
import { ProductModel } from "../app/modules/product/product.model";
import { ProductVariantModel } from "../app/modules/productvariant/productvariant.model";
import { VariantModel } from "../app/modules/variant/variant.model";

type CategoryNode = {
  name: string;
  slug: string;
  children?: CategoryNode[];
};

const menus: CategoryNode[] = [
  {
    name: "MEN",
    slug: "men",
    children: [
      {
        name: "Topwear",
        slug: "topwear",
        children: [
          node("Polo T-Shirts"),
          node("Casual Shirts"),
        ],
      },
      {
        name: "Bottomwear",
        slug: "bottomwear",
        children: [
          node("Jeans"),
          node("Shorts"),
        ],
      },
      {
        name: "Watches",
        slug: "watches",
      },
    ],
  },
  {
    name: "WOMEN",
    slug: "women",
    children: [
      {
        name: "Clothing",
        slug: "women-clothing",
        children: [
          node("Dresses"),
          node("Tops"),
          node("Sarees"),
        ],
      },
      {
        name: "Footwear",
        slug: "women-footwear",
        children: [
          node("Heels"),
          node("Sandals"),
        ],
      },
      {
        name: "Bags",
        slug: "women-bags",
      },
    ],
  },
  {
    name: "KIDS",
    slug: "kids",
    children: [
      {
        name: "Boys Clothing",
        slug: "boys-clothing",
        children: [
          node("Boys T-Shirts"),
          node("Boys Shorts"),
        ],
      },
      {
        name: "Girls Clothing",
        slug: "girls-clothing",
        children: [
          node("Girls Dresses"),
          node("Girls Leggings"),
        ],
      },
      {
        name: "Toys",
        slug: "kids-toys",
      },
    ],
  },
  {
    name: "ACCESSORIES",
    slug: "accessories",
    children: [
      {
        name: "Fashion Accessories",
        slug: "fashion-accessories",
        children: [
          node("Wallets"),
          node("Belts"),
          node("Sunglasses"),
        ],
      },
      {
        name: "Beauty",
        slug: "beauty",
        children: [
          node("Perfumes"),
          node("Body Mists"),
        ],
      },
    ],
  },
];

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/,/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function node(name: string, slug = slugify(name)): CategoryNode {
  return { name, slug };
}

function collectLeaves(category: CategoryNode): CategoryNode[] {
  if (!category.children?.length) return [category];
  return category.children.flatMap(collectLeaves);
}

async function upsertCategory(
  category: CategoryNode,
  parentId: Types.ObjectId | null,
  isRoot = false
) {
  const doc = await CategoryModel.findOneAndUpdate(
    { slug: category.slug },
    {
      $set: {
        name: category.name,
        parent_id: parentId,
        is_active: true,
        is_featured: isRoot,
      },
    },
    { returnDocument: "after", upsert: true, setDefaultsOnInsert: true }
  );

  for (const child of category.children || []) {
    await upsertCategory(child, doc._id as Types.ObjectId);
  }

  return doc;
}

function productDetails(
  categoryName: string,
  slug: string,
  type: "SIMPLE" | "VARIABLE"
) {
  const base = slugify(categoryName);
  const title =
    type === "SIMPLE"
      ? `Everyday ${categoryName}`
      : `Signature ${categoryName}`;

  return {
    name: title,
    slug: `${slug}-${type.toLowerCase()}-product`,
    description: `${title} from Zinnia, selected for reliable daily use, clean finishing, and easy styling across the collection.`,
    type,
    status: "ACTIVE",
    specification: [
      { key: "Collection", value: "Zinnia Test Collection" },
      { key: "Category", value: categoryName },
      { key: "Care", value: "Follow care label instructions" },
      { key: "Warranty", value: "7 day replacement support" },
    ],
    meta_title: `${title} | Zinnia`,
    meta_description: `Shop ${title.toLowerCase()} with active stock, useful specifications, and clear variant choices.`,
    meta_keywords: [
      categoryName.toLowerCase(),
      "zinnia",
      "bangladesh",
      type.toLowerCase(),
    ],
    images: ["/placeholder-product.svg"],
    is_featured: base.length % 3 === 0,
  };
}

async function upsertProductsForLeaf(category: CategoryNode) {
  const categoryDoc = await CategoryModel.findOne({ slug: category.slug });
  if (!categoryDoc) return;

  const simple = productDetails(category.name, category.slug, "SIMPLE");

  await ProductModel.findOneAndUpdate(
    { slug: simple.slug },
    {
      $set: {
        ...simple,
        category: categoryDoc._id,
        sku: `ZIN-${category.slug.toUpperCase().slice(0, 24)}-SIMPLE`,
        cost_price: 16,
        price: 39,
        compare_at_price: 52,
        stock_quantity: 40,
        low_stock_threshold: 5,
      },
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
  );

  const variable = productDetails(category.name, category.slug, "VARIABLE");

  const product = await ProductModel.findOneAndUpdate(
    { slug: variable.slug },
    {
      $set: {
        ...variable,
        category: categoryDoc._id,
        cost_price: null,
        price: null,
        compare_at_price: null,
        sku: undefined,
        stock_quantity: 0,
        low_stock_threshold: 5,
      },
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
  );

  await ProductVariantModel.deleteMany({ product: product._id });

  await ProductVariantModel.create([
    {
      product: product._id,
      sku: `ZIN-${category.slug.toUpperCase().slice(0, 20)}-BLK-M`,
      cost_price: 20,
      price: 49,
      compare_at_price: 64,
      stock_quantity: 18,
      variant: [
        { name: "Color", value: "Black" },
        { name: "Size", value: "M" },
      ],
    },
    {
      product: product._id,
      sku: `ZIN-${category.slug.toUpperCase().slice(0, 20)}-NAV-L`,
      cost_price: 22,
      price: 54,
      compare_at_price: 69,
      stock_quantity: 14,
      variant: [
        { name: "Color", value: "Navy" },
        { name: "Size", value: "L" },
      ],
    },
  ]);
}

async function main() {
  dns.setServers(["8.8.8.8", "8.8.4.4"]);

  await mongoose.connect(
    config.database_url as string,
    config.mongooseOptions as mongoose.ConnectOptions
  );

  await CategoryModel.collection.dropIndex("name_1").catch(() => undefined);

  await VariantModel.findOneAndUpdate(
    { name: "Color" },
    {
      $set: {
        values: [
          "Black",
          "Navy",
          "White",
          "Brown",
          "Olive",
          "Red",
          "Pink",
          "Blue",
        ],
      },
    },
    { upsert: true }
  );

  await VariantModel.findOneAndUpdate(
    { name: "Size" },
    {
      $set: {
        values: ["XS", "S", "M", "L", "XL", "One Size"],
      },
    },
    { upsert: true }
  );

  for (const menu of menus) {
    await upsertCategory(menu, null, true);
  }

  const leaves = menus.flatMap(collectLeaves);

  for (const leaf of leaves) {
    await upsertProductsForLeaf(leaf);
  }

  await mongoose.disconnect();

  console.log(
    `Seeded ${menus.length} root categories, ${leaves.length} leaf categories, ${leaves.length} simple products, ${leaves.length} variable products, and ${leaves.length * 2} product variants.`
  );
}

main().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect();
  process.exit(1);
});
