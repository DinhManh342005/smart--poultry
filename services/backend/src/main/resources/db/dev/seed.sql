-- Demo seed for the `dev` profile (H2 in-memory only, wiped on restart).
-- Mirrors the sample data the web dashboard shows in demo mode, but as real rows
-- so the live API path can be exercised end-to-end.
INSERT INTO farms (id, code, name, address, latitude, longitude, status)
VALUES ('farm-demo-01', 'FARM_01', 'Trại Đức Hoà', 'Đức Hoà, Long An', 10.74980000, 106.37720000, 'ACTIVE');

INSERT INTO houses (id, farm_id, code, name, capacity, area_sqm, status)
VALUES ('house-a-01', 'farm-demo-01', 'CHUỒNG A', 'Chuồng A', 2000, 480.00, 'ACTIVE'),
       ('house-b-01', 'farm-demo-01', 'CHUỒNG B', 'Chuồng B', 2000, 480.00, 'ACTIVE'),
       ('house-c-01', 'farm-demo-01', 'CHUỒNG C', 'Chuồng C', 1500, 360.00, 'ACTIVE'),
       ('house-d-01', 'farm-demo-01', 'CHUỒNG D', 'Chuồng D', 1500, 360.00, 'ACTIVE');

INSERT INTO devices (id, device_code, device_type, protocol, firmware_version, status)
VALUES ('dev-a-th', 'IOT-A-TH', 'SENSOR_TEMP_HUM', 'HTTP', '1.0.0', 'ONLINE'),
       ('dev-b-th', 'IOT-B-TH', 'SENSOR_TEMP_HUM', 'HTTP', '1.0.0', 'ONLINE'),
       ('dev-c-th', 'IOT-C-TH', 'SENSOR_TEMP_HUM', 'HTTP', '1.0.0', 'ONLINE'),
       ('dev-d-th', 'IOT-D-TH', 'SENSOR_TEMP_HUM', 'HTTP', '1.0.0', 'ONLINE'),
       ('dev-a-aq', 'IOT-A-AQ', 'SENSOR_AIR_QUALITY', 'HTTP', '1.0.0', 'ONLINE'),
       ('dev-b-aq', 'IOT-B-AQ', 'SENSOR_AIR_QUALITY', 'HTTP', '1.0.0', 'ONLINE'),
       ('dev-c-aq', 'IOT-C-AQ', 'SENSOR_AIR_QUALITY', 'HTTP', '1.0.0', 'ONLINE'),
       ('dev-d-aq', 'IOT-D-AQ', 'SENSOR_AIR_QUALITY', 'HTTP', '1.0.0', 'ONLINE');

INSERT INTO house_devices (house_id, device_id, zone_id)
VALUES ('house-a-01', 'dev-a-th', 'ZONE_1'),
       ('house-b-01', 'dev-b-th', 'ZONE_1'),
       ('house-c-01', 'dev-c-th', 'ZONE_1'),
       ('house-d-01', 'dev-d-th', 'ZONE_1'),
       ('house-a-01', 'dev-a-aq', 'ZONE_1'),
       ('house-b-01', 'dev-b-aq', 'ZONE_1'),
       ('house-c-01', 'dev-c-aq', 'ZONE_1'),
       ('house-d-01', 'dev-d-aq', 'ZONE_1');

INSERT INTO sensor_readings (id, device_id, house_id, zone_id, message_id, measured_at, source_type, metric, `value`, unit, quality_status)
VALUES ('rd-a-temp', 'dev-a-th', 'house-a-01', 'ZONE_1', 'seed-a-temp', CURRENT_TIMESTAMP, 'SIMULATED', 'TEMPERATURE', 25.4, 'CEL', 'GOOD'),
       ('rd-a-hum', 'dev-a-th', 'house-a-01', 'ZONE_1', 'seed-a-hum', CURRENT_TIMESTAMP, 'SIMULATED', 'HUMIDITY', 62, 'PERCENT', 'GOOD'),
       ('rd-a-nh3', 'dev-a-aq', 'house-a-01', 'ZONE_1', 'seed-a-nh3', CURRENT_TIMESTAMP, 'SIMULATED', 'NH3', 8, 'PPM', 'GOOD'),
       ('rd-b-temp', 'dev-b-th', 'house-b-01', 'ZONE_1', 'seed-b-temp', CURRENT_TIMESTAMP, 'SIMULATED', 'TEMPERATURE', 29.8, 'CEL', 'GOOD'),
       ('rd-b-hum', 'dev-b-th', 'house-b-01', 'ZONE_1', 'seed-b-hum', CURRENT_TIMESTAMP, 'SIMULATED', 'HUMIDITY', 78, 'PERCENT', 'GOOD'),
       ('rd-b-nh3', 'dev-b-aq', 'house-b-01', 'ZONE_1', 'seed-b-nh3', CURRENT_TIMESTAMP, 'SIMULATED', 'NH3', 21, 'PPM', 'GOOD'),
       ('rd-c-temp', 'dev-c-th', 'house-c-01', 'ZONE_1', 'seed-c-temp', CURRENT_TIMESTAMP, 'SIMULATED', 'TEMPERATURE', 27.9, 'CEL', 'GOOD'),
       ('rd-c-hum', 'dev-c-th', 'house-c-01', 'ZONE_1', 'seed-c-hum', CURRENT_TIMESTAMP, 'SIMULATED', 'HUMIDITY', 70, 'PERCENT', 'GOOD'),
       ('rd-c-nh3', 'dev-c-aq', 'house-c-01', 'ZONE_1', 'seed-c-nh3', CURRENT_TIMESTAMP, 'SIMULATED', 'NH3', 14, 'PPM', 'GOOD'),
       ('rd-d-temp', 'dev-d-th', 'house-d-01', 'ZONE_1', 'seed-d-temp', CURRENT_TIMESTAMP, 'SIMULATED', 'TEMPERATURE', 21.3, 'CEL', 'GOOD'),
       ('rd-d-hum', 'dev-d-th', 'house-d-01', 'ZONE_1', 'seed-d-hum', CURRENT_TIMESTAMP, 'SIMULATED', 'HUMIDITY', 58, 'PERCENT', 'GOOD'),
       ('rd-d-nh3', 'dev-d-aq', 'house-d-01', 'ZONE_1', 'seed-d-nh3', CURRENT_TIMESTAMP, 'SIMULATED', 'NH3', 5, 'PPM', 'GOOD');

INSERT INTO house_thresholds (id, house_id, metric, min_normal, max_normal, min_attention, max_attention, min_critical, max_critical, unit)
VALUES ('th-a-temp', 'house-a-01', 'TEMPERATURE', 22, 28, 20, 31, 18, 34, 'CEL'),
       ('th-a-hum', 'house-a-01', 'HUMIDITY', 55, 70, 45, 80, 35, 90, 'PERCENT'),
       ('th-a-nh3', 'house-a-01', 'NH3', 0, 10, 0, 20, 0, 30, 'PPM');

INSERT INTO flocks (id, house_id, code, breed_type, start_date, initial_count, current_count, status, source_type)
VALUES ('flock-a-01', 'house-a-01', 'FLOCK-A-2026-12', 'ROSS_308', CURRENT_DATE - 12, 2000, 1988, 'ACTIVE', 'MANUAL_ENTRY');
