import { Minus, Plus } from "lucide-react";

interface QuantityStepperProps {
  value: number;
  label: string;
  maximum?: number;
  compact?: boolean;
  onDecrement: () => void;
  onIncrement: () => void;
}

export function QuantityStepper({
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
