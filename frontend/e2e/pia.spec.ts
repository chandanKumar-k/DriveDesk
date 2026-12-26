import { test, expect, type Page } from "@playwright/test";

const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const latest = (p: Page) => p.locator(".pia-turn").last();
async function enter(p: Page, role = "Officer") {
  await p.goto(process.env.PIA_PREVIEW || "/");
  await button(p, role + " demo").click();
  await expect(p.getByRole("heading", { name: /Welcome back/ })).toBeVisible();
}
async function ask(p: Page, text: string) {
  const field = p.getByLabel("Message Pia");
  await field.fill(text);
  await field.press("Enter");
  await expect(latest(p).locator(".pia-question")).toHaveText(text);
}
async function shot(p: Page, name: string) {
  if (!process.env.CAPTURE) return;
  await p.evaluate(() => document.fonts.ready);
  await p.mouse.move(1, 1);
  await p.waitForTimeout(360);
  await p.screenshot({
    path: "../docs/images/" + name + ".png",
    animations: "disabled",
    style: ".toast{visibility:hidden}",
  });
}
test("Pia is officer-only and both student shortcuts open My profile", async ({
  page: p,
}) => {
  await enter(p, "Student");
  await expect(p.locator(".pia-launch")).toHaveCount(0);
  for (const i of [0, 1]) {
    await p
      .getByRole("button", { name: /Open profile for/ })
      .nth(i)
      .click();
    await expect(p.getByLabel("CGPA")).toBeVisible();
    await p.locator("aside").getByText("Overview").click();
  }
});
test("Both officer profile buttons, daily brief, student follow-up and new chat", async ({
  page: p,
}) => {
  await enter(p);
  for (const i of [0, 1]) {
    await button(p, "Open profile for Mira Sen").nth(i).click();
    await expect(p.getByRole("dialog")).toContainText("officer@demo.example");
    if (!i) await shot(p, "officer-profile");
    await p.keyboard.press("Escape");
  }
  await button(p, "Ask Pia").click();
  await expect(p.getByLabel("Message Pia")).toBeFocused();
  await shot(p, "pia");
  await button(p, "Give me a daily brief").click();
  await expect(latest(p)).toContainText("placement brief");
  await ask(p, "Find Ananya Nair");
  await expect(latest(p)).toContainText("learner56@demo.example");
  await ask(p, "Show her applications");
  await expect(latest(p).locator(".pia-answer")).toContainText(
    /\d+ applications?/,
  );
  await button(p, "New chat").click();
  await expect(p.locator(".pia-turn")).toHaveCount(0);
  await ask(p, "Who needs verification?");
  await expect(latest(p)).toContainText("awaiting verification");
  await latest(p)
    .getByRole("button", { name: /Ananya Nair/ })
    .first()
    .click();
  await expect(p.locator("dialog[open]")).toContainText(
    "learner56@demo.example",
  );
});
test("Cancelled, ambiguous and confirmed actions, then refreshed academic record", async ({
  page: p,
}) => {
  await enter(p);
  await button(p, "Ask Pia").click();
  await ask(p, "Verify Nair");
  await expect(latest(p)).toContainText("Which student");
  await expect(p.locator(".pia-review")).toHaveCount(0);
  await ask(p, "Verify Ananya Nair");
  await expect(button(p, "Verify profile")).toBeDisabled();
  await shot(p, "pia-review");
  await p.getByLabel("Message Pia").fill("yes");
  await p.getByLabel("Message Pia").press("Enter");
  await expect(latest(p)).toContainText("No change has been made yet");
  await latest(p).getByText("Cancel", { exact: true }).click();
  await expect(latest(p)).toContainText("Nothing was changed");
  await ask(p, "Verify Ananya Nair");
  await latest(p).getByRole("checkbox").check();
  await button(p, "Verify profile").click();
  await expect(latest(p)).toContainText(/verified|Verified/);
  await ask(p, "Find Ananya Nair");
  await expect(latest(p)).toContainText("Academic profile verified");
  await ask(p, "Delete all applications");
  await expect(p.locator(".pia-review")).toHaveCount(0);
});
test("Pia shortlists, reschedules, adds a company and exports a specific drive", async ({
  page: p,
}) => {
  await enter(p);
  await button(p, "Ask Pia").click();
  await ask(p, "Show applications under review");
  const firstId = async () => {
    const row = latest(p).locator(".pia-options button").first();
    await expect(row).toContainText(/#\d+/);
    return (await row.innerText()).match(/#\d+/)![0];
  };
  const id = await firstId();
  await ask(p, "Shortlist application " + id);
  await latest(p).getByText("Confirm shortlist").click();
  await expect(latest(p)).toContainText("is now shortlisted");
  await ask(p, "Shortlist application " + id);
  await expect(latest(p)).toContainText(
    "Shortlisting requires an application under review",
  );
  await ask(p, "Show upcoming interviews");
  const meeting = await firstId();
  await ask(
    p,
    "Schedule interview for application " +
      meeting +
      " tomorrow at 2 pm in Room 42",
  );
  await expect(latest(p).getByLabel("Start time")).toHaveValue(/T14:00/);
  await expect(latest(p).getByLabel("Venue or link")).toHaveValue("Room 42");
  await latest(p)
    .getByRole("button", { name: /schedule interview/i })
    .click();
  await expect(latest(p)).toContainText("Interview saved");
  await ask(p, "Draft a reminder for that interview");
  await expect(latest(p)).toContainText("Nothing has been sent");
  await expect(latest(p)).toContainText("Room 42");
  await ask(p, "Add company Cedar Tools in Robotics");
  await latest(p).getByText("Add company", { exact: true }).click();
  await expect(latest(p)).toContainText("Added Cedar Tools");
  await ask(p, "Export Orbitline applicants");
  await expect(latest(p)).toContainText("Which drive");
  await latest(p).locator(".pia-options button").first().click();
  const download = p.waitForEvent("download");
  await latest(p).getByRole("button", { name: "Download CSV" }).click();
  expect((await download).suggestedFilename()).toMatch(/^drive-\d+.csv$/);
});
test("Mobile dark mode assistant stays on screen, handles a question and closes", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 780 });
  await enter(p);
  await button(p, "Use dark mode").click();
  await button(p, "Open profile for Mira Sen").click();
  await expect(p.getByRole("dialog")).toContainText("officer@demo.example");
  await button(p, "Close").click();
  await button(p, "Ask Pia").click();
  await ask(p, "Which drives close soon?");
  await expect(latest(p).locator(".pia-options button").first()).toBeVisible();
  await shot(p, "pia-phone");
  for (const e of [p.getByLabel("Message Pia"), button(p, "Close assistant")]) {
    const b = (await e.boundingBox())!;
    expect(
      b.x >= 0 && b.y >= 0 && b.y + b.height <= 780 && b.x + b.width <= 390,
    ).toBe(true);
  }
  await button(p, "Close assistant").click();
  await expect(button(p, "Ask Pia")).toBeVisible();
});
