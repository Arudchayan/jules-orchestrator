import { test, expect } from '@playwright/test';

test('Sidebar should not overlap main content', async ({ page }) => {
  // Force desktop layout even in mobile projects.
  await page.setViewportSize({ width: 1280, height: 720 });

  // Navigate to dashboard
  await page.goto('/');

  // Wait for sidebar and inset to be visible
  const sidebarInner = page.locator('[data-sidebar="sidebar"]').first();
  const sidebarInset = page.locator('main').first();

  await expect(sidebarInner).toBeVisible();
  await expect(sidebarInset).toBeVisible();

  const sidebarBox = await sidebarInner.boundingBox();
  const insetBox = await sidebarInset.boundingBox();

  if (!sidebarBox || !insetBox) return;

  // Check if Inset starts after Sidebar width
  // Allow small margin of error (e.g. 1px)
  expect(insetBox.x).toBeGreaterThanOrEqual(sidebarBox.width - 1);
});
