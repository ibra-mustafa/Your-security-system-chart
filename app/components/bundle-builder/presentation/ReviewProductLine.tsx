/* eslint-disable @next/next/no-img-element -- Review thumbnails reuse pre-optimized product media. */

import { motion, useIsPresent } from "motion/react";
import { forwardRef } from "react";

import type { ReviewLine } from "../../../lib/types";
import { formatPrice } from "../formatters";
import { motionEase } from "./motion";
import { QuantityStepper } from "./QuantityStepper";

interface ReviewProductLineProps {
  line: ReviewLine;
  maximum?: number;
  onDecrement: (productId: string, variantId?: string) => void;
  onIncrement: (productId: string, variantId?: string) => void;
}

export const ReviewProductLine = forwardRef<
  HTMLLIElement,
  ReviewProductLineProps
>(function ReviewProductLine(
  { line, maximum, onDecrement, onIncrement },
  forwardedRef,
) {
  const isPresent = useIsPresent();

  return (
    <motion.li
      ref={forwardedRef}
      layout="position"
      className="review-line"
      data-line-key={line.key}
      data-motion-state={isPresent ? "present" : "exiting"}
      aria-hidden={isPresent ? undefined : true}
      inert={isPresent ? undefined : true}
      initial={{ opacity: 0, y: 9, scale: 0.985 }}
      animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: 12, height: 0, scale: 0.985 }}
      transition={{
        duration: 0.24,
        ease: motionEase,
        layout: {
          type: "spring",
          stiffness: 430,
          damping: 34,
          mass: 0.72,
        },
      }}
    >
      <div className="review-line__product">
        <span className="review-thumb">
          <img
            src={line.image}
            alt=""
            width={44}
            height={44}
            loading="lazy"
          />
        </span>
        <span>
          <strong>{line.productName}</strong>
          {line.variantName ? (
            <small>{line.variantName}</small>
          ) : line.productId === "wyze-sense-hub" ? (
            <small>Required</small>
          ) : null}
        </span>
      </div>
      <QuantityStepper
        compact
        value={line.quantity}
        maximum={maximum}
        label={`${line.variantName ?? ""} ${line.productName}`.trim()}
        onDecrement={() => onDecrement(line.productId, line.variantId)}
        onIncrement={() => onIncrement(line.productId, line.variantId)}
      />
      <div className="review-price">
        {line.regularLineTotalCents > line.lineTotalCents ? (
          <del>{formatPrice(line.regularLineTotalCents, line.cadence)}</del>
        ) : null}
        <strong>{formatPrice(line.lineTotalCents, line.cadence)}</strong>
      </div>
    </motion.li>
  );
});
