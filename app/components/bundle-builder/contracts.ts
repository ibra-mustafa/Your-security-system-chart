import type {
  BundleStep,
  PricingSummary,
  Product,
  ReviewGroup,
  StepId,
  Variant,
} from "../../lib/types";

export interface ProductCardViewModel {
  product: Product;
  activeVariant?: Variant;
  activeVariantId?: string;
  quantity: number;
  aggregateQuantity: number;
  regularPriceCents: number;
  priceCents: number;
  quantityLabel: string;
  image: string;
}

export interface StepViewModel {
  step: BundleStep;
  isOpen: boolean;
  selectedCount: number;
  products: readonly ProductCardViewModel[];
  nextStepId?: StepId;
}

export interface BundleBuilderViewModel {
  steps: readonly StepViewModel[];
  reviewGroups: readonly ReviewGroup[];
  pricing: PricingSummary;
  maximumByProductId: Readonly<Record<string, number>>;
}

export interface BundleBuilderActions {
  setStepHeaderRef: (
    stepId: StepId,
    node: HTMLButtonElement | null,
  ) => void;
  toggleStep: (stepId: StepId) => void;
  showNextStep: () => void;
  setActiveVariant: (productId: string, variantId: string) => void;
  decrementQuantity: (productId: string, variantId?: string) => void;
  incrementQuantity: (productId: string, variantId?: string) => void;
  save: () => void;
  checkout: () => void;
  reset: () => void;
}

export interface BundleBuilderController {
  viewModel: BundleBuilderViewModel;
  feedbackMessage: string;
  actions: BundleBuilderActions;
}
