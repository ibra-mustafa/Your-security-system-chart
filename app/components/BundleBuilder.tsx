"use client";

/* eslint-disable @next/next/no-img-element -- Product media is pre-optimized WebP with explicit dimensions and loading priority. */

import {
  BadgeCheck,
  Camera,
  Check,
  ChevronDown,
  Grid3X3,
  Minus,
  Plus,
  Radio,
  RotateCcw,
  Save,
  Shield,
  ShoppingCart,
  Truck,
} from "lucide-react";
import {
  AnimatePresence,
  LayoutGroup,
  MotionConfig,
  motion,
  useIsPresent,
} from "motion/react";
import {
  type CSSProperties,
  type Dispatch,
  type ReactNode,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import {
  bundleReducer,
  getDistinctProductCount,
  getLineQuantity,
  getPricingSummary,
  getProductQuantity,
  getReviewGroups,
  initialBundleState,
} from "../lib/bundle-state";
import { catalog, getProductsForStep } from "../lib/catalog";
import { loadSavedBundle, saveBundle } from "../lib/persistence";
import type {
  BundleAction,
  BundleState,
  BundleStep,
  Product,
  ReviewLine,
  StepId,
  Variant,
} from "../lib/types";

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

const motionEase = [0.22, 1, 0.36, 1] as const;

const stepTitles: Record<StepId, string> = {
  cameras: "Choose your cameras",
  plan: "Choose your plan",
  sensors: "Choose your sensors",
  "extra-protection": "Add extra protection",
};

const stepIcons: Record<StepId, ReactNode> = {
  cameras: <Camera aria-hidden="true" />,
  plan: <Shield aria-hidden="true" />,
  sensors: <Radio aria-hidden="true" />,
  "extra-protection": <Grid3X3 aria-hidden="true" />,
};

function formatMoney(cents: number): string {
  return currency.format(cents / 100);
}

function formatPrice(cents: number, cadence?: "one-time" | "month") {
  if (cents === 0) {
    return "FREE";
  }
  return `${formatMoney(cents)}${cadence === "month" ? "/mo" : ""}`;
}

function getActiveVariant(
  state: BundleState,
  product: Product,
): Variant | undefined {
  const activeId = state.activeVariantByProduct[product.id];
  return product.variants?.find((variant) => variant.id === activeId);
}

interface QuantityStepperProps {
  value: number;
  label: string;
  maximum?: number;
  compact?: boolean;
  onDecrement: () => void;
  onIncrement: () => void;
}

function QuantityStepper({
  value,
  label,
  maximum = 10,
  compact = false,
  onDecrement,
  onIncrement,
}: QuantityStepperProps) {
  return (
    <div
      className={`quantity-stepper${compact ? " quantity-stepper--compact" : ""}`}
      aria-label={`${label} quantity`}
    >
      <button
        type="button"
        onClick={onDecrement}
        disabled={value === 0}
        aria-label={`Decrease ${label} quantity`}
      >
        <Minus aria-hidden="true" />
      </button>
      <output aria-label={`${label} quantity is ${value}`}>{value}</output>
      <button
        type="button"
        onClick={onIncrement}
        disabled={value >= maximum}
        aria-label={`Increase ${label} quantity`}
      >
        <Plus aria-hidden="true" />
      </button>
    </div>
  );
}

function VariantSelector({
  product,
  state,
  dispatch,
}: {
  product: Product;
  state: BundleState;
  dispatch: Dispatch<BundleAction>;
}) {
  if (!product.variants?.length) {
    return null;
  }

  const activeVariantId =
    state.activeVariantByProduct[product.id] ?? product.variants[0]?.id;

  return (
    <fieldset className="variant-selector">
      <legend>Choose a color for {product.name}</legend>
      <div className="variant-options">
        {product.variants.map((variant) => {
          const inputId = `variant-${product.id}-${variant.id}`;
          return (
            <label
              key={variant.id}
              className={
                activeVariantId === variant.id ? "is-active" : undefined
              }
              htmlFor={inputId}
            >
              <input
                id={inputId}
                type="radio"
                name={`variant-${product.id}`}
                value={variant.id}
                checked={activeVariantId === variant.id}
                onChange={() =>
                  dispatch({
                    type: "set-active-variant",
                    productId: product.id,
                    variantId: variant.id,
                  })
                }
              />
              {variant.image ? (
                <img
                  src={variant.image}
                  alt=""
                  width={22}
                  height={22}
                  loading="lazy"
                />
              ) : (
                <span
                  className="variant-swatch"
                  style={{ backgroundColor: variant.swatch }}
                  aria-hidden="true"
                />
              )}
              <span>{variant.name}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function ProductCard({
  product,
  state,
  dispatch,
  motionIndex,
}: {
  product: Product;
  state: BundleState;
  dispatch: Dispatch<BundleAction>;
  motionIndex: number;
}) {
  const activeVariant = getActiveVariant(state, product);
  const variantId = activeVariant?.id;
  const quantity = getLineQuantity(state, product.id, variantId);
  const aggregateQuantity = getProductQuantity(state, product.id);
  const regularPrice =
    activeVariant?.regularPriceCents ?? product.regularPriceCents;
  const activePrice = activeVariant?.priceCents ?? product.priceCents;
  const quantityLabel = activeVariant
    ? `${activeVariant.name} ${product.name}`
    : product.name;
  const image = activeVariant?.image ?? product.image;

  return (
    <article
      style={
        {
          "--motion-delay": `${Math.min(motionIndex, 5) * 45 + 70}ms`,
        } as CSSProperties
      }
      className={`product-card${
        aggregateQuantity > 0 ? " product-card--selected" : ""
      }`}
    >
      {product.badge ? <span className="discount-badge">{product.badge}</span> : null}
      <AnimatePresence initial={false}>
        {aggregateQuantity > 0 ? (
          <motion.span
            key="selected"
            className="selected-mark"
            initial={{ opacity: 0, scale: 0.45, rotate: -25 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            exit={{ opacity: 0, scale: 0.55, rotate: 18 }}
            transition={{ duration: 0.2, ease: motionEase }}
          >
            <Check aria-hidden="true" />
            <span className="sr-only">Selected</span>
          </motion.span>
        ) : null}
      </AnimatePresence>
      <div className="product-card__content">
        <div className="product-image-wrap">
          <img
            className="product-image"
            src={image}
            alt={product.name}
            width={220}
            height={170}
            loading={product.id === "wyze-cam-v4" ? "eager" : "lazy"}
          />
        </div>
        <div className="product-copy">
          <h3>{product.name}</h3>
          <p>{product.description}</p>
          {product.learnMoreUrl ? (
            <a href={product.learnMoreUrl} target="_blank" rel="noreferrer">
              Learn More
            </a>
          ) : (
            <span className="learn-more" aria-hidden="true">
              Learn More
            </span>
          )}
          <VariantSelector
            product={product}
            state={state}
            dispatch={dispatch}
          />
        </div>
      </div>
      <div className="product-card__footer">
        <QuantityStepper
          value={quantity}
          maximum={product.maxQuantity}
          label={quantityLabel}
          onDecrement={() =>
            dispatch({
              type: "decrement-quantity",
              productId: product.id,
              variantId,
            })
          }
          onIncrement={() =>
            dispatch({
              type: "increment-quantity",
              productId: product.id,
              variantId,
            })
          }
        />
        <div className="card-price" aria-label={`${product.name} price`}>
          {regularPrice > activePrice ? (
            <del>{formatPrice(regularPrice, product.cadence)}</del>
          ) : null}
          <strong>{formatPrice(activePrice, product.cadence)}</strong>
        </div>
      </div>
    </article>
  );
}

function StepSection({
  step,
  state,
  dispatch,
  headerRef,
}: {
  step: BundleStep;
  state: BundleState;
  dispatch: Dispatch<BundleAction>;
  headerRef: (node: HTMLButtonElement | null) => void;
}) {
  const isOpen = state.expandedStepId === step.id;
  const selectedCount = getDistinctProductCount(state, step.id);
  const products = getProductsForStep(step.id);
  const nextStep = catalog.steps[step.number];

  return (
    <section className={`builder-step${isOpen ? " builder-step--open" : ""}`}>
      <button
        ref={headerRef}
        type="button"
        className="step-header"
        aria-expanded={isOpen}
        aria-controls={`step-panel-${step.id}`}
        onClick={() => dispatch({ type: "toggle-step", stepId: step.id })}
      >
        <span className="step-heading">
          <span className="step-kicker">
            Step {step.number} of {catalog.steps.length}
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
                  key={product.id}
                  product={product}
                  state={state}
                  dispatch={dispatch}
                  motionIndex={index}
                />
              ))}
            </div>
            {nextStep ? (
              <button
                type="button"
                className="next-button"
                onClick={() => dispatch({ type: "next-step" })}
              >
                Next: {stepTitles[nextStep.id]}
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

function ReviewProductLine({
  line,
  dispatch,
}: {
  line: ReviewLine;
  dispatch: Dispatch<BundleAction>;
}) {
  const isPresent = useIsPresent();
  const product = catalog.products.find(
    (candidate) => candidate.id === line.productId,
  );

  return (
    <motion.li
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
        maximum={product?.maxQuantity}
        label={`${line.variantName ?? ""} ${line.productName}`.trim()}
        onDecrement={() =>
          dispatch({
            type: "decrement-quantity",
            productId: line.productId,
            variantId: line.variantId,
          })
        }
        onIncrement={() =>
          dispatch({
            type: "increment-quantity",
            productId: line.productId,
            variantId: line.variantId,
          })
        }
      />
      <div className="review-price">
        {line.regularLineTotalCents > line.lineTotalCents ? (
          <del>{formatPrice(line.regularLineTotalCents, line.cadence)}</del>
        ) : null}
        <strong>{formatPrice(line.lineTotalCents, line.cadence)}</strong>
      </div>
    </motion.li>
  );
}

function ReviewPanel({
  state,
  dispatch,
  saveStatus,
  checkoutStatus,
  onSave,
  onCheckout,
  onReset,
}: {
  state: BundleState;
  dispatch: Dispatch<BundleAction>;
  saveStatus: string;
  checkoutStatus: string;
  onSave: () => void;
  onCheckout: () => void;
  onReset: () => void;
}) {
  const groups = useMemo(() => getReviewGroups(state), [state]);
  const pricing = useMemo(() => getPricingSummary(state), [state]);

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
                          dispatch={dispatch}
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
          {saveStatus || checkoutStatus ? (
            <motion.span
              key={saveStatus || checkoutStatus}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: motionEase }}
            >
              {saveStatus || checkoutStatus}
            </motion.span>
          ) : null}
        </AnimatePresence>
      </div>
    </aside>
  );
}

export function BundleBuilder() {
  const [state, dispatch] = useReducer(bundleReducer, initialBundleState);
  const [saveStatus, setSaveStatus] = useState("");
  const [checkoutStatus, setCheckoutStatus] = useState("");
  const stepHeaderRefs = useRef<
    Partial<Record<StepId, HTMLButtonElement | null>>
  >({});
  const previousExpandedStep = useRef(state.expandedStepId);
  const pricing = useMemo(() => getPricingSummary(state), [state]);

  useEffect(() => {
    const savedState = loadSavedBundle();
    if (!savedState) {
      return;
    }

    const animationFrame = window.requestAnimationFrame(() => {
      dispatch({ type: "hydrate", state: savedState });
      setSaveStatus("Your saved system was restored on this device.");
    });

    return () => window.cancelAnimationFrame(animationFrame);
  }, []);

  useEffect(() => {
    const current = state.expandedStepId;
    if (
      current &&
      previousExpandedStep.current &&
      previousExpandedStep.current !== current
    ) {
      window.requestAnimationFrame(() => {
        const header = stepHeaderRefs.current[current];
        header?.focus({ preventScroll: true });
        const prefersReducedMotion = window.matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches;
        header?.scrollIntoView({
          behavior: prefersReducedMotion ? "auto" : "smooth",
          block: "start",
        });
      });
    }
    previousExpandedStep.current = current;
  }, [state.expandedStepId]);

  function handleSave() {
    setCheckoutStatus("");
    const saved = saveBundle(state);
    setSaveStatus(
      saved
        ? `Saved locally at ${new Intl.DateTimeFormat("en", {
            hour: "numeric",
            minute: "2-digit",
          }).format(new Date())}.`
        : "This browser could not save your system.",
    );
  }

  function handleCheckout() {
    setSaveStatus("");
    setCheckoutStatus(
      "Your configuration is ready. Checkout is a demo in this prototype.",
    );
  }

  function handleReset() {
    dispatch({ type: "reset" });
    setCheckoutStatus("");
    setSaveStatus("The recommended system has been restored.");
  }

  return (
    <MotionConfig reducedMotion="user">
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
          {catalog.steps.map((step) => (
            <StepSection
              key={step.id}
              step={step}
              state={state}
              dispatch={dispatch}
              headerRef={(node) => {
                stepHeaderRefs.current[step.id] = node;
              }}
            />
          ))}
        </section>
        <ReviewPanel
          state={state}
          dispatch={dispatch}
          saveStatus={saveStatus}
          checkoutStatus={checkoutStatus}
          onSave={handleSave}
          onCheckout={handleCheckout}
          onReset={handleReset}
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
    </MotionConfig>
  );
}
