import type {
  AlertSeverity,
  AlertStatus,
  CareResult,
  CareScheduleStatus,
  CommandStatus,
  ControlModeType,
  DeviceStatus,
  FarmStatus,
  FlockEventType,
  FlockStage,
  FlockStatus,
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

const FLOCK_STATUS_TONES: Record<FlockStatus, BadgeTone> = {
  ACTIVE: "normal",
  COMPLETED: "secondary",
  CULLED: "attention",
  DISEASE_OUTBREAK: "critical",
};

const FLOCK_STAGE_TONES: Record<FlockStage, BadgeTone> = {
  BROODING: "attention",
  GROWING: "cold",
  FINISHING: "normal",
};

const FLOCK_EVENT_TONES: Record<FlockEventType, BadgeTone> = {
  MORTALITY: "critical",
  CULLING: "attention",
  VACCINATION: "normal",
  TREATMENT: "cold",
  MOVEMENT: "secondary",
  TRANSFER_OUT: "secondary",
  ADDITION: "normal",
  OTHER: "secondary",
};

const CARE_SCHEDULE_STATUS_TONES: Record<CareScheduleStatus, BadgeTone> = {
  PENDING: "attention",
  IN_PROGRESS: "cold",
  COMPLETED: "normal",
  SKIPPED: "secondary",
  OVERDUE: "critical",
};

const CARE_RESULT_TONES: Record<CareResult, BadgeTone> = {
  SUCCESS: "normal",
  PARTIAL: "attention",
  FAILED: "critical",
};

const CONTROL_MODE_TONES: Record<ControlModeType, BadgeTone> = {
  MANUAL: "secondary",
  AI_ASSISTED: "cold",
  AUTOMATIC: "attention",
};

export const deviceStatusTone = (status: DeviceStatus): BadgeTone => DEVICE_STATUS_TONES[status];

export const commandStatusTone = (status: CommandStatus): BadgeTone => COMMAND_STATUS_TONES[status];
export const farmStatusTone = (status: FarmStatus): BadgeTone => FARM_STATUS_TONES[status];
export const houseStatusTone = (status: HouseStatus): BadgeTone => HOUSE_STATUS_TONES[status];
export const qualityTone = (quality: ReadingQuality): BadgeTone => QUALITY_TONES[quality];
export const alertSeverityTone = (severity: AlertSeverity): BadgeTone =>
  ALERT_SEVERITY_TONES[severity];
export const alertStatusTone = (status: AlertStatus): BadgeTone => ALERT_STATUS_TONES[status];
export const flockStatusTone = (status: FlockStatus): BadgeTone => FLOCK_STATUS_TONES[status];
export const flockStageTone = (stage: FlockStage): BadgeTone => FLOCK_STAGE_TONES[stage];
export const flockEventTone = (type: FlockEventType): BadgeTone => FLOCK_EVENT_TONES[type];
export const careScheduleStatusTone = (status: CareScheduleStatus): BadgeTone =>
  CARE_SCHEDULE_STATUS_TONES[status];
export const careResultTone = (result: CareResult): BadgeTone => CARE_RESULT_TONES[result];
export const controlModeTone = (mode: ControlModeType): BadgeTone => CONTROL_MODE_TONES[mode];
