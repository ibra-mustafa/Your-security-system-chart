import {
  getDistinctProductCount,
  getLineQuantity,
  getPricingSummary,
  getProductQuantity,
  getReviewGroups,
} from "../../lib/bundle-state";
import { catalog, getProductsForStep } from "../../lib/catalog";
import type { BundleState, Product } from "../../lib/types";
import type {
  BundleBuilderViewModel,
  ProductCardViewModel,
} from "./contracts";

function createProductCardViewModel(
  state: BundleState,
  product: Product,
): ProductCardViewModel {
  const activeVariantId =
    state.activeVariantByProduct[product.id] ?? product.variants?.[0]?.id;
  const activeVariant = product.variants?.find(
    (variant) => variant.id === activeVariantId,
  );
  const variantId = activeVariant?.id;

  return {
    product,
    activeVariant,
    activeVariantId,
    quantity: getLineQuantity(state, product.id, variantId),
    aggregateQuantity: getProductQuantity(state, product.id),
    regularPriceCents:
      activeVariant?.regularPriceCents ?? product.regularPriceCents,
    priceCents: activeVariant?.priceCents ?? product.priceCents,
    quantityLabel: activeVariant
      ? `${activeVariant.name} ${product.name}`
      : product.name,
    image: activeVariant?.image ?? product.image,
  };
}

export function createBundleBuilderViewModel(
  state: BundleState,
): BundleBuilderViewModel {
  const maximumByProductId = catalog.products.reduce<Record<string, number>>(
    (maximums, product) => {
      maximums[product.id] = product.maxQuantity ?? 10;
      return maximums;
    },
    {},
  );

  return {
    steps: catalog.steps.map((step, index) => ({
      step,
      isOpen: state.expandedStepId === step.id,
      selectedCount: getDistinctProductCount(state, step.id),
      products: getProductsForStep(step.id).map((product) =>
        createProductCardViewModel(state, product),
      ),
      nextStepId: catalog.steps[index + 1]?.id,
    })),
    reviewGroups: getReviewGroups(state),
    pricing: getPricingSummary(state),
    maximumByProductId,
  };
}
