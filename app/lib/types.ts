export type StepId = "cameras" | "plan" | "sensors" | "extra-protection";

export type ReviewGroupId = "cameras" | "sensors" | "accessories" | "plan";

export type PriceCadence = "one-time" | "month";

export type LineKey = string;

export interface BundleStep {
  id: StepId;
  number: 1 | 2 | 3 | 4;
  title: string;
  description: string;
  reviewGroupId: ReviewGroupId;
}

export interface Variant {
  id: string;
  name: string;
  image?: string;
  swatch?: string;
  regularPriceCents?: number;
  priceCents?: number;
}

export interface Product {
  id: string;
  stepId: StepId;
  name: string;
  description: string;
  image: string;
  badge?: string;
  learnMoreUrl?: string;
  regularPriceCents: number;
  priceCents: number;
  cadence?: PriceCadence;
  variants?: readonly Variant[];
  maxQuantity?: number;
  /**
   * Selecting a positive quantity clears any other selected product in the
   * same group. This is useful for mutually exclusive monitoring plans.
   */
  exclusiveGroup?: string;
}

export interface ShippingPolicy {
  label: string;
  regularPriceCents: number;
  priceCents: number;
  freeThresholdCents?: number;
}

export interface FinancingTerms {
  termMonths: number;
  minimumPurchaseCents: number;
  displayMonthlyCents?: number;
}

export interface Catalog {
  steps: readonly BundleStep[];
  products: readonly Product[];
  shipping: ShippingPolicy;
  financing: FinancingTerms;
}

export interface BundleState {
  expandedStepId: StepId | null;
  quantities: Record<LineKey, number>;
  activeVariantByProduct: Record<string, string>;
}

export type BundleAction =
  | { type: "toggle-step"; stepId: StepId }
  | { type: "open-step"; stepId: StepId | null }
  | { type: "next-step" }
  | { type: "set-active-variant"; productId: string; variantId: string }
  | {
      type: "set-quantity";
      productId: string;
      variantId?: string;
      quantity: number;
    }
  | {
      type: "increment-quantity";
      productId: string;
      variantId?: string;
      amount?: number;
    }
  | {
      type: "decrement-quantity";
      productId: string;
      variantId?: string;
      amount?: number;
    }
  | { type: "remove-line"; productId: string; variantId?: string }
  | { type: "clear-product"; productId: string }
  | { type: "hydrate"; state: BundleState }
  | { type: "reset" };

export interface ParsedLineKey {
  productId: string;
  variantId?: string;
}

export interface ReviewLine {
  key: LineKey;
  productId: string;
  variantId?: string;
  stepId: StepId;
  groupId: ReviewGroupId;
  productName: string;
  variantName?: string;
  description: string;
  image: string;
  quantity: number;
  cadence: PriceCadence;
  regularUnitPriceCents: number;
  unitPriceCents: number;
  regularLineTotalCents: number;
  lineTotalCents: number;
  savingsCents: number;
}

export interface ReviewGroup {
  id: ReviewGroupId;
  title: string;
  lines: ReviewLine[];
  distinctProductCount: number;
  totalQuantity: number;
}

export interface PricingSummary {
  regularSubtotalCents: number;
  discountedSubtotalCents: number;
  regularShippingCents: number;
  shippingCents: number;
  regularTotalCents: number;
  discountedTotalCents: number;
  savingsCents: number;
  shippingSavingsCents: number;
  totalSavingsCents: number;
  oneTimeRegularSubtotalCents: number;
  oneTimeDiscountedSubtotalCents: number;
  monthlyRegularSubtotalCents: number;
  monthlyDiscountedSubtotalCents: number;
  financingTermMonths: number;
  financingAmountCents: number;
}
