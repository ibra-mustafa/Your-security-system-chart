import {
  DEFAULT_MAX_QUANTITY,
  REVIEW_GROUP_ORDER,
  REVIEW_GROUP_TITLES,
  catalog,
  getProductById,
  getReviewGroupIdForStep,
} from "./catalog";
import type {
  BundleAction,
  BundleState,
  Catalog,
  LineKey,
  ParsedLineKey,
  PriceCadence,
  PricingSummary,
  Product,
  ReviewGroup,
  ReviewLine,
  StepId,
  Variant,
} from "./types";

const LINE_KEY_SEPARATOR = "::";

function assertNonEmptyId(value: string, label: string): void {
  if (value.trim().length === 0) {
    throw new Error(`${label} must be a non-empty string.`);
  }
}

export function buildLineKey(
  productId: string,
  variantId?: string | null,
): LineKey {
  assertNonEmptyId(productId, "productId");
  if (variantId !== undefined && variantId !== null) {
    assertNonEmptyId(variantId, "variantId");
  }

  return `${encodeURIComponent(productId)}${LINE_KEY_SEPARATOR}${
    variantId === undefined || variantId === null
      ? ""
      : encodeURIComponent(variantId)
  }`;
}

export function parseLineKey(lineKey: LineKey): ParsedLineKey | null {
  if (typeof lineKey !== "string") {
    return null;
  }

  const separatorIndex = lineKey.indexOf(LINE_KEY_SEPARATOR);
  if (
    separatorIndex <= 0 ||
    lineKey.indexOf(
      LINE_KEY_SEPARATOR,
      separatorIndex + LINE_KEY_SEPARATOR.length,
    ) !== -1
  ) {
    return null;
  }

  try {
    const productId = decodeURIComponent(lineKey.slice(0, separatorIndex));
    const encodedVariantId = lineKey.slice(
      separatorIndex + LINE_KEY_SEPARATOR.length,
    );
    const variantId =
      encodedVariantId.length > 0
        ? decodeURIComponent(encodedVariantId)
        : undefined;

    if (
      productId.trim().length === 0 ||
      (variantId !== undefined && variantId.trim().length === 0)
    ) {
      return null;
    }

    return variantId === undefined
      ? { productId }
      : { productId, variantId };
  } catch {
    return null;
  }
}

function getVariant(
  product: Product,
  variantId: string | undefined,
): Variant | undefined {
  return product.variants?.find((variant) => variant.id === variantId);
}

function resolveVariantId(
  state: BundleState,
  product: Product,
  requestedVariantId?: string,
): string | undefined | null {
  if (!product.variants?.length) {
    return requestedVariantId === undefined ? undefined : null;
  }

  const variantId =
    requestedVariantId ??
    state.activeVariantByProduct[product.id] ??
    product.variants[0]?.id;

  return getVariant(product, variantId) ? variantId : null;
}

function getMaxQuantity(product: Product): number {
  const configuredMaximum = product.maxQuantity ?? DEFAULT_MAX_QUANTITY;
  return Math.max(0, Math.trunc(configuredMaximum));
}

function normalizeRequestedQuantity(
  quantity: number,
  product: Product,
): number | null {
  if (!Number.isFinite(quantity)) {
    return null;
  }

  return Math.min(
    getMaxQuantity(product),
    Math.max(0, Math.trunc(quantity)),
  );
}

function clearExclusivePeers(
  quantities: Record<LineKey, number>,
  selectedProduct: Product,
  source: Catalog,
): Record<LineKey, number> {
  if (!selectedProduct.exclusiveGroup) {
    return quantities;
  }

  const peerIds = new Set(
    source.products
      .filter(
        (candidate) =>
          candidate.id !== selectedProduct.id &&
          candidate.exclusiveGroup === selectedProduct.exclusiveGroup,
      )
      .map((candidate) => candidate.id),
  );

  if (peerIds.size === 0) {
    return quantities;
  }

  return Object.fromEntries(
    Object.entries(quantities).filter(([lineKey]) => {
      const parsed = parseLineKey(lineKey);
      return !parsed || !peerIds.has(parsed.productId);
    }),
  );
}

function setQuantity(
  state: BundleState,
  productId: string,
  requestedVariantId: string | undefined,
  requestedQuantity: number,
  source: Catalog,
): BundleState {
  const product = getProductById(productId, source);
  if (!product) {
    return state;
  }

  const variantId = resolveVariantId(state, product, requestedVariantId);
  if (variantId === null) {
    return state;
  }

  const quantity = normalizeRequestedQuantity(requestedQuantity, product);
  if (quantity === null) {
    return state;
  }

  const lineKey = buildLineKey(product.id, variantId);
  let quantities =
    quantity > 0
      ? clearExclusivePeers(state.quantities, product, source)
      : state.quantities;
  quantities = { ...quantities };

  if (quantity === 0) {
    delete quantities[lineKey];
  } else {
    quantities[lineKey] = quantity;
  }

  const activeVariantByProduct =
    variantId === undefined
      ? state.activeVariantByProduct
      : {
          ...state.activeVariantByProduct,
          [product.id]: variantId,
        };

  return {
    ...state,
    quantities,
    activeVariantByProduct,
  };
}

function getNextStepId(
  currentStepId: StepId | null,
  source: Catalog,
): StepId | null {
  if (source.steps.length === 0) {
    return null;
  }

  const currentIndex = source.steps.findIndex(
    (step) => step.id === currentStepId,
  );
  if (currentIndex < 0) {
    return source.steps[0]?.id ?? null;
  }

  return source.steps[currentIndex + 1]?.id ?? currentStepId;
}

export function createBundleReducer(source: Catalog) {
  return (state: BundleState, action: BundleAction): BundleState => {
    switch (action.type) {
      case "toggle-step":
        return {
          ...state,
          expandedStepId:
            state.expandedStepId === action.stepId ? null : action.stepId,
        };
      case "open-step":
        return {
          ...state,
          expandedStepId: action.stepId,
        };
      case "next-step":
        return {
          ...state,
          expandedStepId: getNextStepId(state.expandedStepId, source),
        };
      case "set-active-variant": {
        const product = getProductById(action.productId, source);
        if (!product || !getVariant(product, action.variantId)) {
          return state;
        }

        return {
          ...state,
          activeVariantByProduct: {
            ...state.activeVariantByProduct,
            [product.id]: action.variantId,
          },
        };
      }
      case "set-quantity":
        return setQuantity(
          state,
          action.productId,
          action.variantId,
          action.quantity,
          source,
        );
      case "increment-quantity": {
        const amount =
          action.amount === undefined
            ? 1
            : Math.max(0, Math.trunc(action.amount));
        const currentQuantity = getLineQuantity(
          state,
          action.productId,
          action.variantId,
        );
        return setQuantity(
          state,
          action.productId,
          action.variantId,
          currentQuantity + amount,
          source,
        );
      }
      case "decrement-quantity": {
        const amount =
          action.amount === undefined
            ? 1
            : Math.max(0, Math.trunc(action.amount));
        const currentQuantity = getLineQuantity(
          state,
          action.productId,
          action.variantId,
        );
        return setQuantity(
          state,
          action.productId,
          action.variantId,
          currentQuantity - amount,
          source,
        );
      }
      case "remove-line":
        return setQuantity(
          state,
          action.productId,
          action.variantId,
          0,
          source,
        );
      case "clear-product": {
        const quantities = Object.fromEntries(
          Object.entries(state.quantities).filter(([lineKey]) => {
            const parsed = parseLineKey(lineKey);
            return !parsed || parsed.productId !== action.productId;
          }),
        );
        return { ...state, quantities };
      }
      case "hydrate":
        return normalizeBundleState(action.state, source);
      case "reset":
        return createInitialBundleState(source);
      default:
        return state;
    }
  };
}

export const bundleReducer = createBundleReducer(catalog);

function getDefaultActiveVariants(
  source: Catalog,
): Record<string, string> {
  return Object.fromEntries(
    source.products.flatMap((product) => {
      const firstVariant = product.variants?.[0];
      return firstVariant ? [[product.id, firstVariant.id]] : [];
    }),
  );
}

export function createInitialBundleState(
  source: Catalog = catalog,
): BundleState {
  const activeVariantByProduct = getDefaultActiveVariants(source);
  const quantities: Record<LineKey, number> = {};

  const seedSelections: readonly {
    productId: string;
    variantId?: string;
    quantity: number;
  }[] = [
    { productId: "wyze-cam-v4", variantId: "white", quantity: 1 },
    { productId: "wyze-cam-pan-v3", variantId: "white", quantity: 2 },
    { productId: "cam-unlimited", quantity: 1 },
    { productId: "wyze-sense-motion-sensor", quantity: 2 },
    { productId: "wyze-sense-hub", quantity: 1 },
    { productId: "wyze-microsd-card-256gb", quantity: 2 },
  ];

  for (const selection of seedSelections) {
    const product = getProductById(selection.productId, source);
    if (!product) {
      continue;
    }

    const variantId = product.variants?.length
      ? getVariant(product, selection.variantId)?.id ??
        product.variants[0]?.id
      : undefined;
    if (product.variants?.length && !variantId) {
      continue;
    }

    quantities[buildLineKey(product.id, variantId)] = Math.min(
      selection.quantity,
      getMaxQuantity(product),
    );
    if (variantId) {
      activeVariantByProduct[product.id] = variantId;
    }
  }

  return {
    expandedStepId: source.steps[0]?.id ?? null,
    quantities,
    activeVariantByProduct,
  };
}

export const initialBundleState: BundleState = createInitialBundleState();

export function normalizeBundleState(
  state: BundleState,
  source: Catalog = catalog,
): BundleState {
  const validStepIds = new Set(source.steps.map((step) => step.id));
  const expandedStepId =
    state.expandedStepId !== null && validStepIds.has(state.expandedStepId)
      ? state.expandedStepId
      : source.steps[0]?.id ?? null;
  const activeVariantByProduct = getDefaultActiveVariants(source);

  for (const [productId, variantId] of Object.entries(
    state.activeVariantByProduct,
  )) {
    const product = getProductById(productId, source);
    if (product && getVariant(product, variantId)) {
      activeVariantByProduct[productId] = variantId;
    }
  }

  const quantities: Record<LineKey, number> = {};
  for (const [lineKey, rawQuantity] of Object.entries(state.quantities)) {
    const parsed = parseLineKey(lineKey);
    if (!parsed) {
      continue;
    }

    const product = getProductById(parsed.productId, source);
    if (!product) {
      continue;
    }

    const variantIsValid = product.variants?.length
      ? Boolean(getVariant(product, parsed.variantId))
      : parsed.variantId === undefined;
    const quantity = normalizeRequestedQuantity(rawQuantity, product);
    if (!variantIsValid || quantity === null || quantity <= 0) {
      continue;
    }

    quantities[buildLineKey(product.id, parsed.variantId)] = quantity;
  }

  return {
    expandedStepId,
    quantities,
    activeVariantByProduct,
  };
}

export function getLineQuantity(
  state: BundleState,
  productId: string,
  variantId?: string,
): number {
  const resolvedVariantId =
    variantId ?? state.activeVariantByProduct[productId];
  const quantity =
    state.quantities[buildLineKey(productId, resolvedVariantId)] ?? 0;
  return Number.isInteger(quantity) && quantity > 0 ? quantity : 0;
}

export function getProductQuantity(
  state: BundleState,
  productId: string,
): number {
  return Object.entries(state.quantities).reduce(
    (total, [lineKey, quantity]) => {
      const parsed = parseLineKey(lineKey);
      return parsed?.productId === productId && quantity > 0
        ? total + quantity
        : total;
    },
    0,
  );
}

export function getDistinctProductCount(
  state: BundleState,
  stepId?: StepId,
  source: Catalog = catalog,
): number {
  return source.products.reduce((count, product) => {
    if (stepId !== undefined && product.stepId !== stepId) {
      return count;
    }
    return getProductQuantity(state, product.id) > 0 ? count + 1 : count;
  }, 0);
}

function getUnitPrices(
  product: Product,
  variant: Variant | undefined,
): { regularPriceCents: number; priceCents: number } {
  return {
    regularPriceCents:
      variant?.regularPriceCents ?? product.regularPriceCents,
    priceCents: variant?.priceCents ?? product.priceCents,
  };
}

function getReviewLines(
  state: BundleState,
  source: Catalog,
): ReviewLine[] {
  const lines: ReviewLine[] = [];

  for (const product of source.products) {
    const groupId = getReviewGroupIdForStep(product.stepId, source);
    if (!groupId) {
      continue;
    }

    const possibleLines = product.variants?.length
      ? product.variants.map((variant) => ({
          variant,
          key: buildLineKey(product.id, variant.id),
        }))
      : [{ variant: undefined, key: buildLineKey(product.id) }];

    for (const { variant, key } of possibleLines) {
      const quantity = state.quantities[key] ?? 0;
      if (!Number.isInteger(quantity) || quantity <= 0) {
        continue;
      }

      const { regularPriceCents, priceCents } = getUnitPrices(
        product,
        variant,
      );
      const regularLineTotalCents = regularPriceCents * quantity;
      const lineTotalCents = priceCents * quantity;

      lines.push({
        key,
        productId: product.id,
        ...(variant ? { variantId: variant.id } : {}),
        stepId: product.stepId,
        groupId,
        productName: product.name,
        ...(variant ? { variantName: variant.name } : {}),
        description: product.description,
        image: variant?.image ?? product.image,
        quantity,
        cadence: product.cadence ?? "one-time",
        regularUnitPriceCents: regularPriceCents,
        unitPriceCents: priceCents,
        regularLineTotalCents,
        lineTotalCents,
        savingsCents: Math.max(
          0,
          regularLineTotalCents - lineTotalCents,
        ),
      });
    }
  }

  return lines;
}

export function getReviewGroups(
  state: BundleState,
  source: Catalog = catalog,
  includeEmpty = false,
): ReviewGroup[] {
  const lines = getReviewLines(state, source);

  return REVIEW_GROUP_ORDER.map((groupId) => {
    const groupLines = lines.filter((line) => line.groupId === groupId);
    return {
      id: groupId,
      title: REVIEW_GROUP_TITLES[groupId],
      lines: groupLines,
      distinctProductCount: new Set(
        groupLines.map((line) => line.productId),
      ).size,
      totalQuantity: groupLines.reduce(
        (total, line) => total + line.quantity,
        0,
      ),
    };
  }).filter((group) => includeEmpty || group.lines.length > 0);
}

export function getShippingCents(
  state: BundleState,
  source: Catalog = catalog,
): number {
  const oneTimeSubtotalCents = getReviewLines(state, source)
    .filter((line) => line.cadence === "one-time")
    .reduce((total, line) => total + line.lineTotalCents, 0);
  const threshold = source.shipping.freeThresholdCents;

  return threshold !== undefined && oneTimeSubtotalCents >= threshold
    ? 0
    : source.shipping.priceCents;
}

export function getFinancingAmount(
  state: BundleState,
  source: Catalog = catalog,
): number {
  const lines = getReviewLines(state, source);
  const subtotalCents = lines.reduce(
    (total, line) => total + line.lineTotalCents,
    0,
  );
  const totalCents = subtotalCents + getShippingCents(state, source);

  if (
    totalCents < source.financing.minimumPurchaseCents ||
    source.financing.termMonths <= 0
  ) {
    return 0;
  }

  return (
    source.financing.displayMonthlyCents ??
    Math.ceil(totalCents / source.financing.termMonths)
  );
}

function sumLines(
  lines: readonly ReviewLine[],
  cadence: PriceCadence | undefined,
  price: "regular" | "discounted",
): number {
  return lines
    .filter((line) => cadence === undefined || line.cadence === cadence)
    .reduce(
      (total, line) =>
        total +
        (price === "regular"
          ? line.regularLineTotalCents
          : line.lineTotalCents),
      0,
    );
}

export function getPricingSummary(
  state: BundleState,
  source: Catalog = catalog,
): PricingSummary {
  const lines = getReviewLines(state, source);
  const regularSubtotalCents = sumLines(lines, undefined, "regular");
  const discountedSubtotalCents = sumLines(
    lines,
    undefined,
    "discounted",
  );
  const shippingCents = getShippingCents(state, source);
  const regularShippingCents = source.shipping.regularPriceCents;
  const regularTotalCents = regularSubtotalCents + shippingCents;
  const discountedTotalCents = discountedSubtotalCents + shippingCents;
  const savingsCents = Math.max(
    0,
    regularTotalCents - discountedTotalCents,
  );
  const shippingSavingsCents = Math.max(
    0,
    regularShippingCents - shippingCents,
  );

  return {
    regularSubtotalCents,
    discountedSubtotalCents,
    regularShippingCents,
    shippingCents,
    regularTotalCents,
    discountedTotalCents,
    savingsCents,
    shippingSavingsCents,
    totalSavingsCents: savingsCents + shippingSavingsCents,
    oneTimeRegularSubtotalCents: sumLines(
      lines,
      "one-time",
      "regular",
    ),
    oneTimeDiscountedSubtotalCents: sumLines(
      lines,
      "one-time",
      "discounted",
    ),
    monthlyRegularSubtotalCents: sumLines(lines, "month", "regular"),
    monthlyDiscountedSubtotalCents: sumLines(
      lines,
      "month",
      "discounted",
    ),
    financingTermMonths: source.financing.termMonths,
    financingAmountCents: getFinancingAmount(state, source),
  };
}

export type {
  BundleAction,
  BundleState,
  PricingSummary,
  Product,
  ReviewGroup,
  ReviewLine,
  Variant,
} from "./types";
