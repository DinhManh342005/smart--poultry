// Kiểu dữ liệu khớp với DTO backend (origin/main 0050adb) — enum gửi qua JSON là chuỗi.

export type RoleCode = "ADMIN" | "FARM_MANAGER" | "STAFF";
export type FarmStatus = "ACTIVE" | "INACTIVE" | "ARCHIVED";
export type HouseStatus = "ACTIVE" | "INACTIVE" | "MAINTENANCE" | "EMPTY";
export type HouseOrientation = "NORTH_SOUTH" | "EAST_WEST";
export type DeviceType =
  | "GATEWAY"
  | "SENSOR_TEMP_HUM"
  | "SENSOR_AIR_QUALITY"
  | "CAMERA"
  | "ACTUATOR_FAN"
  | "ACTUATOR_HEATER"
  | "ACTUATOR_LIGHT"
  | "ACTUATOR_VENT";
export type DeviceProtocol = "HTTP" | "MQTT" | "MODBUS" | "ONEWIRE";
export type DeviceStatus = "ONLINE" | "OFFLINE" | "STALE" | "ERROR" | "MAINTENANCE";
export type SensorMetric = "TEMPERATURE" | "HUMIDITY" | "AIR_QUALITY" | "CO2" | "NH3" | "LIGHT_INTENSITY";
export type ReadingQuality = "GOOD" | "UNCERTAIN" | "BAD" | "STALE";
export type TelemetrySourceType = "SIMULATED" | "REAL_OBSERVATION" | "IOT_MEASURED";
export type ThresholdMetric = SensorMetric;

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: unknown[];
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  meta?: Record<string, unknown>;
  error?: ApiErrorBody;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  page: number;
  size: number;
}

export interface AuthUserSummary {
  id: string;
  username: string;
  roles: RoleCode[];
}

export interface LoginResponse {
  accessToken: string;
  refreshToken?: string;
  expiresIn: number;
  user: AuthUserSummary;
}

export interface UserProfile {
  id: string;
  username: string;
  email?: string;
  fullName?: string;
  phone?: string;
  avatarUrl?: string;
  isActive: boolean;
  isLocked: boolean;
  roles: RoleCode[];
  houseAssignments?: string[];
  lastLoginAt?: string;
  createdAt?: string;
}

export interface Farm {
  id: string;
  code: string;
  name: string;
  address?: string;
  latitude?: string;
  longitude?: string;
  status: FarmStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateFarmInput {
  code: string;
  name: string;
  address?: string;
  latitude?: string;
  longitude?: string;
}

export interface House {
  id: string;
  farmId: string;
  farmCode?: string;
  farmName?: string;
  code: string;
  name: string;
  capacity: number;
  areaSqm?: string;
  lengthM?: string;
  widthM?: string;
  heightM?: string;
  orientation?: HouseOrientation;
  status: HouseStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface HouseOverview {
  house: House;
  deviceCount: number;
  flockCount: number;
  openAlertCount: number;
  latestSensors?: unknown[];
}

export interface HouseThreshold {
  id: string;
  houseId: string;
  metric: ThresholdMetric;
  minNormal?: string;
  maxNormal?: string;
  minAttention?: string;
  maxAttention?: string;
  minCritical?: string;
  maxCritical?: string;
  unit?: string;
  updatedAt?: string;
}

export interface Device {
  id: string;
  houseId?: string;
  zoneId?: string;
  deviceCode: string;
  deviceType: DeviceType;
  protocol: DeviceProtocol;
  firmwareVersion?: string;
  status: DeviceStatus;
  lastSeenAt?: string;
  configuration?: Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
}

export interface SensorReading {
  id: string;
  deviceId: string;
  deviceCode?: string;
  houseId: string;
  zoneId?: string;
  metric: SensorMetric;
  value: string;
  unit?: string;
  measuredAt?: string;
  receivedAt?: string;
  qualityStatus?: ReadingQuality;
  sourceType?: TelemetrySourceType;
}

export interface LatestHouseSensors {
  houseId: string;
  sensors: SensorReading[];
}

export type AlertSeverity = "INFO" | "WARNING" | "CRITICAL";
export type AlertStatus = "OPEN" | "ACKNOWLEDGED" | "IN_PROGRESS" | "RESOLVED" | "DISMISSED";
export type AlertType =
  | "THRESHOLD_EXCEEDED"
  | "ANOMALY_DETECTED"
  | "FORECAST_WARNING"
  | "DEVICE_OFFLINE"
  | "DATA_QUALITY"
  | "CONTROL_FAILURE";

export interface Alert {
  id: string;
  alertType: AlertType;
  severity: AlertSeverity;
  houseId?: string;
  flockId?: string;
  deviceId?: string;
  title: string;
  description?: string;
  evidence?: Record<string, unknown>;
  deduplicationKey?: string;
  status: AlertStatus;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
  resolvedBy?: string;
  resolvedAt?: string;
  dismissedBy?: string;
  dismissedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AlertQuery {
  status?: AlertStatus;
  severity?: AlertSeverity;
  houseId?: string;
  from?: string;
  to?: string;
  page?: number;
  size?: number;
}

export type FlockStatus = "ACTIVE" | "COMPLETED" | "CULLED" | "DISEASE_OUTBREAK";
export type FlockStage = "BROODING" | "GROWING" | "FINISHING";
export type FlockSourceType = "MANUAL_ENTRY" | "REAL_OBSERVATION" | "SIMULATED" | "IMPORTED";
export type FlockEventType =
  | "MORTALITY"
  | "CULLING"
  | "VACCINATION"
  | "TREATMENT"
  | "MOVEMENT"
  | "TRANSFER_OUT"
  | "ADDITION"
  | "OTHER";

export interface Flock {
  id: string;
  houseId: string;
  code: string;
  breedType?: string;
  startDate: string;
  initialCount: number;
  currentCount: number;
  ageInDays: number;
  developmentStage: FlockStage;
  status: FlockStatus;
  sourceType?: FlockSourceType;
  notes?: string;
  completedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateFlockInput {
  houseId: string;
  code: string;
  breedType?: string;
  startDate: string;
  initialCount: number;
  sourceType?: FlockSourceType;
  notes?: string;
}

export interface FlockDailyRecord {
  id: string;
  flockId: string;
  recordDate: string;
  ageInDays: number;
  currentCount: number;
  averageWeight?: string | number;
  feedAmount?: string | number;
  waterAmount?: string | number;
  mortalityCount: number;
  cullCount: number;
  sourceType?: FlockSourceType;
  notes?: string;
  createdAt?: string;
}

export interface CreateFlockDailyRecordInput {
  recordDate: string;
  currentCount?: number;
  averageWeight?: number;
  feedAmount?: number;
  waterAmount?: number;
  mortalityCount?: number;
  cullCount?: number;
  sourceType?: FlockSourceType;
  notes?: string;
}

export interface FlockEvent {
  id: string;
  flockId: string;
  eventType: FlockEventType;
  quantity: number;
  occurredAt: string;
  reason?: string;
  sourceType?: FlockSourceType;
  performedBy?: string;
  createdAt?: string;
}

export interface CreateFlockEventInput {
  eventType: FlockEventType;
  quantity: number;
  occurredAt: string;
  reason?: string;
  sourceType?: FlockSourceType;
}

export type CareFrequency = "ONCE" | "DAILY" | "WEEKLY" | "CUSTOM";
export type CareResult = "SUCCESS" | "PARTIAL" | "FAILED";
export type CareScheduleStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED" | "SKIPPED" | "OVERDUE";
export type CareSourceType = "MANUAL_ENTRY" | "REAL_OBSERVATION" | "SIMULATED" | "IOT_MEASURED" | "IMPORTED";
export type CareType =
  | "FEEDING"
  | "WATERING"
  | "CLEANING"
  | "DISINFECTION"
  | "VACCINATION"
  | "INSPECTION"
  | "WEIGHING"
  | "OTHER";
export type FeedStage = "STARTER" | "GROWER" | "FINISHER" | "BREEDER";
export type VaccinationRoute = "DRINKING_WATER" | "SPRAY" | "INJECTION" | "EYE_DROP";
export type VaccineType = "LIVE" | "INACTIVATED" | "RECOMBINANT";

export interface FeedType {
  id: string;
  code?: string;
  name: string;
  description?: string;
  unit?: string;
  proteinPercent?: string | number;
  energyKcalKg?: string | number;
  stage?: FeedStage;
  active: boolean;
  createdAt?: string;
}

export interface FeedRecord {
  id: string;
  flockId: string;
  feedTypeId?: string;
  feedTypeName?: string;
  recordDate: string;
  amount: string | number;
  unit?: string;
  sourceType?: CareSourceType;
  notes?: string;
  recordedBy?: string;
  createdAt?: string;
}

export interface CreateFeedRecordInput {
  recordDate: string;
  amount: number;
  unit?: string;
  feedTypeId?: string;
  sourceType?: CareSourceType;
  notes?: string;
}

export interface WaterRecord {
  id: string;
  flockId: string;
  recordDate: string;
  amount: string | number;
  unit?: string;
  sourceType?: CareSourceType;
  notes?: string;
  recordedBy?: string;
  createdAt?: string;
}

export interface CreateWaterRecordInput {
  recordDate: string;
  amount: number;
  unit?: string;
  sourceType?: CareSourceType;
  notes?: string;
}

export interface CareSchedule {
  id: string;
  flockId: string;
  title: string;
  type: CareType;
  scheduledAt: string;
  frequency?: CareFrequency;
  assignee?: string;
  description?: string;
  status: CareScheduleStatus;
  sourceType?: CareSourceType;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateCareScheduleInput {
  title: string;
  type: CareType;
  scheduledAt: string;
  frequency?: CareFrequency;
  assignee?: string;
  description?: string;
  sourceType?: CareSourceType;
}

export interface CareRecord {
  id: string;
  scheduleId?: string;
  flockId: string;
  completedAt: string;
  result: CareResult;
  note?: string;
  performedBy?: string;
  createdAt?: string;
}

export interface CreateCareRecordInput {
  completedAt: string;
  result: CareResult;
  note?: string;
}

export interface Vaccination {
  id: string;
  flockId: string;
  vaccineName: string;
  vaccineType?: VaccineType;
  manufacturer?: string;
  batchNumber?: string;
  administeredAt: string;
  dosage?: string;
  route?: VaccinationRoute;
  administeredBy?: string;
  notes?: string;
  sourceType?: CareSourceType;
  createdAt?: string;
}

export interface CreateVaccinationInput {
  vaccineName: string;
  vaccineType?: VaccineType;
  manufacturer?: string;
  batchNumber?: string;
  administeredAt: string;
  dosage?: string;
  route?: VaccinationRoute;
  notes?: string;
  sourceType?: CareSourceType;
}

export interface EnvironmentMetricSummary {
  metric: SensorMetric;
  unit?: string;
  sampleCount: number;
  minValue?: string;
  maxValue?: string;
  avgValue?: string;
  latestValue?: string;
  series: SensorReading[];
}

export interface HouseEnvironmentReport {
  house: House;
  from?: string;
  to?: string;
  zoneId?: string;
  metrics: EnvironmentMetricSummary[];
}

export interface FlockReportSummary {
  totalFeedKg?: string;
  totalWaterL?: string;
  totalMortalityCount: number;
  totalCulledCount: number;
  survivalRatePercent?: string;
}

export interface FlockReport {
  flock: Flock;
  summary: FlockReportSummary;
  timeline: unknown[];
  events: unknown[];
  feedRecords: unknown[];
  waterRecords: unknown[];
  careRecords: unknown[];
  vaccinations: unknown[];
}

export type CommandType = "TURN_ON" | "TURN_OFF" | "SET_SPEED" | "SET_TARGET" | "CALIBRATE";
export type CommandStatus = "PENDING" | "SENT" | "ACKNOWLEDGED" | "FAILED" | "TIMEOUT";
export type CommandSourceMode = "MANUAL" | "AI_ASSISTED" | "AUTOMATIC";
export type ControlModeType = CommandSourceMode;
export type ControlTriggerType =
  | "THRESHOLD"
  | "ANOMALY"
  | "FORECAST"
  | "RISK_EVALUATION"
  | "SCHEDULE"
  | "MANUAL";

export interface DeviceCommandDetail {
  commandId: string;
  deviceId: string;
  commandType: CommandType;
  desiredState?: Record<string, unknown>;
  sourceMode: CommandSourceMode;
  actorId?: string;
  status: CommandStatus;
  issuedAt?: string;
  sentAt?: string;
  acknowledgedAt?: string;
  failedAt?: string;
  failureReason?: string;
}

export interface ControlDecision {
  id: string;
  houseId: string;
  policyId?: string;
  mode: ControlModeType;
  triggerType: ControlTriggerType;
  inputData?: Record<string, unknown>;
  decision?: Record<string, unknown>;
  executed: boolean;
  commandId?: string;
  createdAt: string;
}

export interface ControlMode {
  houseId: string;
  mode: ControlModeType;
  policyId?: string;
  enabled: boolean;
  changedBy?: string;
  changedAt?: string;
}

export interface UpdateControlModeInput {
  mode: Exclude<ControlModeType, "AUTOMATIC">;
  policyId?: string;
  enabled?: boolean;
}

export interface ControlPolicy {
  id: string;
  houseId: string;
  name: string;
  version: number;
  config: Record<string, unknown>;
  active: boolean;
  safetyBounds: Record<string, unknown>;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface RecommendationDecision {
  recommendationId: string;
  houseId: string;
  status: string;
  executed: boolean;
  commandId?: string;
  commandStatus?: CommandStatus;
  deviceId?: string;
  commandType?: CommandType;
  desiredState?: Record<string, unknown>;
  decidedAt?: string;
}

export interface ControlHistoryReport {
  commands: PageResponse<DeviceCommandDetail>;
  decisions: ControlDecision[];
}

export interface RiskEvaluationResult {
  houseId: string;
  flockId?: string;
  flockAgeDays?: number;
  flockStage?: string;
  level: string;
  evidence: Array<Record<string, unknown>>;
  recommendations: Array<Record<string, unknown>>;
  contributingFactors?: Record<string, unknown>;
  ruleVersion?: string;
  modelName?: string;
  modelVersion?: string;
  generatedAt?: string;
  warnings?: Array<Record<string, unknown>>;
}

export interface ForecastResult {
  houseId: string;
  metric: SensorMetric;
  horizonMinutes: number;
  targetTime?: string;
  horizonSeconds: number;
  value: number;
  uncertainty?: number;
  forecasts?: Array<Record<string, unknown>>;
  baselineComparison?: Record<string, unknown>;
  modelName?: string;
  modelVersion?: string;
  generatedAt?: string;
  warnings?: Array<Record<string, unknown>>;
}

export interface AnomalyResult {
  houseId: string;
  metric: SensorMetric;
  anomalyScore: number;
  flags: Array<Record<string, unknown>>;
  evidence?: Record<string, unknown>;
  evaluatedWindow?: string[];
  baselineMethod?: string;
  modelName?: string;
  modelVersion?: string;
  generatedAt?: string;
  warnings?: Array<Record<string, unknown>>;
}
