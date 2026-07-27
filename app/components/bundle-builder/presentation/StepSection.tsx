import { ChevronDown } from "lucide-react";
import { motion } from "motion/react";
import type { RefCallback } from "react";

import type { StepViewModel } from "../contracts";
import { motionEase } from "./motion";
import { ProductCard } from "./ProductCard";
import { stepIcons, stepTitles } from "./step-presentation";

interface StepSectionProps {
  model: StepViewModel;
  totalSteps: number;
  headerRef: RefCallback<HTMLButtonElement>;
  onToggle: (stepId: StepViewModel["step"]["id"]) => void;
  onNext: () => void;
  onSetActiveVariant: (productId: string, variantId: string) => void;
  onDecrement: (productId: string, variantId?: string) => void;
  onIncrement: (productId: string, variantId?: string) => void;
}

export function StepSection({
  model,
  totalSteps,
  headerRef,
  onToggle,
  onNext,
  onSetActiveVariant,
  onDecrement,
  onIncrement,
}: StepSectionProps) {
  const { step, isOpen, selectedCount, products, nextStepId } = model;

  return (
    <section className={`builder-step${isOpen ? " builder-step--open" : ""}`}>
      <button
        ref={headerRef}
        type="button"
        className="step-header"
        aria-expanded={isOpen}
        aria-controls={`step-panel-${step.id}`}
        onClick={() => onToggle(step.id)}
      >
        <span className="step-heading">
          <span className="step-kicker">
            Step {step.number} of {totalSteps}
          </span>
          <span className="step-title">
            <span className="step-icon">{stepIcons[step.id]}</span>
            <span>{stepTitles[step.id]}</span>
          </span>
        </span>
        <span className="step-state">
          {selectedCount > 0 ? (
            <motion.span
              key={selectedCount}
              initial={{ opacity: 0.45, y: 3, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.24, ease: motionEase }}
            >
              {selectedCount} selected
              <span className="sr-only"> in this step</span>
            </motion.span>
          ) : null}
          <span className="step-chevron" aria-hidden="true">
            <ChevronDown aria-hidden="true" />
          </span>
        </span>
      </button>

      <div
        id={`step-panel-${step.id}`}
        className="step-panel-motion"
        data-motion-state={isOpen ? "open" : "closed"}
        aria-hidden={!isOpen}
        inert={isOpen ? undefined : true}
      >
        <div className="step-panel-clip">
          <div className="step-panel">
            <p className="step-description">{step.description}</p>
            <div
              className={`product-grid${
                products.length < 3 ? " product-grid--compact" : ""
              }`}
            >
              {products.map((product, index) => (
                <ProductCard
                  key={product.product.id}
                  model={product}
                  motionIndex={index}
                  onSetActiveVariant={onSetActiveVariant}
                  onDecrement={onDecrement}
                  onIncrement={onIncrement}
                />
              ))}
            </div>
            {nextStepId ? (
              <button type="button" className="next-button" onClick={onNext}>
                Next: {stepTitles[nextStepId]}
              </button>
            ) : (
              <a className="next-button" href="#review">
                Review your system
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
