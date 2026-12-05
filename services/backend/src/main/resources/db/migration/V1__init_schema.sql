-- Flyway Baseline Migration V1
-- Smart Poultry Farm - Initial Schema
-- DEC-001: UUID for all primary keys
-- DEC-003: Flyway migration tool
-- All timestamps UTC, snake_case columns, camelCase JSON fields

-- ============================================================================
-- EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- IDENTITY MODULE
-- ============================================================================

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(100) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255),
    phone VARCHAR(50),
    avatar_url VARCHAR(500),
    is_active BOOLEAN NOT NULL DEFAULT true,
    is_locked BOOLEAN NOT NULL DEFAULT false,
    failed_login_attempts INTEGER NOT NULL DEFAULT 0,
    locked_at TIMESTAMPTZ,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    version BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(50) NOT NULL UNIQUE, -- ADMIN, FARM_MANAGER, STAFF
    name VARCHAR(100) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE user_roles (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    assigned_by UUID REFERENCES users(id),
    PRIMARY KEY (user_id, role_id)
);

CREATE TABLE user_house_assignments (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    house_id UUID NOT NULL, -- FK added after houses table
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    assigned_by UUID REFERENCES users(id),
    PRIMARY KEY (user_id, house_id)
);

-- ============================================================================
-- FARM MODULE
-- ============================================================================

CREATE TABLE farms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    address TEXT,
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE', -- ACTIVE, INACTIVE, ARCHIVED
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    version BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE houses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE RESTRICT,
    code VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    capacity INTEGER NOT NULL DEFAULT 0,
    area_sqm DECIMAL(10, 2),
    length_m DECIMAL(8, 2),
    width_m DECIMAL(8, 2),
    height_m DECIMAL(8, 2),
    orientation VARCHAR(20), -- NORTH_SOUTH, EAST_WEST
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE', -- ACTIVE, INACTIVE, MAINTENANCE, EMPTY
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    version BIGINT NOT NULL DEFAULT 0,
    UNIQUE (farm_id, code)
);

CREATE TABLE house_thresholds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    house_id UUID NOT NULL REFERENCES houses(id) ON DELETE CASCADE,
    metric VARCHAR(50) NOT NULL, -- TEMPERATURE, HUMIDITY, AIR_QUALITY, CO2, NH3, LIGHT
    min_normal DECIMAL(10, 2),
    max_normal DECIMAL(10, 2),
    min_attention DECIMAL(10, 2),
    max_attention DECIMAL(10, 2),
    min_critical DECIMAL(10, 2),
    max_critical DECIMAL(10, 2),
    unit VARCHAR(20) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (house_id, metric)
);

CREATE TABLE house_devices (
    house_id UUID NOT NULL REFERENCES houses(id) ON DELETE CASCADE,
    device_id UUID NOT NULL, -- FK added after devices table
    zone_id VARCHAR(50), -- Optional zone within house
    installed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (house_id, device_id)
);

-- Add FK for user_house_assignments
ALTER TABLE user_house_assignments
ADD CONSTRAINT fk_user_house_assignments_house
FOREIGN KEY (house_id) REFERENCES houses(id) ON DELETE CASCADE;

-- ============================================================================
-- FLOCK MODULE
-- ============================================================================

CREATE TABLE flocks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    house_id UUID NOT NULL REFERENCES houses(id) ON DELETE RESTRICT,
    code VARCHAR(50) NOT NULL,
    breed_type VARCHAR(100), -- e.g., 'ROSS_308', 'COBB_500'
    start_date DATE NOT NULL,
    initial_count INTEGER NOT NULL DEFAULT 0,
    current_count INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE', -- ACTIVE, COMPLETED, CULLED, DISEASE_OUTBREAK
    source_type VARCHAR(20) NOT NULL DEFAULT 'MANUAL_ENTRY', -- MANUAL_ENTRY, SIMULATED, IMPORTED
    notes TEXT,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    version BIGINT NOT NULL DEFAULT 0,
    UNIQUE (house_id, code)
);

CREATE TABLE flock_daily_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    flock_id UUID NOT NULL REFERENCES flocks(id) ON DELETE CASCADE,
    record_date DATE NOT NULL,
    age_in_days INTEGER NOT NULL,
    current_count INTEGER NOT NULL,
    average_weight_g DECIMAL(10, 2),
    feed_amount_kg DECIMAL(10, 3),
    water_amount_l DECIMAL(10, 3),
    mortality_count INTEGER NOT NULL DEFAULT 0,
    cull_count INTEGER NOT NULL DEFAULT 0,
    source_type VARCHAR(20) NOT NULL DEFAULT 'MANUAL_ENTRY',
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (flock_id, record_date)
);

CREATE TABLE flock_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    flock_id UUID NOT NULL REFERENCES flocks(id) ON DELETE CASCADE,
    event_type VARCHAR(50) NOT NULL, -- MORTALITY, CULLING, VACCINATION, TREATMENT, MOVEMENT, OTHER
    quantity INTEGER NOT NULL DEFAULT 0,
    occurred_at TIMESTAMPTZ NOT NULL,
    reason TEXT,
    source_type VARCHAR(20) NOT NULL DEFAULT 'MANUAL_ENTRY',
    performed_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- CARE MODULE
-- ============================================================================

CREATE TABLE feed_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    unit VARCHAR(20) NOT NULL DEFAULT 'KG', -- KG, TON, BAG
    protein_percent DECIMAL(5, 2),
    energy_kcal_kg DECIMAL(10, 2),
    stage VARCHAR(50), -- STARTER, GROWER, FINISHER, BREEDER
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE feed_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    flock_id UUID NOT NULL REFERENCES flocks(id) ON DELETE CASCADE,
    feed_type_id UUID REFERENCES feed_types(id) ON DELETE SET NULL,
    record_date DATE NOT NULL,
    amount DECIMAL(12, 3) NOT NULL,
    unit VARCHAR(20) NOT NULL DEFAULT 'KG',
    source_type VARCHAR(20) NOT NULL DEFAULT 'MANUAL_ENTRY', -- MANUAL_ENTRY, SIMULATED, IOT_MEASURED
    notes TEXT,
    recorded_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE water_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    flock_id UUID NOT NULL REFERENCES flocks(id) ON DELETE CASCADE,
    record_date DATE NOT NULL,
    amount DECIMAL(12, 3) NOT NULL,
    unit VARCHAR(20) NOT NULL DEFAULT 'L',
    source_type VARCHAR(20) NOT NULL DEFAULT 'MANUAL_ENTRY',
    notes TEXT,
    recorded_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE care_schedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    flock_id UUID NOT NULL REFERENCES flocks(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    care_type VARCHAR(50) NOT NULL, -- FEEDING, WATERING, CLEANING, DISINFECTION, VACCINATION, INSPECTION, OTHER
    scheduled_at TIMESTAMPTZ NOT NULL,
    frequency VARCHAR(50), -- ONCE, DAILY, WEEKLY, CUSTOM
    assignee_id UUID REFERENCES users(id),
    description TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING', -- PENDING, IN_PROGRESS, COMPLETED, SKIPPED, OVERDUE
    source_type VARCHAR(20) NOT NULL DEFAULT 'MANUAL_ENTRY',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE care_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schedule_id UUID NOT NULL REFERENCES care_schedules(id) ON DELETE CASCADE,
    flock_id UUID NOT NULL REFERENCES flocks(id) ON DELETE CASCADE,
    completed_at TIMESTAMPTZ NOT NULL,
    result VARCHAR(20) NOT NULL, -- SUCCESS, PARTIAL, FAILED
    notes TEXT,
    performed_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE vaccinations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    flock_id UUID NOT NULL REFERENCES flocks(id) ON DELETE CASCADE,
    vaccine_name VARCHAR(255) NOT NULL,
    vaccine_type VARCHAR(50), -- LIVE, INACTIVATED, RECOMBINANT
    manufacturer VARCHAR(255),
    batch_number VARCHAR(100),
    administered_at TIMESTAMPTZ NOT NULL,
    dosage VARCHAR(100),
    route VARCHAR(50), -- DRINKING_WATER, SPRAY, INJECTION, EYE_DROP
    administered_by UUID REFERENCES users(id),
    notes TEXT,
    source_type VARCHAR(20) NOT NULL DEFAULT 'MANUAL_ENTRY',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- IOT MODULE
-- ============================================================================

CREATE TABLE devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_code VARCHAR(100) NOT NULL UNIQUE,
    device_type VARCHAR(50) NOT NULL, -- SENSOR_TEMP_HUM, SENSOR_AIR_QUALITY, CAMERA, ACTUATOR_FAN, ACTUATOR_HEATER, ACTUATOR_LIGHT, ACTUATOR_VENT
    protocol VARCHAR(50), -- HTTP, MQTT, MODBUS, ONEWIRE
    firmware_version VARCHAR(50),
    configuration JSONB,
    status VARCHAR(20) NOT NULL DEFAULT 'OFFLINE', -- ONLINE, OFFLINE, ERROR, MAINTENANCE
    last_seen_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    version BIGINT NOT NULL DEFAULT 0
);

-- Add FK for house_devices
ALTER TABLE house_devices
ADD CONSTRAINT fk_house_devices_device
FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE;

CREATE TABLE sensor_readings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id UUID NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    house_id UUID NOT NULL REFERENCES houses(id) ON DELETE CASCADE,
    zone_id VARCHAR(50), -- Optional zone within house
    message_id VARCHAR(100) NOT NULL, -- For deduplication
    measured_at TIMESTAMPTZ NOT NULL,
    received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    source_type VARCHAR(20) NOT NULL DEFAULT 'SIMULATED', -- SIMULATED, REAL_OBSERVATION, IOT_MEASURED
    metric VARCHAR(50) NOT NULL, -- TEMPERATURE, HUMIDITY, AIR_QUALITY, CO2, NH3, LIGHT_INTENSITY
    value DECIMAL(12, 4) NOT NULL,
    unit VARCHAR(20) NOT NULL, -- CEL, PERCENT, PPM, LUX
    quality_status VARCHAR(20) NOT NULL DEFAULT 'GOOD', -- GOOD, UNCERTAIN, BAD, STALE
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sensor_readings_device_time ON sensor_readings(device_id, measured_at DESC);
CREATE INDEX idx_sensor_readings_house_time ON sensor_readings(house_id, measured_at DESC);
CREATE INDEX idx_sensor_readings_message_id ON sensor_readings(message_id);

CREATE TABLE device_commands (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id UUID NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    command_type VARCHAR(50) NOT NULL, -- TURN_ON, TURN_OFF, SET_SPEED, SET_TARGET, CALIBRATE
    desired_state JSONB NOT NULL, -- {"speed": 80}, {"target_temp": 28}
    source_mode VARCHAR(20) NOT NULL, -- MANUAL, AI_ASSISTED, AUTOMATIC
    idempotency_key VARCHAR(100) NOT NULL UNIQUE,
    actor_id UUID REFERENCES users(id),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING', -- PENDING, SENT, ACKNOWLEDGED, FAILED, TIMEOUT
    issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    sent_at TIMESTAMPTZ,
    acknowledged_at TIMESTAMPTZ,
    failed_at TIMESTAMPTZ,
    failure_reason TEXT,
    actual_state JSONB, -- Actual device state after execution
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_device_commands_device_status ON device_commands(device_id, status);
CREATE INDEX idx_device_commands_idempotency ON device_commands(idempotency_key);

-- ============================================================================
-- MEDIA / AI INTEGRATION MODULE
-- ============================================================================

CREATE TABLE media_files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    storage_key VARCHAR(500) NOT NULL, -- S3 key or local path
    original_filename VARCHAR(255),
    media_type VARCHAR(20) NOT NULL, -- IMAGE, VIDEO
    file_size BIGINT NOT NULL,
    mime_type VARCHAR(100),
    width INTEGER,
    height INTEGER,
    duration_seconds DECIMAL(10, 2),
    house_id UUID REFERENCES houses(id) ON DELETE SET NULL,
    flock_id UUID REFERENCES flocks(id) ON DELETE SET NULL,
    source_type VARCHAR(20) NOT NULL DEFAULT 'REAL_OBSERVATION', -- REAL_OBSERVATION, PUBLIC_DATASET, SIMULATED, AI_INFERENCE
    source_dataset VARCHAR(255), -- Dataset name if PUBLIC_DATASET
    captured_at TIMESTAMPTZ,
    uploaded_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE analysis_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    media_id UUID NOT NULL REFERENCES media_files(id) ON DELETE CASCADE,
    task_type VARCHAR(50) NOT NULL, -- DETECTION, TRACKING, BEHAVIOR, COUNTING
    model_name VARCHAR(100),
    model_version VARCHAR(100),
    parameters JSONB,
    status VARCHAR(20) NOT NULL DEFAULT 'QUEUED', -- QUEUED, RUNNING, SUCCEEDED, FAILED, CANCELLED
    priority INTEGER NOT NULL DEFAULT 5,
    error_message TEXT,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE analysis_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID NOT NULL REFERENCES analysis_jobs(id) ON DELETE CASCADE,
    result_schema_version VARCHAR(20) NOT NULL DEFAULT '1.0',
    result JSONB NOT NULL, -- Structured detection results
    artifact_storage_key VARCHAR(500), -- Annotated images/videos
    warnings JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- ALERT MODULE
-- ============================================================================

CREATE TABLE alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    alert_type VARCHAR(50) NOT NULL, -- THRESHOLD_EXCEEDED, ANOMALY_DETECTED, FORECAST_WARNING, DEVICE_OFFLINE, DATA_QUALITY, CONTROL_FAILURE
    severity VARCHAR(20) NOT NULL, -- INFO, WARNING, CRITICAL (DEC-018)
    house_id UUID REFERENCES houses(id) ON DELETE SET NULL,
    flock_id UUID REFERENCES flocks(id) ON DELETE SET NULL,
    device_id UUID REFERENCES devices(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    evidence JSONB NOT NULL, -- Structured evidence per API_CONTRACT
    deduplication_key VARCHAR(200), -- For alert deduplication
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN', -- OPEN, ACKNOWLEDGED, IN_PROGRESS, RESOLVED, DISMISSED
    acknowledged_by UUID REFERENCES users(id),
    acknowledged_at TIMESTAMPTZ,
    resolved_by UUID REFERENCES users(id),
    resolved_at TIMESTAMPTZ,
    dismissed_by UUID REFERENCES users(id),
    dismissed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_alerts_house_status ON alerts(house_id, status);
CREATE INDEX idx_alerts_dedup ON alerts(deduplication_key);
CREATE INDEX idx_alerts_created ON alerts(created_at DESC);

-- ============================================================================
-- CONTROL MODULE
-- ============================================================================

CREATE TABLE control_modes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    house_id UUID NOT NULL REFERENCES houses(id) ON DELETE CASCADE,
    mode VARCHAR(20) NOT NULL, -- MANUAL, AI_ASSISTED, AUTOMATIC
    policy_id UUID, -- FK to control_policies
    enabled BOOLEAN NOT NULL DEFAULT true,
    changed_by UUID REFERENCES users(id),
    changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (house_id)
);

CREATE TABLE control_policies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    house_id UUID NOT NULL REFERENCES houses(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,
    config JSONB NOT NULL, -- Policy rules: thresholds, actions, safety bounds
    is_active BOOLEAN NOT NULL DEFAULT false,
    safety_bounds JSONB NOT NULL, -- Hard limits that cannot be overridden
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE control_decisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    house_id UUID NOT NULL REFERENCES houses(id) ON DELETE CASCADE,
    policy_id UUID REFERENCES control_policies(id) ON DELETE SET NULL,
    mode VARCHAR(20) NOT NULL, -- MANUAL, AI_ASSISTED, AUTOMATIC
    trigger_type VARCHAR(50), -- THRESHOLD, ANOMALY, FORECAST, SCHEDULE, MANUAL
    input_data JSONB NOT NULL, -- Sensor values, AI recommendations, etc.
    decision JSONB NOT NULL, -- Action taken or recommended
    executed BOOLEAN NOT NULL DEFAULT false,
    command_id UUID REFERENCES device_commands(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_control_decisions_house_time ON control_decisions(house_id, created_at DESC);

-- ============================================================================
-- KNOWLEDGE MODULE
-- ============================================================================

CREATE TABLE knowledge_articles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(500) NOT NULL,
    slug VARCHAR(500) NOT NULL UNIQUE,
    content TEXT NOT NULL,
    category VARCHAR(50) NOT NULL, -- HUSBANDRY, DISEASE_PREVENTION, BIOSECURITY, NUTRITION, VENTILATION, EMERGENCY
    applicable_stages VARCHAR(100)[], -- Array of flock stages: BROODING, GROWING, FINISHING
    source_reference VARCHAR(500), -- URL, DOI, document reference
    source_type VARCHAR(20) NOT NULL, -- OFFICIAL_GUIDELINE, RESEARCH_PAPER, EXPERT_OPINION, INTERNAL_PROCEDURE
    tags VARCHAR(100)[],
    is_published BOOLEAN NOT NULL DEFAULT false,
    published_at TIMESTAMPTZ,
    last_reviewed_at TIMESTAMPTZ,
    reviewed_by UUID REFERENCES users(id),
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- AUDIT MODULE
-- ============================================================================

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID REFERENCES users(id),
    actor_type VARCHAR(20) NOT NULL, -- USER, SYSTEM, DEVICE, AI_SERVICE
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(100) NOT NULL,
    resource_id UUID,
    correlation_id UUID,
    before_state JSONB,
    after_state JSONB,
    outcome VARCHAR(20) NOT NULL, -- SUCCESS, FAILURE, PARTIAL
    error_message TEXT,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_actor ON audit_logs(actor_id, created_at DESC);
CREATE INDEX idx_audit_logs_resource ON audit_logs(resource_type, resource_id, created_at DESC);
CREATE INDEX idx_audit_logs_correlation ON audit_logs(correlation_id);

-- ============================================================================
-- DEFAULT DATA
-- ============================================================================

-- Default roles
INSERT INTO roles (code, name, description) VALUES
    ('ADMIN', 'System Administrator', 'Full system access'),
    ('FARM_MANAGER', 'Farm Manager', 'Manage farms, houses, flocks, alerts, control'),
    ('STAFF', 'Farm Staff', 'View assigned houses, record care, acknowledge alerts')
ON CONFLICT (code) DO NOTHING;

-- Default thresholds (can be overridden per house)
INSERT INTO house_thresholds (house_id, metric, min_normal, max_normal, min_attention, max_attention, min_critical, max_critical, unit)
SELECT h.id, t.metric, t.min_normal, t.max_normal, t.min_attention, t.max_attention, t.min_critical, t.max_critical, t.unit
FROM houses h
CROSS JOIN (
    VALUES
        ('TEMPERATURE', 18, 30, 15, 33, 10, 36, 'CEL'),
        ('HUMIDITY', 40, 70, 30, 80, 20, 90, 'PERCENT'),
        ('CO2', 0, 1500, 1500, 2500, 2500, 5000, 'PPM'),
        ('NH3', 0, 15, 15, 25, 25, 50, 'PPM'),
        ('AIR_QUALITY', 0, 100, 100, 200, 200, 300, 'INDEX'),
        ('LIGHT_INTENSITY', 10, 50, 5, 100, 0, 200, 'LUX')
) AS t(metric, min_normal, max_normal, min_attention, max_attention, min_critical, max_critical, unit)
ON CONFLICT (house_id, metric) DO NOTHING;

-- ============================================================================
-- FUNCTIONS & TRIGGERS FOR UPDATED_AT
-- ============================================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply to all tables with updated_at
DO $$
DECLARE
    tbl text;
BEGIN
    FOR tbl IN
        SELECT table_name FROM information_schema.columns
        WHERE column_name = 'updated_at' AND table_schema = 'public'
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS update_%s_updated_at ON %s', tbl, tbl);
        EXECUTE format('CREATE TRIGGER update_%s_updated_at BEFORE UPDATE ON %s FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()', tbl, tbl);
    END LOOP;
END $$;