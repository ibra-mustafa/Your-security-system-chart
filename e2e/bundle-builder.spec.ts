import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
});

test("builds, synchronizes, saves, restores, and advances a bundle", async ({
  page,
}) => {
  const builder = page.getByRole("region", {
    name: "Security system builder",
  });
  const review = page.getByRole("complementary", {
    name: "Your security system",
  });
  const cameraStep = builder.getByRole("button", {
    name: /choose your cameras/i,
  });
  const cameraCard = builder
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: "Wyze Cam v4" }) });

  await expect(cameraStep).toHaveAttribute("aria-expanded", "true");
  await expect(cameraStep).toContainText("2 selected");

  await cameraCard.getByText("Black", { exact: true }).click();
  await expect(
    cameraCard.getByRole("radio", { name: "Black" }),
  ).toBeChecked();
  await cameraCard
    .getByRole("button", {
      name: "Increase Black Wyze Cam v4 quantity",
    })
    .click();

  await expect(
    review.getByLabel("White Wyze Cam v4 quantity is 1"),
  ).toBeVisible();
  await expect(
    review.getByLabel("Black Wyze Cam v4 quantity is 1"),
  ).toBeVisible();
  await expect(cameraStep).toContainText("2 selected");

  await review
    .getByRole("button", {
      name: "Increase Black Wyze Cam v4 quantity",
    })
    .click();
  await expect(
    cameraCard.getByLabel("Black Wyze Cam v4 quantity is 2"),
  ).toBeVisible();
  await expect(
    review.getByLabel("Black Wyze Cam v4 quantity is 2"),
  ).toBeVisible();

  await review
    .getByRole("button", { name: "Save my system for later" })
    .click();
  await expect(review.getByText(/^Saved locally at /)).toBeVisible();

  await page.reload();

  await expect(
    page.getByText("Your saved system was restored on this device."),
  ).toBeVisible();
  await expect(
    page
      .getByRole("complementary", { name: "Your security system" })
      .getByLabel("Black Wyze Cam v4 quantity is 2"),
  ).toBeVisible();

  await builder
    .getByRole("button", { name: "Next: Choose your plan" })
    .click();
  const planStep = builder.getByRole("button", {
    name: /choose your plan/i,
  });
  await expect(planStep).toHaveAttribute("aria-expanded", "true");
  await expect(planStep).toBeFocused();

  await page
    .getByRole("complementary", { name: "Your security system" })
    .getByRole("button", { name: "Checkout" })
    .click();
  await expect(
    page.getByText(
      "Your configuration is ready. Checkout is a demo in this prototype.",
    ),
  ).toBeVisible();
});

test("uses the intended desktop and mobile layout", async ({
  page,
}, testInfo) => {
  const builder = page.getByRole("region", {
    name: "Security system builder",
  });
  const review = page.getByRole("complementary", {
    name: "Your security system",
  });
  const builderBox = await builder.boundingBox();
  const reviewBox = await review.boundingBox();

  expect(builderBox).not.toBeNull();
  expect(reviewBox).not.toBeNull();

  if (testInfo.project.name === "desktop-chromium") {
    expect(reviewBox?.x).toBeGreaterThan(
      (builderBox?.x ?? 0) + (builderBox?.width ?? 0) - 2,
    );
    await expect(page.locator(".mobile-total-bar")).toBeHidden();
  } else {
    expect(reviewBox?.y).toBeGreaterThan(
      (builderBox?.y ?? 0) + (builderBox?.height ?? 0) - 2,
    );
    await expect(page.locator(".mobile-total-bar")).toBeVisible();
    const horizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(horizontalOverflow).toBe(false);
  }
});

test.describe("reduced motion", () => {
  test("keeps interactions intact while removing decorative delays", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload();

    const cameraStep = page.getByRole("button", {
      name: /choose your cameras/i,
    });
    const cameraPanel = page.locator("#step-panel-cameras");

    await cameraStep.click();
    await expect(cameraStep).toHaveAttribute("aria-expanded", "false");
    await expect(cameraPanel).toHaveAttribute("aria-hidden", "true");
    await expect(cameraPanel).toHaveAttribute("inert", "");

    const maximumDurationMs = await page
      .locator(".product-card")
      .first()
      .evaluate((element) => {
        const style = getComputedStyle(element);
        const durations = [
          ...style.animationDuration.split(","),
          ...style.animationDelay.split(","),
          ...style.transitionDuration.split(","),
          ...style.transitionDelay.split(","),
        ];

        return Math.max(
          ...durations.map((value) => {
            const parsed = Number.parseFloat(value);
            return value.trim().endsWith("ms") ? parsed : parsed * 1000;
          }),
        );
      });

    expect(maximumDurationMs).toBeLessThanOrEqual(1);

    await cameraStep.click();
    await expect(cameraStep).toHaveAttribute("aria-expanded", "true");
    await expect(cameraPanel).not.toHaveAttribute("aria-hidden", "true");
  });
});
