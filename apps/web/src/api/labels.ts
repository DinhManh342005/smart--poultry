import type {
  DeviceStatus,
  DeviceType,
  FarmStatus,
  HouseOrientation,
  HouseStatus,
  ReadingQuality,
  RoleCode,
  SensorMetric,
} from "./types";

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
