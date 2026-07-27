import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";

import { bundleReducer, initialBundleState } from "../../lib/bundle-state";
import { loadSavedBundle, saveBundle } from "../../lib/persistence";
import type { StepId } from "../../lib/types";
import type {
  BundleBuilderActions,
  BundleBuilderController,
} from "./contracts";
import { createBundleBuilderViewModel } from "./view-model";

export function useBundleBuilderController(): BundleBuilderController {
  const [state, dispatch] = useReducer(bundleReducer, initialBundleState);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const stepHeaderRefs = useRef<
    Partial<Record<StepId, HTMLButtonElement | null>>
  >({});
  const previousExpandedStep = useRef(state.expandedStepId);
  const viewModel = useMemo(
    () => createBundleBuilderViewModel(state),
    [state],
  );

  useEffect(() => {
    const savedState = loadSavedBundle();
    if (!savedState) {
      return;
    }

    const animationFrame = window.requestAnimationFrame(() => {
      dispatch({ type: "hydrate", state: savedState });
      setFeedbackMessage("Your saved system was restored on this device.");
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

  const setStepHeaderRef = useCallback(
    (stepId: StepId, node: HTMLButtonElement | null) => {
      stepHeaderRefs.current[stepId] = node;
    },
    [],
  );

  const toggleStep = useCallback((stepId: StepId) => {
    dispatch({ type: "toggle-step", stepId });
  }, []);

  const showNextStep = useCallback(() => {
    dispatch({ type: "next-step" });
  }, []);

  const setActiveVariant = useCallback(
    (productId: string, variantId: string) => {
      dispatch({ type: "set-active-variant", productId, variantId });
    },
    [],
  );

  const decrementQuantity = useCallback(
    (productId: string, variantId?: string) => {
      dispatch({ type: "decrement-quantity", productId, variantId });
    },
    [],
  );

  const incrementQuantity = useCallback(
    (productId: string, variantId?: string) => {
      dispatch({ type: "increment-quantity", productId, variantId });
    },
    [],
  );

  const handleSave = useCallback(() => {
    const saved = saveBundle(state);
    setFeedbackMessage(
      saved
        ? `Saved locally at ${new Intl.DateTimeFormat("en", {
            hour: "numeric",
            minute: "2-digit",
          }).format(new Date())}.`
        : "This browser could not save your system.",
    );
  }, [state]);

  const handleCheckout = useCallback(() => {
    setFeedbackMessage(
      "Your configuration is ready. Checkout is a demo in this prototype.",
    );
  }, []);

  const handleReset = useCallback(() => {
    dispatch({ type: "reset" });
    setFeedbackMessage("The recommended system has been restored.");
  }, []);

  const actions = useMemo<BundleBuilderActions>(
    () => ({
      setStepHeaderRef,
      toggleStep,
      showNextStep,
      setActiveVariant,
      decrementQuantity,
      incrementQuantity,
      save: handleSave,
      checkout: handleCheckout,
      reset: handleReset,
    }),
    [
      decrementQuantity,
      handleCheckout,
      handleReset,
      handleSave,
      incrementQuantity,
      setActiveVariant,
      setStepHeaderRef,
      showNextStep,
      toggleStep,
    ],
  );

  return {
    viewModel,
    feedbackMessage,
    actions,
  };
}
