import { catalog, getProductById } from "./catalog";
import {
  buildLineKey,
  normalizeBundleState,
  parseLineKey,
} from "./bundle-state";
import type { BundleState, Catalog, StepId } from "./types";

export const BUNDLE_STORAGE_VERSION = 1;
export const BUNDLE_STORAGE_KEY = "wyze-bundle-builder:saved-system";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

interface SavedBundlePayloadV1 {
  version: typeof BUNDLE_STORAGE_VERSION;
  state: BundleState;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function getBrowserStorage(): StorageLike | null {
  try {
    const storage = (
      globalThis as typeof globalThis & {
        localStorage?: StorageLike;
      }
    ).localStorage;
    return storage ?? null;
  } catch {
    return null;
  }
}

function isValidExpandedStepId(
  value: unknown,
  source: Catalog,
): value is StepId | null {
  return (
    value === null ||
    (typeof value === "string" &&
      source.steps.some((step) => step.id === value))
  );
}

function isValidActiveVariantRecord(
  value: unknown,
  source: Catalog,
): value is Record<string, string> {
  if (!isRecord(value)) {
    return false;
  }

  return Object.entries(value).every(([productId, variantId]) => {
    if (typeof variantId !== "string") {
      return false;
    }
    const product = getProductById(productId, source);
    return Boolean(
      product?.variants?.some((variant) => variant.id === variantId),
    );
  });
}

function isValidQuantityRecord(
  value: unknown,
  source: Catalog,
): value is Record<string, number> {
  if (!isRecord(value)) {
    return false;
  }

  return Object.entries(value).every(([lineKey, quantity]) => {
    if (
      typeof quantity !== "number" ||
      !Number.isInteger(quantity) ||
      quantity <= 0
    ) {
      return false;
    }

    const parsed = parseLineKey(lineKey);
    if (!parsed || buildLineKey(parsed.productId, parsed.variantId) !== lineKey) {
      return false;
    }

    const product = getProductById(parsed.productId, source);
    if (!product || quantity > (product.maxQuantity ?? 10)) {
      return false;
    }

    return product.variants?.length
      ? product.variants.some(
          (variant) => variant.id === parsed.variantId,
        )
      : parsed.variantId === undefined;
  });
}

function toStableState(
  state: BundleState,
  source: Catalog,
): BundleState {
  const normalized = normalizeBundleState(state, source);
  return {
    expandedStepId: normalized.expandedStepId,
    quantities: Object.fromEntries(
      Object.entries(normalized.quantities).sort(([left], [right]) =>
        left.localeCompare(right),
      ),
    ),
    activeVariantByProduct: Object.fromEntries(
      Object.entries(normalized.activeVariantByProduct).sort(
        ([left], [right]) => left.localeCompare(right),
      ),
    ),
  };
}

export function serializeSavedBundle(
  state: BundleState,
  source: Catalog = catalog,
): string {
  const payload: SavedBundlePayloadV1 = {
    version: BUNDLE_STORAGE_VERSION,
    state: toStableState(state, source),
  };
  return JSON.stringify(payload);
}

export function deserializeSavedBundle(
  serialized: string,
  source: Catalog = catalog,
): BundleState | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    return null;
  }

  if (
    !isRecord(parsed) ||
    parsed.version !== BUNDLE_STORAGE_VERSION ||
    !isRecord(parsed.state)
  ) {
    return null;
  }

  const rawState = parsed.state;
  if (
    !isValidExpandedStepId(rawState.expandedStepId, source) ||
    !isValidQuantityRecord(rawState.quantities, source) ||
    !isValidActiveVariantRecord(
      rawState.activeVariantByProduct,
      source,
    )
  ) {
    return null;
  }

  return normalizeBundleState(
    {
      expandedStepId: rawState.expandedStepId,
      quantities: rawState.quantities,
      activeVariantByProduct: rawState.activeVariantByProduct,
    },
    source,
  );
}

export function loadSavedBundle(
  storage: StorageLike | null = getBrowserStorage(),
  source: Catalog = catalog,
): BundleState | null {
  if (!storage) {
    return null;
  }

  try {
    const serialized = storage.getItem(BUNDLE_STORAGE_KEY);
    return serialized === null
      ? null
      : deserializeSavedBundle(serialized, source);
  } catch {
    return null;
  }
}

export function saveBundle(
  state: BundleState,
  storage: StorageLike | null = getBrowserStorage(),
  source: Catalog = catalog,
): boolean {
  if (!storage) {
    return false;
  }

  try {
    storage.setItem(
      BUNDLE_STORAGE_KEY,
      serializeSavedBundle(state, source),
    );
    return true;
  } catch {
    return false;
  }
}
