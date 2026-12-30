"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { app, BrowserWindow, Menu, Notification, Tray, ipcMain, nativeImage, nativeTheme, shell } = require("electron");

const { ConfigStore, normalizeApiBaseUrl, resolveUpstreamApiUrl } = require("./config-store.cjs");
const { LocalDesktopBridge } = require("./local-bridge.cjs");
const { CriticalAlertWatcher, formatCriticalNotification } = require("./alert-watcher.cjs");
const { buildMainWindowOptions, buildSettingsWindowOptions, isAllowedExternalUrl } = require("./window-options.cjs");

const APP_ID = "vn.edu.smartpoultry.desktop";

let configStore = null;
let localBridge = null;
let alertWatcher = null;
let mainWindow = null;
let settingsWindow = null;
let tray = null;
let bridgeBaseUrl = "";
let activeCriticalCount = 0;
let isQuitting = false;
let trayHintShown = false;
let acrylicRefreshTimer = null;

function resolveAssetPath(filename) {
  const packagedPath = path.join(process.resourcesPath || "", "assets", filename);
  if (app.isPackaged && fs.existsSync(packagedPath)) {
    return packagedPath;
  }
  return path.join(__dirname, "..", "assets", filename);
}

function resolveWebDistDir() {
  const candidates = [
    path.join(process.resourcesPath || "", "web-dist"),
    path.join(__dirname, "..", "web-dist"),
    path.join(__dirname, "..", "..", "web", "dist"),
  ];
  for (const dir of candidates) {
    if (dir && fs.existsSync(path.join(dir, "index.html"))) {
      return dir;
    }
  }
  return path.join(__dirname, "..", "web-dist");
}

function getAppUrl(hashRoute = "") {
  const devUrl = process.env.WEB_DEV_URL ? process.env.WEB_DEV_URL.trim().replace(/\/+$/, "") : "";
  const base = devUrl || bridgeBaseUrl;
  if (!hashRoute) return base;
  const cleanHash = hashRoute.startsWith("#") ? hashRoute : `#${hashRoute}`;
  return `${base}/${cleanHash}`;
}

function showMainWindow(hashRoute = "") {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createMainWindow();
  }
  if (!mainWindow) return;

  if (hashRoute) {
    const cleanHash = hashRoute.startsWith("#") ? hashRoute : `#${hashRoute}`;
    void mainWindow.webContents.executeJavaScript(`window.location.hash = ${JSON.stringify(cleanHash)};`).catch(() => {
      void mainWindow.loadURL(getAppUrl(cleanHash));
    });
  }

  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.show();
  mainWindow.focus();
}

function showDesktopNotification({ title, body, route = "#/alerts", urgency = "critical" }) {
  if (!Notification.isSupported()) {
    return false;
  }
  const iconPath = resolveAssetPath("icon.png");
  const notification = new Notification({
    title,
    body,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    urgency,
    silent: false,
  });
  notification.on("click", () => {
    showMainWindow(route);
  });
  notification.show();
  return true;
}

function rebuildTrayMenu() {
  if (!tray || tray.isDestroyed() || !configStore) return;
  const cfg = configStore.get();
  const visible = mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible();
  const alertLabel =
    activeCriticalCount > 0 ? `Xem Cảnh báo (${activeCriticalCount} Nguy hiểm)` : "Mở màn hình Cảnh báo";

  const tooltip =
    activeCriticalCount > 0
      ? `Smart Poultry Desktop — ${activeCriticalCount} cảnh báo Nguy hiểm (CRITICAL)`
      : `Smart Poultry Desktop (${cfg.apiBaseUrl})`;
  tray.setToolTip(tooltip);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: visible ? "Thu nhỏ xuống khay hệ thống" : "Mở Smart Poultry Desktop",
      click: () => {
        if (visible && mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.hide();
          rebuildTrayMenu();
        } else {
          showMainWindow();
        }
      },
    },
    {
      label: alertLabel,
      click: () => showMainWindow("#/alerts"),
    },
    { type: "separator" },
    {
      label: "Cấu hình máy chủ Backend…",
      click: () => openSettingsWindow(),
    },
    {
      label: "Thông báo cảnh báo Nguy hiểm (CRITICAL)",
      type: "checkbox",
      checked: cfg.notificationsEnabled,
      click: (menuItem) => {
        configStore.update({ notificationsEnabled: menuItem.checked });
        rebuildTrayMenu();
      },
    },
    {
      label: "Thu nhỏ xuống khay khi bấm đóng",
      type: "checkbox",
      checked: cfg.minimizeToTrayOnClose,
      click: (menuItem) => {
        configStore.update({ minimizeToTrayOnClose: menuItem.checked });
        rebuildTrayMenu();
      },
    },
    { type: "separator" },
    {
      label: "Thoát Smart Poultry",
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
}

function createTray() {
  const iconFile = resolveAssetPath("tray-icon.png");
  const fallbackFile = resolveAssetPath("icon.png");
  let image = nativeImage.createFromPath(fs.existsSync(iconFile) ? iconFile : fallbackFile);
  if (!image.isEmpty() && process.platform === "darwin") {
    image = image.resize({ width: 18, height: 18 });
  }
  tray = new Tray(image);
  tray.on("click", () => {
    if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && mainWindow.isFocused()) {
      mainWindow.hide();
      rebuildTrayMenu();
    } else {
      showMainWindow();
    }
  });
  rebuildTrayMenu();
}

function buildApplicationMenu() {
  const isMac = process.platform === "darwin";
  const template = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: "about", label: "Giới thiệu Smart Poultry" },
              { type: "separator" },
              {
                label: "Cấu hình máy chủ Backend…",
                accelerator: "CmdOrCtrl+,",
                click: () => openSettingsWindow(),
              },
              { type: "separator" },
              {
                label: "Thoát Smart Poultry",
                accelerator: "CmdOrCtrl+Q",
                click: () => {
                  isQuitting = true;
                  app.quit();
                },
              },
            ],
          },
        ]
      : []),
    {
      label: "Hệ thống",
      submenu: [
        {
          label: "Cấu hình máy chủ Backend…",
          accelerator: "CmdOrCtrl+,",
          click: () => openSettingsWindow(),
        },
        {
          label: "Thử thông báo cảnh báo (CRITICAL)",
          click: () => {
            showDesktopNotification({
              title: "Smart Poultry Desktop — Kiểm tra thông báo",
              body: "Thông báo native cho cảnh báo Nguy hiểm (CRITICAL) đang hoạt động.",
              route: "#/alerts",
            });
          },
        },
        { type: "separator" },
        {
          label: "Tải lại giao diện",
          accelerator: "CmdOrCtrl+R",
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.reload();
            }
          },
        },
        { type: "separator" },
        {
          label: "Thoát ứng dụng",
          accelerator: "CmdOrCtrl+Q",
          click: () => {
            isQuitting = true;
            app.quit();
          },
        },
      ],
    },
    {
      label: "Điều hướng",
      submenu: [
        { label: "Bảng điều khiển", accelerator: "Alt+1", click: () => showMainWindow("#/") },
        { label: "Giám sát IoT", accelerator: "Alt+2", click: () => showMainWindow("#/iot") },
        { label: "Điều khiển thiết bị", accelerator: "Alt+3", click: () => showMainWindow("#/control") },
        { label: "Cảnh báo", accelerator: "Alt+4", click: () => showMainWindow("#/alerts") },
        { label: "Camera & AI Vision", accelerator: "Alt+5", click: () => showMainWindow("#/camera") },
      ],
    },
    {
      label: "Hiển thị",
      submenu: [
        { role: "resetZoom", label: "Kích thước mặc định" },
        { role: "zoomIn", label: "Phóng to" },
        { role: "zoomOut", label: "Thu nhỏ" },
        ...(!app.isPackaged ? [{ type: "separator" }, { role: "toggleDevTools", label: "Công cụ lập trình (DevTools)" }] : []),
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function openSettingsWindow() {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.show();
    settingsWindow.focus();
    return;
  }

  const preloadPath = path.join(__dirname, "preload.cjs");
  const iconPath = resolveAssetPath(process.platform === "win32" ? "icon.ico" : "icon.png");
  const parent = mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() ? mainWindow : undefined;

  settingsWindow = new BrowserWindow(buildSettingsWindowOptions({ preloadPath, iconPath, parent }));
  if (process.platform === "win32") {
    settingsWindow.setMenuBarVisibility(false);
  }
  settingsWindow.once("ready-to-show", () => {
    if (settingsWindow && !settingsWindow.isDestroyed()) {
      settingsWindow.show();
    }
  });
  settingsWindow.on("closed", () => {
    settingsWindow = null;
  });
  void settingsWindow.loadFile(path.join(__dirname, "ui", "settings.html"));
}

function readMainWindowState() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return { maximized: false, fullscreen: false };
  }
  return {
    maximized: mainWindow.isMaximized(),
    fullscreen: mainWindow.isFullScreen(),
  };
}

function broadcastMainWindowState() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send("desktop:window-state", readMainWindowState());
}

function createMainWindow() {
  const preloadPath = path.join(__dirname, "preload.cjs");
  const iconPath = resolveAssetPath(process.platform === "win32" ? "icon.ico" : "icon.png");

  mainWindow = new BrowserWindow(buildMainWindowOptions({ preloadPath, iconPath }));
  if (process.platform === "win32") {
    mainWindow.setMenuBarVisibility(false);
  }

  mainWindow.once("ready-to-show", () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (process.env.DESKTOP_SMOKE_TEST !== "1") {
        mainWindow.show();
      }
      broadcastMainWindowState();
      rebuildTrayMenu();
    }
  });

  if (process.env.DESKTOP_SMOKE_TEST === "1") {
    mainWindow.webContents.once("did-finish-load", () => {
      console.log(`[desktop-smoke] Loaded ${mainWindow.webContents.getURL()} (title="${mainWindow.getTitle()}")`);
      isQuitting = true;
      app.quit();
    });
    mainWindow.webContents.once("did-fail-load", (_e, code, desc) => {
      console.error(`[desktop-smoke] Failed to load: ${code} ${desc}`);
      isQuitting = true;
      app.exit(1);
    });
  }

  mainWindow.on("show", () => {
    broadcastMainWindowState();
    rebuildTrayMenu();
  });
  mainWindow.on("hide", () => rebuildTrayMenu());
  mainWindow.on("maximize", () => broadcastMainWindowState());
  mainWindow.on("unmaximize", () => broadcastMainWindowState());
  mainWindow.on("enter-full-screen", () => broadcastMainWindowState());
  mainWindow.on("leave-full-screen", () => broadcastMainWindowState());

  mainWindow.on("close", (event) => {
    const cfg = configStore ? configStore.get() : { minimizeToTrayOnClose: true };
    if (!isQuitting && cfg.minimizeToTrayOnClose && tray && !tray.isDestroyed()) {
      event.preventDefault();
      mainWindow.hide();
      rebuildTrayMenu();
      if (!trayHintShown) {
        trayHintShown = true;
        showDesktopNotification({
          title: "Smart Poultry đang chạy nền",
          body: "Ứng dụng thu nhỏ xuống khay hệ thống để tiếp tục nhận cảnh báo Nguy hiểm (CRITICAL).",
          route: "#/",
          urgency: "normal",
        });
      }
    }
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
    rebuildTrayMenu();
  });

  // Security: never allow untrusted popups or cross-origin top-level navigation inside Electron
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedExternalUrl(url)) {
      void shell.openExternal(url);
    }
    return { action: "deny" };
  });

  mainWindow.webContents.on("will-navigate", (event, targetUrl) => {
    const allowedOrigin = new URL(getAppUrl()).origin;
    try {
      if (new URL(targetUrl).origin !== allowedOrigin) {
        event.preventDefault();
        if (isAllowedExternalUrl(targetUrl)) {
          void shell.openExternal(targetUrl);
        }
      }
    } catch {
      event.preventDefault();
    }
  });

  void mainWindow.loadURL(getAppUrl());
}

async function probeBackendConnection(candidateUrl) {
  let normalizedUrl;
  try {
    normalizedUrl = normalizeApiBaseUrl(candidateUrl);
  } catch (err) {
    return {
      ok: false,
      statusCode: 0,
      latencyMs: 0,
      normalizedUrl: candidateUrl,
      message: err.message,
    };
  }

  const readyUrl = resolveUpstreamApiUrl(normalizedUrl, "/api/v1/health/ready");
  const startedAt = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);

  try {
    const response = await fetch(readyUrl, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "ngrok-skip-browser-warning": "true",
      },
      signal: controller.signal,
    });
    const latencyMs = Date.now() - startedAt;
    let body = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }

    if (response.ok && body && body.success) {
      const dbStatus = body.data && body.data.checks ? body.data.checks.database : "UP";
      return {
        ok: true,
        statusCode: response.status,
        latencyMs,
        normalizedUrl,
        databaseStatus: dbStatus || "UP",
        message: `Kết nối thành công tới ${normalizedUrl} (CSDL: ${dbStatus || "UP"}, ${latencyMs} ms).`,
      };
    }

    const errMsg =
      (body && body.error && body.error.message) || `Máy chủ phản hồi mã HTTP ${response.status}.`;
    return {
      ok: false,
      statusCode: response.status,
      latencyMs,
      normalizedUrl,
      message: errMsg,
    };
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    const isAbort = err && err.name === "AbortError";
    return {
      ok: false,
      statusCode: 0,
      latencyMs,
      normalizedUrl,
      message: isAbort
        ? "Hết thời gian chờ (6 giây) khi kết nối tới máy chủ Backend."
        : `Không thể kết nối: ${err.message}`,
    };
  } finally {
    clearTimeout(timeout);
  }
}

function applyDesktopTheme(mode, options = {}) {
  if (mode !== "light" && mode !== "dark" && mode !== "system") {
    return nativeTheme.themeSource;
  }
  const opts = options && typeof options === "object" ? options : {};
  const shouldPersist = opts.persist !== false;
  const shouldBroadcast = opts.broadcast !== false;
  const senderId = typeof opts.senderId === "number" ? opts.senderId : null;
  const deferAcrylicMs =
    typeof opts.deferAcrylicMs === "number" && opts.deferAcrylicMs >= 0
      ? Math.min(opts.deferAcrylicMs, 1000)
      : 16;

  if (shouldPersist && configStore && (mode === "light" || mode === "dark")) {
    if (configStore.get().theme !== mode) {
      configStore.update({ theme: mode });
    }
  }

  if (shouldBroadcast && (mode === "light" || mode === "dark")) {
    for (const win of [mainWindow, settingsWindow]) {
      if (win && !win.isDestroyed() && win.webContents.id !== senderId) {
        win.webContents.send("desktop:theme-changed", mode);
      }
    }
  }

  if (acrylicRefreshTimer) {
    clearTimeout(acrylicRefreshTimer);
    acrylicRefreshTimer = null;
  }

  const applyNativeMaterial = () => {
    const changed = nativeTheme.themeSource !== mode;
    nativeTheme.themeSource = mode;
    if (!changed || process.platform !== "win32") return;
    setTimeout(() => {
      for (const win of [mainWindow, settingsWindow]) {
        if (win && !win.isDestroyed() && typeof win.setBackgroundMaterial === "function") {
          win.setBackgroundColor("#00000000");
          win.setBackgroundMaterial("none");
          win.setBackgroundMaterial("acrylic");
        }
      }
    }, 16);
  };

  if (deferAcrylicMs > 16) {
    // Chờ lớp View Transition đang che kín cửa sổ rồi mới đổi chất liệu DWM Acrylic, tránh nháy màu
    acrylicRefreshTimer = setTimeout(() => {
      acrylicRefreshTimer = null;
      applyNativeMaterial();
    }, deferAcrylicMs);
  } else {
    applyNativeMaterial();
  }

  return mode;
}

function registerIpcHandlers() {
  ipcMain.handle("desktop:get-config", () => configStore.get());

  ipcMain.handle("desktop:save-config", (_event, patch) => {
    const previous = configStore.get();
    const updated = configStore.update(patch);
    const serverChanged = previous.apiBaseUrl !== updated.apiBaseUrl;

    if (serverChanged && alertWatcher) {
      alertWatcher.clearAuthToken();
    } else if (alertWatcher && alertWatcher.hasActiveToken()) {
      alertWatcher.start();
    }

    if (updated.theme === "light" || updated.theme === "dark") {
      applyDesktopTheme(updated.theme, { persist: false, broadcast: true });
    }

    rebuildTrayMenu();

    if (serverChanged && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.reload();
    }

    return { config: updated, serverChanged };
  });

  ipcMain.handle("desktop:test-connection", (_event, candidateUrl) => probeBackendConnection(candidateUrl));

  ipcMain.handle("desktop:open-settings", () => {
    openSettingsWindow();
    return true;
  });

  ipcMain.handle("desktop:close-settings", () => {
    if (settingsWindow && !settingsWindow.isDestroyed()) {
      settingsWindow.close();
    }
    return true;
  });

  ipcMain.handle("desktop:test-notification", () => {
    return showDesktopNotification({
      title: "Nguy hiểm (CRITICAL) · Kiểm tra thông báo Desktop",
      body: "Thông báo native hoạt động bình thường. Nhấn để mở màn hình Cảnh báo.",
      route: "#/alerts",
      urgency: "critical",
    });
  });

  ipcMain.handle("desktop:window-minimize", () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.minimize();
    }
    return true;
  });

  ipcMain.handle("desktop:window-toggle-maximize", () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMaximized()) {
        mainWindow.unmaximize();
      } else {
        mainWindow.maximize();
      }
    }
    return readMainWindowState();
  });

  ipcMain.handle("desktop:window-close", () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.close();
    }
    return true;
  });

  ipcMain.handle("desktop:window-get-state", () => readMainWindowState());

  ipcMain.handle("desktop:set-theme", (event, mode, options = {}) =>
    applyDesktopTheme(mode, {
      ...(options && typeof options === "object" ? options : {}),
      senderId: event.sender.id,
    }),
  );

  ipcMain.handle("desktop:get-runtime-info", () => ({
    appVersion: app.getVersion(),
    electronVersion: process.versions.electron,
    nodeVersion: process.versions.node,
    platform: process.platform,
    bridgeUrl: bridgeBaseUrl,
    webDistDir: resolveWebDistDir(),
    activeCriticalCount,
  }));
}

async function bootstrap() {
  app.setAppUserModelId(APP_ID);

  configStore = new ConfigStore(app.getPath("userData"));
  const initialTheme = configStore.get().theme;
  nativeTheme.themeSource = initialTheme === "light" || initialTheme === "dark" ? initialTheme : "dark";
  alertWatcher = new CriticalAlertWatcher({
    getApiBaseUrl: () => configStore.get().apiBaseUrl,
    isNotificationsEnabled: () => configStore.get().notificationsEnabled,
    getPollIntervalMs: () => configStore.get().pollIntervalMs,
    onCriticalCountChange: (count) => {
      activeCriticalCount = count;
      rebuildTrayMenu();
    },
    onCriticalAlerts: (alerts) => {
      const formatted = formatCriticalNotification(alerts);
      if (formatted) {
        showDesktopNotification({
          title: formatted.title,
          body: formatted.body,
          route: "#/alerts",
          urgency: "critical",
        });
      }
    },
  });

  localBridge = new LocalDesktopBridge({
    webDistDir: resolveWebDistDir(),
    getApiBaseUrl: () => configStore.get().apiBaseUrl,
    onBearerToken: (token) => alertWatcher.setAuthToken(token),
    onUnauthorized: () => alertWatcher.clearAuthToken(),
    onAlertsObserved: (alerts) => alertWatcher.inspectAlerts(alerts),
  });

  bridgeBaseUrl = await localBridge.start(0);

  registerIpcHandlers();
  buildApplicationMenu();
  createTray();
  createMainWindow();
}

const singleInstanceLock = app.requestSingleInstanceLock();
if (!singleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    showMainWindow();
  });

  app.whenReady().then(() => {
    void bootstrap();
  });

  app.on("activate", () => {
    showMainWindow();
  });

  app.on("before-quit", () => {
    isQuitting = true;
    if (alertWatcher) {
      alertWatcher.stop();
    }
    if (localBridge) {
      void localBridge.stop();
    }
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin" && isQuitting) {
      app.quit();
    }
  });
}
