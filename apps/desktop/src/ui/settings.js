"use strict";

const desktopApi = window.smartPoultryDesktop;

const formEl = document.getElementById("settingsForm");
const urlInput = document.getElementById("apiBaseUrlInput");
const notificationsToggle = document.getElementById("notificationsToggle");
const trayToggle = document.getElementById("trayToggle");
const probeBanner = document.getElementById("probeBanner");
const testConnBtn = document.getElementById("testConnBtn");
const testNotifyBtn = document.getElementById("testNotifyBtn");
const cancelBtn = document.getElementById("cancelBtn");
const closeTopBtn = document.getElementById("closeTopBtn");
const saveBtn = document.getElementById("saveBtn");
const themeToggleBtn = document.getElementById("themeToggleBtn");
const runtimeFooter = document.getElementById("runtimeFooter");

let currentTheme = "dark";

function prefersReducedMotion() {
  return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function applyTheme(mode, notifyDesktop = false, animateRipple = false) {
  const effectiveDark =
    mode === "dark" || (mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  const prevTheme = currentTheme;
  const nextTheme = effectiveDark ? "dark" : "light";
  const changed = nextTheme !== prevTheme;

  const commit = () => {
    currentTheme = nextTheme;
    document.documentElement.classList.toggle("dark", effectiveDark);
    themeToggleBtn.textContent = effectiveDark ? "Chế độ Sáng" : "Chế độ Tối";
  };

  const willRipple =
    animateRipple && changed && !prefersReducedMotion() && typeof document.startViewTransition === "function";

  if (notifyDesktop && desktopApi && typeof desktopApi.setTheme === "function") {
    void desktopApi.setTheme(nextTheme, {
      persist: true,
      broadcast: true,
      ...(willRipple ? { deferAcrylicMs: 220 } : {}),
    });
  }

  if (!willRipple) {
    commit();
    return;
  }

  const root = document.documentElement;
  const rect = themeToggleBtn.getBoundingClientRect();
  const x = rect.width > 0 ? rect.left + rect.width / 2 : window.innerWidth - 110;
  const y = rect.height > 0 ? rect.top + rect.height / 2 : 34;
  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  );

  root.style.setProperty("--theme-bloom-x", `${x.toFixed(1)}px`);
  root.style.setProperty("--theme-bloom-y", `${y.toFixed(1)}px`);
  root.style.setProperty("--theme-bloom-end", `${Math.ceil(endRadius + 160)}px`);
  root.style.setProperty("--theme-old-bg", prevTheme === "dark" ? "#0b1322" : "#eceee9");
  root.style.setProperty("--theme-new-bg", nextTheme === "dark" ? "#0b1322" : "#eceee9");
  root.dataset.themeRippling = "1";

  const transition = document.startViewTransition(commit);
  transition.finished
    .catch(() => undefined)
    .finally(() => {
      delete root.dataset.themeRippling;
    });
}

function showBanner(kind, message) {
  probeBanner.className = `status-banner ${kind}`;
  probeBanner.textContent = message;
}

async function init() {
  if (!desktopApi) {
    showBanner("error", "Không tìm thấy cầu nối IPC của Smart Poultry Desktop.");
    return;
  }

  if (typeof desktopApi.onThemeChange === "function") {
    desktopApi.onThemeChange((nextTheme) => {
      if (nextTheme === "light" || nextTheme === "dark") {
        applyTheme(nextTheme, false, true);
      }
    });
  }

  try {
    const [config, runtime] = await Promise.all([desktopApi.getConfig(), desktopApi.getRuntimeInfo()]);
    urlInput.value = config.apiBaseUrl || "http://localhost:8080/api/v1";
    notificationsToggle.checked = Boolean(config.notificationsEnabled);
    trayToggle.checked = Boolean(config.minimizeToTrayOnClose);
    applyTheme(config.theme || "dark", false);

    runtimeFooter.textContent = `v${runtime.appVersion} · Electron ${runtime.electronVersion} · Node ${runtime.nodeVersion} · ${runtime.platform}`;
  } catch (err) {
    showBanner("error", `Không thể đọc cấu hình hiện tại: ${err.message}`);
  }
}

document.querySelectorAll(".preset-pill").forEach((btn) => {
  btn.addEventListener("click", () => {
    const presetUrl = btn.getAttribute("data-url");
    if (presetUrl) {
      urlInput.value = presetUrl;
      urlInput.focus();
    }
  });
});

themeToggleBtn.addEventListener("click", () => {
  applyTheme(currentTheme === "dark" ? "light" : "dark", true, true);
});

testConnBtn.addEventListener("click", async () => {
  if (!desktopApi) return;
  testConnBtn.disabled = true;
  showBanner("info", "Đang kiểm tra kết nối tới /api/v1/health/ready…");
  try {
    const result = await desktopApi.testConnection(urlInput.value);
    if (result.ok) {
      urlInput.value = result.normalizedUrl;
      showBanner("ok", result.message);
    } else {
      showBanner("error", result.message);
    }
  } catch (err) {
    showBanner("error", err.message || "Kiểm tra kết nối thất bại.");
  } finally {
    testConnBtn.disabled = false;
  }
});

testNotifyBtn.addEventListener("click", async () => {
  if (!desktopApi) return;
  const shown = await desktopApi.sendTestNotification();
  if (shown) {
    showBanner("ok", "Đã gửi thông báo thử nghiệm ra màn hình hệ điều hành.");
  } else {
    showBanner("error", "Hệ điều hành hiện không hỗ trợ hoặc đang tắt thông báo Desktop.");
  }
});

cancelBtn.addEventListener("click", () => {
  if (desktopApi) {
    void desktopApi.closeSettings();
  }
});

if (closeTopBtn) {
  closeTopBtn.addEventListener("click", () => {
    if (desktopApi) {
      void desktopApi.closeSettings();
    }
  });
}

formEl.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!desktopApi) return;
  saveBtn.disabled = true;
  try {
    const res = await desktopApi.saveConfig({
      apiBaseUrl: urlInput.value,
      notificationsEnabled: notificationsToggle.checked,
      minimizeToTrayOnClose: trayToggle.checked,
      theme: currentTheme,
    });
    urlInput.value = res.config.apiBaseUrl;
    showBanner(
      "ok",
      res.serverChanged
        ? "Đã lưu cấu hình máy chủ mới và tải lại ứng dụng."
        : "Đã lưu cài đặt Desktop thành công.",
    );
    setTimeout(() => {
      void desktopApi.closeSettings();
    }, 650);
  } catch (err) {
    showBanner("error", err.message || "Không thể lưu cấu hình.");
  } finally {
    saveBtn.disabled = false;
  }
});

void init();
