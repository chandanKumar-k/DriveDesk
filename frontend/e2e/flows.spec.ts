import { test, expect, type Page } from "@playwright/test";

const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const route = (p: Page, name: string) =>
  p.locator("aside.rail").getByRole("link", { name, exact: true });
const modal = (p: Page) => p.getByRole("dialog").last();
async function shot(p: Page, name: string) {
  if (!process.env.CAPTURE) return;
  await p.evaluate(() => document.fonts.ready);
  await p.mouse.move(2, 2);
  await p.waitForTimeout(400);
  await p.screenshot({
    path: "../docs/images/" + name + ".png",
    animations: "disabled",
    style: ".toast {visibility:hidden}",
  });
}
async function enter(p: Page, role: string) {
  await p.goto("/");
  await button(p, role + " demo").click();
  await expect(p.getByRole("heading", { name: /Welcome back/ })).toBeVisible();
}
test("landing, theme, FAQ and responsive phone navigation", async ({
  page: p,
}) => {
  await p.goto("/");
  await expect(p.getByText("Cloud Engineer")).toBeVisible();
  await shot(p, "home");
  await button(p, "Use dark mode").click();
  await expect(p.locator("html")).toHaveAttribute("data-theme", "dark");
  await p.reload();
  await expect(p.locator("html")).toHaveAttribute("data-theme", "dark");
  await p.getByText("What determines eligibility?").click();
  await expect(p.getByText(/Each drive sets/)).toBeVisible();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => window.scrollTo(0, 0));
  await shot(p, "phone");
  await button(p, "Student demo").click();
  await button(p, "Open menu").click();
  await route(p, "Placement drives").click();
  await expect(
    p.getByRole("heading", { name: "Placement drives" }),
  ).toBeVisible();
  await expect
    .poll(() => p.evaluate(() => document.body.scrollWidth))
    .toBeLessThanOrEqual(390);
});
test("student dashboard, saved jobs, eligibility, application, timeline, interviews and logout", async ({
  page: p,
}) => {
  await enter(p, "Student");
  await shot(p, "student");
  await button(p, "Toggle sidebar").click();
  await button(p, "Toggle sidebar").click();
  await route(p, "Placement drives").click();
  await shot(p, "drives");
  await p.getByLabel("Filter drives").selectOption("Ineligible");
  await button(p, "View details").first().click();
  await expect(button(p, "Apply now")).toBeDisabled();
  await button(p, "Close").click();
  await p.getByLabel("Filter drives").selectOption("Eligible");
  await p.getByLabel("Sort drives").selectOption("Company");
  await p.getByRole("searchbox").fill("Orbitline");
  await button(p, "Save Backend Engineer").click();
  await expect(button(p, "Unsave Backend Engineer")).toBeVisible();
  await route(p, "Saved drives").click();
  await p
    .locator("article")
    .filter({ hasText: "Backend Engineer" })
    .getByText("View details")
    .click();
  await button(p, "Apply now").click();
  await button(p, "Confirm application").click();
  await expect(modal(p)).toHaveCount(0);
  await route(p, "Applications").click();
  await p
    .getByRole("button", { name: /Backend Engineer/ })
    .first()
    .click();
  await expect(p.getByText("Application timeline")).toBeVisible();
  await button(p, "Close").click();
  await route(p, "Interviews").click();
  await expect(
    p.getByText("Career centre", { exact: false }).first(),
  ).toBeVisible();
  await route(p, "Notifications").click();
  await button(p, "Mark all read").click();
  await expect(button(p, "Mark all read")).toBeDisabled();
  await route(p, "My profile").click();
  await p.getByLabel("Full name").fill("Aarav R");
  await button(p, "Save changes").click();
  await expect(p.getByText("Profile saved")).toBeVisible();
  await p.locator("aside").getByRole("button", { name: "Sign out" }).click();
  await modal(p).getByText("Sign out", { exact: true }).click();
  await expect(p.getByText("Student demo")).toBeVisible();
});
test("officer manages an opening, applicants, interview, results, export, charts and audit", async ({
  page: p,
}) => {
  await enter(p, "Officer");
  await shot(p, "officer");
  await route(p, "Companies").click();
  await button(p, "New company").click();
  await p.getByLabel("Company name").fill("Copper Demo");
  await p.getByLabel("Sector").fill("Research");
  await button(p, "Save company").click();
  await button(p, "Edit Copper Demo").click();
  await p.getByLabel("Sector").fill("Cloud");
  await button(p, "Save company").click();
  await expect(modal(p)).toHaveCount(0);
  await route(p, "Placement drives").click();
  await button(p, "New drive").click();
  await p
    .getByRole("combobox", { name: "Company", exact: true })
    .selectOption({ label: "Copper Demo" });
  await p.getByLabel("Job title").fill("Example developer");
  await p.getByLabel("Location").fill("Remote");
  await p.getByLabel("Annual package").fill("11");
  await p.getByLabel("Description").fill("Test a full application flow.");
  await button(p, "CSE").click();
  await button(p, "Save drive").click();
  await expect(modal(p)).toHaveCount(0);
  await p.getByRole("searchbox").fill("Copper Demo");
  await button(p, "View details").click();
  await button(p, "Edit drive").click();
  await p.getByLabel("Location").fill("Pune");
  await button(p, "Save drive").click();
  await expect(p.getByText("Pune", { exact: true })).toBeVisible();
  await button(p, "View details").click();
  await button(p, "Delete drive").click();
  await button(p, "Confirm").click();
  await expect(modal(p)).toHaveCount(0);
  await route(p, "Companies").click();
  await button(p, "Delete Copper Demo").click();
  await button(p, "Confirm").click();
  await expect(button(p, "Delete Copper Demo")).toHaveCount(0);
  await route(p, "Applicants").click();
  await p.getByLabel("Application status").selectOption("Under review");
  await p.locator(".rowbtn").first().click();
  await p.getByLabel("Next stage").selectOption("Shortlisted");
  await button(p, "Update status").click();
  await expect(p.locator(".timeline")).toContainText("Shortlisted");
  await button(p, "Close").click();
  await p.getByLabel("Application status").selectOption("Technical interview");
  await p.locator(".rowbtn").first().click();
  await button(p, "Reschedule interview").click();
  await p.getByLabel("Venue").fill("Engineering Hall");
  await button(p, "Save interview").click();
  await expect(p.getByText(/Engineering Hall/)).toBeVisible();
  await p.getByLabel("Next stage").selectOption("Rejected");
  await button(p, "Update status").click();
  await button(p, "Publish result").click();
  await expect(modal(p).getByText(/^Published /)).toBeVisible();
  await button(p, "Close").click();
  await p.getByLabel("Choose drive").selectOption({ index: 1 });
  const dl = p.waitForEvent("download");
  await button(p, "Export full drive").click();
  expect((await dl).suggestedFilename()).toMatch(/csv$/);
  await route(p, "Analytics").click();
  await p.locator(".recharts-bar-rectangle").first().waitFor();
  await button(p, "Use dark mode").click();
  await p.waitForTimeout(1200);
  await shot(p, "analytics");
  await p.getByLabel("Filter analytics").selectOption("CSE");
  await route(p, "Audit log").click();
  await expect(p.getByText(/Published result for/).first()).toBeVisible();
});
test("registration, officer verification, login and student eligibility", async ({
  page: p,
  browser,
}) => {
  await p.goto("/");
  await p.getByText("Get started").click();
  for (const [name, value] of [
    ["Full name", "Rama Demo"],
    ["University", "Cedar Valley"],
    ["CGPA", "9.5"],
    ["Email address", "rama@demo.example"],
    ["Password", "ExamplePass1234"],
  ])
    await p.getByLabel(name, { exact: true }).fill(value);
  await button(p, "Create account").click();
  await expect(p.getByText(/awaiting officer verification/)).toBeVisible();
  const off = await browser.newPage();
  await enter(off, "Officer");
  await route(off, "Students").click();
  await off.getByRole("searchbox").fill("Rama Demo");
  await off.getByText("Rama Demo", { exact: true }).click();
  await button(off, "Verify profile").click();
  await expect(off.getByText("Academic profile verified")).toBeVisible();
  await off.close();
  await p.context().clearCookies();
  await p.goto("/#/login");
  await p.reload();
  await p.getByLabel("Email address").fill("rama@demo.example");
  await p.locator("input[name=password]").fill("ExamplePass1234");
  await button(p, "Sign in").click();
  await route(p, "Placement drives").click();
  await p.getByLabel("Filter drives").selectOption("Eligible");
  await expect(button(p, "View details").first()).toBeVisible();
});

test("an officer can move a new application through every round and publish a private offer", async ({
  page: p,
  browser,
}) => {
  await enter(p, "Student");
  await route(p, "Placement drives").click();
  await p
    .locator("article")
    .filter({ hasText: "Cloud Engineer" })
    .getByText("View details")
    .click();
  await button(p, "Apply now").click();
  await button(p, "Confirm application").click();
  await expect(modal(p)).toHaveCount(0);
  await route(p, "Applications").click();
  const row = p.locator(".rows .rowbtn").filter({ hasText: "Cloud Engineer" });
  await expect(row).toContainText("Applied");
  const off = await browser.newPage();
  await enter(off, "Officer");
  await route(off, "Applicants").click();
  await off.getByRole("searchbox").fill("student@demo.example");
  await off
    .locator(".rows .rowbtn")
    .filter({ hasText: "Cloud Engineer" })
    .click();
  for (const stage of [
    "Under review",
    "Shortlisted",
    "Online assessment",
    "Technical interview",
    "HR interview",
    "Selected",
  ]) {
    await off.getByLabel("Next stage").selectOption(stage);
    await button(off, "Update status").click();
    await expect(off.locator(".timeline")).toContainText(stage);
    if (stage === "Technical interview") {
      await button(off, "Schedule interview").click();
      await off.getByLabel("Venue").fill("Library Hall");
      await button(off, "Save interview").click();
      await expect(off.getByText(/Library Hall/)).toBeVisible();
      await button(p, "Refresh data").click();
      await expect(row).toContainText("Technical interview");
      await route(p, "Interviews").click();
      await expect(p.getByText(/Library Hall/)).toBeVisible();
      await route(p, "Applications").click();
    }
  }
  await button(p, "Refresh data").click();
  await expect(row).toContainText("HR interview");
  await button(off, "Publish result").click();
  await expect(modal(off).getByText(/^Published /)).toBeVisible();
  await button(p, "Refresh data").click();
  await expect(row).toContainText("Selected");
  await row.click();
  await expect(modal(p).locator(".timeline li")).toHaveCount(7);
  await shot(p, "timeline");
  await off.close();
});

test("tablet résumé upload and authorized officer download", async ({
  page: p,
  browser,
}) => {
  await p.setViewportSize({ width: 820, height: 1024 });
  await enter(p, "Student");
  await button(p, "Open menu").click();
  await route(p, "My profile").click();
  const file = p.getByLabel("PDF résumé");
  await file.setInputFiles({
    name: "invalid.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("invalid"),
  });
  await expect(p.getByText("Choose a valid PDF file.")).toBeVisible();
  await file.setInputFiles("e2e/blank-page.pdf");
  await expect(p.getByText("Résumé updated")).toBeVisible();
  await expect
    .poll(() => p.evaluate(() => document.body.scrollWidth))
    .toBeLessThanOrEqual(820);
  const off = await browser.newPage();
  await enter(off, "Officer");
  await route(off, "Students").click();
  await off.getByRole("searchbox").fill("student@demo.example");
  await off.getByText("student@demo.example").click();
  const downloaded = off.waitForEvent("download");
  await button(off, "Download résumé").click();
  const result = await downloaded;
  expect(result.suggestedFilename()).toMatch(/\.pdf$/);
  const { readFile } = await import("node:fs/promises");
  expect(await readFile(await result.path())).toEqual(
    await readFile("e2e/blank-page.pdf"),
  );
  await off.close();
});

test("CGPA edits pause eligibility until verified, preserving the student's pipeline", async ({
  page: p,
  browser,
}) => {
  await enter(p, "Student");
  const metrics = p.locator(".metrics strong");
  const before = await metrics.allTextContents();
  expect(Number(before[0])).toBeGreaterThan(0);
  await route(p, "My profile").click();
  await p.getByLabel("CGPA").fill("9.50");
  await button(p, "Save changes").click();
  await expect(p.getByText("Profile saved")).toBeVisible();
  await route(p, "Overview").click();
  await expect(p.getByText(/awaiting officer verification/)).toBeVisible();
  await expect(metrics).toHaveText(["0", ...before.slice(1)]);

  const off = await browser.newPage();
  await enter(off, "Officer");
  await route(off, "Students").click();
  await off.getByRole("searchbox").fill("student@demo.example");
  await off.getByText("student@demo.example").click();
  await expect(modal(off)).toContainText("CGPA 9.5");
  await button(off, "Verify profile").click();
  await expect(off.getByText("Academic profile verified")).toBeVisible();
  await off.close();
  await button(p, "Refresh data").click();
  await expect(metrics).toHaveText([
    String(Number(before[0]) + 1),
    ...before.slice(1),
  ]);
  await expect(p.getByText(/awaiting officer verification/)).toHaveCount(0);
});
