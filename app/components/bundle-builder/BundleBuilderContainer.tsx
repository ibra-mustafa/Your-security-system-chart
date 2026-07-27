"use client";

import { MotionConfig } from "motion/react";

import { BundleBuilderView } from "./presentation/BundleBuilderView";
import { useBundleBuilderController } from "./useBundleBuilderController";

export function BundleBuilderContainer() {
  const controller = useBundleBuilderController();

  return (
    <MotionConfig reducedMotion="user">
      <BundleBuilderView {...controller} />
    </MotionConfig>
  );
}
