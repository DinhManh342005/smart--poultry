"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("smartPoultryDesktop", {
  isDesktop: true,
  platform: process.platform,
  getConfig: () => ipcRenderer.invoke("desktop:get-config"),
  saveConfig: (patch) => ipcRenderer.invoke("desktop:save-config", patch),
  testConnection: (candidateUrl) => ipcRenderer.invoke("desktop:test-connection", candidateUrl),
  openSettings: () => ipcRenderer.invoke("desktop:open-settings"),
  closeSettings: () => ipcRenderer.invoke("desktop:close-settings"),
  sendTestNotification: () => ipcRenderer.invoke("desktop:test-notification"),
  getRuntimeInfo: () => ipcRenderer.invoke("desktop:get-runtime-info"),
  minimizeWindow: () => ipcRenderer.invoke("desktop:window-minimize"),
  toggleMaximizeWindow: () => ipcRenderer.invoke("desktop:window-toggle-maximize"),
  closeWindow: () => ipcRenderer.invoke("desktop:window-close"),
  getWindowState: () => ipcRenderer.invoke("desktop:window-get-state"),
  setTheme: (theme, options) => ipcRenderer.invoke("desktop:set-theme", theme, options),
  onThemeChange: (listener) => {
    if (typeof listener !== "function") {
      return () => {};
    }
    const handler = (_event, theme) => {
      listener(theme);
    };
    ipcRenderer.on("desktop:theme-changed", handler);
    return () => {
      ipcRenderer.removeListener("desktop:theme-changed", handler);
    };
  },
  onWindowStateChange: (listener) => {
    if (typeof listener !== "function") {
      return () => {};
    }
    const handler = (_event, state) => {
      listener(state);
    };
    ipcRenderer.on("desktop:window-state", handler);
    return () => {
      ipcRenderer.removeListener("desktop:window-state", handler);
    };
  },
});
