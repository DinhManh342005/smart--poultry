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
  const options = {
    width: DEFAULT_WINDOW_WIDTH,
    height: DEFAULT_WINDOW_HEIGHT,
    minWidth: MIN_WINDOW_WIDTH,
    minHeight: MIN_WINDOW_HEIGHT,
    title: "Smart Poultry Desktop",
    backgroundColor: "#080f1a",
    show: false,
    autoHideMenuBar: false,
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

  if (platform === "darwin") {
    options.titleBarStyle = "hiddenInset";
  }

  return options;
}

function buildSettingsWindowOptions({ preloadPath, iconPath, parent }) {
  return {
    width: 600,
    height: 620,
    minWidth: 520,
    minHeight: 540,
    resizable: true,
    minimizable: false,
    maximizable: false,
    parent,
    modal: Boolean(parent),
    title: "Cấu hình máy chủ — Smart Poultry Desktop",
    backgroundColor: "#080f1a",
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
