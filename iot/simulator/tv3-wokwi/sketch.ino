/*
 * Smart Poultry - IoT Tuan 1 (TV3)
 * 1 ESP32 giam sat 2 khu vuc doc lap: ZONE_A va ZONE_B
 * Moi khu: 1 DHT22 (nhiet do, do am) + 1 MQ-2 (chi so khong khi TUONG DOI)
 *
 * Luu y:
 *  - airQuality = gia tri ADC tho 0..4095 cua MQ-2, KHONG phai ppm, khong hieu chuan.
 *    Gia tri CAO hon = nhieu khi/khoi hon = khong khi XAU hon (so sanh tuong doi).
 *  - Kich ban MODE la can thiep mo phong, duoc danh dau dataSource=SIMULATED_OVERRIDE.
 *  - MQ-2 gui gia tri ADC tuong doi, khong phai ppm; khong tu phat hien duoc day MQ-2 bi dut.
 *  - Mac dinh PRINT_ONLY: chi in JSON. Chi bat HTTP sau khi TV2 cung cap contract/API.
 *  - Moi zone co backoff rieng de loi o mot zone khong lam zone con lai bi bo qua.
 */

#include <Arduino.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <time.h>
#include <string.h>
#include <ctype.h>
#include <DHTesp.h>
#include <ArduinoJson.h>

// ============================== CAU HINH ==============================
// --- Dinh danh (chua chot voi TV2) ---
static const char* DEVICE_ID = "ESP32_POULTRY_01";
static const char* HOUSE_ID  = "HOUSE_01";

// --- Chan GPIO (phai khop diagram.json) ---
static const uint8_t PIN_DHT_A = 19;   // ZONE_A: DHT22 SDA (doi tu GPIO4 sau khi test)
static const uint8_t PIN_GAS_A = 34;   // ZONE_A: MQ-2 AO (ADC1_CH6, chi nhap)
static const uint8_t PIN_DHT_B = 18;   // ZONE_B: DHT22 SDA
static const uint8_t PIN_GAS_B = 35;   // ZONE_B: MQ-2 AO (ADC1_CH7, chi nhap)

// --- Wi-Fi (Wokwi) ---
static const char*    WIFI_SSID     = "Wokwi-GUEST";
static const char*    WIFI_PASSWORD = "";
static const int      WIFI_CHANNEL  = 6;         // tang toc ket noi tren Wokwi
static const uint32_t WIFI_CONNECT_TIMEOUT_MS = 15000;
static const uint32_t WIFI_RETRY_INTERVAL_MS  = 30000;

// --- Backend: PLACEHOLDER, cho TV2 cung cap ---
static const char*    BACKEND_SCHEME     = "http";
static const char*    BACKEND_HOST       = "PLACEHOLDER_BACKEND_HOST";
static const uint16_t BACKEND_PORT       = 0;                          // PLACEHOLDER
static const char*    TELEMETRY_ENDPOINT = "/PLACEHOLDER/telemetry";   // PLACEHOLDER
static const char*    DEVICE_KEY_HEADER  = "X-Device-Key";             // PLACEHOLDER, TV2 chot
static const char*    DEVICE_KEY_VALUE   = "";                         // de trong = khong gui header

// --- Che do gui ---
static const bool     PRINT_ONLY_DEFAULT   = true;    // true: chi in JSON, khong gui HTTP
static const uint32_t HTTP_TIMEOUT_MS      = 5000;
static const uint32_t TELEMETRY_INTERVAL_MS = 10000;  // chu ky doc + gui (>= 2000 cho DHT22)
static const uint32_t BACKOFF_BASE_MS      = 5000;    // tang gap doi khi gui loi
static const uint32_t BACKOFF_MAX_MS       = 60000;

// --- Ngung hop le ---
static const float TEMP_MIN_VALID = -40.0f, TEMP_MAX_VALID = 80.0f;
static const float HUM_MIN_VALID  = 0.0f,   HUM_MAX_VALID  = 100.0f;
static const int   ADC_MAX        = 4095;
static const int   GAS_SAMPLES    = 8;

// --- Gia tri kich ban mo phong ---
static const float SIM_HIGH_TEMP_C   = 38.5f;
static const float SIM_ABN_HUMIDITY  = 95.0f;
static const int   SIM_LOW_AIR_RAW   = 3200;

// --- Thoi gian that (NTP qua cong Wokwi) ---
static const time_t MIN_VALID_EPOCH = 1735689600;  // 2025-01-01 UTC; nho hon = chua dong bo

// ============================== KIEU DU LIEU ==============================
enum Scenario : uint8_t {
  SC_NORMAL = 0, SC_HIGH_TEMPERATURE, SC_ABNORMAL_HUMIDITY,
  SC_LOW_AIR_QUALITY, SC_SENSOR_ERROR, SC_SENSOR_DISCONNECTED, SC_COUNT
};

enum SensorStatus : uint8_t { ST_OK = 0, ST_READ_ERROR, ST_OUT_OF_RANGE, ST_DISCONNECTED };

struct Reading {
  bool         tempValid;
  bool         humValid;
  bool         airValid;
  float        temperature;
  float        humidity;
  int          airQuality;
  SensorStatus thStatus;
  SensorStatus aqStatus;
  bool         simulated;
};

struct Zone {
  const char* id;
  uint8_t     dhtPin;
  uint8_t     gasPin;
  DHTesp      dht;
  Scenario    scenario;

  // Backoff rieng tung zone: loi o ZONE_A khong lam bo qua ZONE_B.
  uint8_t     failStreak;
  uint32_t    nextSendAllowed;
  uint32_t    httpOk;
  uint32_t    httpFail;
};

// ============================== TRANG THAI TOAN CUC ==============================
static Zone zones[2] = {
  { "ZONE_A", PIN_DHT_A, PIN_GAS_A, DHTesp(), SC_NORMAL, 0, 0, 0, 0 },
  { "ZONE_B", PIN_DHT_B, PIN_GAS_B, DHTesp(), SC_NORMAL, 0, 0, 0, 0 },
};
static const size_t ZONE_COUNT = 2;

static bool     printOnly        = PRINT_ONLY_DEFAULT;
static bool     ntpStarted       = false;
static uint32_t lastCycleMs      = 0;
static uint32_t lastWifiTryMs    = 0;
static bool     warnedNoBackend  = false;

static char     serialLine[48];
static size_t   serialLen = 0;

// ============================== TIEN ICH ==============================
static const char* scenarioName(Scenario s) {
  switch (s) {
    case SC_NORMAL:              return "NORMAL";
    case SC_HIGH_TEMPERATURE:    return "HIGH_TEMPERATURE";
    case SC_ABNORMAL_HUMIDITY:   return "ABNORMAL_HUMIDITY";
    case SC_LOW_AIR_QUALITY:     return "LOW_AIR_QUALITY";
    case SC_SENSOR_ERROR:        return "SENSOR_ERROR";
    case SC_SENSOR_DISCONNECTED: return "SENSOR_DISCONNECTED";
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
  return BACKEND_PORT != 0 && strncmp(BACKEND_HOST, "PLACEHOLDER", 11) != 0;
}

static bool timeIsSynced() { return time(nullptr) >= MIN_VALID_EPOCH; }

// Ghi ISO-8601 UTC vao buf. Tra false neu chua co gio that.
static bool formatTimestamp(char* buf, size_t len) {
  time_t now = time(nullptr);
  if (now < MIN_VALID_EPOCH) return false;
  struct tm t;
  gmtime_r(&now, &t);
  strftime(buf, len, "%Y-%m-%dT%H:%M:%SZ", &t);
  return true;
}

static float round1(float v) { return roundf(v * 10.0f) / 10.0f; }

static Zone* findZone(char c) {
  if (c == 'A') return &zones[0];
  if (c == 'B') return &zones[1];
  return nullptr;
}

// ============================== WI-FI / NTP ==============================
static void startWifi() {
  Serial.printf("[WIFI ] Ket noi SSID=%s (toi da %lu ms)\n", WIFI_SSID, (unsigned long)WIFI_CONNECT_TIMEOUT_MS);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD, WIFI_CHANNEL);
  uint32_t t0 = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - t0 < WIFI_CONNECT_TIMEOUT_MS) {
    delay(250);
  }
  lastWifiTryMs = millis();
  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("[WIFI ] Da ket noi, IP=%s\n", WiFi.localIP().toString().c_str());
  } else {
    Serial.println("[WIFI ] KHONG ket noi duoc (het thoi gian). Tiep tuc chay offline, se thu lai sau.");
  }
}

static void maintainWifi() {
  if (WiFi.status() == WL_CONNECTED) {
    if (!ntpStarted) {
      configTime(0, 0, "pool.ntp.org", "time.nist.gov");  // UTC
      ntpStarted = true;
      Serial.println("[TIME ] Da yeu cau NTP (UTC). Cho dong bo...");
    }
    return;
  }
  if (millis() - lastWifiTryMs >= WIFI_RETRY_INTERVAL_MS) {
    Serial.println("[WIFI ] Mat ket noi, thu lai...");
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
  // Gioi han: MQ-2 analog khong cho biet duoc ro "mat day" (chan tha noi doc ngau nhien).
  r.airQuality = raw;
  r.airValid   = true;
  r.aqStatus   = ST_OK;
}

static Reading readZoneReal(Zone& z) {
  Reading r = {};
  r.thStatus = ST_READ_ERROR;
  r.aqStatus = ST_READ_ERROR;
  readDht(z, r);
  readGas(z, r);
  return r;
}

// Chong len gia tri that theo kich ban. Moi chong deu danh dau simulated = true.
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
      r.airQuality = SIM_LOW_AIR_RAW; r.airValid = true; r.aqStatus = ST_OK;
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
    default:
      return;
  }
  r.simulated = true;
}

// ============================== TAO JSON ==============================
// Tra ve so byte ghi vao buf (0 neu loi/khong du bo nho).
static size_t buildTelemetryJson(const Zone& z, const Reading& r, char* buf, size_t len) {
  JsonDocument doc;
  char ts[24];

  doc["deviceId"] = DEVICE_ID;
  doc["houseId"]  = HOUSE_ID;
  doc["zoneId"]   = z.id;
  if (formatTimestamp(ts, sizeof(ts))) {
    doc["timestamp"]  = ts;
    doc["timeStatus"] = "SYNCED";
  } else {
    doc["timestamp"]  = nullptr;      // chua co gio that: khong bia timestamp
    doc["timeStatus"] = "UNSYNCED";
  }

  if (r.tempValid) doc["temperature"] = r.temperature; else doc["temperature"] = nullptr;
  if (r.humValid)  doc["humidity"]    = r.humidity;    else doc["humidity"]    = nullptr;
  if (r.airValid)  doc["airQuality"]  = r.airQuality;  else doc["airQuality"]  = nullptr;
  doc["airQualityUnit"] = "RAW_ADC_0_4095_RELATIVE";

  doc["sensorStatus"]["temperatureHumidity"] = statusName(r.thStatus);
  doc["sensorStatus"]["airQuality"]          = statusName(r.aqStatus);

  doc["dataSource"] = r.simulated ? "SIMULATED_OVERRIDE" : "SENSOR";
  doc["scenario"]   = scenarioName(z.scenario);
  doc["uptimeMs"]   = (uint32_t)millis();

  if (doc.overflowed()) return 0;
  size_t n = serializeJson(doc, buf, len);
  return (n > 0 && n < len) ? n : 0;
}

// ============================== GUI HTTP ==============================
enum SendResult : uint8_t { SEND_SKIPPED_PRINT_ONLY, SEND_SKIPPED_NO_WIFI, SEND_SKIPPED_NOT_CONFIGURED,
                            SEND_SKIPPED_BACKOFF, SEND_OK, SEND_HTTP_ERROR, SEND_FAILED };

static void registerSendFailure(Zone& z) {
  if (z.failStreak < 250) z.failStreak++;
  uint8_t shift = (z.failStreak > 4) ? 4 : (uint8_t)(z.failStreak - 1);
  uint32_t waitMs = BACKOFF_BASE_MS << shift;
  if (waitMs > BACKOFF_MAX_MS) waitMs = BACKOFF_MAX_MS;
  z.nextSendAllowed = millis() + waitMs;
  z.httpFail++;
  Serial.printf("[SEND ][%s] That bai; thu lai sau %lu ms (failStreak=%u)\n",
                z.id, (unsigned long)waitMs, (unsigned)z.failStreak);
}

static uint8_t sendTelemetry(Zone& z, const char* json) {
  if (printOnly) {
    Serial.printf("[SEND ][%s] PRINT_ONLY: khong gui HTTP\n", z.id);
    return SEND_SKIPPED_PRINT_ONLY;
  }
  if (!backendConfigured()) {
    if (!warnedNoBackend) {
      Serial.println("[SEND ] Backend chua cau hinh (BACKEND_HOST/PORT/ENDPOINT la placeholder). Khong gui.");
      warnedNoBackend = true;
    }
    return SEND_SKIPPED_NOT_CONFIGURED;
  }
  if (WiFi.status() != WL_CONNECTED) {
    Serial.printf("[SEND ][%s] Bo qua: chua co Wi-Fi; se thu lai o chu ky tiep theo\n", z.id);
    return SEND_SKIPPED_NO_WIFI;
  }
  if ((int32_t)(millis() - z.nextSendAllowed) < 0) {
    Serial.printf("[SEND ][%s] Bo qua: dang backoff (con %lu ms)\n", z.id,
                  (unsigned long)(z.nextSendAllowed - millis()));
    return SEND_SKIPPED_BACKOFF;
  }

  char url[192];
  int urlLen = snprintf(url, sizeof(url), "%s://%s:%u%s", BACKEND_SCHEME,
                        BACKEND_HOST, (unsigned)BACKEND_PORT, TELEMETRY_ENDPOINT);
  if (urlLen <= 0 || (size_t)urlLen >= sizeof(url)) {
    Serial.printf("[SEND ][%s] URL Backend khong hop le/qua dai\n", z.id);
    registerSendFailure(z);
    return SEND_FAILED;
  }

  WiFiClient client;
  HTTPClient http;
  http.setTimeout(HTTP_TIMEOUT_MS);
  if (!http.begin(client, url)) {
    Serial.printf("[SEND ][%s] http.begin that bai, url=%s\n", z.id, url);
    http.end();
    registerSendFailure(z);
    return SEND_FAILED;
  }

  http.addHeader("Content-Type", "application/json");
  if (DEVICE_KEY_VALUE[0] != '\0') {
    http.addHeader(DEVICE_KEY_HEADER, DEVICE_KEY_VALUE);
  }

  int code = http.POST((uint8_t*)json, strlen(json));
  SendResult result;

  if (code < 0) {
    Serial.printf("[SEND ][%s] LOI KET NOI/TIMEOUT: %s (code=%d)\n", z.id,
                  HTTPClient::errorToString(code).c_str(), code);
    result = SEND_FAILED;
  } else {
    String body = http.getString();
    if (body.length() > 200) body = body.substring(0, 200);
    if (code >= 200 && code < 300) {
      Serial.printf("[SEND ][%s] OK HTTP %d, body=%s\n", z.id, code, body.c_str());
      result = SEND_OK;
    } else {
      Serial.printf("[SEND ][%s] HTTP LOI %d, body=%s\n", z.id, code, body.c_str());
      result = SEND_HTTP_ERROR;
    }
  }
  http.end();

  if (result == SEND_OK) {
    z.failStreak = 0;
    z.nextSendAllowed = 0;
    z.httpOk++;
  } else {
    registerSendFailure(z);
  }
  return result;
}

static void processZone(Zone& z) {
  Reading r = readZoneReal(z);
  applyScenario(z, r);

  char tbuf[12] = "null", hbuf[12] = "null", abuf[12] = "null";
  if (r.tempValid) snprintf(tbuf, sizeof(tbuf), "%.1f", r.temperature);
  if (r.humValid)  snprintf(hbuf, sizeof(hbuf), "%.1f", r.humidity);
  if (r.airValid)  snprintf(abuf, sizeof(abuf), "%d", r.airQuality);

  Serial.printf("[READ ][%s] T=%s C | H=%s %% | AQraw=%s | TH=%s AQ=%s | src=%s | scenario=%s\n",
                z.id, tbuf, hbuf, abuf, statusName(r.thStatus), statusName(r.aqStatus),
                r.simulated ? "SIMULATED_OVERRIDE" : "SENSOR", scenarioName(z.scenario));

  char json[512];
  size_t n = buildTelemetryJson(z, r, json, sizeof(json));
  if (n == 0) {
    Serial.printf("[JSON ][%s] LOI tao JSON (bo nho/overflow). Bo qua chu ky nay.\n", z.id);
    return;
  }
  Serial.printf("[JSON ][%s] %s\n", z.id, json);
  sendTelemetry(z, json);
}

static void runCycle() {
  Serial.println("---------------- CHU KY MOI ----------------");
  for (size_t i = 0; i < ZONE_COUNT; i++) processZone(zones[i]);
}

// ============================== LENH SERIAL ==============================
static void printHelp() {
  Serial.println("[CMD  ] Lenh:");
  Serial.println("        MODE <0-5>      dat kich ban cho CA HAI khu");
  Serial.println("        MODE A <0-5>    dat kich ban cho ZONE_A");
  Serial.println("        MODE B <0-5>    dat kich ban cho ZONE_B");
  Serial.println("        SEND ON|OFF     bat/tat gui HTTP (OFF = chi in JSON)");
  Serial.println("        STATUS          xem trang thai");
  Serial.println("        HELP            xem lenh");
  Serial.println("        0=NORMAL 1=HIGH_TEMPERATURE 2=ABNORMAL_HUMIDITY");
  Serial.println("        3=LOW_AIR_QUALITY 4=SENSOR_ERROR 5=SENSOR_DISCONNECTED");
}

static void printStatus() {
  Serial.printf("[STAT ] device=%s house=%s wifi=%s time=%s sendMode=%s backend=%s\n",
                DEVICE_ID, HOUSE_ID,
                WiFi.status() == WL_CONNECTED ? "OK" : "OFF",
                timeIsSynced() ? "SYNCED" : "UNSYNCED",
                printOnly ? "PRINT_ONLY" : "HTTP",
                backendConfigured() ? "CONFIGURED" : "PLACEHOLDER");
  for (size_t i = 0; i < ZONE_COUNT; i++)
    Serial.printf("[STAT ] %s scenario=%s\n", zones[i].id, scenarioName(zones[i].scenario));
  for (size_t i = 0; i < ZONE_COUNT; i++) {
    Serial.printf("[STAT ] %s httpOk=%lu httpFail=%lu failStreak=%u\n",
                  zones[i].id, (unsigned long)zones[i].httpOk,
                  (unsigned long)zones[i].httpFail, (unsigned)zones[i].failStreak);
  }
}

static bool parseScenario(const char* s, Scenario& out) {
  if (s == nullptr || s[0] < '0' || s[0] > '5' || s[1] != '\0') return false;
  out = (Scenario)(s[0] - '0');
  return true;
}

static void handleCommand(char* line) {
  for (char* p = line; *p; ++p) *p = toupper((unsigned char)*p);
  char* cmd = strtok(line, " \t");
  if (cmd == nullptr) return;

  if (strcmp(cmd, "MODE") == 0) {
    char* a1 = strtok(nullptr, " \t");
    char* a2 = strtok(nullptr, " \t");
    Scenario sc;
    if (a1 && !a2 && parseScenario(a1, sc)) {
      for (size_t i = 0; i < ZONE_COUNT; i++) zones[i].scenario = sc;
      Serial.printf("[CMD  ] Ca hai khu -> %s (mo phong)\n", scenarioName(sc));
    } else if (a1 && a2 && strlen(a1) == 1 && findZone(a1[0]) && parseScenario(a2, sc)) {
      Zone* z = findZone(a1[0]);
      z->scenario = sc;
      Serial.printf("[CMD  ] %s -> %s (mo phong)\n", z->id, scenarioName(sc));
    } else {
      Serial.println("[CMD  ] Sai cu phap. Vi du: MODE 1 | MODE A 3 | MODE B 5");
    }
  } else if (strcmp(cmd, "SEND") == 0) {
    char* a1 = strtok(nullptr, " \t");
    if (a1 && strcmp(a1, "ON") == 0)       { printOnly = false; warnedNoBackend = false; Serial.println("[CMD  ] SEND ON: gui HTTP (neu backend da cau hinh)"); }
    else if (a1 && strcmp(a1, "OFF") == 0) { printOnly = true;  Serial.println("[CMD  ] SEND OFF: chi in JSON"); }
    else Serial.println("[CMD  ] Dung: SEND ON | SEND OFF");
  } else if (strcmp(cmd, "STATUS") == 0) {
    printStatus();
  } else if (strcmp(cmd, "HELP") == 0) {
    printHelp();
  } else {
    Serial.printf("[CMD  ] Lenh khong biet: %s (go HELP)\n", cmd);
  }
}

static void pollSerial() {
  while (Serial.available() > 0) {
    char c = (char)Serial.read();
    if (c == '\r' || c == '\n') {
      if (serialLen > 0) {
        serialLine[serialLen] = '\0';
        serialLen = 0;
        handleCommand(serialLine);
      }
    } else if (serialLen < sizeof(serialLine) - 1) {
      serialLine[serialLen++] = c;
    } else {
      serialLen = 0;  // dong qua dai: bo
      Serial.println("[CMD  ] Dong lenh qua dai, bo qua.");
    }
  }
}

// ============================== SETUP / LOOP ==============================
static void initSensors() {
  analogReadResolution(12);
  for (size_t i = 0; i < ZONE_COUNT; i++) {
    zones[i].dht.setup(zones[i].dhtPin, DHTesp::DHT22);
    pinMode(zones[i].gasPin, INPUT);
    analogSetPinAttenuation(zones[i].gasPin, ADC_11db);
    Serial.printf("[INIT ] %s: DHT22 GPIO%u, MQ-2 AO GPIO%u\n", zones[i].id,
                  (unsigned)zones[i].dhtPin, (unsigned)zones[i].gasPin);
  }
  uint16_t minMs = zones[0].dht.getMinimumSamplingPeriod();
  if (TELEMETRY_INTERVAL_MS < minMs) {
    Serial.printf("[INIT ] CANH BAO: chu ky %lu ms < toi thieu DHT22 %u ms\n",
                  (unsigned long)TELEMETRY_INTERVAL_MS, (unsigned)minMs);
  }
}

void setup() {
  Serial.begin(115200);
  delay(300);
  Serial.println();
  Serial.println("=== Smart Poultry IoT - Tuan 1 ===");
  Serial.printf("[INIT ] deviceId=%s houseId=%s\n", DEVICE_ID, HOUSE_ID);
  Serial.printf("[INIT ] Che do gui: %s\n", printOnly ? "PRINT_ONLY" : "HTTP");
  initSensors();
  startWifi();
  printHelp();
  lastCycleMs = millis() - TELEMETRY_INTERVAL_MS;  // chay chu ky dau ngay
}

void loop() {
  pollSerial();
  maintainWifi();
  if (millis() - lastCycleMs >= TELEMETRY_INTERVAL_MS) {
    lastCycleMs = millis();
    runCycle();
  }
  delay(10);
}
