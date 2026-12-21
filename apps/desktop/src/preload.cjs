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
});
