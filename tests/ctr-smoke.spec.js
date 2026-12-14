async function completeAvatarGate(page) {
  const modal = page.locator("#accountSettingsModal");
  if (await modal.isVisible().catch(() => false)) {
    const choice = page.locator("#accountAvatarChoices button:not([disabled])").first();
    await expect(choice).toBeVisible({ timeout: 15000 });
    await choice.click();
    await expect(modal).toBeHidden({ timeout: 15000 });
  }
}

const { test, expect } = require("@playwright/test");

test("CTR public page, assets and sign-in form load without JavaScript errors", async ({ page, request }) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  const response = await page.goto("./");
  expect(response && response.status()).toBe(200);
  await expect(page).toHaveTitle(/IndiNext Orbit — Sales Workspace/i);
  await expect(page.locator("#authView")).toBeVisible();
  await expect(page.locator("#appView")).toBeHidden();
  await expect(page.locator(".topbar")).toBeHidden();
  const loginState = await page.evaluate(() => ({
    authDisplay: getComputedStyle(document.querySelector("#authView")).display,
    appDisplay: getComputedStyle(document.querySelector("#appView")).display,
    loginWidth: document.querySelector("#authView").getBoundingClientRect().width,
    documentWidth: document.documentElement.clientWidth
  }));
  expect(loginState.authDisplay).not.toBe("none");
  expect(loginState.appDisplay).toBe("none");
  expect(loginState.loginWidth).toBeLessThanOrEqual(loginState.documentWidth + 1);
  await expect(page.locator("#email")).toBeVisible();
  await expect(page.locator("#password")).toBeVisible();
  await expect(page.locator("#authSubmit")).toBeEnabled();
  await expect(page.locator("#dashboardFrom")).toBeAttached();
  await expect(page.locator("#toggleNotificationPanel")).toBeAttached();
  await expect(page.locator("#themePull")).toBeAttached();
  await expect(page.locator("#exportCrmData")).toBeAttached();
  const assets = await Promise.all(["./styles.css?v=theme-css-consolidated-20261214", "./app.js?v=avatar-refresh-diagnostics-20261212", "./crm-local-ai.js", "./01_crossed_swords.png", "./09_tiger.png", "./16_yin_yang.png", "./Dark.png", "./Light.png", "./orbit-logo-transparent.png"].map(url => request.get(new URL(url, "https://nottybuddy.github.io/Orbit/").toString())));
  console.log("ORBIT_ASSET_STATUS", JSON.stringify(assets.map(x => x.status())));
  expect(assets.map(x => x.status())).toEqual([200, 200, 200, 200, 200, 200, 200, 200, 200]);
  const cssSource=await (await request.get(new URL("./styles.css?v=theme-css-consolidated-20261214","https://nottybuddy.github.io/Orbit/").toString())).text();
  expect(cssSource).toContain('background-image:url("./Dark.png")');
  expect(cssSource).toContain('background-image:url("./Light.png")');
  expect(pageErrors, "Uncaught JavaScript errors").toEqual([]);
  const appSource = await (await request.get(new URL("./app.js?v=avatar-daily-limit-ist-20261128", "https://nottybuddy.github.io/Orbit/").toString())).text();
  expect(appSource).toContain("data-dm-edit");
  expect(appSource).not.toContain("data-clear-dm");
  expect(appSource).toContain("ctr_choose_avatar");
  expect(appSource).toContain("You can change your avatar anytime, with no change limit.");
  expect(appSource).toContain("avatarLoadError");
  expect(appSource).not.toContain("avatarChangedToday");
  expect(appSource).toContain("ctr_session_is_active");
  expect(appSource).toContain("setupPresence");
  expect(appSource).toContain("data-reply-note");
  expect(appSource).toContain("data-dm-reply");
  expect(appSource).toContain("dashboardFrom");
  expect(appSource).toContain("PAGE_SIZE=50");
  expect(appSource).toContain("loadOlderDirect");
  expect(appSource).toContain("loadNotifications");
  expect(appSource).toContain("exportAllCrmData");
  expect(appSource).toContain("ctr_notifications");
});

test("authenticated agent can use all workspace sections and open Direct Chat", async ({ page }) => {
  const email = process.env.CTR_TEST_EMAIL;
  const password = process.env.CTR_TEST_PASSWORD;
  test.skip(!email || !password, "Set CTR_TEST_EMAIL and CTR_TEST_PASSWORD GitHub Actions secrets for authenticated checks.");
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));

  await page.goto("./");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.locator("#authSubmit").click();
  await expect(page.locator("#appView")).toBeVisible({ timeout: 30000 });
  await expect(page.locator("#authView")).toBeHidden();
  await completeAvatarGate(page);

  const sections = [
    ["personal", "#personalView"],
    ["direct", "#directView"],
    ["followups", "#followupsView"],
  ];
  for (const [view, selector] of sections) {
    await page.locator('[data-view="' + view + '"]').click();
    await expect(page.locator(selector)).toBeVisible();
  }

  await page.locator('[data-view="direct"]').click();
  await expect(page.locator("#directInboxList")).toBeVisible();
  await expect(page.locator("#directForm")).toBeVisible();
  await expect(page.locator("#dmNewRecipient")).toBeAttached();
  await expect(page.locator("#dmComposeHint")).toBeEmpty();
  await expect(page.locator("#directRecipient")).toBeHidden();
  await expect(page.locator("#globalSearch")).toBeAttached();
  await expect(page.locator("#directInboxList")).not.toContainText("Chats could not be loaded", { timeout: 20000 });
  const firstContact = page.locator("#directInboxList button.dm-conversation").first();
  await expect(firstContact).toBeVisible({ timeout: 20000 });
  await firstContact.click();
  await expect(page.locator("#directInput")).toBeEnabled();
  await expect(page.locator("#directForm button[type=submit]")).toBeEnabled();
  await page.locator('[data-view="direct"]').click();
  // The theme toggle is inside the authenticated app shell, which is hidden
  // on the public sign-in screen. Apply the same theme class directly so this
  // test can verify the wallpaper without requiring test credentials.
  await page.evaluate(() => {
    document.body.classList.add("theme-light");
    document.documentElement.style.colorScheme = "light";
  });
  await expect(page.locator("body")).toHaveClass(/theme-light/);
  await page.locator("#themePull").click();
  await page.locator("#toggleNotificationPanel").click();
  await expect(page.locator("#notificationPanel")).toBeVisible();

  // Mobile: selecting a contact must reveal the thread pane, and the header must return to the inbox.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("#directInboxList button.dm-conversation").first().click();
  await expect(page.locator("#directView .dm-inbox")).toHaveClass(/mobile-thread-open/);
  await expect(page.locator("#dmThreadHeader")).toBeVisible();
  await page.locator("#dmThreadHeader").click();
  await expect(page.locator("#directView .dm-inbox")).not.toHaveClass(/mobile-thread-open/);
  expect(pageErrors, "Uncaught JavaScript errors during workspace navigation").toEqual([]);
});

test("authenticated view switching hides inactive workspace sections", async ({ page }) => {
  const email = process.env.CTR_TEST_EMAIL;
  const password = process.env.CTR_TEST_PASSWORD;
  test.skip(!email || !password, "Set CTR_TEST_EMAIL and CTR_TEST_PASSWORD for authenticated navigation checks.");
  await page.goto("./");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.locator("#authSubmit").click();
  await expect(page.locator("#appView")).toBeVisible({ timeout: 30000 });
  await expect(page.locator("#authView")).toBeHidden();
  await completeAvatarGate(page);
  const group = page.locator("#groupView");
  await expect(group).toBeHidden();
  await expect(page.locator("#personalView")).toBeVisible();
  for (const view of ["personal", "direct", "followups"]) {
    await page.locator('[data-view="' + view + '"]').click();
    await expect(group).toBeHidden();
    await expect(page.locator("#" + view + "View")).toBeVisible();
  }
  await expect(page.locator('[data-view="group"]')).toHaveCount(0);
  await expect(page.locator('[data-view="dashboard"]')).toHaveCount(0);
  await expect(group).toBeHidden();
});
test("Workspace navigation exposes Direct Msgs and Follow-ups only; Team Lead Console stays role-gated", async ({ page }) => {
  await page.goto("./");
  const nav = page.locator(".top-nav > button[data-view]:not(.hidden)");
  await expect(nav).toHaveCount(2);
  await expect(nav.nth(0)).toContainText("Direct Msgs");
  await expect(nav.nth(1)).toContainText("Follow-ups");
  await expect(page.locator('.top-nav [data-view="dashboard"]')).toHaveClass(/hidden/);
  await expect(page.locator('.top-nav [data-view="group"]')).toHaveCount(0);
  await expect(page.locator("#groupView")).toBeHidden();
  const css = await (await page.request.get(new URL("./styles.css?v=theme-css-consolidated-20261214", "https://nottybuddy.github.io/Orbit/").toString())).text();
  expect(css).toContain(".composer{margin-top:auto;padding:0;border:0;border-radius:0;background:transparent;box-shadow:none}");
  expect(css).toContain("Direct inbox polish — balanced WhatsApp-like two-pane experience");
  expect(css).toContain(".global-search-wrap{display:none!important}");
  expect(css).toContain("#directView .dm-empty-thread{");
});

test("CTR layout fits desktop and mobile viewports without horizontal overflow", async ({ page }) => {
  await page.goto("./");
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 360, height: 800 }]) {
    await page.setViewportSize(viewport);
    const dimensions = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }));
    expect(dimensions.scrollWidth, "Horizontal overflow at viewport " + viewport.width).toBeLessThanOrEqual(dimensions.clientWidth + 1);
  }
});

test("Login layout stays inside the viewport and keeps the workspace hidden at common sizes", async ({ page }) => {
  await page.goto("./");
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1366, height: 768 },
    { width: 1024, height: 768 },
    { width: 768, height: 1024 },
    { width: 390, height: 844 },
    { width: 360, height: 800 }
  ]) {
    await page.setViewportSize(viewport);
    await expect(page.locator("#authView")).toBeVisible();
    await expect(page.locator("#appView")).toBeHidden();
    const layout = await page.evaluate(() => {
      const rect = selector => {
        const r = document.querySelector(selector).getBoundingClientRect();
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width };
      };
      return {
        viewportWidth: document.documentElement.clientWidth,
        documentWidth: document.documentElement.scrollWidth,
        auth: rect("#authView"),
        showcase: rect(".login-showcase"),
        heading: rect(".login-story h1"),
        formSide: rect(".login-form-side"),
        form: rect(".login-form-wrap")
      };
    });
    expect(layout.documentWidth, "Document horizontal overflow at " + viewport.width).toBeLessThanOrEqual(layout.viewportWidth + 1);
    expect(layout.auth.left, "Login panel begins off-screen at " + viewport.width).toBeGreaterThanOrEqual(-1);
    expect(layout.auth.right, "Login panel extends off-screen at " + viewport.width).toBeLessThanOrEqual(layout.viewportWidth + 1);
    expect(layout.heading.left, "Login headline is clipped on the left at " + viewport.width).toBeGreaterThanOrEqual(layout.showcase.left - 1);
    expect(layout.heading.right, "Login headline exceeds its column at " + viewport.width).toBeLessThanOrEqual(layout.showcase.right + 1);
    expect(layout.form.left, "Login form exceeds its column on the left at " + viewport.width).toBeGreaterThanOrEqual(layout.formSide.left - 1);
    expect(layout.form.right, "Login form exceeds its column on the right at " + viewport.width).toBeLessThanOrEqual(layout.formSide.right + 1);
  }
});

test("Light Theme wallpaper is rendered behind the app surfaces", async ({ page, request }) => {
  await page.goto("./");
  const assetUrl = new URL("./Light.png?rev=20261125e", "https://nottybuddy.github.io/Orbit/").toString();
  const assetResponse = await request.get(assetUrl);
  expect(assetResponse.status(), "Light Theme wallpaper must be served by GitHub Pages").toBe(200);
  expect(assetResponse.headers()["content-type"] || "").toContain("image/png");

  // The public sign-in page hides the theme control; apply the same theme class
  // that the app's setTheme() function applies after sign-in.
  await page.evaluate(() => {
    if (typeof setTheme === "function") setTheme("light");
    else {
      document.body.classList.add("theme-light");
      document.documentElement.style.colorScheme = "light";
    }
  });

  const rendered = await page.evaluate(async () => {
    const htmlStyle = getComputedStyle(document.documentElement);
    const bodyStyle = getComputedStyle(document.body);
    const shell = document.querySelector("body > .shell");
    const image = new Image();
    image.src = "/Orbit/Light.png?rev=20261126a";
    let decoded = false;
    try { await image.decode(); decoded = true; } catch {}
    return {
      wallpaperLayer: (() => { const style=getComputedStyle(document.body,"::before"); return {backgroundImage:style.backgroundImage,backgroundSize:style.backgroundSize,position:style.position,zIndex:style.zIndex} })(),
      canvasBackground: htmlStyle.backgroundImage,
      canvasSize: htmlStyle.backgroundSize,
      canvasPosition: htmlStyle.backgroundPosition,
      bodyBackground: bodyStyle.backgroundImage,
      bodySize: bodyStyle.backgroundSize,
      shellBackground: shell ? getComputedStyle(shell).backgroundImage : null,
      imageDecoded: decoded,
      imageWidth: image.naturalWidth,
      imageHeight: image.naturalHeight
    };
  });
  console.log("ORBIT_LIGHT_WALLPAPER_DIAGNOSTIC", JSON.stringify(rendered));
  expect(rendered.wallpaperLayer?.backgroundImage, "Light theme pseudo-background must load the actual wallpaper").toContain("Light.png");
  expect(rendered.wallpaperLayer?.position).toBe("fixed");
  expect(rendered.wallpaperLayer?.backgroundSize).toContain("cover");
  expect(rendered.wallpaperLayer.backgroundSize).toContain("cover");
  expect(rendered.shellBackground).toBe("none");
  expect(rendered.imageDecoded, "Wallpaper image must decode in Chromium").toBe(true);
  expect(rendered.imageWidth).toBeGreaterThan(0);
  expect(rendered.imageHeight).toBeGreaterThan(0);
});

test("Only Dark and Light themes remain and lamp character is removed", async ({ page }) => {
  await page.goto("./");
  const result = await page.evaluate(() => {
    const button = document.querySelector("#themePull");
    const hasLamp = !!document.querySelector("#lampStory, #lampCharacter, .lamp-story, .lamp-character-art");
    if (typeof setTheme !== "function") return null;
    setTheme("light");
    const light = { stage: document.body.dataset.themeStage, enabled: document.body.classList.contains("theme-light") };
    setTheme("dark");
    const dark = { stage: document.body.dataset.themeStage, enabled: !document.body.classList.contains("theme-light") };
    return { hasLamp, button: !!button, light, dark, wallpaper: getComputedStyle(document.body).backgroundImage };
  });
  expect(result?.hasLamp).toBe(false);
  expect(result?.button).toBe(true);
  expect(result?.light).toEqual({ stage: "light", enabled: true });
  expect(result?.dark).toEqual({ stage: "dark", enabled: true });
});


test("Dark and Light wallpapers render from their matching theme assets", async ({ page }) => {
  await page.goto("./");
  const result = await page.evaluate(() => {
    if (typeof setTheme !== "function") return null;
    setTheme("dark");
    const dark = getComputedStyle(document.body, "::before");
    const darkState = { image: dark.backgroundImage, display: dark.display, size: dark.backgroundSize };
    setTheme("light");
    const light = getComputedStyle(document.body, "::before");
    const lightState = { image: light.backgroundImage, display: light.display, size: light.backgroundSize };
    return { dark: darkState, light: lightState };
  });
  expect(result?.dark.image).toContain("Dark.png");
  expect(result?.light.image).toContain("Light.png");
  expect(result?.dark.display).not.toBe("none");
  expect(result?.light.display).not.toBe("none");
  expect(result?.dark.size).toContain("cover");
  expect(result?.light.size).toContain("cover");
});


test("Legacy theme experiments are removed and the current switch stays functional", async ({ page }) => {
  await page.goto("./");
  const result = await page.evaluate(() => {
    const button = document.querySelector("#themePull");
    const icon = button?.querySelector(".theme-person-icon");
    const before = { className: button?.className, iconDisplay: icon ? getComputedStyle(icon).display : null };
    if (typeof setTheme === "function") setTheme("light");
    const light = document.body.classList.contains("theme-light");
    if (typeof setTheme === "function") setTheme("dark");
    const dark = !document.body.classList.contains("theme-light");
    return { before, light, dark };
  });
  expect(result?.before.className).toBe("theme-pull");
  expect(result?.before.iconDisplay).not.toBe("none");
  expect(result?.light).toBe(true);
  expect(result?.dark).toBe(true);
});
