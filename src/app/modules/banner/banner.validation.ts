import { z } from "zod";
import { ALL_BANNER_POSITIONS } from "./banner.interface";

const booleanField = z.preprocess(
  (val) => {
    if (val === "true") return true;
    if (val === "false") return false;
    return val;
  },
  z.boolean()
);

const numberField = z.preprocess(
  (val) => {
    if (val === "" || val === undefined || val === null) return undefined;
    if (typeof val === "string") return Number(val);
    return val;
  },
  z.number().finite()
);

const optionalDateField = z.preprocess(
  (val) => {
    if (val === "" || val === "null" || val === undefined || val === null) return undefined;
    if (val instanceof Date) return val;
    return new Date(val as string);
  },
  z.date().optional()
);

const nullableBooleanField = booleanField.optional();

/** Validation schema for creating Banner */
const createBannerSchema = z.object({
  body: z.object({
    title: z.string().trim().min(1, "Banner title is required"),
    image: z.string().trim().min(1, "Banner image is required").optional(),
    image_desktop: z.string().trim().optional(),
    link: z.string().trim().optional(),
    position: z.enum(ALL_BANNER_POSITIONS),
    display_order: numberField.optional().default(0),
    is_active: booleanField.optional().default(true),
    start_date: optionalDateField.optional(),
    end_date: optionalDateField.optional(),
  }),
});

/** Validation schema for updating Banner */
const updateBannerSchema = z.object({
  body: z.object({
    title: z.string().trim().min(1, "Banner title is required").optional(),
    image: z.string().trim().min(1, "Banner image is required").optional(),
    image_desktop: z.string().trim().optional(),
    link: z.string().trim().optional(),
    position: z.enum(ALL_BANNER_POSITIONS).optional(),
    display_order: numberField.optional(),
    is_active: nullableBooleanField,
    start_date: optionalDateField.optional(),
    end_date: optionalDateField.optional(),
    remove_image_desktop: nullableBooleanField,
  }),
});

export const bannerValidation = {
  createBannerSchema,
  updateBannerSchema,
};
