import type {
  AlertSeverity,
  AlertStatus,
  AlertType,
  CareFrequency,
  CareResult,
  CareScheduleStatus,
  CareType,
  CommandSourceMode,
  CommandStatus,
  CommandType,
  ControlTriggerType,
  DeviceStatus,
  DeviceType,
  FarmStatus,
  FeedStage,
  FlockEventType,
  FlockSourceType,
  FlockStage,
  FlockStatus,
  HouseOrientation,
  HouseStatus,
  KnowledgeCategory,
  KnowledgeSourceType,
  MediaSourceType,
  MediaUploadStatus,
  AnalysisJobStatus,
  AnalysisTaskType,
  AuditActorType,
  AuditOutcome,
  ReadingQuality,
  RoleCode,
  SensorMetric,
  VaccinationRoute,
  VaccineType,
} from "./types";

export const ALERT_SEVERITY_LABELS: Record<AlertSeverity, string> = {
  INFO: "Thông tin",
  WARNING: "Cảnh báo",
  CRITICAL: "Nguy hiểm",
};

export const ALERT_STATUS_LABELS: Record<AlertStatus, string> = {
  OPEN: "Đang mở",
  ACKNOWLEDGED: "Đã xác nhận",
  IN_PROGRESS: "Đang xử lý",
  RESOLVED: "Đã xử lý",
  DISMISSED: "Đã bỏ qua",
};

export const ALERT_TYPE_LABELS: Record<AlertType, string> = {
  THRESHOLD_EXCEEDED: "Vượt ngưỡng",
  ANOMALY_DETECTED: "Bất thường",
  FORECAST_WARNING: "Cảnh báo dự báo",
  DEVICE_OFFLINE: "Thiết bị mất kết nối",
  DATA_QUALITY: "Chất lượng dữ liệu",
  CONTROL_FAILURE: "Lỗi điều khiển",
};

export const METRIC_LABELS: Record<SensorMetric, string> = {
  TEMPERATURE: "Nhiệt độ",
  HUMIDITY: "Độ ẩm",
  AIR_QUALITY: "Chất lượng không khí",
  CO2: "CO₂",
  NH3: "NH₃",
  LIGHT_INTENSITY: "Cường độ sáng",
};

export const METRIC_UNITS: Record<SensorMetric, string> = {
  TEMPERATURE: "°C",
  HUMIDITY: "%",
  AIR_QUALITY: "AQI",
  CO2: "ppm",
  NH3: "ppm",
  LIGHT_INTENSITY: "lux",
};

export const DEVICE_STATUS_LABELS: Record<DeviceStatus, string> = {
  ONLINE: "Trực tuyến",
  OFFLINE: "Ngoại tuyến",
  STALE: "Trễ dữ liệu",
  ERROR: "Lỗi",
  MAINTENANCE: "Bảo trì",
};

export const DEVICE_TYPE_LABELS: Record<DeviceType, string> = {
  GATEWAY: "Cổng kết nối",
  SENSOR_TEMP_HUM: "Cảm biến nhiệt ẩm",
  SENSOR_AIR_QUALITY: "Cảm biến không khí",
  CAMERA: "Camera",
  ACTUATOR_FAN: "Quạt",
  ACTUATOR_HEATER: "Đèn sưởi",
  ACTUATOR_LIGHT: "Đèn chiếu sáng",
  ACTUATOR_VENT: "Quạt thông gió",
};

export const QUALITY_LABELS: Record<ReadingQuality, string> = {
  GOOD: "Tốt",
  UNCERTAIN: "Cần kiểm tra",
  BAD: "Xấu",
  STALE: "Trễ",
};

export const FARM_STATUS_LABELS: Record<FarmStatus, string> = {
  ACTIVE: "Hoạt động",
  INACTIVE: "Ngừng hoạt động",
  ARCHIVED: "Đã lưu trữ",
};

export const HOUSE_STATUS_LABELS: Record<HouseStatus, string> = {
  ACTIVE: "Hoạt động",
  INACTIVE: "Ngừng hoạt động",
  MAINTENANCE: "Bảo trì",
  EMPTY: "Trống",
};

export const ORIENTATION_LABELS: Record<HouseOrientation, string> = {
  NORTH_SOUTH: "Bắc – Nam",
  EAST_WEST: "Đông – Tây",
};

export const ROLE_LABELS: Record<RoleCode, string> = {
  ADMIN: "Quản trị viên",
  FARM_MANAGER: "Quản lý trại",
  STAFF: "Nhân viên",
};

export const COMMAND_TYPE_LABELS: Record<CommandType, string> = {
  TURN_ON: "Bật",
  TURN_OFF: "Tắt",
  SET_SPEED: "Đặt tốc độ",
  SET_TARGET: "Đặt ngưỡng",
  CALIBRATE: "Hiệu chuẩn",
};

export const COMMAND_STATUS_LABELS: Record<CommandStatus, string> = {
  PENDING: "Chờ gửi",
  SENT: "Đã gửi",
  ACKNOWLEDGED: "Đã xác nhận",
  FAILED: "Thất bại",
  TIMEOUT: "Quá hạn",
};

export const COMMAND_SOURCE_LABELS: Record<CommandSourceMode, string> = {
  MANUAL: "Thủ công",
  AI_ASSISTED: "AI hỗ trợ",
  AUTOMATIC: "Tự động",
};

export const CONTROL_TRIGGER_LABELS: Record<ControlTriggerType, string> = {
  THRESHOLD: "Vượt ngưỡng",
  ANOMALY: "Bất thường",
  FORECAST: "Dự báo",
  RISK_EVALUATION: "Đánh giá rủi ro",
  SCHEDULE: "Theo lịch",
  MANUAL: "Thủ công",
};

export const FLOCK_STATUS_LABELS: Record<FlockStatus, string> = {
  ACTIVE: "Đang nuôi",
  COMPLETED: "Đã xuất chuồng",
  CULLED: "Đã loại thải",
  DISEASE_OUTBREAK: "Cảnh báo dịch bệnh",
};

export const FLOCK_STAGE_LABELS: Record<FlockStage, string> = {
  BROODING: "Úm",
  GROWING: "Sinh trưởng",
  FINISHING: "Vỗ béo",
};

export const FLOCK_EVENT_TYPE_LABELS: Record<FlockEventType, string> = {
  MORTALITY: "Gà chết",
  CULLING: "Loại thải",
  VACCINATION: "Tiêm vắc-xin",
  TREATMENT: "Điều trị",
  MOVEMENT: "Chuyển chuồng",
  TRANSFER_OUT: "Xuất bớt",
  ADDITION: "Nhập bổ sung",
  OTHER: "Sự kiện khác",
};

export const FLOCK_SOURCE_LABELS: Record<FlockSourceType, string> = {
  MANUAL_ENTRY: "Nhập tay",
  REAL_OBSERVATION: "Quan sát thực tế",
  SIMULATED: "Mô phỏng",
  IMPORTED: "Nhập từ tệp",
};

export const CARE_TYPE_LABELS: Record<CareType, string> = {
  FEEDING: "Cho ăn",
  WATERING: "Cấp nước",
  CLEANING: "Vệ sinh chuồng",
  DISINFECTION: "Sát trùng",
  VACCINATION: "Tiêm vắc-xin",
  INSPECTION: "Kiểm tra đàn",
  WEIGHING: "Cân mẫu",
  OTHER: "Khác",
};

export const CARE_FREQUENCY_LABELS: Record<CareFrequency, string> = {
  ONCE: "Một lần",
  DAILY: "Hằng ngày",
  WEEKLY: "Hằng tuần",
  CUSTOM: "Tuỳ chỉnh",
};

export const CARE_SCHEDULE_STATUS_LABELS: Record<CareScheduleStatus, string> = {
  PENDING: "Chờ thực hiện",
  IN_PROGRESS: "Đang thực hiện",
  COMPLETED: "Đã hoàn thành",
  SKIPPED: "Đã bỏ qua",
  OVERDUE: "Quá hạn",
};

export const CARE_RESULT_LABELS: Record<CareResult, string> = {
  SUCCESS: "Đạt yêu cầu",
  PARTIAL: "Hoàn thành một phần",
  FAILED: "Chưa đạt",
};

export const FEED_STAGE_LABELS: Record<FeedStage, string> = {
  STARTER: "Cám úm",
  GROWER: "Cám sinh trưởng",
  FINISHER: "Cám vỗ béo",
  BREEDER: "Cám giống",
};

export const VACCINE_TYPE_LABELS: Record<VaccineType, string> = {
  LIVE: "Sống nhược độc",
  INACTIVATED: "Vô hoạt",
  RECOMBINANT: "Tái tổ hợp",
};

export const VACCINATION_ROUTE_LABELS: Record<VaccinationRoute, string> = {
  DRINKING_WATER: "Pha nước uống",
  SPRAY: "Phun sương",
  INJECTION: "Tiêm",
  EYE_DROP: "Nhỏ mắt / mũi",
};

export const KNOWLEDGE_CATEGORY_LABELS: Record<KnowledgeCategory, string> = {
  HUSBANDRY: "Kỹ thuật chăn nuôi",
  DISEASE_PREVENTION: "Phòng bệnh & vắc-xin",
  BIOSECURITY: "An toàn sinh học",
  NUTRITION: "Dinh dưỡng & nước",
  VENTILATION: "Thông gió & nhiệt ẩm",
  EMERGENCY: "Xử lý khẩn cấp",
};

export const KNOWLEDGE_SOURCE_LABELS: Record<KnowledgeSourceType, string> = {
  OFFICIAL_GUIDELINE: "Hướng dẫn chính thức",
  RESEARCH_PAPER: "Tài liệu nghiên cứu",
  EXPERT_OPINION: "Chuyên gia thú y",
  INTERNAL_PROCEDURE: "Quy trình nội bộ",
};

export const MEDIA_SOURCE_LABELS: Record<MediaSourceType, string> = {
  REAL_OBSERVATION: "Camera chuồng thực tế",
  PUBLIC_DATASET: "Tập dữ liệu công khai",
  SIMULATED: "Dữ liệu mô phỏng",
  USER_UPLOAD: "Người dùng tải lên",
  AI_INFERENCE: "Kết xuất từ AI",
};

export const MEDIA_UPLOAD_STATUS_LABELS: Record<MediaUploadStatus, string> = {
  PENDING: "Chờ hoàn tất",
  READY: "Sẵn sàng",
  FAILED: "Tải lên lỗi",
};

export const ANALYSIS_TASK_LABELS: Record<AnalysisTaskType, string> = {
  DETECTION: "Nhận diện & khoanh vùng (YOLO)",
  COUNTING: "Đếm số lượng trong khung hình",
  BEHAVIOR: "Phân tích phân bố & hành vi",
  TRACKING: "Theo vết chuyển động",
};

export const ANALYSIS_STATUS_LABELS: Record<AnalysisJobStatus, string> = {
  QUEUED: "Trong hàng đợi",
  PENDING: "Chờ xử lý",
  RUNNING: "Đang phân tích",
  SUCCEEDED: "Hoàn tất",
  COMPLETED: "Hoàn tất",
  FAILED: "Thất bại",
  CANCELLED: "Đã huỷ",
};

export const AUDIT_ACTOR_LABELS: Record<AuditActorType, string> = {
  USER: "Người dùng",
  DEVICE: "Thiết bị IoT",
  SYSTEM: "Hệ thống",
  AI_SERVICE: "AI Service",
};

export const AUDIT_OUTCOME_LABELS: Record<AuditOutcome, string> = {
  SUCCESS: "Thành công",
  FAILURE: "Thất bại",
  DENIED: "Từ chối quyền",
};
