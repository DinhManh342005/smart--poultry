package vn.edu.smartpoultry.android.core

/**
 * Vietnamese UI labels synced 1-to-1 with apps/web/src/api/labels.ts.
 */
object Labels {
    fun alertSeverity(code: String?): String = when (code?.uppercase()) {
        "INFO" -> "Thông tin"
        "WARNING" -> "Cảnh báo"
        "CRITICAL" -> "Nguy hiểm"
        else -> code ?: "—"
    }

    fun alertStatus(code: String?): String = when (code?.uppercase()) {
        "OPEN" -> "Đang mở"
        "ACKNOWLEDGED" -> "Đã xác nhận"
        "IN_PROGRESS" -> "Đang xử lý"
        "RESOLVED" -> "Đã xử lý"
        "DISMISSED" -> "Đã bỏ qua"
        else -> code ?: "—"
    }

    fun alertType(code: String?): String = when (code?.uppercase()) {
        "THRESHOLD_EXCEEDED" -> "Vượt ngưỡng"
        "ANOMALY_DETECTED" -> "Bất thường"
        "FORECAST_WARNING" -> "Cảnh báo dự báo"
        "DEVICE_OFFLINE" -> "Thiết bị mất kết nối"
        "DATA_QUALITY" -> "Chất lượng dữ liệu"
        "CONTROL_FAILURE" -> "Lỗi điều khiển"
        else -> code ?: "—"
    }

    fun metric(code: String?): String = when (code?.uppercase()) {
        "TEMPERATURE" -> "Nhiệt độ"
        "HUMIDITY" -> "Độ ẩm"
        "AIR_QUALITY" -> "Chất lượng không khí"
        "CO2" -> "CO₂"
        "NH3" -> "NH₃"
        "LIGHT_INTENSITY" -> "Cường độ sáng"
        else -> code ?: "—"
    }

    fun metricUnit(metricCode: String?, rawUnit: String? = null): String = when (metricCode?.uppercase()) {
        "TEMPERATURE" -> "°C"
        "HUMIDITY" -> "%"
        "AIR_QUALITY" -> "AQI"
        "CO2", "NH3" -> "ppm"
        "LIGHT_INTENSITY" -> "lux"
        else -> rawUnit ?: ""
    }

    fun quality(code: String?): String = when (code?.uppercase()) {
        "GOOD" -> "Tốt"
        "UNCERTAIN" -> "Cần kiểm tra"
        "BAD" -> "Xấu"
        "STALE" -> "Trễ"
        else -> code ?: "—"
    }

    fun deviceStatus(code: String?): String = when (code?.uppercase()) {
        "ONLINE" -> "Trực tuyến"
        "OFFLINE" -> "Ngoại tuyến"
        "STALE" -> "Trễ dữ liệu"
        "ERROR" -> "Lỗi"
        "MAINTENANCE" -> "Bảo trì"
        else -> code ?: "—"
    }

    fun role(code: String?): String = when (code?.uppercase()) {
        "ADMIN" -> "Quản trị viên"
        "FARM_MANAGER" -> "Quản lý trại"
        "STAFF" -> "Nhân viên"
        else -> code ?: "—"
    }

    fun commandType(code: String?): String = when (code?.uppercase()) {
        "TURN_ON" -> "Bật"
        "TURN_OFF" -> "Tắt"
        "SET_SPEED" -> "Đặt tốc độ"
        "SET_TARGET" -> "Đặt ngưỡng"
        "CALIBRATE" -> "Hiệu chuẩn"
        else -> code ?: "—"
    }

    fun commandStatus(code: String?): String = when (code?.uppercase()) {
        "PENDING" -> "Chờ gửi"
        "SENT" -> "Đã gửi"
        "ACKNOWLEDGED" -> "Đã xác nhận"
        "FAILED" -> "Thất bại"
        "TIMEOUT" -> "Quá hạn"
        else -> code ?: "—"
    }

    fun controlMode(code: String?): String = when (code?.uppercase()) {
        "MANUAL" -> "Thủ công"
        "AI_ASSISTED" -> "AI hỗ trợ"
        "AUTOMATIC" -> "Tự động"
        else -> code ?: "Thủ công"
    }

    fun flockStage(code: String?): String = when (code?.uppercase()) {
        "BROODING" -> "Úm"
        "GROWING" -> "Sinh trưởng"
        "FINISHING" -> "Vỗ béo"
        else -> code ?: "—"
    }

    fun mediaUploadStatus(code: String?): String = when (code?.uppercase()) {
        "PENDING" -> "Chờ hoàn tất"
        "READY" -> "Sẵn sàng"
        "FAILED" -> "Tải lên lỗi"
        else -> "Sẵn sàng"
    }

    fun analysisStatus(code: String?): String = when (code?.uppercase()) {
        "QUEUED" -> "Trong hàng đợi"
        "PENDING" -> "Chờ xử lý"
        "RUNNING" -> "Đang phân tích"
        "SUCCEEDED", "COMPLETED" -> "Hoàn tất"
        "FAILED" -> "Thất bại"
        "CANCELLED" -> "Đã huỷ"
        else -> code ?: "—"
    }
}
