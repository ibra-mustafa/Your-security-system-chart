/* eslint-disable @next/next/no-img-element -- Variant media is pre-optimized WebP with explicit dimensions. */

import type { Product } from "../../../lib/types";

interface VariantSelectorProps {
  product: Product;
  activeVariantId?: string;
  onSelect: (variantId: string) => void;
}

export function VariantSelector({
  product,
  activeVariantId,
  onSelect,
}: VariantSelectorProps) {
  if (!product.variants?.length) {
    return null;
  }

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
                onChange={() => onSelect(variant.id)}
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
