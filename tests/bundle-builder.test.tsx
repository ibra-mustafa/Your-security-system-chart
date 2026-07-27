import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { describe, expect, it } from "vitest";

import { BundleBuilder } from "../app/components/bundle-builder";
import { buildLineKey } from "../app/lib/bundle-state";
import {
  BUNDLE_STORAGE_KEY,
  BUNDLE_STORAGE_VERSION,
} from "../app/lib/persistence";

function getProductCard(name: string): HTMLElement {
  const card = screen.getByRole("heading", { level: 3, name }).closest(
    "article",
  );
  if (!card) {
    throw new Error(`Could not find the product card for "${name}".`);
  }
  return card;
}

function getReview(): HTMLElement {
  return screen.getByRole("complementary", {
    name: "Your security system",
  });
}

describe("BundleBuilder", () => {
  it("renders the seeded selections in their review groups", () => {
    render(<BundleBuilder />);

    const review = getReview();
    expect(
      within(review).getAllByRole("heading", { level: 3 }).map(
        (heading) => heading.textContent,
      ),
    ).toEqual(["Cameras", "Sensors", "Accessories", "Plan"]);
    expect(
      screen.getByRole("button", { name: /choose your cameras/i }),
    ).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByRole("button", { name: /choose your cameras/i }),
    ).toHaveTextContent("2 selected");
    expect(
      within(review).getByLabelText("White Wyze Cam v4 quantity is 1"),
    ).toBeInTheDocument();
    expect(
      within(review).getByLabelText(
        "White Wyze Cam Pan v3 quantity is 2",
      ),
    ).toBeInTheDocument();
    expect(within(review).getByText("$187.89")).toBeInTheDocument();
  });

  it("keeps a collapsing panel mounted but removes it from interaction", async () => {
    const user = userEvent.setup();
    render(<BundleBuilder />);

    const cameraStep = screen.getByRole("button", {
      name: /choose your cameras/i,
    });
    const panel = document.getElementById("step-panel-cameras");

    expect(panel).not.toBeNull();
    expect(panel).toHaveAttribute("data-motion-state", "open");
    expect(panel).not.toHaveAttribute("aria-hidden", "true");

    await user.click(cameraStep);

    expect(cameraStep).toHaveAttribute("aria-expanded", "false");
    expect(panel).toHaveAttribute("data-motion-state", "closed");
    expect(panel).toHaveAttribute("aria-hidden", "true");
    expect(panel).toHaveAttribute("inert");
    expect(panel).toBeInTheDocument();
  });

  it("keeps card and review quantity controls synchronized", async () => {
    const user = userEvent.setup();
    render(<BundleBuilder />);

    const card = getProductCard("Wyze Cam v4");
    const review = getReview();

    await user.click(
      within(card).getByRole("button", {
        name: "Increase White Wyze Cam v4 quantity",
      }),
    );

    expect(
      within(card).getByLabelText("White Wyze Cam v4 quantity is 2"),
    ).toBeInTheDocument();
    expect(
      within(review).getByLabelText("White Wyze Cam v4 quantity is 2"),
    ).toBeInTheDocument();

    await user.click(
      within(review).getByRole("button", {
        name: "Decrease White Wyze Cam v4 quantity",
      }),
    );

    expect(
      within(card).getByLabelText("White Wyze Cam v4 quantity is 1"),
    ).toBeInTheDocument();
    expect(
      within(review).getByLabelText("White Wyze Cam v4 quantity is 1"),
    ).toBeInTheDocument();
  });

  it("marks a removed review line as exiting and inaccessible", async () => {
    const user = userEvent.setup();
    render(<BundleBuilder />);

    const review = getReview();
    const lineKey = buildLineKey("wyze-cam-v4", "white");
    const line = review.querySelector(`[data-line-key="${lineKey}"]`);

    expect(line).toBeInTheDocument();

    await user.click(
      within(review).getByRole("button", {
        name: "Decrease White Wyze Cam v4 quantity",
      }),
    );

    await waitFor(() => {
      expect(line).toHaveAttribute("data-motion-state", "exiting");
    });
    expect(line).toHaveAttribute("aria-hidden", "true");
    expect(line).toHaveAttribute("inert");
    expect(
      within(review).queryByLabelText("White Wyze Cam v4 quantity is 0"),
    ).not.toBeInTheDocument();
  });

  it("keeps multiple variants independent and counts one distinct product", async () => {
    const user = userEvent.setup();
    render(<BundleBuilder />);

    const card = getProductCard("Wyze Cam v4");
    const review = getReview();
    const cameraStep = screen.getByRole("button", {
      name: /choose your cameras/i,
    });

    await user.click(within(card).getByRole("radio", { name: "Black" }));
    expect(
      within(card).getByLabelText("Black Wyze Cam v4 quantity is 0"),
    ).toBeInTheDocument();

    await user.click(
      within(card).getByRole("button", {
        name: "Increase Black Wyze Cam v4 quantity",
      }),
    );

    expect(
      within(review).getByLabelText("White Wyze Cam v4 quantity is 1"),
    ).toBeInTheDocument();
    expect(
      within(review).getByLabelText("Black Wyze Cam v4 quantity is 1"),
    ).toBeInTheDocument();
    expect(cameraStep).toHaveTextContent("2 selected");
    expect(cameraStep).not.toHaveTextContent("3 selected");
  });

  it("advances the accordion with Next and focuses the newly opened step", async () => {
    const user = userEvent.setup();
    render(<BundleBuilder />);

    const cameraStep = screen.getByRole("button", {
      name: /choose your cameras/i,
    });
    const planStep = screen.getByRole("button", {
      name: /^Step 2 of 4.*Choose your plan/i,
    });

    await user.click(
      screen.getByRole("button", { name: "Next: Choose your plan" }),
    );

    expect(cameraStep).toHaveAttribute("aria-expanded", "false");
    expect(planStep).toHaveAttribute("aria-expanded", "true");
    await waitFor(() => expect(planStep).toHaveFocus());
    expect(
      screen.getByRole("heading", { level: 3, name: "Cam Unlimited" }),
    ).toBeInTheDocument();
  });

  it("saves locally and restores the exact variant configuration on remount", async () => {
    const user = userEvent.setup();
    const firstRender = render(<BundleBuilder />);
    const card = getProductCard("Wyze Cam v4");

    await user.click(within(card).getByRole("radio", { name: "Black" }));
    await user.click(
      within(card).getByRole("button", {
        name: "Increase Black Wyze Cam v4 quantity",
      }),
    );
    await user.click(
      screen.getByRole("button", { name: "Save my system for later" }),
    );

    expect(screen.getByText(/^Saved locally at /)).toBeInTheDocument();
    const serialized = window.localStorage.getItem(BUNDLE_STORAGE_KEY);
    expect(serialized).not.toBeNull();
    expect(JSON.parse(serialized ?? "{}")).toMatchObject({
      version: BUNDLE_STORAGE_VERSION,
      state: {
        quantities: {
          [buildLineKey("wyze-cam-v4", "white")]: 1,
          [buildLineKey("wyze-cam-v4", "black")]: 1,
        },
        activeVariantByProduct: {
          "wyze-cam-v4": "black",
        },
      },
    });

    firstRender.unmount();
    render(<BundleBuilder />);

    expect(
      await screen.findByText(
        "Your saved system was restored on this device.",
      ),
    ).toBeInTheDocument();
    expect(
      within(getProductCard("Wyze Cam v4")).getByLabelText(
        "Black Wyze Cam v4 quantity is 1",
      ),
    ).toBeInTheDocument();
    expect(
      within(getReview()).getByLabelText(
        "White Wyze Cam v4 quantity is 1",
      ),
    ).toBeInTheDocument();
    expect(
      within(getReview()).getByLabelText(
        "Black Wyze Cam v4 quantity is 1",
      ),
    ).toBeInTheDocument();
  });

  it("falls back to the recommended seed when persisted data is corrupt", () => {
    window.localStorage.setItem(BUNDLE_STORAGE_KEY, "{not valid JSON");

    render(<BundleBuilder />);

    expect(
      within(getProductCard("Wyze Cam v4")).getByLabelText(
        "White Wyze Cam v4 quantity is 1",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /choose your cameras/i }),
    ).toHaveTextContent("2 selected");
    expect(
      screen.queryByText("Your saved system was restored on this device."),
    ).not.toBeInTheDocument();
  });

  it("announces placeholder checkout feedback", async () => {
    const user = userEvent.setup();
    render(<BundleBuilder />);

    await user.click(screen.getByRole("button", { name: "Checkout" }));

    expect(
      screen.getByText(
        "Your configuration is ready. Checkout is a demo in this prototype.",
      ),
    ).toBeInTheDocument();
  });

  it("has no automatically detectable accessibility violations", async () => {
    const { container } = render(<BundleBuilder />);

    const results = await axe(container, {
      rules: {
        // jsdom has no canvas/layout engine, so contrast is covered in E2E QA.
        "color-contrast": { enabled: false },
      },
    });
    expect(results.violations).toEqual([]);
  });
});
