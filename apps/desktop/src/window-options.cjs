"use strict";

const MIN_WINDOW_WIDTH = 1200;
const MIN_WINDOW_HEIGHT = 760;
const DEFAULT_WINDOW_WIDTH = 1400;
const DEFAULT_WINDOW_HEIGHT = 860;

/**
 * Shared Electron BrowserWindow configuration enforcing security invariants
 * required by P3-TV2-03:
 * - contextIsolation: true
 * - nodeIntegration: false
 * - sandbox: true
 * - minimum viewport 1200x760
 */
function buildMainWindowOptions({ preloadPath, iconPath, platform = process.platform }) {
  const isWin = platform === "win32";
  const isMac = platform === "darwin";

  const options = {
    width: DEFAULT_WINDOW_WIDTH,
    height: DEFAULT_WINDOW_HEIGHT,
    minWidth: MIN_WINDOW_WIDTH,
    minHeight: MIN_WINDOW_HEIGHT,
    fullscreenable: false,
    title: "Smart Poultry Desktop",
    backgroundColor: isWin ? "#00000000" : "#080f1a",
    show: false,
    autoHideMenuBar: true,
    icon: iconPath,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false,
    },
  };

  if (isWin) {
    // Khung không tiêu đề Windows 11 + kính mờ Acrylic gốc (giữ nguyên Snap Layouts, bo góc và đổ bóng DWM)
    options.titleBarStyle = "hidden";
    options.backgroundMaterial = "acrylic";
  } else if (isMac) {
    options.titleBarStyle = "hiddenInset";
    options.vibrancy = "under-window";
  }

  return options;
}

function buildSettingsWindowOptions({ preloadPath, iconPath, parent, platform = process.platform }) {
  const isWin = platform === "win32";
  const isMac = platform === "darwin";

  const options = {
    width: 616,
    height: 650,
    minWidth: 540,
    minHeight: 560,
    resizable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    parent,
    modal: Boolean(parent),
    title: "Cấu hình máy chủ — Smart Poultry Desktop",
    backgroundColor: isWin ? "#00000000" : "#080f1a",
    show: false,
    autoHideMenuBar: true,
    icon: iconPath,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  };

  if (isWin) {
    options.titleBarStyle = "hidden";
    options.backgroundMaterial = "acrylic";
  } else if (isMac) {
    options.titleBarStyle = "hiddenInset";
    options.vibrancy = "under-window";
  }

  return options;
}

function isAllowedExternalUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

module.exports = {
  MIN_WINDOW_WIDTH,
  MIN_WINDOW_HEIGHT,
  DEFAULT_WINDOW_WIDTH,
  DEFAULT_WINDOW_HEIGHT,
  buildMainWindowOptions,
  buildSettingsWindowOptions,
  isAllowedExternalUrl,
};
