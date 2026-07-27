import {
  BadgeCheck,
  RotateCcw,
  Save,
  ShoppingCart,
  Truck,
} from "lucide-react";
import {
  AnimatePresence,
  LayoutGroup,
  motion,
} from "motion/react";

import type {
  PricingSummary,
  ReviewGroup,
} from "../../../lib/types";
import { formatMoney } from "../formatters";
import { motionEase } from "./motion";
import { ReviewProductLine } from "./ReviewProductLine";

interface ReviewPanelProps {
  groups: readonly ReviewGroup[];
  pricing: PricingSummary;
  maximumByProductId: Readonly<Record<string, number>>;
  feedbackMessage: string;
  onDecrement: (productId: string, variantId?: string) => void;
  onIncrement: (productId: string, variantId?: string) => void;
  onSave: () => void;
  onCheckout: () => void;
  onReset: () => void;
}

export function ReviewPanel({
  groups,
  pricing,
  maximumByProductId,
  feedbackMessage,
  onDecrement,
  onIncrement,
  onSave,
  onCheckout,
  onReset,
}: ReviewPanelProps) {
  return (
    <aside id="review" className="review-panel" aria-labelledby="review-title">
      <p className="eyebrow">Review</p>
      <h2 id="review-title">Your security system</h2>
      <p className="review-intro">
        Review your personalized protection system designed to keep what
        matters most safe.
      </p>

      <LayoutGroup id="bundle-review">
        <div className="review-groups">
          <AnimatePresence initial={false} mode="popLayout">
            {groups.length ? (
              groups.map((group) => (
                <motion.section
                  layout="position"
                  key={group.id}
                  className="review-group"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6, height: 0 }}
                  transition={{ duration: 0.24, ease: motionEase }}
                >
                  <h3>{group.title}</h3>
                  <motion.ul layout>
                    <AnimatePresence initial={false} mode="popLayout">
                      {group.lines.map((line) => (
                        <ReviewProductLine
                          key={line.key}
                          line={line}
                          maximum={maximumByProductId[line.productId]}
                          onDecrement={onDecrement}
                          onIncrement={onIncrement}
                        />
                      ))}
                    </AnimatePresence>
                  </motion.ul>
                </motion.section>
              ))
            ) : (
              <motion.div
                key="empty-review"
                layout
                className="empty-review"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.22, ease: motionEase }}
              >
                <ShoppingCart aria-hidden="true" />
                <p>Add a product to start building your system.</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </LayoutGroup>

      <div className="shipping-row">
        <span className="shipping-icon">
          <Truck aria-hidden="true" />
        </span>
        <strong>Fast Shipping</strong>
        <span className="shipping-price">
          {pricing.regularShippingCents > pricing.shippingCents ? (
            <del>{formatMoney(pricing.regularShippingCents)}</del>
          ) : null}
          <strong>
            {pricing.shippingCents === 0
              ? "FREE"
              : formatMoney(pricing.shippingCents)}
          </strong>
        </span>
      </div>

      <div className="guarantee-row">
        <span className="guarantee-badge">
          <BadgeCheck aria-hidden="true" />
          <span>
            <strong>100%</strong>
            <small>satisfaction guarantee</small>
          </span>
        </span>
        <span className="finance-pill">
          as low as {formatMoney(pricing.financingAmountCents)}/mo
        </span>
      </div>

      <div className="total-row">
        <span>Total</span>
        <span>
          {pricing.regularTotalCents > pricing.discountedTotalCents ? (
            <del>{formatMoney(pricing.regularTotalCents)}</del>
          ) : null}
          <motion.strong
            key={pricing.discountedTotalCents}
            initial={{ opacity: 0.45, y: 6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.24, ease: motionEase }}
          >
            {formatMoney(pricing.discountedTotalCents)}
          </motion.strong>
        </span>
      </div>
      {pricing.savingsCents > 0 ? (
        <p className="savings-callout">
          Congrats! You&apos;re saving{" "}
          <strong>{formatMoney(pricing.savingsCents)}</strong> on your security
          bundle!
        </p>
      ) : null}

      <button type="button" className="checkout-button" onClick={onCheckout}>
        Checkout
      </button>
      <button type="button" className="save-link" onClick={onSave}>
        <Save aria-hidden="true" />
        Save my system for later
      </button>
      <button type="button" className="reset-link" onClick={onReset}>
        <RotateCcw aria-hidden="true" />
        Reset to the recommended system
      </button>
      <div className="status-region" aria-live="polite" aria-atomic="true">
        <AnimatePresence initial={false} mode="wait">
          {feedbackMessage ? (
            <motion.span
              key={feedbackMessage}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: motionEase }}
            >
              {feedbackMessage}
            </motion.span>
          ) : null}
        </AnimatePresence>
      </div>
    </aside>
  );
}
