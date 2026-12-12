import type {
  AlertSeverity,
  AlertStatus,
  CommandStatus,
  DeviceStatus,
  FarmStatus,
  HouseStatus,
  ReadingQuality,
} from "../api/types";
import type { BadgeTone } from "./StatusBadge";

const DEVICE_STATUS_TONES: Record<DeviceStatus, BadgeTone> = {
  ONLINE: "normal",
  OFFLINE: "secondary",
  STALE: "attention",
  ERROR: "critical",
  MAINTENANCE: "cold",
};

const COMMAND_STATUS_TONES: Record<CommandStatus, BadgeTone> = {
  PENDING: "cold",
  SENT: "attention",
  ACKNOWLEDGED: "normal",
  FAILED: "critical",
  TIMEOUT: "critical",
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

const ALERT_SEVERITY_TONES: Record<AlertSeverity, BadgeTone> = {
  INFO: "cold",
  WARNING: "attention",
  CRITICAL: "critical",
};

const ALERT_STATUS_TONES: Record<AlertStatus, BadgeTone> = {
  OPEN: "attention",
  ACKNOWLEDGED: "cold",
  IN_PROGRESS: "cold",
  RESOLVED: "normal",
  DISMISSED: "secondary",
};

export const deviceStatusTone = (status: DeviceStatus): BadgeTone => DEVICE_STATUS_TONES[status];

export const commandStatusTone = (status: CommandStatus): BadgeTone => COMMAND_STATUS_TONES[status];
export const farmStatusTone = (status: FarmStatus): BadgeTone => FARM_STATUS_TONES[status];
export const houseStatusTone = (status: HouseStatus): BadgeTone => HOUSE_STATUS_TONES[status];
export const qualityTone = (quality: ReadingQuality): BadgeTone => QUALITY_TONES[quality];
export const alertSeverityTone = (severity: AlertSeverity): BadgeTone => ALERT_SEVERITY_TONES[severity];
export const alertStatusTone = (status: AlertStatus): BadgeTone => ALERT_STATUS_TONES[status];
