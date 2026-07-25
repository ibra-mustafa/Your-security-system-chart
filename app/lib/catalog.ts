import { z } from "zod";

import catalogData from "../../data/catalog.json";
import type { Catalog, Product, ReviewGroupId, StepId } from "./types";

export const DEFAULT_MAX_QUANTITY = 10;

export const REVIEW_GROUP_ORDER: readonly ReviewGroupId[] = [
  "cameras",
  "sensors",
  "accessories",
  "plan",
];

export const REVIEW_GROUP_TITLES: Readonly<Record<ReviewGroupId, string>> = {
  cameras: "Cameras",
  sensors: "Sensors",
  accessories: "Accessories",
  plan: "Plan",
};

export const STEP_ORDER: readonly StepId[] = [
  "cameras",
  "plan",
  "sensors",
  "extra-protection",
];

const stepIdSchema = z.enum(STEP_ORDER);
const reviewGroupIdSchema = z.enum(REVIEW_GROUP_ORDER);
const nonEmptyTextSchema = z.string().trim().min(1);
const slugSchema = nonEmptyTextSchema.regex(
  /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
  "Expected a lowercase kebab-case identifier.",
);
const centsSchema = z.number().int().nonnegative();
const productAssetSchema = z
  .string()
  .regex(
    /^\/products\/[^/]+\.(?:avif|jpe?g|png|webp)$/i,
    "Expected an image path under /products.",
  );
const learnMoreUrlSchema = z
  .url()
  .refine(
    (value) => {
      const url = new URL(value);
      return (
        url.protocol === "https:" &&
        (url.hostname === "wyze.com" || url.hostname === "www.wyze.com") &&
        url.pathname.startsWith("/products/")
      );
    },
    "Expected an official HTTPS Wyze product URL.",
  );

const variantSchema = z
  .object({
    id: slugSchema,
    name: nonEmptyTextSchema,
    image: productAssetSchema.optional(),
    swatch: z
      .string()
      .regex(/^#[0-9a-f]{6}$/i, "Expected a six-digit hex color.")
      .optional(),
    regularPriceCents: centsSchema.optional(),
    priceCents: centsSchema.optional(),
  })
  .strict()
  .superRefine((variant, context) => {
    if (
      variant.regularPriceCents !== undefined &&
      variant.priceCents !== undefined &&
      variant.priceCents > variant.regularPriceCents
    ) {
      context.addIssue({
        code: "custom",
        path: ["priceCents"],
        message: "Variant price cannot exceed its regular price.",
      });
    }
  });

const productSchema = z
  .object({
    id: slugSchema,
    stepId: stepIdSchema,
    name: nonEmptyTextSchema,
    description: nonEmptyTextSchema,
    image: productAssetSchema,
    badge: nonEmptyTextSchema.optional(),
    learnMoreUrl: learnMoreUrlSchema.optional(),
    regularPriceCents: centsSchema,
    priceCents: centsSchema,
    cadence: z.enum(["one-time", "month"]).optional(),
    variants: z.array(variantSchema).min(1).optional(),
    maxQuantity: z.number().int().positive().optional(),
    exclusiveGroup: slugSchema.optional(),
  })
  .strict()
  .superRefine((product, context) => {
    if (product.priceCents > product.regularPriceCents) {
      context.addIssue({
        code: "custom",
        path: ["priceCents"],
        message: "Product price cannot exceed its regular price.",
      });
    }

    const variantIds = new Set<string>();
    product.variants?.forEach((variant, index) => {
      if (variantIds.has(variant.id)) {
        context.addIssue({
          code: "custom",
          path: ["variants", index, "id"],
          message: `Duplicate variant id "${variant.id}".`,
        });
      }
      variantIds.add(variant.id);
    });
  });

const stepSchema = z
  .object({
    id: stepIdSchema,
    number: z.union([
      z.literal(1),
      z.literal(2),
      z.literal(3),
      z.literal(4),
    ]),
    title: nonEmptyTextSchema,
    description: nonEmptyTextSchema,
    reviewGroupId: reviewGroupIdSchema,
  })
  .strict();

const catalogSchema = z
  .object({
    steps: z.array(stepSchema).length(STEP_ORDER.length),
    products: z.array(productSchema).min(1),
    shipping: z
      .object({
        label: nonEmptyTextSchema,
        regularPriceCents: centsSchema,
        priceCents: centsSchema,
        freeThresholdCents: centsSchema.optional(),
      })
      .strict(),
    financing: z
      .object({
        termMonths: z.number().int().positive(),
        minimumPurchaseCents: centsSchema,
        displayMonthlyCents: centsSchema.optional(),
      })
      .strict(),
  })
  .strict()
  .superRefine((source, context) => {
    source.steps.forEach((step, index) => {
      if (step.id !== STEP_ORDER[index]) {
        context.addIssue({
          code: "custom",
          path: ["steps", index, "id"],
          message: `Expected step "${STEP_ORDER[index]}" at position ${index + 1}.`,
        });
      }
      if (step.number !== index + 1) {
        context.addIssue({
          code: "custom",
          path: ["steps", index, "number"],
          message: `Expected step number ${index + 1}.`,
        });
      }
    });

    const productIds = new Set<string>();
    const populatedSteps = new Set<StepId>();
    source.products.forEach((product, index) => {
      if (productIds.has(product.id)) {
        context.addIssue({
          code: "custom",
          path: ["products", index, "id"],
          message: `Duplicate product id "${product.id}".`,
        });
      }
      productIds.add(product.id);
      populatedSteps.add(product.stepId);
    });

    STEP_ORDER.forEach((stepId) => {
      if (!populatedSteps.has(stepId)) {
        context.addIssue({
          code: "custom",
          path: ["products"],
          message: `Step "${stepId}" must contain at least one product.`,
        });
      }
    });
  });

export const catalog: Catalog = catalogSchema.parse(catalogData);

export function getProductById(
  productId: string,
  source: Catalog = catalog,
): Product | undefined {
  return source.products.find((product) => product.id === productId);
}

export function getProductsForStep(
  stepId: StepId,
  source: Catalog = catalog,
): readonly Product[] {
  return source.products.filter((product) => product.stepId === stepId);
}

export function getReviewGroupIdForStep(
  stepId: StepId,
  source: Catalog = catalog,
): ReviewGroupId | undefined {
  return source.steps.find((step) => step.id === stepId)?.reviewGroupId;
}
