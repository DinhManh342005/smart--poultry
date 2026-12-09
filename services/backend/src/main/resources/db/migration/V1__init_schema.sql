-- Flyway Baseline Migration V1 (MySQL 8.4)
-- Smart Poultry Farm - Initial Schema (29 tables)
-- ADR-001 / DATA_ARCHITECTURE: CHAR(36) UUID primary keys
-- ADR-003: Flyway migration tool
-- All timestamps stored in UTC (DATETIME(3)), snake_case columns, camelCase JSON fields

-- ============================================================================
-- IDENTITY MODULE
-- ============================================================================

CREATE TABLE users (
    id CHAR(36) NOT NULL,
    username VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255),
    phone VARCHAR(50),
    avatar_url VARCHAR(500),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_locked BOOLEAN NOT NULL DEFAULT FALSE,
    failed_login_attempts INT NOT NULL DEFAULT 0,
    locked_at DATETIME(3) NULL,
    last_login_at DATETIME(3) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    version BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    CONSTRAINT uk_users_username UNIQUE (username),
    CONSTRAINT uk_users_email UNIQUE (email)
);

CREATE TABLE roles (
    id CHAR(36) NOT NULL,
    code VARCHAR(50) NOT NULL, -- ADMIN, FARM_MANAGER, STAFF
    name VARCHAR(100) NOT NULL,
    description TEXT,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT uk_roles_code UNIQUE (code)
);

CREATE TABLE user_roles (
    user_id CHAR(36) NOT NULL,
    role_id CHAR(36) NOT NULL,
    assigned_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    assigned_by CHAR(36),
    PRIMARY KEY (user_id, role_id),
    CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_user_roles_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
    CONSTRAINT fk_user_roles_assigned_by FOREIGN KEY (assigned_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE user_house_assignments (
    user_id CHAR(36) NOT NULL,
    house_id CHAR(36) NOT NULL, -- FK added after houses table
    assigned_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    assigned_by CHAR(36),
    PRIMARY KEY (user_id, house_id),
    CONSTRAINT fk_user_house_assignments_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_user_house_assignments_assigned_by FOREIGN KEY (assigned_by) REFERENCES users(id) ON DELETE SET NULL
);

-- ============================================================================
-- FARM MODULE
-- ============================================================================

CREATE TABLE farms (
    id CHAR(36) NOT NULL,
    code VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    address TEXT,
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE', -- ACTIVE, INACTIVE, ARCHIVED
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    version BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    CONSTRAINT uk_farms_code UNIQUE (code)
);

CREATE TABLE houses (
    id CHAR(36) NOT NULL,
    farm_id CHAR(36) NOT NULL,
    code VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    capacity INT NOT NULL DEFAULT 0,
    area_sqm DECIMAL(10, 2),
    length_m DECIMAL(8, 2),
    width_m DECIMAL(8, 2),
    height_m DECIMAL(8, 2),
    orientation VARCHAR(20), -- NORTH_SOUTH, EAST_WEST
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE', -- ACTIVE, INACTIVE, MAINTENANCE, EMPTY
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    version BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    CONSTRAINT uk_houses_farm_code UNIQUE (farm_id, code),
    CONSTRAINT fk_houses_farm FOREIGN KEY (farm_id) REFERENCES farms(id) ON DELETE RESTRICT
);

CREATE TABLE house_thresholds (
    id CHAR(36) NOT NULL,
    house_id CHAR(36) NOT NULL,
    metric VARCHAR(50) NOT NULL, -- TEMPERATURE, HUMIDITY, AIR_QUALITY, CO2, NH3, LIGHT
    min_normal DECIMAL(10, 2),
    max_normal DECIMAL(10, 2),
    min_attention DECIMAL(10, 2),
    max_attention DECIMAL(10, 2),
    min_critical DECIMAL(10, 2),
    max_critical DECIMAL(10, 2),
    unit VARCHAR(20) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT uk_house_thresholds_house_metric UNIQUE (house_id, metric),
    CONSTRAINT fk_house_thresholds_house FOREIGN KEY (house_id) REFERENCES houses(id) ON DELETE CASCADE
);

CREATE TABLE house_devices (
    house_id CHAR(36) NOT NULL,
    device_id CHAR(36) NOT NULL, -- FK added after devices table
    zone_id VARCHAR(50),
    installed_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (house_id, device_id),
    CONSTRAINT fk_house_devices_house FOREIGN KEY (house_id) REFERENCES houses(id) ON DELETE CASCADE
);

ALTER TABLE user_house_assignments
    ADD CONSTRAINT fk_user_house_assignments_house
    FOREIGN KEY (house_id) REFERENCES houses(id) ON DELETE CASCADE;

-- ============================================================================
-- FLOCK MODULE
-- ============================================================================

CREATE TABLE flocks (
    id CHAR(36) NOT NULL,
    house_id CHAR(36) NOT NULL,
    code VARCHAR(50) NOT NULL,
    breed_type VARCHAR(100), -- e.g., 'ROSS_308', 'COBB_500'
    start_date DATE NOT NULL,
    initial_count INT NOT NULL DEFAULT 0,
    current_count INT NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE', -- ACTIVE, COMPLETED, CULLED, DISEASE_OUTBREAK
    source_type VARCHAR(20) NOT NULL DEFAULT 'MANUAL_ENTRY', -- MANUAL_ENTRY, SIMULATED, IMPORTED
    notes TEXT,
    completed_at DATETIME(3) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    version BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    CONSTRAINT uk_flocks_house_code UNIQUE (house_id, code),
    CONSTRAINT fk_flocks_house FOREIGN KEY (house_id) REFERENCES houses(id) ON DELETE RESTRICT
);

CREATE TABLE flock_daily_records (
    id CHAR(36) NOT NULL,
    flock_id CHAR(36) NOT NULL,
    record_date DATE NOT NULL,
    age_in_days INT NOT NULL,
    current_count INT NOT NULL,
    average_weight_g DECIMAL(10, 2),
    feed_amount_kg DECIMAL(10, 3),
    water_amount_l DECIMAL(10, 3),
    mortality_count INT NOT NULL DEFAULT 0,
    cull_count INT NOT NULL DEFAULT 0,
    source_type VARCHAR(20) NOT NULL DEFAULT 'MANUAL_ENTRY',
    notes TEXT,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT uk_flock_daily_records_flock_date UNIQUE (flock_id, record_date),
    CONSTRAINT fk_flock_daily_records_flock FOREIGN KEY (flock_id) REFERENCES flocks(id) ON DELETE CASCADE
);

CREATE TABLE flock_events (
    id CHAR(36) NOT NULL,
    flock_id CHAR(36) NOT NULL,
    event_type VARCHAR(50) NOT NULL, -- MORTALITY, CULLING, VACCINATION, TREATMENT, MOVEMENT, OTHER
    quantity INT NOT NULL DEFAULT 0,
    occurred_at DATETIME(3) NOT NULL,
    reason TEXT,
    source_type VARCHAR(20) NOT NULL DEFAULT 'MANUAL_ENTRY',
    performed_by CHAR(36),
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT fk_flock_events_flock FOREIGN KEY (flock_id) REFERENCES flocks(id) ON DELETE CASCADE,
    CONSTRAINT fk_flock_events_performed_by FOREIGN KEY (performed_by) REFERENCES users(id) ON DELETE SET NULL
);

-- ============================================================================
-- CARE MODULE
-- ============================================================================

CREATE TABLE feed_types (
    id CHAR(36) NOT NULL,
    code VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    unit VARCHAR(20) NOT NULL DEFAULT 'KG', -- KG, TON, BAG
    protein_percent DECIMAL(5, 2),
    energy_kcal_kg DECIMAL(10, 2),
    stage VARCHAR(50), -- STARTER, GROWER, FINISHER, BREEDER
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT uk_feed_types_code UNIQUE (code)
);

CREATE TABLE feed_records (
    id CHAR(36) NOT NULL,
    flock_id CHAR(36) NOT NULL,
    feed_type_id CHAR(36),
    record_date DATE NOT NULL,
    amount DECIMAL(12, 3) NOT NULL,
    unit VARCHAR(20) NOT NULL DEFAULT 'KG',
    source_type VARCHAR(20) NOT NULL DEFAULT 'MANUAL_ENTRY', -- MANUAL_ENTRY, SIMULATED, IOT_MEASURED
    notes TEXT,
    recorded_by CHAR(36),
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT fk_feed_records_flock FOREIGN KEY (flock_id) REFERENCES flocks(id) ON DELETE CASCADE,
    CONSTRAINT fk_feed_records_feed_type FOREIGN KEY (feed_type_id) REFERENCES feed_types(id) ON DELETE SET NULL,
    CONSTRAINT fk_feed_records_recorded_by FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE water_records (
    id CHAR(36) NOT NULL,
    flock_id CHAR(36) NOT NULL,
    record_date DATE NOT NULL,
    amount DECIMAL(12, 3) NOT NULL,
    unit VARCHAR(20) NOT NULL DEFAULT 'L',
    source_type VARCHAR(20) NOT NULL DEFAULT 'MANUAL_ENTRY',
    notes TEXT,
    recorded_by CHAR(36),
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT fk_water_records_flock FOREIGN KEY (flock_id) REFERENCES flocks(id) ON DELETE CASCADE,
    CONSTRAINT fk_water_records_recorded_by FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE care_schedules (
    id CHAR(36) NOT NULL,
    flock_id CHAR(36) NOT NULL,
    title VARCHAR(255) NOT NULL,
    care_type VARCHAR(50) NOT NULL, -- FEEDING, WATERING, CLEANING, DISINFECTION, VACCINATION, INSPECTION, OTHER
    scheduled_at DATETIME(3) NOT NULL,
    frequency VARCHAR(50), -- ONCE, DAILY, WEEKLY, CUSTOM
    assignee_id CHAR(36),
    description TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING', -- PENDING, IN_PROGRESS, COMPLETED, SKIPPED, OVERDUE
    source_type VARCHAR(20) NOT NULL DEFAULT 'MANUAL_ENTRY',
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT fk_care_schedules_flock FOREIGN KEY (flock_id) REFERENCES flocks(id) ON DELETE CASCADE,
    CONSTRAINT fk_care_schedules_assignee FOREIGN KEY (assignee_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE care_records (
    id CHAR(36) NOT NULL,
    schedule_id CHAR(36) NOT NULL,
    flock_id CHAR(36) NOT NULL,
    completed_at DATETIME(3) NOT NULL,
    result VARCHAR(20) NOT NULL, -- SUCCESS, PARTIAL, FAILED
    notes TEXT,
    performed_by CHAR(36),
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT fk_care_records_schedule FOREIGN KEY (schedule_id) REFERENCES care_schedules(id) ON DELETE CASCADE,
    CONSTRAINT fk_care_records_flock FOREIGN KEY (flock_id) REFERENCES flocks(id) ON DELETE CASCADE,
    CONSTRAINT fk_care_records_performed_by FOREIGN KEY (performed_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE vaccinations (
    id CHAR(36) NOT NULL,
    flock_id CHAR(36) NOT NULL,
    vaccine_name VARCHAR(255) NOT NULL,
    vaccine_type VARCHAR(50), -- LIVE, INACTIVATED, RECOMBINANT
    manufacturer VARCHAR(255),
    batch_number VARCHAR(100),
    administered_at DATETIME(3) NOT NULL,
    dosage VARCHAR(100),
    route VARCHAR(50), -- DRINKING_WATER, SPRAY, INJECTION, EYE_DROP
    administered_by CHAR(36),
    notes TEXT,
    source_type VARCHAR(20) NOT NULL DEFAULT 'MANUAL_ENTRY',
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT fk_vaccinations_flock FOREIGN KEY (flock_id) REFERENCES flocks(id) ON DELETE CASCADE,
    CONSTRAINT fk_vaccinations_administered_by FOREIGN KEY (administered_by) REFERENCES users(id) ON DELETE SET NULL
);

-- ============================================================================
-- IOT MODULE
-- ============================================================================

CREATE TABLE devices (
    id CHAR(36) NOT NULL,
    device_code VARCHAR(100) NOT NULL,
    device_type VARCHAR(50) NOT NULL, -- SENSOR_TEMP_HUM, SENSOR_AIR_QUALITY, CAMERA, ACTUATOR_FAN, ACTUATOR_HEATER, ACTUATOR_LIGHT, ACTUATOR_VENT
    protocol VARCHAR(50), -- HTTP, MQTT, MODBUS, ONEWIRE
    firmware_version VARCHAR(50),
    configuration JSON,
    status VARCHAR(20) NOT NULL DEFAULT 'OFFLINE', -- ONLINE, OFFLINE, ERROR, MAINTENANCE
    last_seen_at DATETIME(3) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    version BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    CONSTRAINT uk_devices_device_code UNIQUE (device_code)
);

ALTER TABLE house_devices
    ADD CONSTRAINT fk_house_devices_device
    FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE;

CREATE TABLE sensor_readings (
    id CHAR(36) NOT NULL,
    device_id CHAR(36) NOT NULL,
    house_id CHAR(36) NOT NULL,
    zone_id VARCHAR(50),
    message_id VARCHAR(100) NOT NULL, -- For deduplication
    measured_at DATETIME(3) NOT NULL,
    received_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    source_type VARCHAR(20) NOT NULL DEFAULT 'SIMULATED', -- SIMULATED, REAL_OBSERVATION, IOT_MEASURED
    metric VARCHAR(50) NOT NULL, -- TEMPERATURE, HUMIDITY, AIR_QUALITY, CO2, NH3, LIGHT_INTENSITY
    `value` DECIMAL(12, 4) NOT NULL,
    unit VARCHAR(20) NOT NULL, -- CEL, PERCENT, PPM, LUX
    quality_status VARCHAR(20) NOT NULL DEFAULT 'GOOD', -- GOOD, UNCERTAIN, BAD, STALE
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT fk_sensor_readings_device FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE,
    CONSTRAINT fk_sensor_readings_house FOREIGN KEY (house_id) REFERENCES houses(id) ON DELETE CASCADE
);

CREATE INDEX idx_sensor_readings_device_time ON sensor_readings(device_id, measured_at DESC);
CREATE INDEX idx_sensor_readings_house_time ON sensor_readings(house_id, measured_at DESC);
CREATE INDEX idx_sensor_readings_message_id ON sensor_readings(message_id);

CREATE TABLE device_commands (
    id CHAR(36) NOT NULL,
    device_id CHAR(36) NOT NULL,
    command_type VARCHAR(50) NOT NULL, -- TURN_ON, TURN_OFF, SET_SPEED, SET_TARGET, CALIBRATE
    desired_state JSON NOT NULL,
    source_mode VARCHAR(20) NOT NULL, -- MANUAL, AI_ASSISTED, AUTOMATIC
    idempotency_key VARCHAR(100) NOT NULL,
    actor_id CHAR(36),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING', -- PENDING, SENT, ACKNOWLEDGED, FAILED, TIMEOUT
    issued_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    sent_at DATETIME(3) NULL,
    acknowledged_at DATETIME(3) NULL,
    failed_at DATETIME(3) NULL,
    failure_reason TEXT,
    actual_state JSON,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT uk_device_commands_idempotency UNIQUE (idempotency_key),
    CONSTRAINT fk_device_commands_device FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE,
    CONSTRAINT fk_device_commands_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX idx_device_commands_device_status ON device_commands(device_id, status);

-- ============================================================================
-- MEDIA / AI INTEGRATION MODULE
-- ============================================================================

CREATE TABLE media_files (
    id CHAR(36) NOT NULL,
    storage_key VARCHAR(500) NOT NULL,
    original_filename VARCHAR(255),
    media_type VARCHAR(20) NOT NULL, -- IMAGE, VIDEO
    file_size BIGINT NOT NULL,
    mime_type VARCHAR(100),
    width INT,
    height INT,
    duration_seconds DECIMAL(10, 2),
    house_id CHAR(36),
    flock_id CHAR(36),
    source_type VARCHAR(20) NOT NULL DEFAULT 'REAL_OBSERVATION', -- REAL_OBSERVATION, PUBLIC_DATASET, SIMULATED, AI_INFERENCE
    source_dataset VARCHAR(255),
    captured_at DATETIME(3) NULL,
    uploaded_by CHAR(36),
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT fk_media_files_house FOREIGN KEY (house_id) REFERENCES houses(id) ON DELETE SET NULL,
    CONSTRAINT fk_media_files_flock FOREIGN KEY (flock_id) REFERENCES flocks(id) ON DELETE SET NULL,
    CONSTRAINT fk_media_files_uploaded_by FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE analysis_jobs (
    id CHAR(36) NOT NULL,
    media_id CHAR(36) NOT NULL,
    task_type VARCHAR(50) NOT NULL, -- DETECTION, TRACKING, BEHAVIOR, COUNTING
    model_name VARCHAR(100),
    model_version VARCHAR(100),
    parameters JSON,
    status VARCHAR(20) NOT NULL DEFAULT 'QUEUED', -- QUEUED, RUNNING, SUCCEEDED, FAILED, CANCELLED
    priority INT NOT NULL DEFAULT 5,
    error_message TEXT,
    started_at DATETIME(3) NULL,
    completed_at DATETIME(3) NULL,
    created_by CHAR(36),
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT fk_analysis_jobs_media FOREIGN KEY (media_id) REFERENCES media_files(id) ON DELETE CASCADE,
    CONSTRAINT fk_analysis_jobs_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE analysis_results (
    id CHAR(36) NOT NULL,
    job_id CHAR(36) NOT NULL,
    result_schema_version VARCHAR(20) NOT NULL DEFAULT '1.0',
    result JSON NOT NULL,
    artifact_storage_key VARCHAR(500),
    warnings JSON,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT fk_analysis_results_job FOREIGN KEY (job_id) REFERENCES analysis_jobs(id) ON DELETE CASCADE
);

-- ============================================================================
-- ALERT MODULE
-- ============================================================================

CREATE TABLE alerts (
    id CHAR(36) NOT NULL,
    alert_type VARCHAR(50) NOT NULL, -- THRESHOLD_EXCEEDED, ANOMALY_DETECTED, FORECAST_WARNING, DEVICE_OFFLINE, DATA_QUALITY, CONTROL_FAILURE
    severity VARCHAR(20) NOT NULL, -- INFO, WARNING, CRITICAL
    house_id CHAR(36),
    flock_id CHAR(36),
    device_id CHAR(36),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    evidence JSON NOT NULL,
    deduplication_key VARCHAR(200),
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN', -- OPEN, ACKNOWLEDGED, IN_PROGRESS, RESOLVED, DISMISSED
    acknowledged_by CHAR(36),
    acknowledged_at DATETIME(3) NULL,
    resolved_by CHAR(36),
    resolved_at DATETIME(3) NULL,
    dismissed_by CHAR(36),
    dismissed_at DATETIME(3) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT fk_alerts_house FOREIGN KEY (house_id) REFERENCES houses(id) ON DELETE SET NULL,
    CONSTRAINT fk_alerts_flock FOREIGN KEY (flock_id) REFERENCES flocks(id) ON DELETE SET NULL,
    CONSTRAINT fk_alerts_device FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE SET NULL,
    CONSTRAINT fk_alerts_acknowledged_by FOREIGN KEY (acknowledged_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_alerts_resolved_by FOREIGN KEY (resolved_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_alerts_dismissed_by FOREIGN KEY (dismissed_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX idx_alerts_house_status ON alerts(house_id, status);
CREATE INDEX idx_alerts_dedup ON alerts(deduplication_key);
CREATE INDEX idx_alerts_created ON alerts(created_at DESC);

-- ============================================================================
-- CONTROL MODULE
-- ============================================================================

CREATE TABLE control_modes (
    id CHAR(36) NOT NULL,
    house_id CHAR(36) NOT NULL,
    mode VARCHAR(20) NOT NULL, -- MANUAL, AI_ASSISTED, AUTOMATIC
    policy_id CHAR(36), -- FK added after control_policies
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    changed_by CHAR(36),
    changed_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT uk_control_modes_house UNIQUE (house_id),
    CONSTRAINT fk_control_modes_house FOREIGN KEY (house_id) REFERENCES houses(id) ON DELETE CASCADE,
    CONSTRAINT fk_control_modes_changed_by FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE control_policies (
    id CHAR(36) NOT NULL,
    house_id CHAR(36) NOT NULL,
    name VARCHAR(255) NOT NULL,
    version INT NOT NULL DEFAULT 1,
    config JSON NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    safety_bounds JSON NOT NULL,
    created_by CHAR(36),
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT fk_control_policies_house FOREIGN KEY (house_id) REFERENCES houses(id) ON DELETE CASCADE,
    CONSTRAINT fk_control_policies_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

ALTER TABLE control_modes
    ADD CONSTRAINT fk_control_modes_policy
    FOREIGN KEY (policy_id) REFERENCES control_policies(id) ON DELETE SET NULL;

CREATE TABLE control_decisions (
    id CHAR(36) NOT NULL,
    house_id CHAR(36) NOT NULL,
    policy_id CHAR(36),
    mode VARCHAR(20) NOT NULL, -- MANUAL, AI_ASSISTED, AUTOMATIC
    trigger_type VARCHAR(50), -- THRESHOLD, ANOMALY, FORECAST, SCHEDULE, MANUAL
    input_data JSON NOT NULL,
    decision JSON NOT NULL,
    executed BOOLEAN NOT NULL DEFAULT FALSE,
    command_id CHAR(36),
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT fk_control_decisions_house FOREIGN KEY (house_id) REFERENCES houses(id) ON DELETE CASCADE,
    CONSTRAINT fk_control_decisions_policy FOREIGN KEY (policy_id) REFERENCES control_policies(id) ON DELETE SET NULL,
    CONSTRAINT fk_control_decisions_command FOREIGN KEY (command_id) REFERENCES device_commands(id) ON DELETE SET NULL
);

CREATE INDEX idx_control_decisions_house_time ON control_decisions(house_id, created_at DESC);

-- ============================================================================
-- KNOWLEDGE MODULE
-- ============================================================================

CREATE TABLE knowledge_articles (
    id CHAR(36) NOT NULL,
    title VARCHAR(500) NOT NULL,
    slug VARCHAR(500) NOT NULL,
    content TEXT NOT NULL,
    category VARCHAR(50) NOT NULL, -- HUSBANDRY, DISEASE_PREVENTION, BIOSECURITY, NUTRITION, VENTILATION, EMERGENCY
    applicable_stages JSON, -- JSON array of flock stages: ["BROODING", "GROWING", "FINISHING"]
    source_reference VARCHAR(500),
    source_type VARCHAR(20) NOT NULL, -- OFFICIAL_GUIDELINE, RESEARCH_PAPER, EXPERT_OPINION, INTERNAL_PROCEDURE
    tags JSON, -- JSON array of tags
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    published_at DATETIME(3) NULL,
    last_reviewed_at DATETIME(3) NULL,
    reviewed_by CHAR(36),
    created_by CHAR(36),
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT uk_knowledge_articles_slug UNIQUE (slug),
    CONSTRAINT fk_knowledge_articles_reviewed_by FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_knowledge_articles_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

-- ============================================================================
-- AUDIT MODULE
-- ============================================================================

CREATE TABLE audit_logs (
    id CHAR(36) NOT NULL,
    actor_id CHAR(36),
    actor_type VARCHAR(20) NOT NULL, -- USER, SYSTEM, DEVICE, AI_SERVICE
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(100) NOT NULL,
    resource_id CHAR(36),
    correlation_id CHAR(36),
    before_state JSON,
    after_state JSON,
    outcome VARCHAR(20) NOT NULL, -- SUCCESS, FAILURE, PARTIAL
    error_message TEXT,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT fk_audit_logs_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX idx_audit_logs_actor ON audit_logs(actor_id, created_at DESC);
CREATE INDEX idx_audit_logs_resource ON audit_logs(resource_type, resource_id, created_at DESC);
CREATE INDEX idx_audit_logs_correlation ON audit_logs(correlation_id);

-- ============================================================================
-- DEFAULT DATA
-- ============================================================================

INSERT INTO roles (id, code, name, description) VALUES
    ('00000000-0000-7000-8000-000000000001', 'ADMIN', 'System Administrator', 'Full system access'),
    ('00000000-0000-7000-8000-000000000002', 'FARM_MANAGER', 'Farm Manager', 'Manage farms, houses, flocks, alerts, control'),
    ('00000000-0000-7000-8000-000000000003', 'STAFF', 'Farm Staff', 'View assigned houses, record care, acknowledge alerts');
