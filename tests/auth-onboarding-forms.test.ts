import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/app/actions", () => ({
  onboardingAction: vi.fn(),
  previewProfileAction: vi.fn(),
}));

import { OnboardingForm } from "@/components/onboarding-form";

const ORIGIN = "http://globealbum.test";
const ROOT = process.cwd();

let browser: Browser;
let harnessBundle = "";
let page: Page | null = null;

async function buildHarnessBundle() {
  const result = await build({
    stdin: {
      contents: `
        import React from "react";
        import { createRoot } from "react-dom/client";
        import { EmailAuthForm } from "@/components/email-auth-form";
        import { OnboardingForm } from "@/components/onboarding-form";

        window.__mountForm = function mountForm(kind, props) {
          const container = document.getElementById("root");
          const root = createRoot(container);
          if (kind === "email") {
            root.render(React.createElement(EmailAuthForm, props));
          } else if (kind === "onboarding") {
            root.render(React.createElement(OnboardingForm, props));
          }
          return root;
        };
      `,
      resolveDir: ROOT,
      loader: "tsx",
    },
    bundle: true,
    write: false,
    format: "iife",
    platform: "browser",
    jsx: "automatic",
    tsconfig: resolve(ROOT, "tsconfig.json"),
    define: {
      "process.env.NODE_ENV": '"test"',
    },
    plugins: [
      {
        name: "virtual-mocks",
        setup(pluginBuild) {
          pluginBuild.onResolve({ filter: /^@\/lib\/auth-client$/ }, () => ({
            path: "virtual:auth-client",
            namespace: "virtual",
          }));
          pluginBuild.onResolve({ filter: /^@\/app\/actions$/ }, () => ({
            path: "virtual:actions",
            namespace: "virtual",
          }));
          pluginBuild.onLoad(
            { filter: /^virtual:auth-client$/, namespace: "virtual" },
            () => ({
              contents: `
                export const authClient = {
                  signUp: {
                    email: (values) => window.__testHarness.signUpEmail(values),
                  },
                  signIn: {
                    email: (values) => window.__testHarness.signInEmail(values),
                  },
                  getSession: () => window.__testHarness.getSession(),
                };
              `,
              loader: "js",
            }),
          );
          pluginBuild.onLoad(
            { filter: /^virtual:actions$/, namespace: "virtual" },
            () => ({
              contents: `
                export function previewProfileAction(name) {
                  return window.__testHarness.previewProfile(name);
                }
                export function onboardingAction(previous, formData) {
                  const entries = Object.fromEntries(formData.entries());
                  return window.__testHarness.onboarding(previous, entries);
                }
              `,
              loader: "js",
            }),
          );
        },
      },
    ],
  });
  return result.outputFiles[0].text;
}

async function openHarnessPage(
  kind: "email" | "onboarding",
  props: Record<string, unknown>,
  navigatedUrls?: string[],
) {
  page = await browser.newPage();
  await page.route(`${ORIGIN}/**`, async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/harness") {
      await route.fulfill({
        status: 200,
        contentType: "text/html",
        body: '<!doctype html><html lang="en"><body><main><div id="root"></div></main></body></html>',
      });
      return;
    }
    if (url.pathname === "/studio") {
      navigatedUrls?.push(url.pathname);
      await route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<!doctype html><html><body><h1>Studio</h1></body></html>",
      });
      return;
    }
    await route.abort();
  });
  await page.goto(`${ORIGIN}/harness`);
  await page.addScriptTag({ content: harnessBundle });
  await page.evaluate(
    ([formKind, formProps]) => {
      (
        window as unknown as {
          __mountForm: (k: string, p: Record<string, unknown>) => void;
        }
      ).__mountForm(formKind as string, formProps as Record<string, unknown>);
    },
    [kind, props] as const,
  );
  return page;
}

beforeAll(async () => {
  harnessBundle = await buildHarnessBundle();
  browser = await chromium.launch({ headless: true });
});

afterEach(async () => {
  if (page) {
    await page.close();
    page = null;
  }
});

afterAll(async () => {
  await browser?.close();
});

describe("EmailAuthForm UX and accessibility", () => {
  it("trims email and name on sign-up, keeps password intact, and locks submit during navigation", async () => {
    const navigated: string[] = [];
    const p = await openHarnessPage(
      "email",
      { mode: "sign-up", enabled: true },
      navigated,
    );

    const calls: { signUp: unknown[]; sessionCount: number } = {
      signUp: [],
      sessionCount: 0,
    };
    await p.exposeFunction(
      "__signUpMock",
      async (values: Record<string, string>) => {
        calls.signUp.push(values);
        return { data: { user: { id: "u1" } } };
      },
    );
    await p.exposeFunction("__sessionMock", async () => {
      calls.sessionCount += 1;
      return { data: { user: { id: "u1" } } };
    });
    await p.evaluate(() => {
      (window as unknown as { __testHarness: unknown }).__testHarness = {
        signUpEmail: (v: Record<string, string>) =>
          (
            window as unknown as {
              __signUpMock: (v: Record<string, string>) => Promise<unknown>;
            }
          ).__signUpMock(v),
        signInEmail: async () => ({}),
        getSession: () =>
          (
            window as unknown as { __sessionMock: () => Promise<unknown> }
          ).__sessionMock(),
      };
    });

    await p.getByLabel("Name").fill("  Jamie Traveler  ");
    await p.getByLabel("Email").fill("  jamie@example.test  ");
    await p.getByLabel("Password").fill("  pass word 123  ");
    await p.getByRole("button", { name: "Create account" }).click();

    await p.waitForURL(`${ORIGIN}/studio`);
    expect(navigated).toEqual(["/studio"]);
    expect(calls.signUp).toEqual([
      {
        name: "Jamie Traveler",
        email: "jamie@example.test",
        password: "  pass word 123  ",
      },
    ]);
    expect(calls.sessionCount).toBe(1);
  });

  it("clears stale verification notice on subsequent server errors and client validation failures", async () => {
    const p = await openHarnessPage("email", {
      mode: "sign-up",
      enabled: true,
    });

    let attempt = 0;
    await p.exposeFunction("__signUpStep", async () => {
      attempt += 1;
      if (attempt === 1) return { data: {} };
      return { error: { code: "USER_ALREADY_EXISTS" } };
    });
    await p.exposeFunction("__sessionStep", async () => ({ data: null }));
    await p.evaluate(() => {
      (window as unknown as { __testHarness: unknown }).__testHarness = {
        signUpEmail: () =>
          (
            window as unknown as { __signUpStep: () => Promise<unknown> }
          ).__signUpStep(),
        signInEmail: async () => ({}),
        getSession: () =>
          (
            window as unknown as { __sessionStep: () => Promise<unknown> }
          ).__sessionStep(),
      };
    });

    await p.getByLabel("Name").fill("Jamie");
    await p.getByLabel("Email").fill("jamie@example.test");
    await p.getByLabel("Password").fill("secret123");
    await p.getByRole("button", { name: "Create account" }).click();

    await p.getByRole("status").waitFor();
    expect(await p.getByRole("status").textContent()).toContain(
      "Check your email to verify your account",
    );

    // Resubmitting with a duplicate-email server error must clear the stale verification status.
    await p.getByRole("button", { name: "Create account" }).click();
    await p.getByRole("alert").waitFor();
    expect(await p.getByRole("alert").textContent()).toContain(
      "already exists",
    );
    expect(await p.getByRole("status").count()).toBe(0);

    // Triggering client-side validation error must clear the stale server alert.
    await p.getByLabel("Email").fill("not-an-email");
    await p.getByRole("button", { name: "Create account" }).click();
    await p.locator("#auth-email-error").waitFor();
    expect(await p.getByRole("alert").count()).toBe(0);
    expect(await p.getByLabel("Email").getAttribute("aria-invalid")).toBe(
      "true",
    );
    expect(await p.getByLabel("Email").getAttribute("aria-describedby")).toBe(
      "auth-email-error",
    );
    const activeId = await p.evaluate(() => document.activeElement?.id);
    expect(activeId).toBe("auth-email");
  });

  it("reports session errors and missing sign-in sessions as alerts rather than verification prompts", async () => {
    const p = await openHarnessPage("email", {
      mode: "sign-in",
      enabled: true,
    });

    let mode = "missing-session";
    await p.exposeFunction("__signInMock", async () => {
      if (mode === "rate-limit")
        return { error: { code: "TOO_MANY_REQUESTS" } };
      return { data: {} };
    });
    await p.exposeFunction("__sessionMock", async () => {
      if (mode === "session-error")
        return { data: null, error: { code: "EMAIL_NOT_VERIFIED" } };
      return { data: null };
    });
    await p.evaluate(() => {
      (window as unknown as { __testHarness: unknown }).__testHarness = {
        signUpEmail: async () => ({}),
        signInEmail: () =>
          (
            window as unknown as { __signInMock: () => Promise<unknown> }
          ).__signInMock(),
        getSession: () =>
          (
            window as unknown as { __sessionMock: () => Promise<unknown> }
          ).__sessionMock(),
      };
    });

    await p.getByLabel("Email").fill("jamie@example.test");
    await p.getByLabel("Password").fill("password123");
    await p.getByRole("button", { name: "Sign in with email" }).click();

    await p.getByRole("alert").waitFor();
    expect(await p.getByRole("alert").textContent()).toContain(
      "Could not complete authentication",
    );
    expect(await p.getByRole("status").count()).toBe(0);

    mode = "session-error";
    await p.getByRole("button", { name: "Sign in with email" }).click();
    await p.waitForFunction(() =>
      document
        .querySelector('[role="alert"]')
        ?.textContent?.includes("Verify your email"),
    );
    expect(await p.getByRole("status").count()).toBe(0);

    mode = "rate-limit";
    await p.getByRole("button", { name: "Sign in with email" }).click();
    await p.waitForFunction(() =>
      document
        .querySelector('[role="alert"]')
        ?.textContent?.includes("Too many attempts"),
    );
  });

  it("blocks interaction and programmatic submission when disabled, and exposes busy and required semantics", async () => {
    const p = await openHarnessPage("email", {
      mode: "sign-in",
      enabled: false,
    });
    let signInCalls = 0;
    await p.exposeFunction("__signInCount", async () => {
      signInCalls += 1;
      return { data: {} };
    });
    await p.evaluate(() => {
      (window as unknown as { __testHarness: unknown }).__testHarness = {
        signUpEmail: async () => ({}),
        signInEmail: () =>
          (
            window as unknown as { __signInCount: () => Promise<unknown> }
          ).__signInCount(),
        getSession: async () => ({ data: null }),
      };
    });

    expect(await p.getByLabel("Email").isDisabled()).toBe(true);
    expect(await p.getByLabel("Password").isDisabled()).toBe(true);
    expect(await p.getByLabel("Email").getAttribute("required")).not.toBeNull();
    expect(
      await p.getByLabel("Password").getAttribute("required"),
    ).not.toBeNull();
    expect(
      await p.getByRole("button", { name: "Sign in with email" }).isDisabled(),
    ).toBe(true);

    await p.evaluate(() => {
      document
        .querySelector("form")
        ?.dispatchEvent(
          new Event("submit", { bubbles: true, cancelable: true }),
        );
    });
    expect(signInCalls).toBe(0);
  });

  it("keeps loading icon decorative and marks form and button aria-busy while submitting", async () => {
    const p = await openHarnessPage("email", {
      mode: "sign-in",
      enabled: true,
    });

    let release!: () => void;
    const gate = new Promise<void>((resolvePromise) => {
      release = resolvePromise;
    });
    await p.exposeFunction("__signInHeld", async () => {
      await gate;
      return { error: { code: "INVALID_EMAIL_OR_PASSWORD" } };
    });
    await p.evaluate(() => {
      (window as unknown as { __testHarness: unknown }).__testHarness = {
        signUpEmail: async () => ({}),
        signInEmail: () =>
          (
            window as unknown as { __signInHeld: () => Promise<unknown> }
          ).__signInHeld(),
        getSession: async () => ({ data: null }),
      };
    });

    await p.getByLabel("Email").fill("jamie@example.test");
    await p.getByLabel("Password").fill("wrong-password");
    const button = p.getByRole("button", { name: "Sign in with email" });
    await button.click();

    await p.waitForFunction(
      () =>
        document.querySelector("form")?.getAttribute("aria-busy") === "true",
    );
    expect(await button.isDisabled()).toBe(true);
    expect(await button.getAttribute("aria-busy")).toBe("true");
    expect(await button.locator("svg").getAttribute("aria-hidden")).toBe(
      "true",
    );

    release();
    await p.getByRole("alert").waitFor();
    expect(await button.isEnabled()).toBe(true);
    expect(await button.getAttribute("aria-busy")).toBeNull();
  });
});

describe("OnboardingForm UX and accessibility", () => {
  it("renders displayName disabled before hydration", () => {
    const html = renderToStaticMarkup(
      createElement(OnboardingForm, { baseUrl: "https://globealbum.test" }),
    );
    expect(html).toContain('id="displayName"');
    expect(html).toContain("disabled");
  });

  it("re-checks address on repeated identical server errors and clears stale errors on edit", async () => {
    const p = await openHarnessPage("onboarding", {
      baseUrl: "https://globealbum.test/",
    });

    let previewCount = 0;
    const submissions: Record<string, string>[] = [];
    await p.exposeFunction("__previewMock", async (name: string) => {
      previewCount += 1;
      const base = name.trim().toLowerCase().replace(/\s+/g, "-");
      return {
        username: previewCount === 1 ? base : `${base}-${previewCount}`,
      };
    });
    await p.exposeFunction(
      "__onboardingMock",
      async (_prev: unknown, entries: Record<string, string>) => {
        submissions.push(entries);
        return { error: "This profile address is already taken." };
      },
    );
    await p.evaluate(() => {
      (window as unknown as { __testHarness: unknown }).__testHarness = {
        previewProfile: (name: string) =>
          (
            window as unknown as {
              __previewMock: (n: string) => Promise<unknown>;
            }
          ).__previewMock(name),
        onboarding: (prev: unknown, entries: Record<string, string>) =>
          (
            window as unknown as {
              __onboardingMock: (
                p: unknown,
                e: Record<string, string>,
              ) => Promise<unknown>;
            }
          ).__onboardingMock(prev, entries),
      };
    });

    const nameInput = p.getByLabel("What should we call you?");
    const usernameInput = p.getByLabel("Your globe address");
    const submitButton = p.getByRole("button", { name: "Create my globe" });

    await nameInput.fill("Jamie");
    await p.waitForFunction(
      () =>
        (document.getElementById("username") as HTMLInputElement | null)
          ?.value === "jamie",
    );
    expect(await p.locator("#address-preview").textContent()).toBe(
      "https://globealbum.test/u/jamie",
    );

    // First collision -> re-checks and advances to jamie-2.
    await submitButton.click();
    await p.locator("#onboarding-error").waitFor();
    await p.waitForFunction(
      () =>
        (document.getElementById("username") as HTMLInputElement | null)
          ?.value === "jamie-2",
    );

    // Second identical server error string MUST still trigger a fresh address check -> jamie-3.
    await submitButton.click();
    await p.waitForFunction(
      () =>
        (document.getElementById("username") as HTMLInputElement | null)
          ?.value === "jamie-3",
    );
    expect(submissions).toEqual([
      { displayName: "Jamie", username: "jamie" },
      { displayName: "Jamie", username: "jamie-2" },
    ]);
    expect(await nameInput.getAttribute("aria-invalid")).toBe("true");
    expect(await nameInput.getAttribute("aria-describedby")).toContain(
      "onboarding-error",
    );

    // Editing displayName immediately clears the stale server error alert.
    await nameInput.fill("Alex");
    expect(await p.locator("#onboarding-error").count()).toBe(0);
    expect(await nameInput.getAttribute("aria-invalid")).toBeNull();
  });

  it("preserves submit button accessible name while pending and marks decorative icons hidden", async () => {
    const p = await openHarnessPage("onboarding", {
      baseUrl: "https://globealbum.test",
    });

    let releaseSubmit!: () => void;
    const submitGate = new Promise<void>((resolvePromise) => {
      releaseSubmit = resolvePromise;
    });
    await p.exposeFunction("__previewOk", async () => ({
      username: "matej-bendik",
    }));
    await p.exposeFunction("__onboardingHeld", async () => {
      await submitGate;
      return { error: "Temporary failure" };
    });
    await p.evaluate(() => {
      (window as unknown as { __testHarness: unknown }).__testHarness = {
        previewProfile: () =>
          (
            window as unknown as { __previewOk: () => Promise<unknown> }
          ).__previewOk(),
        onboarding: () =>
          (
            window as unknown as { __onboardingHeld: () => Promise<unknown> }
          ).__onboardingHeld(),
      };
    });

    await p.getByLabel("What should we call you?").fill("Matej Bendík");
    await p.waitForFunction(
      () =>
        (document.getElementById("username") as HTMLInputElement | null)
          ?.value === "matej-bendik",
    );

    const submitButton = p.getByRole("button", { name: "Create my globe" });
    await submitButton.click();

    await p.waitForFunction(
      () =>
        document.querySelector("form")?.getAttribute("aria-busy") === "true",
    );
    // Button must keep its accessible name while pending instead of becoming an unnamed spinner.
    expect(await submitButton.count()).toBe(1);
    expect(await submitButton.isDisabled()).toBe(true);
    expect(await submitButton.getAttribute("aria-busy")).toBe("true");
    expect(await submitButton.locator("svg").count()).toBe(1);
    expect(await submitButton.locator("svg").getAttribute("aria-hidden")).toBe(
      "true",
    );
    expect(
      await p.locator(".privacy-note svg").getAttribute("aria-hidden"),
    ).toBe("true");

    releaseSubmit();
    await p.locator("#onboarding-error").waitFor();
    expect(await submitButton.getAttribute("aria-busy")).toBeNull();
  });

  it("keeps focus inside the form when retrying a failed or empty address check", async () => {
    const p = await openHarnessPage("onboarding", {
      baseUrl: "https://globealbum.test",
    });

    let step = 0;
    await p.exposeFunction("__previewFlaky", async () => {
      step += 1;
      if (step === 1) return {};
      return { username: "recovered-slug" };
    });
    await p.evaluate(() => {
      (window as unknown as { __testHarness: unknown }).__testHarness = {
        previewProfile: () =>
          (
            window as unknown as { __previewFlaky: () => Promise<unknown> }
          ).__previewFlaky(),
        onboarding: async () => ({ success: true }),
      };
    });

    await p.getByLabel("What should we call you?").fill("Jamie");
    await p.locator("#address-error").waitFor();

    const usernameInput = p.getByLabel("Your globe address");
    expect(await usernameInput.getAttribute("aria-invalid")).toBe("true");
    expect(await usernameInput.getAttribute("aria-describedby")).toBe(
      "address-preview address-hint address-error",
    );

    const retryButton = p.getByRole("button", { name: "Retry address check" });
    await retryButton.focus();
    await p.keyboard.press("Enter");

    const focusedId = await p.evaluate(() => document.activeElement?.id);
    expect(focusedId).toBe("username");

    await p.waitForFunction(
      () =>
        (document.getElementById("username") as HTMLInputElement | null)
          ?.value === "recovered-slug",
    );
    expect(await usernameInput.getAttribute("aria-invalid")).toBeNull();
    expect(await usernameInput.getAttribute("aria-describedby")).toBe(
      "address-preview address-hint",
    );
  });

  it("flags whitespace-only names, ignores out-of-order address lookups, and blocks premature submit", async () => {
    const p = await openHarnessPage("onboarding", {
      baseUrl: "https://globealbum.test",
    });

    let submitCount = 0;
    const resolvers: Record<string, (value: { username: string }) => void> = {};
    await p.exposeFunction("__previewControlled", (name: string) => {
      return new Promise<{ username: string }>((resolvePromise) => {
        resolvers[name] = resolvePromise;
      });
    });
    await p.exposeFunction("__onboardingCount", async () => {
      submitCount += 1;
      return { success: true };
    });
    await p.evaluate(() => {
      (window as unknown as { __testHarness: unknown }).__testHarness = {
        previewProfile: (name: string) =>
          (
            window as unknown as {
              __previewControlled: (n: string) => Promise<unknown>;
            }
          ).__previewControlled(name),
        onboarding: () =>
          (
            window as unknown as { __onboardingCount: () => Promise<unknown> }
          ).__onboardingCount(),
      };
    });

    const nameInput = p.getByLabel("What should we call you?");
    await nameInput.fill("   ");
    await p.locator("#displayName-error").waitFor();
    expect(await p.locator("#displayName-error").textContent()).toBe(
      "Enter a display name.",
    );
    expect(await nameInput.getAttribute("aria-invalid")).toBe("true");
    expect(await nameInput.getAttribute("aria-describedby")).toBe(
      "displayName-error",
    );

    // Trigger first lookup and wait for it to start, then supersede with second lookup.
    await nameInput.fill("First");
    await p.waitForTimeout(300);

    // Programmatic submit while checking must be blocked.
    await p.evaluate(() => {
      document
        .querySelector("form")
        ?.dispatchEvent(
          new Event("submit", { bubbles: true, cancelable: true }),
        );
    });
    expect(submitCount).toBe(0);

    await nameInput.fill("Second");
    await p.waitForTimeout(300);

    // Resolve the newer request first, then the stale request; stale result must be ignored.
    resolvers["Second"]?.({ username: "second-slug" });
    await p.waitForFunction(
      () =>
        (document.getElementById("username") as HTMLInputElement | null)
          ?.value === "second-slug",
    );
    resolvers["First"]?.({ username: "first-stale" });
    await p.waitForTimeout(50);
    expect(await p.getByLabel("Your globe address").inputValue()).toBe(
      "second-slug",
    );
  });
});
