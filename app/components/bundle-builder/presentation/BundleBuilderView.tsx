import { motion } from "motion/react";

import type { BundleBuilderController } from "../contracts";
import { formatMoney } from "../formatters";
import { motionEase } from "./motion";
import { ReviewPanel } from "./ReviewPanel";
import { StepSection } from "./StepSection";

export function BundleBuilderView({
  viewModel,
  feedbackMessage,
  actions,
}: BundleBuilderController) {
  const { steps, reviewGroups, pricing, maximumByProductId } = viewModel;

  return (
    <>
      <header className="mobile-welcome">
        <p className="eyebrow">Build your system</p>
        <h1>Let&apos;s get started!</h1>
        <p>
          Choose your products and plan. Your security system updates as you
          build.
        </p>
      </header>
      <main className="bundle-shell">
        <section className="builder-column" aria-label="Security system builder">
          <h2 className="sr-only">Configure your security system</h2>
          {steps.map((step) => (
            <StepSection
              key={step.step.id}
              model={step}
              totalSteps={steps.length}
              headerRef={(node) =>
                actions.setStepHeaderRef(step.step.id, node)
              }
              onToggle={actions.toggleStep}
              onNext={actions.showNextStep}
              onSetActiveVariant={actions.setActiveVariant}
              onDecrement={actions.decrementQuantity}
              onIncrement={actions.incrementQuantity}
            />
          ))}
        </section>
        <ReviewPanel
          groups={reviewGroups}
          pricing={pricing}
          maximumByProductId={maximumByProductId}
          feedbackMessage={feedbackMessage}
          onDecrement={actions.decrementQuantity}
          onIncrement={actions.incrementQuantity}
          onSave={actions.save}
          onCheckout={actions.checkout}
          onReset={actions.reset}
        />
      </main>
      <div className="mobile-total-bar">
        <span>
          <small>System total</small>
          <motion.strong
            key={pricing.discountedTotalCents}
            initial={{ opacity: 0.45, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: motionEase }}
          >
            {formatMoney(pricing.discountedTotalCents)}
          </motion.strong>
        </span>
        <a href="#review">View system</a>
      </div>
    </>
  );
}
