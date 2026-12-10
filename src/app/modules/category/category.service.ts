import { CategoryModel } from "./category.model";
import { ICategory, ICategoryDto, ICategoryUpdateDto, ICategoryWithChildren } from "./category.interface";
import { deleteImageFromR2 } from "../../utils/r2Storage";

/**
 * Helper function to build category tree with children
 */
const buildCategoryTree = (
  categories: ICategory[]
): ICategoryWithChildren[] => {
  const categoriesMap = new Map<string, ICategoryWithChildren>();

  // First pass: create map of all categories
  categories.forEach((category) => {
    const plainCategory = category.toObject();
    categoriesMap.set(plainCategory._id.toString(), {
      ...plainCategory,
      children: [],
    });
  });

  const result: ICategoryWithChildren[] = [];

  // Second pass: build tree structure
  categories.forEach((category) => {
    const plainCategory = category.toObject();
    const categoryId = plainCategory._id.toString();
    const categoryWithChildren = categoriesMap.get(categoryId)!;

    if (!plainCategory.parent_id) {
      // Top level category (no parent)
      result.push(categoryWithChildren);
    } else {
      // Child category - add to parent's children
      const parentIdStr = plainCategory.parent_id.toString();
      const parent = categoriesMap.get(parentIdStr);
      if (parent) {
        parent.children!.push(categoryWithChildren);
      } else {
        // Parent not found in map, add to root (orphan handling)
        result.push(categoryWithChildren);
      }
    }
  });

  return result;
};

const cleanupImage = async (imagePath?: string | null) => {
  try {
    await deleteImageFromR2(imagePath);
  } catch {
    // Image cleanup should not block the category write/delete that already succeeded.
  }
};

/** Create a new Category */
const createCategory = async (data: ICategoryDto & { parent_id?: string }) => {
  // Category names can repeat in different parent groups; slugs stay unique.
  const category = await CategoryModel.findOne({
    slug: data.slug
  });
  if (category) {
    throw new Error('Category with this slug already exists');
  }

  // If parent_id is provided, validate that the parent category exists
  if (data.parent_id) {
    const parentCategory = await CategoryModel.findById(data.parent_id);
    if (!parentCategory) {
      throw new Error('Parent category not found');
    }
  }

  return await CategoryModel.create({
    name: data.name,
    slug: data.slug,
    parent_id: data.parent_id,
    is_active: data.is_active ?? true,
    is_featured: data.is_featured ?? false,
    category_image: data.category_image,
  });
};

/** Get a Category by ID */
const getCategoryById = async (id: string) => {
  return await CategoryModel.findById(id);
};

/** Get all Categories */
const getAllCategories = async (query: any) => {
  const categories = await CategoryModel.find({ is_active: true, ...query });
  return buildCategoryTree(categories);
};

/** Get all Categories (including inactive) - Admin only */
const getAllCategoriesForAdmin = async () => {
  const categories = await CategoryModel.find({});
  return buildCategoryTree(categories);
};

/** Update Category (only name) */
const updateCategory = async (id: string, payload: ICategoryUpdateDto) => {
  const category = await CategoryModel.findById(id);
  if (!category) {
    throw new Error('Category not found');
  }

  // Check if name already exists for another category
  const existingCategory = await CategoryModel.findOne({
    name: payload?.name,
    _id: { $ne: id }
  });
  if (existingCategory) {
    throw new Error('Category with this name already exists');
  }

  if (payload.name) {
    category.name = payload.name;
  }
  if (payload.is_active !== undefined) {
    category.is_active = payload.is_active;
  }
  if (payload.is_featured !== undefined) {
    category.is_featured = payload.is_featured;
  }
  if (payload.category_image !== undefined) {
    if (category.category_image && category.category_image !== payload.category_image) {
      await cleanupImage(category.category_image);
    }
    category.category_image = payload.category_image;
  }
  return await category.save();
};

/** Delete Category */
const deleteCategory = async (id: string) => {
  const category = await CategoryModel.findById(id);
  if (!category) {
    throw new Error('Category not found');
  }

  // Check if category has child categories
  const hasChildren = await CategoryModel.findOne({ parent_id: id });
  if (hasChildren) {
    throw new Error('Cannot delete category with child categories. Please delete or reassign child categories first.');
  }

  await CategoryModel.findByIdAndDelete(id);
  await cleanupImage(category.category_image);
  return { message: 'Category deleted successfully' };
};

/** Toggle featured status of a Category */
const toggleFeatured = async (id: string) => {
  const category = await CategoryModel.findById(id);
  if (!category) {
    throw new Error('Category not found');
  }

  category.is_featured = !category.is_featured;
  await category.save();
  return category;
};

/** Get all featured categories */
const getFeaturedCategories = async (includeChildren = true) => {
  const featuredRoots = await CategoryModel.find({
    is_featured: true,
    is_active: true,
    parent_id: null,
  });

  if (!includeChildren) {
    return featuredRoots;
  }

  const rootIds = featuredRoots.map((category) => category._id);
  const descendants: ICategory[] = [];
  let pendingParentIds = rootIds;

  while (pendingParentIds.length > 0) {
    const children = await CategoryModel.find({
      is_active: true,
      parent_id: { $in: pendingParentIds },
    });

    descendants.push(...children);
    pendingParentIds = children.map((category) => category._id);
  }

  return buildCategoryTree([...featuredRoots, ...descendants]);
};

export const categoryServices = {
  createCategory,
  getCategoryById,
  getAllCategories,
  getAllCategoriesForAdmin,
  updateCategory,
  deleteCategory,
  toggleFeatured,
  getFeaturedCategories,
};
