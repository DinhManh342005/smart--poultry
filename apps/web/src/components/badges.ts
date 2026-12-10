import type { DeviceStatus, FarmStatus, HouseStatus, ReadingQuality } from "../api/types";
import type { BadgeTone } from "./StatusBadge";

const DEVICE_STATUS_TONES: Record<DeviceStatus, BadgeTone> = {
  ONLINE: "normal",
  OFFLINE: "secondary",
  STALE: "attention",
  ERROR: "critical",
  MAINTENANCE: "cold",
};

const FARM_STATUS_TONES: Record<FarmStatus, BadgeTone> = {
  ACTIVE: "normal",
  INACTIVE: "secondary",
  ARCHIVED: "attention",
};

const HOUSE_STATUS_TONES: Record<HouseStatus, BadgeTone> = {
  ACTIVE: "normal",
  INACTIVE: "secondary",
  MAINTENANCE: "cold",
  EMPTY: "attention",
};

const QUALITY_TONES: Record<ReadingQuality, BadgeTone> = {
  GOOD: "normal",
  UNCERTAIN: "attention",
  BAD: "critical",
  STALE: "secondary",
};

export const deviceStatusTone = (status: DeviceStatus): BadgeTone => DEVICE_STATUS_TONES[status];
export const farmStatusTone = (status: FarmStatus): BadgeTone => FARM_STATUS_TONES[status];
export const houseStatusTone = (status: HouseStatus): BadgeTone => HOUSE_STATUS_TONES[status];
export const qualityTone = (quality: ReadingQuality): BadgeTone => QUALITY_TONES[quality];
