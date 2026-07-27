import { describe, expect, it } from "vitest";

import { createBundleBuilderViewModel } from "../app/components/bundle-builder/view-model";
import {
  bundleReducer,
  initialBundleState,
} from "../app/lib/bundle-state";

describe("createBundleBuilderViewModel", () => {
  it("projects the recommended domain state into render-ready step data", () => {
    const model = createBundleBuilderViewModel(initialBundleState);
    const cameraStep = model.steps.find(
      (candidate) => candidate.step.id === "cameras",
    );
    const camera = cameraStep?.products.find(
      (candidate) => candidate.product.id === "wyze-cam-v4",
    );

    expect(model.steps).toHaveLength(4);
    expect(cameraStep).toMatchObject({
      isOpen: true,
      selectedCount: 2,
      nextStepId: "plan",
    });
    expect(camera).toMatchObject({
      activeVariantId: "white",
      quantity: 1,
      aggregateQuantity: 1,
      priceCents: 2798,
      quantityLabel: "White Wyze Cam v4",
    });
    expect(model.pricing.discountedTotalCents).toBe(18789);
    expect(model.maximumByProductId["wyze-cam-v4"]).toBe(10);
  });

  it("keeps the active variant line separate from aggregate selection data", () => {
    const withBlackVariant = bundleReducer(
      bundleReducer(initialBundleState, {
        type: "set-active-variant",
        productId: "wyze-cam-v4",
        variantId: "black",
      }),
      {
        type: "increment-quantity",
        productId: "wyze-cam-v4",
        variantId: "black",
      },
    );
    const model = createBundleBuilderViewModel(withBlackVariant);
    const cameraStep = model.steps.find(
      (candidate) => candidate.step.id === "cameras",
    );
    const camera = cameraStep?.products.find(
      (candidate) => candidate.product.id === "wyze-cam-v4",
    );
    const cameraLines = model.reviewGroups
      .find((group) => group.id === "cameras")
      ?.lines.filter((line) => line.productId === "wyze-cam-v4");

    expect(camera).toMatchObject({
      activeVariantId: "black",
      quantity: 1,
      aggregateQuantity: 2,
      quantityLabel: "Black Wyze Cam v4",
    });
    expect(cameraStep?.selectedCount).toBe(2);
    expect(cameraLines?.map((line) => line.variantId)).toEqual([
      "white",
      "black",
    ]);
  });
});
