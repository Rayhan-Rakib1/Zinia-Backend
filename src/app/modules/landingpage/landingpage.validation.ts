import { z } from "zod";

const emptyToUndefined = (value: unknown) =>
  value === "" || value === null || value === undefined ? undefined : value;

const numberField = z.preprocess(
  (value) => {
    const normalized = emptyToUndefined(value);
    if (typeof normalized === "string") return Number(normalized);
    return normalized;
  },
  z.number().finite()
);

const optionalNumberField = numberField.optional();

const optionalDateField = z.preprocess(
  (value) => {
    const normalized = emptyToUndefined(value);
    if (normalized === undefined) return undefined;
    if (normalized instanceof Date) return normalized;
    return new Date(normalized as string);
  },
  z.date().optional()
);

const stringArrayField = z.preprocess((value) => {
  if (value === undefined || value === null || value === "") return [];
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    return value
      .split("\n")
      .flatMap((line) => line.split(","))
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return value;
}, z.array(z.string().trim().min(1)).default([]));

const landingOfferSchema = z.object({
  _id: z.string().trim().optional(),
  product: z.string().trim().min(1, "Product is required"),
  variant: z.string().trim().optional().or(z.literal("")),
  title: z.string().trim().optional(),
  subtitle: z.string().trim().optional(),
  badge: z.string().trim().optional(),
  quantity: numberField.pipe(z.number().int().min(1, "Quantity must be at least 1")),
  unit_price: optionalNumberField,
  compare_at_price: optionalNumberField,
  is_default: z.boolean().optional().default(false),
  sort_order: numberField.optional().default(0),
});

const landingPageBodyBaseSchema = z.object({
    title: z.string().trim().min(1, "Title is required"),
    slug: z.string().trim().optional(),
    status: z.enum(["DRAFT", "ACTIVE", "PAUSED", "ARCHIVED"]).optional().default("DRAFT"),
    hero_title: z.string().trim().min(1, "Hero title is required"),
    hero_subtitle: z.string().trim().optional(),
    offer_badge: z.string().trim().optional(),
    description: z.string().trim().optional(),
    cta_label: z.string().trim().optional().default("Order Now"),
    video_url: z.string().trim().optional(),
    proof_image_url: z.string().trim().optional(),
    guarantee_text: z.string().trim().optional(),
    benefits: stringArrayField,
    warnings: stringArrayField,
    offers: z.array(landingOfferSchema).min(1, "At least one offer is required"),
    delivery_charge_type: z.enum(["FIXED", "FREE"]).optional().default("FIXED"),
    delivery_charge: numberField.optional().default(130),
    starts_at: optionalDateField,
    ends_at: optionalDateField,
    max_orders_per_session: numberField.optional().default(3),
    min_submit_interval_seconds: numberField.optional().default(90),
  });

const validateLandingPageDateAndDelivery = (
  body: {
    starts_at?: Date;
    ends_at?: Date;
    delivery_charge_type?: "FIXED" | "FREE";
    delivery_charge?: number;
  },
  ctx: z.RefinementCtx
) => {
    if (body.starts_at && body.ends_at && body.ends_at <= body.starts_at) {
      ctx.addIssue({
        code: "custom",
        path: ["ends_at"],
        message: "End date must be after start date",
      });
    }

    if (body.delivery_charge_type === "FIXED" && Number(body.delivery_charge) < 0) {
      ctx.addIssue({
        code: "custom",
        path: ["delivery_charge"],
        message: "Delivery charge cannot be negative",
      });
    }
};

const landingPageBodySchema = landingPageBodyBaseSchema.superRefine(validateLandingPageDateAndDelivery);

const createLandingPageSchema = z.object({
  body: landingPageBodySchema,
});

const updateLandingPageSchema = z.object({
  body: landingPageBodyBaseSchema.partial().extend({
    offers: z.array(landingOfferSchema).min(1, "At least one offer is required").optional(),
  }).superRefine(validateLandingPageDateAndDelivery),
});

const landingPageSlugParamSchema = z.object({
  params: z.object({
    slug: z.string().trim().min(1, "Landing page slug is required"),
  }),
});

const landingPageIdParamSchema = z.object({
  params: z.object({
    id: z.string().trim().min(1, "Landing page ID is required"),
  }),
});

const submitLandingPageOrderSchema = z.object({
  params: z.object({
    slug: z.string().trim().min(1, "Landing page slug is required"),
  }),
  body: z.object({
    offer_id: z.string().trim().optional(),
    variant: z.string().trim().optional(),
    quantity: numberField.pipe(z.number().int().min(1, "Quantity must be at least 1")).optional(),
    customer: z.object({
      name: z.string().trim().min(1, "Name is required"),
      phone: z.string().trim().min(1, "Phone is required"),
      email: z.string().trim().email("Invalid email format").optional().or(z.literal("")),
    }),
    shipping: z.object({
      district: z.string().trim().min(1, "District is required"),
      city: z.string().trim().optional(),
      area: z.string().trim().optional(),
      address_line: z.string().trim().min(1, "Address is required"),
      customer_notes: z.string().trim().optional(),
    }),
    payment_method: z.literal("COD"),
    website: z.string().trim().optional(),
  }),
});

export const landingPageValidation = {
  createLandingPageSchema,
  updateLandingPageSchema,
  landingPageSlugParamSchema,
  landingPageIdParamSchema,
  submitLandingPageOrderSchema,
};
