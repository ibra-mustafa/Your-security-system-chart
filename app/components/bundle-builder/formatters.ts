import type { PriceCadence } from "../../lib/types";

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export function formatMoney(cents: number): string {
  return currency.format(cents / 100);
}

export function formatPrice(cents: number, cadence?: PriceCadence): string {
  if (cents === 0) {
    return "FREE";
  }

  return `${formatMoney(cents)}${cadence === "month" ? "/mo" : ""}`;
}
