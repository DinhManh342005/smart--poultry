/*
 * ==============================================================================
 * SMART POULTRY - IoT WOKWI SIMULATOR (ESP32 + 2 ZONE + FAN + HEATER + LCD 20x4)
 * ==============================================================================
 *
 * 1. PHAN CUNG & SO DO CHAN (khop 100% voi diagram.json):
 *    - ZONE_A (Dau chuong):
 *        + DHT22 (Nhiet do + Do am)   -> GPIO19 (SDA)
 *        + MQ-2 / MQ-135 (Khi gas)    -> GPIO34 (AOUT, ADC 12-bit, tru nen 1800 -> AQI 0..500)
 *    - ZONE_B (Cuoi chuong):
 *        + DHT22 (Nhiet do + Do am)   -> GPIO18 (SDA)
 *        + MQ-2 / MQ-135 (Khi gas)    -> GPIO35 (AOUT, ADC 12-bit, tru nen 1800 -> AQI 0..500)
 *    - Co cau chap hanh (Actuators):
 *        + Quat thong gio (FAN)       -> GPIO26 (LED xanh duong, PWM 0..100%)
 *        + Den suoi / um (HEATER)     -> GPIO27 (LED cam, ON/OFF, ma thiet bi: HEATER_01)
 *    - Man hinh LCD 20x4 I2C (0x27):
 *        + SDA -> GPIO21 | SCL -> GPIO22 | VCC -> VIN | GND -> GND
 *        + Dong 1: ZA:24.0C 40% AQ:  9   (Thong so ZONE_A)
 *        + Dong 2: ZB:24.0C 40% AQ:  9   (Thong so ZONE_B)
 *        + Dong 3: FAN: 85%   HTR:OFF    (Trang thai Quat % & Den suoi)
 *        + Dong 4: NET:OK     SAFE:OK    (Ket noi mang & Safe-State DEC-015)
 *
 * 2. HUONG DAN CHAY NHANH TREN WOKWI (3 BUOC):
 *    - Buoc 1: Dam bao Docker Stack dang chay (Backend :8080, MySQL, AI, Web :5173).
 *    - Buoc 2: Mo duong ham HTTPS tro ve cong 8080 tren may tinh:
 *              + Cach 1 (Chinh):    cloudflared tunnel --url http://localhost:8080
 *              + Cach 2 (Du phong): ssh -R 80:localhost:8080 nokey@localhost.run
 *    - Buoc 3: Bam Start Simulation tren Wokwi, doi thay "[WIFI ] Da ket noi",
 *              sau do dan lenh nay vao o Serial Monitor va bam Enter:
 *              HOST <ten-mien-tunnel>   (vd: HOST abc-xyz.trycloudflare.com)
 *
 * 3. CAC LENH DIEU KHIEN NHANH QUA SERIAL MONITOR:
 *    - HOST <domain>         Dat HTTPS Tunnel (tu dong bat SEND ON)
 *    - HTTP <ip> <port>      Ket noi HTTP trong mang LAN (dung cho ESP32 that)
 *    - TOKEN <device-token>  Doi X-Device-Token neu sua trong infra/.env
 *    - ID <device> <house>   Doi ma thiet bi & ma chuong (vd: ID ESP32_02 HOUSE_02)
 *    - HEATER <id|OFF>       Doi ma den suoi (mac dinh: HEATER_01) hoac tat poll
 *    - MODE [A|B] <0-6>      Ep kich ban test nhanh cho ZONE_A, ZONE_B hoac ca 2:
 *                            0=NORMAL (doc thanh truot that) | 1=HIGH_TEMP (38.5C)
 *                            2=ABN_HUM (95%) | 3=LOW_AIR (o nhiem) | 4=ERR (loi doc)
 *                            5=DISCONNECT (ngat cam bien) | 6=LOW_TEMP (14.5C)
 *    - SAFESTATE             Kich hoat thu che do an toan DEC-015 (FAN=50%, HEATER=OFF)
 *    - SYNC | POLL | STATUS  Dong bo lai gio NTP / Poll lenh ngay / Xem trang thai
 *
 * 4. HOP DONG API TUONG THICH (v1.0):
 *    - POST /api/v1/iot/telemetry (Header: X-Device-Token)
 *    - GET  /api/v1/devices/{deviceId}/commands/pending (luan phien ESP32_POULTRY_01 & HEATER_01)
 *    - POST /api/v1/devices/{deviceId}/commands/{commandId}/ack
 * ==============================================================================
 */

#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <time.h>
#include <string.h>
#include <ctype.h>
#include <DHTesp.h>
#include <ArduinoJson.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

// ============================== CAU HINH MAC DINH ==============================
// Co the sua truc tiep tai day HOAC doi nong qua Serial: HOST <domain>, TOKEN <token>, SEND ON
static const char* DEFAULT_DEVICE_ID     = "ESP32_POULTRY_01";
static const char* DEFAULT_HEATER_ID     = "HEATER_01";
static const char* DEFAULT_HOUSE_ID      = "HOUSE_01";
static const char* DEFAULT_SCHEME        = "https";
static const char* DEFAULT_BACKEND_HOST  = "PLACEHOLDER_TUNNEL_HOST";
static const uint16_t DEFAULT_PORT       = 443;
static const char* DEFAULT_DEVICE_TOKEN  = "local-dev-device-token-change-in-env";

static const char* TELEMETRY_ENDPOINT    = "/api/v1/iot/telemetry";
static const char* DEVICE_TOKEN_HEADER   = "X-Device-Token";
static const char* NGROK_SKIP_HEADER     = "ngrok-skip-browser-warning";

// --- Watchdog & Safe-state (DEC-015) ---
static const uint32_t NTP_RESYNC_INTERVAL_MS      = 60000;  // Dong bo lai NTP moi 60s chong troi gio Wokwi (STALE)
static const uint32_t BACKEND_WATCHDOG_TIMEOUT_MS = 90000;  // Mat ket noi Backend qua 90s -> dua quat ve safe-state
static const uint8_t  SENSOR_FAULT_SAFE_THRESHOLD = 3;      // 3 chu ky doc cam bien loi lien tiep -> safe-state
static const uint8_t  SAFE_STATE_FAN_SPEED_PCT    = 50;     // Muc thong gio an toan khi mat dieu khien/cam bien loi

// --- Chan GPIO (khop diagram.json) ---
static const uint8_t PIN_DHT_A   = 19;  // ZONE_A: DHT22 SDA
static const uint8_t PIN_GAS_A   = 34;  // ZONE_A: MQ-2 AO (ADC1_CH6)
static const uint8_t PIN_DHT_B   = 18;  // ZONE_B: DHT22 SDA
static const uint8_t PIN_GAS_B   = 35;  // ZONE_B: MQ-2 AO (ADC1_CH7)
static const uint8_t PIN_FAN_LED    = 26;  // Actuator mo phong Quat thong gio (PWM LED xanh)
static const uint8_t PIN_HEATER_LED = 27;  // Actuator mo phong Den suoi / um (LED cam, DEC-015 Safe-State OFF)
static const uint8_t PIN_LCD_SDA    = 21;  // LCD 20x4 I2C SDA
static const uint8_t PIN_LCD_SCL    = 22;  // LCD 20x4 I2C SCL
static const uint8_t LCD_I2C_ADDR   = 0x27;

// --- Wi-Fi Wokwi ---
static const char*    WIFI_SSID               = "Wokwi-GUEST";
static const char*    WIFI_PASSWORD           = "";
static const int      WIFI_CHANNEL            = 6;
static const uint32_t WIFI_CONNECT_TIMEOUT_MS = 15000;
static const uint32_t WIFI_RETRY_INTERVAL_MS  = 30000;

// --- Chu ky & Backoff (khong dung delay() chan loop) ---
// Moi zone gui moi 15s (2 zone xen ke cach nhau 7.5s) de tranh don dap TLS tren Wokwi
static const bool     PRINT_ONLY_DEFAULT         = false;
static const uint32_t HTTP_CONNECT_TIMEOUT_MS    = 20000;
static const uint32_t HTTP_TIMEOUT_MS            = 25000;
static const uint32_t ZONE_STEP_INTERVAL_MS      = 7500;
static const uint32_t COMMAND_POLL_INTERVAL_MS   = 5000;
static const uint32_t MIN_HTTP_GAP_MS            = 1500;
static const uint32_t BACKOFF_BASE_MS            = 5000;
static const uint32_t BACKOFF_MAX_MS             = 60000;

// --- Gioi han ky thuat cam bien ---
static const float TEMP_MIN_VALID = -40.0f, TEMP_MAX_VALID = 80.0f;
static const float HUM_MIN_VALID  = 0.0f,   HUM_MAX_VALID  = 100.0f;
static const int   ADC_MAX        = 4095;
static const int   GAS_SAMPLES    = 8;

// --- Gia tri kich ban mo phong ---
static const float SIM_HIGH_TEMP_C  = 38.5f;
static const float SIM_LOW_TEMP_C   = 14.5f;
static const float SIM_ABN_HUMIDITY = 95.0f;
static const int   SIM_LOW_AIR_RAW  = 3200;

// --- Thoi gian NTP UTC ---
static const time_t MIN_VALID_EPOCH = 1735689600;  // 2025-01-01T00:00:00Z

// ============================== KIEU DU LIEU ==============================
enum Scenario : uint8_t {
  SC_NORMAL = 0, SC_HIGH_TEMPERATURE, SC_ABNORMAL_HUMIDITY,
  SC_LOW_AIR_QUALITY, SC_SENSOR_ERROR, SC_SENSOR_DISCONNECTED, SC_LOW_TEMPERATURE, SC_COUNT
};

enum SensorStatus : uint8_t { ST_OK = 0, ST_READ_ERROR, ST_OUT_OF_RANGE, ST_DISCONNECTED };

struct Reading {
  bool         tempValid;
  bool         humValid;
  bool         airValid;
  float        temperature;
  float        humidity;
  int          airQualityRaw;
  int          airQualityIndex;
  SensorStatus thStatus;
  SensorStatus aqStatus;
  bool         simulatedOverride;
};

struct Zone {
  const char* id;
  uint8_t     dhtPin;
  uint8_t     gasPin;
  DHTesp      dht;
  Scenario    scenario;
  uint8_t     failStreak;
  uint32_t    nextSendAllowed;
  uint32_t    httpOk;
  uint32_t    httpFail;
  uint32_t    seq;
};

struct ActuatorState {
  bool    fanOn;
  uint8_t speedPercent;
  bool    heaterOn;
  float   heaterTargetC;
};

struct RuntimeConfig {
  char     deviceId[64];
  char     heaterDeviceId[64];
  char     houseId[64];
  char     scheme[8];
  char     host[128];
  uint16_t port;
  char     deviceToken[128];
  bool     printOnly;
};

// ============================== TRANG THAI RUNTIME ==============================
static Zone zones[2] = {
  { "ZONE_A", PIN_DHT_A, PIN_GAS_A, DHTesp(), SC_NORMAL, 0, 0, 0, 0, 0 },
  { "ZONE_B", PIN_DHT_B, PIN_GAS_B, DHTesp(), SC_NORMAL, 0, 0, 0, 0, 0 },
};
static const size_t ZONE_COUNT = 2;

static RuntimeConfig cfg;
static ActuatorState actuator = { false, 0, false, 0.0f };
static Reading       lastReadings[2] = {};
static LiquidCrystal_I2C lcd(LCD_I2C_ADDR, 20, 4);
static bool          lcdReady = false;

static bool     ntpStarted             = false;
static uint32_t lastNtpSyncMs          = 0;
static uint32_t lastZoneStepMs         = 0;
static size_t   nextZoneIndex          = 0;
static uint32_t lastCommandPollMs      = 0;
static bool     pollHeaterNext         = false;
static bool     warnedMissingHeater    = false;
static uint32_t lastHttpFinishMs       = 0;
static uint32_t lastBackendContactMs   = 0;
static uint32_t lastWifiTryMs          = 0;
static uint8_t  consecutiveSensorFault = 0;
static bool     safeStateActive        = false;
static char     safeStateReason[48]    = "NONE";
static bool     warnedNoBackend        = false;
static uint32_t bootNonce              = 0;

// Tai su dung ket noi TCP/TLS Keep-Alive giua cac lan gui de tranh bat tay TLS 15s moi lan
static WiFiClient       sharedPlainClient;
static WiFiClientSecure sharedSecureClient;
static HTTPClient       sharedHttp;
static bool             tlsConfigured = false;

// Bo nho vong chong thuc thi trung idempotencyKey
static const size_t DEDUP_RING_SIZE = 8;
static char   executedKeys[DEDUP_RING_SIZE][104];
static size_t executedKeyCursor = 0;

static char   serialLine[192];
static size_t serialLen = 0;

// ============================== TIEN ICH ==============================
static const char* scenarioName(Scenario s) {
  switch (s) {
    case SC_NORMAL:              return "NORMAL";
    case SC_HIGH_TEMPERATURE:    return "HIGH_TEMPERATURE";
    case SC_ABNORMAL_HUMIDITY:   return "ABNORMAL_HUMIDITY";
    case SC_LOW_AIR_QUALITY:     return "LOW_AIR_QUALITY";
    case SC_SENSOR_ERROR:        return "SENSOR_ERROR";
    case SC_SENSOR_DISCONNECTED: return "SENSOR_DISCONNECTED";
    case SC_LOW_TEMPERATURE:     return "LOW_TEMPERATURE";
    default:                     return "UNKNOWN";
  }
}

static const char* statusName(SensorStatus s) {
  switch (s) {
    case ST_OK:           return "OK";
    case ST_READ_ERROR:   return "READ_ERROR";
    case ST_OUT_OF_RANGE: return "OUT_OF_RANGE";
    case ST_DISCONNECTED: return "DISCONNECTED";
    default:              return "UNKNOWN";
  }
}

static bool backendConfigured() {
  return cfg.port != 0 && cfg.host[0] != '\0' && strncmp(cfg.host, "PLACEHOLDER", 11) != 0;
}

static bool timeIsSynced() { return time(nullptr) >= MIN_VALID_EPOCH; }

static bool formatTimestamp(char* buf, size_t len) {
  time_t now = time(nullptr);
  if (now < MIN_VALID_EPOCH) return false;
  struct tm t;
  gmtime_r(&now, &t);
  strftime(buf, len, "%Y-%m-%dT%H:%M:%SZ", &t);
  return true;
}

static float round1(float v) { return roundf(v * 10.0f) / 10.0f; }

// MQ-2/MQ-135 cap nguon 5V (VIN) tren Wokwi co dien ap nen khong khi sach ~1.5V (raw ~1800)
static const int ADC_CLEAN_BASELINE = 1800;

static int scaleRawAdcToAqiIndex(int rawAdc) {
  if (rawAdc <= ADC_CLEAN_BASELINE) return 0;
  if (rawAdc >= ADC_MAX) return 500;
  int span = ADC_MAX - ADC_CLEAN_BASELINE;
  return ((rawAdc - ADC_CLEAN_BASELINE) * 500 + (span / 2)) / span;
}

static Zone* findZone(char c) {
  if (c == 'A' || c == 'a') return &zones[0];
  if (c == 'B' || c == 'b') return &zones[1];
  return nullptr;
}

static bool isIdempotencyKeyExecuted(const char* key) {
  if (key == nullptr || key[0] == '\0') return false;
  for (size_t i = 0; i < DEDUP_RING_SIZE; i++) {
    if (strcmp(executedKeys[i], key) == 0) return true;
  }
  return false;
}

static void recordExecutedIdempotencyKey(const char* key) {
  if (key == nullptr || key[0] == '\0') return;
  strncpy(executedKeys[executedKeyCursor], key, sizeof(executedKeys[0]) - 1);
  executedKeys[executedKeyCursor][sizeof(executedKeys[0]) - 1] = '\0';
  executedKeyCursor = (executedKeyCursor + 1) % DEDUP_RING_SIZE;
}

static bool buildBackendUrl(const char* path, char* outUrl, size_t outLen) {
  bool defaultPort = (strcmp(cfg.scheme, "https") == 0 && cfg.port == 443) ||
                     (strcmp(cfg.scheme, "http") == 0 && cfg.port == 80);
  int n;
  if (defaultPort) {
    n = snprintf(outUrl, outLen, "%s://%s%s", cfg.scheme, cfg.host, path);
  } else {
    n = snprintf(outUrl, outLen, "%s://%s:%u%s", cfg.scheme, cfg.host, (unsigned)cfg.port, path);
  }
  return n > 0 && (size_t)n < outLen;
}

// ============================== WI-FI / NTP ==============================
static void startWifi() {
  Serial.printf("[WIFI ] Ket noi SSID=%s (toi da %lu ms)\n", WIFI_SSID, (unsigned long)WIFI_CONNECT_TIMEOUT_MS);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD, WIFI_CHANNEL);
  uint32_t t0 = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - t0 < WIFI_CONNECT_TIMEOUT_MS) {
    delay(200);
  }
  lastWifiTryMs = millis();
  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("[WIFI ] Da ket noi, IP=%s\n", WiFi.localIP().toString().c_str());
  } else {
    Serial.println("[WIFI ] Chua ket noi duoc Wi-Fi; se thu lai dinh ky.");
  }
}

static void triggerNtpSync(bool logMessage) {
  configTime(0, 0, "pool.ntp.org", "time.nist.gov");
  ntpStarted = true;
  lastNtpSyncMs = millis();
  if (logMessage) {
    Serial.println("[TIME ] Da yeu cau dong bo NTP (UTC)...");
  }
}

static void maintainWifi() {
  uint32_t nowMs = millis();
  if (WiFi.status() == WL_CONNECTED) {
    if (!ntpStarted) {
      triggerNtpSync(true);
    } else if (nowMs - lastNtpSyncMs >= NTP_RESYNC_INTERVAL_MS) {
      // Wokwi mo phong dong ho cham hon thoi gian thuc -> resync NTP dinh ky de tranh bi danh dau STALE
      triggerNtpSync(false);
      Serial.println("[TIME ] Dong bo lai NTP (UTC) chong troi gio mo phong.");
    }
    return;
  }
  if (nowMs - lastWifiTryMs >= WIFI_RETRY_INTERVAL_MS) {
    Serial.println("[WIFI ] Mat ket noi, thu ket noi lai...");
    startWifi();
  }
}

// ============================== DOC CAM BIEN ==============================
static void readDht(Zone& z, Reading& r) {
  TempAndHumidity v = z.dht.getTempAndHumidity();
  DHTesp::DHT_ERROR_t err = z.dht.getStatus();

  if (err != DHTesp::ERROR_NONE) {
    r.thStatus = (err == DHTesp::ERROR_TIMEOUT) ? ST_DISCONNECTED : ST_READ_ERROR;
    return;
  }
  if (isnan(v.temperature) || isnan(v.humidity)) {
    r.thStatus = ST_READ_ERROR;
    return;
  }
  if (v.temperature < TEMP_MIN_VALID || v.temperature > TEMP_MAX_VALID ||
      v.humidity < HUM_MIN_VALID || v.humidity > HUM_MAX_VALID) {
    r.thStatus = ST_OUT_OF_RANGE;
    return;
  }
  r.temperature = round1(v.temperature);
  r.humidity    = round1(v.humidity);
  r.tempValid = r.humValid = true;
  r.thStatus  = ST_OK;
}

static void readGas(Zone& z, Reading& r) {
  long sum = 0;
  for (int i = 0; i < GAS_SAMPLES; i++) sum += analogRead(z.gasPin);
  int raw = (int)(sum / GAS_SAMPLES);
  if (raw < 0 || raw > ADC_MAX) {
    r.aqStatus = ST_OUT_OF_RANGE;
    return;
  }
  r.airQualityRaw   = raw;
  r.airQualityIndex = scaleRawAdcToAqiIndex(raw);
  r.airValid        = true;
  r.aqStatus        = ST_OK;
}

static Reading readZoneReal(Zone& z) {
  Reading r = {};
  r.thStatus = ST_READ_ERROR;
  r.aqStatus = ST_READ_ERROR;
  readDht(z, r);
  readGas(z, r);
  return r;
}

static void applyScenario(const Zone& z, Reading& r) {
  switch (z.scenario) {
    case SC_NORMAL:
      return;
    case SC_HIGH_TEMPERATURE:
      r.temperature = SIM_HIGH_TEMP_C; r.tempValid = true;
      if (!r.humValid) { r.humidity = 60.0f; r.humValid = true; }
      r.thStatus = ST_OK;
      break;
    case SC_ABNORMAL_HUMIDITY:
      r.humidity = SIM_ABN_HUMIDITY; r.humValid = true;
      if (!r.tempValid) { r.temperature = 28.0f; r.tempValid = true; }
      r.thStatus = ST_OK;
      break;
    case SC_LOW_AIR_QUALITY:
      r.airQualityRaw   = SIM_LOW_AIR_RAW;
      r.airQualityIndex = scaleRawAdcToAqiIndex(SIM_LOW_AIR_RAW);
      r.airValid = true;
      r.aqStatus = ST_OK;
      break;
    case SC_SENSOR_ERROR:
      r.tempValid = r.humValid = false;
      r.thStatus = ST_READ_ERROR;
      break;
    case SC_SENSOR_DISCONNECTED:
      r.tempValid = r.humValid = r.airValid = false;
      r.thStatus = ST_DISCONNECTED;
      r.aqStatus = ST_DISCONNECTED;
      break;
    case SC_LOW_TEMPERATURE:
      r.temperature = SIM_LOW_TEMP_C; r.tempValid = true;
      if (!r.humValid) { r.humidity = 55.0f; r.humValid = true; }
      r.thStatus = ST_OK;
      break;
    default:
      return;
  }
  r.simulatedOverride = true;
}

// ============================== TAO JSON TELEMETRY v1.0 ==============================
static size_t buildTelemetryContractJson(Zone& z, const Reading& r, const char* measuredAtUtc,
                                         char* buf, size_t len) {
  if (!r.tempValid && !r.humValid && !r.airValid) {
    return 0;  // Khong gui so gia khi toan bo cam bien khu vuc bi loi/ngat ket noi
  }

  char msgId[96];
  snprintf(msgId, sizeof(msgId), "%s-%s-%08lx-%lu", cfg.deviceId, z.id,
           (unsigned long)bootNonce, (unsigned long)(++z.seq));

  JsonDocument doc;
  doc["deviceId"]   = cfg.deviceId;
  doc["houseId"]    = cfg.houseId;
  doc["zoneId"]     = z.id;
  doc["messageId"]  = msgId;
  doc["measuredAt"] = measuredAtUtc;
  doc["sourceType"] = "SIMULATED";  // Luon gan nhan SIMULATED tren Wokwi

  JsonArray readings = doc["readings"].to<JsonArray>();
  if (r.tempValid) {
    JsonObject item = readings.add<JsonObject>();
    item["metric"]  = "TEMPERATURE";
    item["value"]   = r.temperature;
    item["unit"]    = "CEL";
    item["quality"] = "GOOD";
  }
  if (r.humValid) {
    JsonObject item = readings.add<JsonObject>();
    item["metric"]  = "HUMIDITY";
    item["value"]   = r.humidity;
    item["unit"]    = "PERCENT";
    item["quality"] = "GOOD";
  }
  if (r.airValid) {
    JsonObject item = readings.add<JsonObject>();
    item["metric"]  = "AIR_QUALITY";
    item["value"]   = r.airQualityIndex;
    item["unit"]    = "INDEX";
    item["quality"] = r.simulatedOverride ? "UNCERTAIN" : "GOOD";
  }

  if (doc.overflowed()) return 0;
  size_t n = serializeJson(doc, buf, len);
  return (n > 0 && n < len) ? n : 0;
}

// ============================== HTTP HELPER (KEEP-ALIVE TLS REUSE) ==============================
static void resetSharedHttpConnection() {
  sharedHttp.end();
  sharedSecureClient.stop();
  sharedPlainClient.stop();
}

static int executeSingleHttpAttempt(const char* method, const char* url, const char* requestBody,
                                    char* responseBuf, size_t responseBufLen) {
  bool isHttps = (strcmp(cfg.scheme, "https") == 0);
  if (isHttps && !tlsConfigured) {
    sharedSecureClient.setInsecure();  // Demo Cloudflare Tunnel TLS
    sharedSecureClient.setTimeout(HTTP_TIMEOUT_MS / 1000);
    tlsConfigured = true;
  }

  sharedHttp.setReuse(true);  // Giu ket noi Keep-Alive qua Cloudflare Tunnel
  sharedHttp.setConnectTimeout(HTTP_CONNECT_TIMEOUT_MS);
  sharedHttp.setTimeout(HTTP_TIMEOUT_MS);

  bool begun = isHttps ? sharedHttp.begin(sharedSecureClient, url)
                       : sharedHttp.begin(sharedPlainClient, url);
  if (!begun) {
    resetSharedHttpConnection();
    return -1000;
  }

  if (cfg.deviceToken[0] != '\0') {
    sharedHttp.addHeader(DEVICE_TOKEN_HEADER, cfg.deviceToken);
  }
  // Bo qua trang canh bao trinh duyet khi chay qua ngrok free tunnel
  sharedHttp.addHeader(NGROK_SKIP_HEADER, "true");
  int statusCode = -1;
  if (strcmp(method, "POST") == 0) {
    sharedHttp.addHeader("Content-Type", "application/json");
    statusCode = sharedHttp.POST((uint8_t*)requestBody, strlen(requestBody));
  } else {
    statusCode = sharedHttp.GET();
  }

  if (statusCode > 0 && responseBuf != nullptr && responseBufLen > 0) {
    String payload = sharedHttp.getString();
    size_t copyLen = payload.length();
    if (copyLen >= responseBufLen) copyLen = responseBufLen - 1;
    memcpy(responseBuf, payload.c_str(), copyLen);
    responseBuf[copyLen] = '\0';
  } else if (statusCode > 0) {
    sharedHttp.getString();  // Xa het body de giu stream Keep-Alive sach
  }

  if (statusCode < 0) {
    resetSharedHttpConnection();
  } else {
    sharedHttp.end();  // Voi setReuse(true), end() giu socket mo cho request ke tiep
  }
  return statusCode;
}

static int performHttpRequest(const char* method, const char* url, const char* requestBody,
                              char* responseBuf, size_t responseBufLen) {
  int code = executeSingleHttpAttempt(method, url, requestBody, responseBuf, responseBufLen);
  if (code < 0 && WiFi.status() == WL_CONNECTED) {
    // Neu socket Keep-Alive cu vua bi server dong, mo ket noi moi va thu lai ngay 1 lan
    code = executeSingleHttpAttempt(method, url, requestBody, responseBuf, responseBufLen);
  }
  lastHttpFinishMs = millis();
  return code;
}

// ============================== GUI TELEMETRY ==============================
static void registerSendFailure(Zone& z) {
  if (z.failStreak < 250) z.failStreak++;
  uint8_t shift = (z.failStreak > 4) ? 4 : (uint8_t)(z.failStreak - 1);
  uint32_t waitMs = BACKOFF_BASE_MS << shift;
  if (waitMs > BACKOFF_MAX_MS) waitMs = BACKOFF_MAX_MS;
  z.nextSendAllowed = millis() + waitMs;
  z.httpFail++;
  Serial.printf("[SEND ][%s] Loi gui; thu lai sau %lu ms (failStreak=%u)\n",
                z.id, (unsigned long)waitMs, (unsigned)z.failStreak);
}

static void sendZoneTelemetry(Zone& z, const char* json) {
  if (cfg.printOnly) {
    Serial.printf("[SEND ][%s] PRINT_ONLY: khong gui HTTP\n", z.id);
    return;
  }
  if (!backendConfigured()) {
    if (!warnedNoBackend) {
      Serial.println("[SEND ] Chua cau hinh BACKEND_HOST (go: HOST <xxxx.trycloudflare.com>).");
      warnedNoBackend = true;
    }
    return;
  }
  if (WiFi.status() != WL_CONNECTED) {
    Serial.printf("[SEND ][%s] Bo qua: chua co Wi-Fi\n", z.id);
    return;
  }
  if ((int32_t)(millis() - z.nextSendAllowed) < 0) {
    Serial.printf("[SEND ][%s] Dang backoff (con %lu ms)\n", z.id,
                  (unsigned long)(z.nextSendAllowed - millis()));
    return;
  }

  char url[256];
  if (!buildBackendUrl(TELEMETRY_ENDPOINT, url, sizeof(url))) {
    registerSendFailure(z);
    return;
  }

  char resp[384] = {0};
  int code = performHttpRequest("POST", url, json, resp, sizeof(resp));
  if (code >= 200 && code < 300) {
    z.failStreak = 0;
    z.nextSendAllowed = 0;
    z.httpOk++;
    lastBackendContactMs = millis();
    Serial.printf("[SEND ][%s] OK HTTP %d: %s\n", z.id, code, resp);
  } else {
    Serial.printf("[SEND ][%s] HTTP FAIL code=%d resp=%s\n", z.id, code, resp);
    if (code >= 400 && code < 500 && code != 429) {
      // Loi payload/auth 4xx: khong retry mu quang, chi ghi nhan
      z.httpFail++;
    } else {
      registerSendFailure(z);
    }
  }
}

static void formatLcdZoneLine(const char* prefix, const Reading& r, char* out, size_t outLen) {
  char tbuf[8] = "--.-";
  char hbuf[6] = "--";
  char abuf[6] = "---";
  if (r.tempValid) snprintf(tbuf, sizeof(tbuf), "%4.1f", r.temperature);
  if (r.humValid)  snprintf(hbuf, sizeof(hbuf), "%2.0f", r.humidity);
  if (r.airValid)  snprintf(abuf, sizeof(abuf), "%3d", r.airQualityIndex);
  snprintf(out, outLen, "%s:%sC %s%% AQ:%s", prefix, tbuf, hbuf, abuf);
}

static void printLcdLine(uint8_t row, const char* text) {
  if (!lcdReady) return;
  char padded[21];
  snprintf(padded, sizeof(padded), "%-20.20s", text);
  lcd.setCursor(0, row);
  lcd.print(padded);
}

static void updateLcdDisplay() {
  if (!lcdReady) return;
  char line0[24], line1[24], line2[24], line3[24];
  formatLcdZoneLine("ZA", lastReadings[0], line0, sizeof(line0));
  formatLcdZoneLine("ZB", lastReadings[1], line1, sizeof(line1));

  if (actuator.fanOn) {
    snprintf(line2, sizeof(line2), "FAN:%3u%%   HTR:%s",
             (unsigned)actuator.speedPercent, actuator.heaterOn ? "ON " : "OFF");
  } else {
    snprintf(line2, sizeof(line2), "FAN:OFF    HTR:%s",
             actuator.heaterOn ? "ON " : "OFF");
  }

  const char* netStr = (WiFi.status() != WL_CONNECTED) ? "NO-WIFI"
                     : (!backendConfigured() ? "NO-HOST" : "OK");
  const char* safeStr = safeStateActive ? "ACTIVE!" : "OK";
  snprintf(line3, sizeof(line3), "NET:%-7s SAFE:%s", netStr, safeStr);

  printLcdLine(0, line0);
  printLcdLine(1, line1);
  printLcdLine(2, line2);
  printLcdLine(3, line3);
}

static void processZone(Zone& z) {
  Reading r = readZoneReal(z);
  applyScenario(z, r);
  size_t zIdx = (strcmp(z.id, "ZONE_A") == 0) ? 0 : 1;
  lastReadings[zIdx] = r;
  updateLcdDisplay();

  char tbuf[12] = "null", hbuf[12] = "null", abuf[16] = "null";
  if (r.tempValid) snprintf(tbuf, sizeof(tbuf), "%.1f", r.temperature);
  if (r.humValid)  snprintf(hbuf, sizeof(hbuf), "%.1f", r.humidity);
  if (r.airValid)  snprintf(abuf, sizeof(abuf), "%d(idx=%d)", r.airQualityRaw, r.airQualityIndex);

  Serial.printf("[READ ][%s] T=%s C | H=%s %% | AQ=%s | TH=%s AQ=%s | scenario=%s\n",
                z.id, tbuf, hbuf, abuf, statusName(r.thStatus), statusName(r.aqStatus),
                scenarioName(z.scenario));

  if (!r.tempValid && !r.humValid && !r.airValid) {
    if (consecutiveSensorFault < 250) consecutiveSensorFault++;
    Serial.printf("[WARN ][%s] Toan bo cam bien loi/mat ket noi -> khong gui so gia (faultStreak=%u).\n",
                  z.id, (unsigned)consecutiveSensorFault);
    return;
  }
  consecutiveSensorFault = 0;

  char ts[24];
  if (!formatTimestamp(ts, sizeof(ts))) {
    Serial.printf("[TIME ][%s] Chua dong bo NTP UTC -> cho chu ky sau.\n", z.id);
    return;
  }

  char json[640];
  size_t n = buildTelemetryContractJson(z, r, ts, json, sizeof(json));
  if (n == 0) {
    Serial.printf("[JSON ][%s] Loi dong goi JSON.\n", z.id);
    return;
  }
  Serial.printf("[JSON ][%s] %s\n", z.id, json);
  sendZoneTelemetry(z, json);
}

// ============================== ACTUATOR & COMMAND POLLING / ACK ==============================
static void applyFanHardwareState(bool on, uint8_t speedPercent) {
  actuator.fanOn = on && (speedPercent > 0);
  actuator.speedPercent = actuator.fanOn ? speedPercent : 0;
  // Luon dung analogWrite (0..255) tren ESP32 de tranh LEDC PWM ghi de digitalWrite(LOW)
  int duty = !actuator.fanOn ? 0
           : (actuator.speedPercent >= 100 ? 255 : (((int)actuator.speedPercent * 255) / 100));
  analogWrite(PIN_FAN_LED, duty);
  Serial.printf("[ACT  ] FAN -> %s (speed=%u%%)\n",
                actuator.fanOn ? "ON" : "OFF", (unsigned)actuator.speedPercent);
  updateLcdDisplay();
}

static void applyHeaterHardwareState(bool on, float targetC) {
  actuator.heaterOn = on;
  actuator.heaterTargetC = on ? targetC : 0.0f;
  digitalWrite(PIN_HEATER_LED, actuator.heaterOn ? HIGH : LOW);
  if (actuator.heaterOn && actuator.heaterTargetC > 0.0f) {
    Serial.printf("[ACT  ] HEATER -> ON (target=%.1f C)\n", actuator.heaterTargetC);
  } else {
    Serial.printf("[ACT  ] HEATER -> %s\n", actuator.heaterOn ? "ON" : "OFF");
  }
  updateLcdDisplay();
}

// ============================== SAFE-STATE WATCHDOG (DEC-015) ==============================
static void enterSafeState(const char* reason) {
  if (!safeStateActive || strcmp(safeStateReason, reason) != 0) {
    safeStateActive = true;
    strncpy(safeStateReason, reason, sizeof(safeStateReason) - 1);
    safeStateReason[sizeof(safeStateReason) - 1] = '\0';
    Serial.printf("[SAFE ] KICH HOAT SAFE-STATE (reason=%s) -> FAN=%u%%, HEATER=OFF\n",
                  safeStateReason, (unsigned)SAFE_STATE_FAN_SPEED_PCT);
    applyFanHardwareState(true, SAFE_STATE_FAN_SPEED_PCT);
    applyHeaterHardwareState(false, 0.0f);
  }
}

static void exitSafeStateIfRecovered() {
  if (!safeStateActive) return;
  safeStateActive = false;
  strncpy(safeStateReason, "NONE", sizeof(safeStateReason) - 1);
  safeStateReason[sizeof(safeStateReason) - 1] = '\0';
  Serial.println("[SAFE ] Thoat SAFE-STATE -> khoi phuc dieu khien binh thuong.");
  updateLcdDisplay();
}

static void evaluateSafeState(uint32_t nowMs) {
  if (consecutiveSensorFault >= SENSOR_FAULT_SAFE_THRESHOLD) {
    enterSafeState("CONSECUTIVE_SENSOR_FAULT");
    return;
  }
  if (!cfg.printOnly && backendConfigured()) {
    bool wifiDown = (WiFi.status() != WL_CONNECTED);
    bool backendTimedOut = (lastBackendContactMs > 0) &&
                           (nowMs - lastBackendContactMs >= BACKEND_WATCHDOG_TIMEOUT_MS);
    if (wifiDown) {
      enterSafeState("WIFI_DISCONNECTED");
      return;
    }
    if (backendTimedOut) {
      enterSafeState("BACKEND_WATCHDOG_TIMEOUT");
      return;
    }
  }
  exitSafeStateIfRecovered();
}

static bool executeDeviceCommand(const char* commandType, JsonObjectConst desiredState,
                                 char* failureReason, size_t reasonLen) {
  failureReason[0] = '\0';
  if (strcmp(commandType, "TURN_ON") == 0) {
    applyFanHardwareState(true, 100);
    return true;
  }
  if (strcmp(commandType, "TURN_OFF") == 0) {
    applyFanHardwareState(false, 0);
    return true;
  }
  if (strcmp(commandType, "SET_SPEED") == 0) {
    if (desiredState.isNull() || !desiredState["speed"].is<int>()) {
      snprintf(failureReason, reasonLen, "Missing integer speed in desiredState");
      return false;
    }
    int speed = desiredState["speed"].as<int>();
    if (speed < 0 || speed > 100) {
      snprintf(failureReason, reasonLen, "Speed out of hard bounds (0..100)");
      return false;
    }
    applyFanHardwareState(speed > 0, (uint8_t)speed);
    return true;
  }
  if (strcmp(commandType, "CALIBRATE") == 0) {
    for (size_t i = 0; i < ZONE_COUNT; i++) zones[i].scenario = SC_NORMAL;
    return true;
  }
  snprintf(failureReason, reasonLen, "Unsupported commandType: %s", commandType);
  return false;
}

static bool executeHeaterCommand(const char* commandType, JsonObjectConst desiredState,
                                 char* failureReason, size_t reasonLen) {
  failureReason[0] = '\0';
  float targetC = 0.0f;
  if (!desiredState.isNull()) {
    if (desiredState["targetC"].is<float>() || desiredState["targetC"].is<int>()) {
      targetC = desiredState["targetC"].as<float>();
    } else if (desiredState["targetTemperatureC"].is<float>() || desiredState["targetTemperatureC"].is<int>()) {
      targetC = desiredState["targetTemperatureC"].as<float>();
    }
  }
  if (strcmp(commandType, "TURN_ON") == 0) {
    applyHeaterHardwareState(true, targetC > 0.0f ? targetC : 28.0f);
    return true;
  }
  if (strcmp(commandType, "TURN_OFF") == 0) {
    applyHeaterHardwareState(false, 0.0f);
    return true;
  }
  if (strcmp(commandType, "SET_TARGET") == 0) {
    if (targetC < 10.0f || targetC > 45.0f) {
      snprintf(failureReason, reasonLen, "targetC out of safe bounds (10..45 C)");
      return false;
    }
    const char* power = desiredState["power"] | "ON";
    bool turnOn = strcasecmp(power, "OFF") != 0;
    applyHeaterHardwareState(turnOn, targetC);
    return true;
  }
  snprintf(failureReason, reasonLen, "Unsupported heater commandType: %s", commandType);
  return false;
}

static void sendCommandAckForDevice(const char* targetDeviceId, bool isHeater,
                                    const char* commandId, bool ok, const char* failureReason) {
  char path[160];
  snprintf(path, sizeof(path), "/api/v1/devices/%s/commands/%s/ack", targetDeviceId, commandId);
  char url[256];
  if (!buildBackendUrl(path, url, sizeof(url))) return;

  JsonDocument ackDoc;
  ackDoc["status"] = ok ? "ACKNOWLEDGED" : "FAILED";
  JsonObject actual = ackDoc["actualState"].to<JsonObject>();
  if (isHeater) {
    actual["heaterOn"] = actuator.heaterOn;
    actual["power"] = actuator.heaterOn ? "ON" : "OFF";
    if (actuator.heaterTargetC > 0.0f) {
      actual["targetC"] = actuator.heaterTargetC;
    }
  } else {
    actual["fanOn"] = actuator.fanOn;
    actual["speed"] = actuator.speedPercent;
  }
  actual["safeState"] = safeStateActive;
  if (!ok && failureReason != nullptr && failureReason[0] != '\0') {
    ackDoc["failureReason"] = failureReason;
  }
  char ts[24];
  if (formatTimestamp(ts, sizeof(ts))) {
    ackDoc["executedAt"] = ts;
  }

  char body[320];
  serializeJson(ackDoc, body, sizeof(body));
  char resp[256] = {0};
  int code = performHttpRequest("POST", url, body, resp, sizeof(resp));
  Serial.printf("[ACK  ][%s] cmd=%s status=%s -> HTTP %d %s\n",
                targetDeviceId, commandId, ok ? "ACKNOWLEDGED" : "FAILED", code, resp);
}

static void pollPendingCommandsForDevice(const char* targetDeviceId, bool isHeater) {
  if (cfg.printOnly || !backendConfigured() || WiFi.status() != WL_CONNECTED) {
    return;
  }
  if (targetDeviceId == nullptr || targetDeviceId[0] == '\0') {
    return;
  }
  char path[128];
  snprintf(path, sizeof(path), "/api/v1/devices/%s/commands/pending", targetDeviceId);
  char url[256];
  if (!buildBackendUrl(path, url, sizeof(url))) return;

  char resp[1536] = {0};
  int code = performHttpRequest("GET", url, nullptr, resp, sizeof(resp));
  if (code == 404 && isHeater) {
    if (!warnedMissingHeater) {
      Serial.printf("[POLL ][%s] Chua dang ky den suoi tren Backend (HTTP 404). Dang ky %s (ACTUATOR_HEATER) de dieu khien.\n",
                    targetDeviceId, targetDeviceId);
      warnedMissingHeater = true;
    }
    return;
  }
  if (code < 200 || code >= 300) {
    Serial.printf("[POLL ][%s] HTTP FAIL code=%d\n", targetDeviceId, code);
    return;
  }
  if (isHeater) {
    warnedMissingHeater = false;
  }
  lastBackendContactMs = millis();
  if (resp[0] == '\0') {
    return;
  }

  JsonDocument doc;
  DeserializationError err = deserializeJson(doc, resp);
  if (err) {
    Serial.printf("[POLL ][%s] Loi parse JSON pending commands: %s\n", targetDeviceId, err.c_str());
    return;
  }
  JsonArrayConst data = doc["data"].as<JsonArrayConst>();
  if (data.isNull() || data.size() == 0) {
    return;
  }

  for (JsonObjectConst cmd : data) {
    const char* commandId      = cmd["commandId"] | "";
    const char* commandType    = cmd["commandType"] | "";
    const char* idempotencyKey = cmd["idempotencyKey"] | "";
    if (commandId[0] == '\0' || commandType[0] == '\0') continue;

    if (isIdempotencyKeyExecuted(idempotencyKey)) {
      Serial.printf("[POLL ][%s] Bo qua lenh trung idempotencyKey=%s, gui lai ACK\n",
                    targetDeviceId, idempotencyKey);
      sendCommandAckForDevice(targetDeviceId, isHeater, commandId, true, nullptr);
      continue;
    }

    Serial.printf("[POLL ][%s] Nhan lenh cmdId=%s type=%s key=%s\n",
                  targetDeviceId, commandId, commandType, idempotencyKey);
    char reason[128];
    bool ok = isHeater
        ? executeHeaterCommand(commandType, cmd["desiredState"].as<JsonObjectConst>(), reason, sizeof(reason))
        : executeDeviceCommand(commandType, cmd["desiredState"].as<JsonObjectConst>(), reason, sizeof(reason));
    if (ok) {
      recordExecutedIdempotencyKey(idempotencyKey);
    }
    sendCommandAckForDevice(targetDeviceId, isHeater, commandId, ok, reason);
  }
}

static void pollPendingCommands() {
  bool hasHeater = cfg.heaterDeviceId[0] != '\0';
  if (hasHeater && pollHeaterNext) {
    pollHeaterNext = false;
    pollPendingCommandsForDevice(cfg.heaterDeviceId, true);
  } else {
    pollHeaterNext = hasHeater;
    pollPendingCommandsForDevice(cfg.deviceId, false);
  }
}

// ============================== DIEU KHIEN QUA SERIAL ==============================
static void printHelp() {
  Serial.println("[CMD  ] Lenh Serial:");
  Serial.println("        HOST <domain>         dat domain Cloudflare Tunnel (vd: HOST abc.trycloudflare.com)");
  Serial.println("        HTTP <host> <port>    dat HTTP thuong (vd: HTTP 192.168.1.10 8080)");
  Serial.println("        TOKEN <device-token>  cap nhat X-Device-Token");
  Serial.println("        ID <device> <house>   cap nhat deviceId va houseId");
  Serial.println("        HEATER <id|OFF>       cap nhat ma den suoi (mac dinh: HEATER_01) hoac tat poll");
  Serial.println("        SEND ON|OFF           bat/tat gui HTTP");
  Serial.println("        POLL                  poll lenh dieu khien ngay lap tuc");
  Serial.println("        SYNC                  dong bo lai dong ho NTP UTC ngay lap tuc");
  Serial.println("        SAFESTATE             kich hoat thu che do an toan (DEC-015)");
  Serial.println("        MODE [A|B] <0-6>      0=NORMAL 1=HIGH_TEMP 2=ABN_HUM 3=LOW_AIR 4=ERR 5=DISCONNECT 6=LOW_TEMP");
  Serial.println("        STATUS | HELP");
}

static void printStatus() {
  Serial.printf("[STAT ] device=%s heater=%s house=%s scheme=%s host=%s:%u sendMode=%s wifi=%s ntp=%s\n",
                cfg.deviceId, cfg.heaterDeviceId[0] ? cfg.heaterDeviceId : "OFF",
                cfg.houseId, cfg.scheme, cfg.host, (unsigned)cfg.port,
                cfg.printOnly ? "PRINT_ONLY" : "HTTP_ACTIVE",
                WiFi.status() == WL_CONNECTED ? "OK" : "OFF",
                timeIsSynced() ? "SYNCED" : "UNSYNCED");
  Serial.printf("[STAT ] FAN=%s speed=%u%% HEATER=%s(%.1fC) safeState=%s(%s) sensorFaultStreak=%u\n",
                actuator.fanOn ? "ON" : "OFF", (unsigned)actuator.speedPercent,
                actuator.heaterOn ? "ON" : "OFF", actuator.heaterTargetC,
                safeStateActive ? "ACTIVE" : "OFF", safeStateReason, (unsigned)consecutiveSensorFault);
  for (size_t i = 0; i < ZONE_COUNT; i++) {
    Serial.printf("[STAT ] %s scenario=%s httpOk=%lu httpFail=%lu\n",
                  zones[i].id, scenarioName(zones[i].scenario),
                  (unsigned long)zones[i].httpOk, (unsigned long)zones[i].httpFail);
  }
}

static bool parseScenario(const char* s, Scenario& out) {
  if (s == nullptr || s[0] < '0' || s[0] > '6' || s[1] != '\0') return false;
  out = (Scenario)(s[0] - '0');
  return true;
}

static void handleSerialCommand(char* line) {
  char* cmd = strtok(line, " \t");
  if (cmd == nullptr) return;

  if (strcasecmp(cmd, "HOST") == 0) {
    char* hostArg = strtok(nullptr, " \t");
    if (hostArg) {
      if (strncmp(hostArg, "https://", 8) == 0) hostArg += 8;
      else if (strncmp(hostArg, "http://", 7) == 0) hostArg += 7;
      size_t n = strlen(hostArg);
      while (n > 0 && hostArg[n - 1] == '/') hostArg[--n] = '\0';
      resetSharedHttpConnection();
      strncpy(cfg.scheme, "https", sizeof(cfg.scheme) - 1);
      strncpy(cfg.host, hostArg, sizeof(cfg.host) - 1);
      cfg.host[sizeof(cfg.host) - 1] = '\0';
      cfg.port = 443;
      cfg.printOnly = false;
      warnedNoBackend = false;
      lastBackendContactMs = millis();
      Serial.printf("[CMD  ] Da dat HTTPS Tunnel -> https://%s (SEND ON)\n", cfg.host);
    } else {
      Serial.println("[CMD  ] Dung: HOST <xxxx.trycloudflare.com>");
    }
  } else if (strcasecmp(cmd, "HTTP") == 0) {
    char* hostArg = strtok(nullptr, " \t");
    char* portArg = strtok(nullptr, " \t");
    if (hostArg && portArg) {
      resetSharedHttpConnection();
      strncpy(cfg.scheme, "http", sizeof(cfg.scheme) - 1);
      strncpy(cfg.host, hostArg, sizeof(cfg.host) - 1);
      cfg.port = (uint16_t)atoi(portArg);
      cfg.printOnly = false;
      warnedNoBackend = false;
      lastBackendContactMs = millis();
      Serial.printf("[CMD  ] Da dat HTTP -> http://%s:%u\n", cfg.host, (unsigned)cfg.port);
    } else {
      Serial.println("[CMD  ] Dung: HTTP <host> <port>");
    }
  } else if (strcasecmp(cmd, "TOKEN") == 0) {
    char* tokArg = strtok(nullptr, " \t");
    if (tokArg) {
      strncpy(cfg.deviceToken, tokArg, sizeof(cfg.deviceToken) - 1);
      cfg.deviceToken[sizeof(cfg.deviceToken) - 1] = '\0';
      Serial.println("[CMD  ] Da cap nhat X-Device-Token.");
    }
  } else if (strcasecmp(cmd, "ID") == 0) {
    char* devArg = strtok(nullptr, " \t");
    char* houseArg = strtok(nullptr, " \t");
    if (devArg && houseArg) {
      strncpy(cfg.deviceId, devArg, sizeof(cfg.deviceId) - 1);
      strncpy(cfg.houseId, houseArg, sizeof(cfg.houseId) - 1);
      Serial.printf("[CMD  ] Da dat deviceId=%s houseId=%s\n", cfg.deviceId, cfg.houseId);
    }
  } else if (strcasecmp(cmd, "HEATER") == 0) {
    char* hArg = strtok(nullptr, " \t");
    if (hArg && strcasecmp(hArg, "OFF") == 0) {
      cfg.heaterDeviceId[0] = '\0';
      Serial.println("[CMD  ] Da tat poll lenh den suoi.");
    } else if (hArg) {
      strncpy(cfg.heaterDeviceId, hArg, sizeof(cfg.heaterDeviceId) - 1);
      cfg.heaterDeviceId[sizeof(cfg.heaterDeviceId) - 1] = '\0';
      warnedMissingHeater = false;
      Serial.printf("[CMD  ] Da dat heaterDeviceId=%s\n", cfg.heaterDeviceId);
    } else {
      Serial.println("[CMD  ] Dung: HEATER <deviceCode|OFF>");
    }
  } else if (strcasecmp(cmd, "MODE") == 0) {
    char* a1 = strtok(nullptr, " \t");
    char* a2 = strtok(nullptr, " \t");
    Scenario sc;
    if (a1 && !a2 && parseScenario(a1, sc)) {
      for (size_t i = 0; i < ZONE_COUNT; i++) zones[i].scenario = sc;
      Serial.printf("[CMD  ] Ca hai khu -> %s\n", scenarioName(sc));
    } else if (a1 && a2 && strlen(a1) == 1 && findZone(a1[0]) && parseScenario(a2, sc)) {
      Zone* z = findZone(a1[0]);
      z->scenario = sc;
      Serial.printf("[CMD  ] %s -> %s\n", z->id, scenarioName(sc));
    } else {
      Serial.println("[CMD  ] Dung: MODE <0-5> hoac MODE A|B <0-5>");
    }
  } else if (strcasecmp(cmd, "SEND") == 0) {
    char* a1 = strtok(nullptr, " \t");
    if (a1 && strcasecmp(a1, "ON") == 0) {
      cfg.printOnly = false;
      warnedNoBackend = false;
      Serial.println("[CMD  ] SEND ON");
    } else if (a1 && strcasecmp(a1, "OFF") == 0) {
      cfg.printOnly = true;
      Serial.println("[CMD  ] SEND OFF (chi in JSON)");
    }
  } else if (strcasecmp(cmd, "POLL") == 0) {
    pollPendingCommandsForDevice(cfg.deviceId, false);
    if (cfg.heaterDeviceId[0] != '\0') {
      pollPendingCommandsForDevice(cfg.heaterDeviceId, true);
    }
  } else if (strcasecmp(cmd, "SYNC") == 0) {
    triggerNtpSync(true);
  } else if (strcasecmp(cmd, "SAFESTATE") == 0) {
    enterSafeState("MANUAL_TEST_TRIGGER");
  } else if (strcasecmp(cmd, "STATUS") == 0) {
    printStatus();
  } else if (strcasecmp(cmd, "HELP") == 0) {
    printHelp();
  } else {
    Serial.printf("[CMD  ] Lenh khong hop le: %s (go HELP)\n", cmd);
  }
}

static void pollSerial() {
  while (Serial.available() > 0) {
    char c = (char)Serial.read();
    if (c == '\r' || c == '\n') {
      if (serialLen > 0) {
        serialLine[serialLen] = '\0';
        serialLen = 0;
        handleSerialCommand(serialLine);
      }
    } else if (serialLen < sizeof(serialLine) - 1) {
      serialLine[serialLen++] = c;
    } else {
      serialLen = 0;
    }
  }
}

// ============================== SETUP / LOOP ==============================
static void initConfigAndHardware() {
  strncpy(cfg.deviceId, DEFAULT_DEVICE_ID, sizeof(cfg.deviceId) - 1);
  strncpy(cfg.heaterDeviceId, DEFAULT_HEATER_ID, sizeof(cfg.heaterDeviceId) - 1);
  strncpy(cfg.houseId, DEFAULT_HOUSE_ID, sizeof(cfg.houseId) - 1);
  strncpy(cfg.scheme, DEFAULT_SCHEME, sizeof(cfg.scheme) - 1);
  strncpy(cfg.host, DEFAULT_BACKEND_HOST, sizeof(cfg.host) - 1);
  cfg.port = DEFAULT_PORT;
  strncpy(cfg.deviceToken, DEFAULT_DEVICE_TOKEN, sizeof(cfg.deviceToken) - 1);
  cfg.printOnly = PRINT_ONLY_DEFAULT;

  bootNonce = esp_random();
  Wire.begin(PIN_LCD_SDA, PIN_LCD_SCL);
  lcd.init();
  lcd.backlight();
  lcdReady = true;
  printLcdLine(0, "=== SMART POULTRY ==");
  printLcdLine(1, "Dang ket noi Wi-Fi..");
  printLcdLine(2, "FAN:OFF    HTR:OFF");
  printLcdLine(3, "HOUSE_01  IoT v1.0");

  pinMode(PIN_FAN_LED, OUTPUT);
  applyFanHardwareState(false, 0);
  pinMode(PIN_HEATER_LED, OUTPUT);
  applyHeaterHardwareState(false, 0.0f);

  analogReadResolution(12);
  for (size_t i = 0; i < ZONE_COUNT; i++) {
    zones[i].dht.setup(zones[i].dhtPin, DHTesp::DHT22);
    pinMode(zones[i].gasPin, INPUT);
    analogSetPinAttenuation(zones[i].gasPin, ADC_11db);
  }
}

void setup() {
  Serial.begin(115200);
  initConfigAndHardware();
  Serial.println();
  Serial.println("=== Smart Poultry IoT Wokwi - Telemetry & Command v1.0 ===");
  startWifi();
  updateLcdDisplay();
  printHelp();
  lastZoneStepMs    = millis() - ZONE_STEP_INTERVAL_MS;
  lastCommandPollMs = millis();
}

void loop() {
  pollSerial();
  maintainWifi();

  uint32_t nowMs = millis();
  // Gui xen ke tung zone (ZONE_A roi 7.5s sau ZONE_B) de tranh nghen TLS tren Wokwi
  if (nowMs - lastZoneStepMs >= ZONE_STEP_INTERVAL_MS) {
    lastZoneStepMs = nowMs;
    Zone& z = zones[nextZoneIndex];
    nextZoneIndex = (nextZoneIndex + 1) % ZONE_COUNT;
    Serial.printf("---------------- TELEMETRY [%s] ----------------\n", z.id);
    processZone(z);
    nowMs = millis();
  }

  // Chi poll command khi cach lan goi HTTP truoc it nhat MIN_HTTP_GAP_MS
  if ((nowMs - lastCommandPollMs >= COMMAND_POLL_INTERVAL_MS) &&
      (nowMs - lastHttpFinishMs >= MIN_HTTP_GAP_MS)) {
    lastCommandPollMs = nowMs;
    pollPendingCommands();
  }

  evaluateSafeState(millis());
}
