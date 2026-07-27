/* eslint-disable @next/next/no-img-element -- Product media is pre-optimized WebP with explicit dimensions and loading priority. */

import { Check } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { CSSProperties } from "react";

import type { ProductCardViewModel } from "../contracts";
import { formatPrice } from "../formatters";
import { motionEase } from "./motion";
import { QuantityStepper } from "./QuantityStepper";
import { VariantSelector } from "./VariantSelector";

interface ProductCardProps {
  model: ProductCardViewModel;
  motionIndex: number;
  onSetActiveVariant: (productId: string, variantId: string) => void;
  onDecrement: (productId: string, variantId?: string) => void;
  onIncrement: (productId: string, variantId?: string) => void;
}

export function ProductCard({
  model,
  motionIndex,
  onSetActiveVariant,
  onDecrement,
  onIncrement,
}: ProductCardProps) {
  const {
    product,
    activeVariant,
    activeVariantId,
    quantity,
    aggregateQuantity,
    regularPriceCents,
    priceCents,
    quantityLabel,
    image,
  } = model;
  const variantId = activeVariant?.id;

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
      {product.badge ? (
        <span className="discount-badge">{product.badge}</span>
      ) : null}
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
            activeVariantId={activeVariantId}
            onSelect={(selectedVariantId) =>
              onSetActiveVariant(product.id, selectedVariantId)
            }
          />
        </div>
      </div>
      <div className="product-card__footer">
        <QuantityStepper
          value={quantity}
          maximum={product.maxQuantity}
          label={quantityLabel}
          onDecrement={() => onDecrement(product.id, variantId)}
          onIncrement={() => onIncrement(product.id, variantId)}
        />
        <div className="card-price" aria-label={`${product.name} price`}>
          {regularPriceCents > priceCents ? (
            <del>{formatPrice(regularPriceCents, product.cadence)}</del>
          ) : null}
          <strong>{formatPrice(priceCents, product.cadence)}</strong>
        </div>
      </div>
    </article>
  );
}
