import { describe, expect, it } from "vitest";

import {
  buildLineKey,
  bundleReducer,
  createInitialBundleState,
  getDistinctProductCount,
  getLineQuantity,
  getPricingSummary,
  getProductQuantity,
  getReviewGroups,
} from "../app/lib/bundle-state";
import { catalog } from "../app/lib/catalog";
import {
  BUNDLE_STORAGE_KEY,
  deserializeSavedBundle,
  loadSavedBundle,
  saveBundle,
  serializeSavedBundle,
  type StorageLike,
} from "../app/lib/persistence";
import type { BundleState } from "../app/lib/types";

function memoryStorage(): StorageLike & { values: Map<string, string> } {
  const values = new Map<string, string>();

  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
    removeItem: (key) => {
      values.delete(key);
    },
  };
}

describe("bundle domain", () => {
  it("seeds the Figma-recommended bundle and computes exact totals", () => {
    const state = createInitialBundleState(catalog);
    const pricing = getPricingSummary(state, catalog);

    expect(state.expandedStepId).toBe("cameras");
    expect(state.quantities).toEqual({
      [buildLineKey("wyze-cam-v4", "white")]: 1,
      [buildLineKey("wyze-cam-pan-v3", "white")]: 2,
      [buildLineKey("cam-unlimited")]: 1,
      [buildLineKey("wyze-sense-motion-sensor")]: 2,
      [buildLineKey("wyze-sense-hub")]: 1,
      [buildLineKey("wyze-microsd-card-256gb")]: 2,
    });
    expect(pricing).toMatchObject({
      regularSubtotalCents: 23_881,
      discountedSubtotalCents: 18_789,
      regularShippingCents: 599,
      shippingCents: 0,
      regularTotalCents: 23_881,
      discountedTotalCents: 18_789,
      savingsCents: 5_092,
      shippingSavingsCents: 599,
      totalSavingsCents: 5_691,
      oneTimeRegularSubtotalCents: 22_582,
      oneTimeDiscountedSubtotalCents: 17_790,
      monthlyRegularSubtotalCents: 1_299,
      monthlyDiscountedSubtotalCents: 999,
      financingTermMonths: 12,
      financingAmountCents: 1_919,
    });
  });

  it("tracks variants independently without inflating distinct-product counts", () => {
    let state = createInitialBundleState(catalog);

    state = bundleReducer(state, {
      type: "increment-quantity",
      productId: "wyze-cam-v4",
      variantId: "black",
      amount: 2,
    });

    expect(getLineQuantity(state, "wyze-cam-v4", "white")).toBe(1);
    expect(getLineQuantity(state, "wyze-cam-v4", "black")).toBe(2);
    expect(getProductQuantity(state, "wyze-cam-v4")).toBe(3);
    expect(getDistinctProductCount(state, "cameras", catalog)).toBe(2);
    expect(getDistinctProductCount(state, undefined, catalog)).toBe(6);

    state = bundleReducer(state, {
      type: "remove-line",
      productId: "wyze-cam-v4",
      variantId: "white",
    });

    expect(getLineQuantity(state, "wyze-cam-v4", "white")).toBe(0);
    expect(getLineQuantity(state, "wyze-cam-v4", "black")).toBe(2);
    expect(getDistinctProductCount(state, "cameras", catalog)).toBe(2);
  });

  it("derives ordered review groups and one line per selected variant", () => {
    let state = createInitialBundleState(catalog);
    state = bundleReducer(state, {
      type: "increment-quantity",
      productId: "wyze-cam-v4",
      variantId: "grey",
    });

    const groups = getReviewGroups(state, catalog);

    expect(groups.map(({ id }) => id)).toEqual([
      "cameras",
      "sensors",
      "accessories",
      "plan",
    ]);
    expect(groups.map(({ title }) => title)).toEqual([
      "Cameras",
      "Sensors",
      "Accessories",
      "Plan",
    ]);

    const cameras = groups[0];
    expect(cameras).toMatchObject({
      distinctProductCount: 2,
      totalQuantity: 4,
    });
    expect(
      cameras.lines.map(({ productId, variantId, quantity }) => ({
        productId,
        variantId,
        quantity,
      })),
    ).toEqual([
      {
        productId: "wyze-cam-v4",
        variantId: "white",
        quantity: 1,
      },
      {
        productId: "wyze-cam-v4",
        variantId: "grey",
        quantity: 1,
      },
      {
        productId: "wyze-cam-pan-v3",
        variantId: "white",
        quantity: 2,
      },
    ]);
    expect(groups[1]).toMatchObject({
      distinctProductCount: 2,
      totalQuantity: 3,
    });
    expect(groups[2]).toMatchObject({
      distinctProductCount: 1,
      totalQuantity: 2,
    });
    expect(groups[3]).toMatchObject({
      distinctProductCount: 1,
      totalQuantity: 1,
    });
  });

  it("round-trips a normalized saved bundle through storage", () => {
    const storage = memoryStorage();
    let state = createInitialBundleState(catalog);
    state = bundleReducer(state, {
      type: "set-active-variant",
      productId: "wyze-cam-v4",
      variantId: "black",
    });
    state = bundleReducer(state, {
      type: "set-quantity",
      productId: "wyze-cam-v4",
      variantId: "black",
      quantity: 3,
    });

    expect(saveBundle(state, storage, catalog)).toBe(true);
    expect(storage.values.has(BUNDLE_STORAGE_KEY)).toBe(true);
    expect(loadSavedBundle(storage, catalog)).toEqual(
      deserializeSavedBundle(serializeSavedBundle(state, catalog), catalog),
    );
    expect(loadSavedBundle(storage, catalog)).toMatchObject({
      expandedStepId: "cameras",
      quantities: {
        [buildLineKey("wyze-cam-v4", "white")]: 1,
        [buildLineKey("wyze-cam-v4", "black")]: 3,
      },
      activeVariantByProduct: {
        "wyze-cam-v4": "black",
      },
    });
  });

  it.each([
    ["invalid JSON", "not-json"],
    [
      "an unsupported version",
      JSON.stringify({
        version: 999,
        state: createInitialBundleState(catalog),
      }),
    ],
    [
      "an invalid quantity",
      JSON.stringify({
        version: 1,
        state: {
          ...createInitialBundleState(catalog),
          quantities: { [buildLineKey("wyze-cam-v4", "white")]: -1 },
        } satisfies BundleState,
      }),
    ],
    [
      "an unknown variant",
      JSON.stringify({
        version: 1,
        state: {
          ...createInitialBundleState(catalog),
          quantities: { [buildLineKey("wyze-cam-v4", "purple")]: 1 },
        } satisfies BundleState,
      }),
    ],
  ])("rejects %s instead of hydrating corrupt persistence", (_, payload) => {
    const storage = memoryStorage();
    storage.setItem(BUNDLE_STORAGE_KEY, payload);

    expect(deserializeSavedBundle(payload, catalog)).toBeNull();
    expect(loadSavedBundle(storage, catalog)).toBeNull();
  });
});
