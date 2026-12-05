# Farm Operations Schema Alignment — TV2 + TV3

**Version:** 1.0
**Status:** Approved
**Purpose:** Shared schema for FEED, WATER, CARE, KNOWLEDGE modules between Backend (TV2) and Farm Operations (TV3)

---

## 1. Entity Definitions (JPA / SQL)

### FeedType
```java
@Entity
@Table(name = "feed_types")
public class FeedType {
    @Id UUID id;
    @Column(unique = true) String code;
    String name;
    String description;
    @Enumerated(EnumType.STRING) Unit unit; // KG, TON, BAG
    BigDecimal proteinPercent;
    BigDecimal energyKcalKg;
    @Enumerated(EnumType.STRING) Stage stage; // STARTER, GROWER, FINISHER, BREEDER
    boolean isActive;
}
```

### FeedRecord
```java
@Entity
@Table(name = "feed_records", uniqueConstraints = @UniqueConstraint(columnNames = {"flock_id", "record_date", "feed_type_id"}))
public class FeedRecord {
    @Id UUID id;
    @ManyToOne Flock flock;
    @ManyToOne FeedType feedType;
    LocalDate recordDate;
    BigDecimal amount;
    @Enumerated(EnumType.STRING) Unit unit;
    @Enumerated(EnumType.STRING) SourceType sourceType; // MANUAL_ENTRY, SIMULATED, IOT_MEASURED
    String notes;
    @ManyToOne User recordedBy;
}
```

### WaterRecord
```java
@Entity
@Table(name = "water_records", uniqueConstraints = @UniqueConstraint(columnNames = {"flock_id", "record_date"}))
public class WaterRecord {
    @Id UUID id;
    @ManyToOne Flock flock;
    LocalDate recordDate;
    BigDecimal amount;
    @Enumerated(EnumType.STRING) Unit unit; // L, M3
    @Enumerated(EnumType.STRING) SourceType sourceType;
    String notes;
    @ManyToOne User recordedBy;
}
```

### CareSchedule
```java
@Entity
@Table(name = "care_schedules")
public class CareSchedule {
    @Id UUID id;
    @ManyToOne Flock flock;
    String title;
    @Enumerated(EnumType.STRING) CareType careType; // FEEDING, WATERING, CLEANING, DISINFECTION, VACCINATION, INSPECTION, OTHER
    OffsetDateTime scheduledAt;
    String frequency; // ONCE, DAILY, WEEKLY, CUSTOM
    @ManyToOne User assignee;
    String description;
    @Enumerated(EnumType.STRING) ScheduleStatus status; // PENDING, IN_PROGRESS, COMPLETED, SKIPPED, OVERDUE
    @Enumerated(EnumType.STRING) SourceType sourceType;
}
```

### CareRecord
```java
@Entity
@Table(name = "care_records")
public class CareRecord {
    @Id UUID id;
    @ManyToOne CareSchedule schedule;
    @ManyToOne Flock flock;
    OffsetDateTime completedAt;
    @Enumerated(EnumType.STRING) Result result; // SUCCESS, PARTIAL, FAILED
    String notes;
    @ManyToOne User performedBy;
}
```

### Vaccination
```java
@Entity
@Table(name = "vaccinations")
public class Vaccination {
    @Id UUID id;
    @ManyToOne Flock flock;
    String vaccineName;
    @Enumerated(EnumType.STRING) VaccineType vaccineType; // LIVE, INACTIVATED, RECOMBINANT
    String manufacturer;
    String batchNumber;
    OffsetDateTime administeredAt;
    String dosage;
    @Enumerated(EnumType.STRING) Route route; // DRINKING_WATER, SPRAY, INJECTION, EYE_DROP
    @ManyToOne User administeredBy;
    String notes;
    @Enumerated(EnumType.STRING) SourceType sourceType;
}
```

### KnowledgeArticle
```java
@Entity
@Table(name = "knowledge_articles")
public class KnowledgeArticle {
    @Id UUID id;
    String title;
    @Column(unique = true) String slug;
    @Lob String content;
    @Enumerated(EnumType.STRING) Category category; // HUSBANDRY, DISEASE_PREVENTION, BIOSECURITY, NUTRITION, VENTILATION, EMERGENCY
    String[] applicableStages; // BROODING, GROWING, FINISHING
    String sourceReference;
    @Enumerated(EnumType.STRING) SourceType sourceType; // OFFICIAL_GUIDELINE, RESEARCH_PAPER, EXPERT_OPINION, INTERNAL_PROCEDURE
    String[] tags;
    boolean isPublished;
    OffsetDateTime publishedAt;
    OffsetDateTime lastReviewedAt;
    @ManyToOne User reviewedBy;
    @ManyToOne User createdBy;
}
```

---

## 2. DTOs (API Contract)

### FeedType DTOs
```java
// Request
record CreateFeedTypeRequest(
    @NotNull @Size(max=50) String code,
    @NotNull @Size(max=255) String name,
    String description,
    @NotNull Unit unit,
    BigDecimal proteinPercent,
    BigDecimal energyKcalKg,
    Stage stage
) {}

// Response
record FeedTypeResponse(
    UUID id, String code, String name, String description,
    Unit unit, BigDecimal proteinPercent, BigDecimal energyKcalKg,
    Stage stage, boolean isActive, OffsetDateTime createdAt
) {}
```

### FeedRecord DTOs
```java
record CreateFeedRecordRequest(
    @NotNull UUID flockId,
    UUID feedTypeId,
    @NotNull LocalDate recordDate,
    @NotNull @Positive BigDecimal amount,
    @NotNull Unit unit,
    @NotNull SourceType sourceType,
    String notes
) {}

record FeedRecordResponse(
    UUID id, UUID flockId, UUID feedTypeId, String feedTypeName,
    LocalDate recordDate, BigDecimal amount, Unit unit,
    SourceType sourceType, String notes, UUID recordedBy, String recordedByName,
    OffsetDateTime createdAt
) {}
```

### WaterRecord DTOs
```java
record CreateWaterRecordRequest(
    @NotNull UUID flockId,
    @NotNull LocalDate recordDate,
    @NotNull @Positive BigDecimal amount,
    @NotNull Unit unit,
    @NotNull SourceType sourceType,
    String notes
) {}

record WaterRecordResponse(
    UUID id, UUID flockId, LocalDate recordDate,
    BigDecimal amount, Unit unit, SourceType sourceType,
    String notes, UUID recordedBy, String recordedByName,
    OffsetDateTime createdAt
) {}
```

### CareSchedule DTOs
```java
record CreateCareScheduleRequest(
    @NotNull UUID flockId,
    @NotNull @Size(max=255) String title,
    @NotNull CareType careType,
    @NotNull OffsetDateTime scheduledAt,
    String frequency,
    UUID assigneeId,
    String description,
    @NotNull SourceType sourceType
) {}

record CareScheduleResponse(
    UUID id, UUID flockId, String title, CareType careType,
    OffsetDateTime scheduledAt, String frequency,
    UUID assigneeId, String assigneeName,
    String description, ScheduleStatus status,
    SourceType sourceType, OffsetDateTime createdAt
) {}
```

### CareRecord DTOs
```java
record CreateCareRecordRequest(
    @NotNull OffsetDateTime completedAt,
    @NotNull Result result,
    String notes
) {}

record CareRecordResponse(
    UUID id, UUID scheduleId, UUID flockId,
    OffsetDateTime completedAt, Result result,
    String notes, UUID performedBy, String performedByName,
    OffsetDateTime createdAt
) {}
```

### KnowledgeArticle DTOs
```java
record CreateKnowledgeArticleRequest(
    @NotNull @Size(max=500) String title,
    @NotNull @Lob String content,
    @NotNull Category category,
    String[] applicableStages,
    @NotNull String sourceReference,
    @NotNull SourceType sourceType,
    String[] tags
) {}

record KnowledgeArticleResponse(
    UUID id, String title, String slug, String content,
    Category category, String[] applicableStages,
    String sourceReference, SourceType sourceType,
    String[] tags, boolean isPublished,
    OffsetDateTime publishedAt, OffsetDateTime lastReviewedAt,
    UUID reviewedBy, UUID createdBy, OffsetDateTime createdAt
) {}
```

---

## 3. Enums

```java
public enum Unit { KG, TON, BAG, L, M3, CEL, PERCENT, PPM, LUX, INDEX }

public enum SourceType { MANUAL_ENTRY, SIMULATED, IOT_MEASURED, REAL_OBSERVATION, PUBLIC_DATASET, AI_INFERENCE }

public enum Stage { STARTER, GROWER, FINISHER, BREEDER }

public enum CareType { FEEDING, WATERING, CLEANING, DISINFECTION, VACCINATION, INSPECTION, OTHER }

public enum ScheduleStatus { PENDING, IN_PROGRESS, COMPLETED, SKIPPED, OVERDUE }

public enum Result { SUCCESS, PARTIAL, FAILED }

public enum VaccineType { LIVE, INACTIVATED, RECOMBINANT }

public enum Route { DRINKING_WATER, SPRAY, INJECTION, EYE_DROP }

public enum Category { HUSBANDRY, DISEASE_PREVENTION, BIOSECURITY, NUTRITION, VENTILATION, EMERGENCY }
```

---

## 4. API Endpoint Mapping (from API_CONTRACT.md)

| Module | Endpoint | Method | DTO |
|--------|----------|--------|-----|
| FeedType | `/api/v1/feed-types` | GET/POST | FeedTypeResponse / CreateFeedTypeRequest |
| FeedRecord | `/api/v1/flocks/{flockId}/feed-records` | GET/POST | FeedRecordResponse / CreateFeedRecordRequest |
| WaterRecord | `/api/v1/flocks/{flockId}/water-records` | GET/POST | WaterRecordResponse / CreateWaterRecordRequest |
| CareSchedule | `/api/v1/flocks/{flockId}/care-schedules` | GET/POST | CareScheduleResponse / CreateCareScheduleRequest |
| CareRecord | `/api/v1/care-schedules/{scheduleId}/records` | POST | CareRecordResponse / CreateCareRecordRequest |
| CareRecord | `/api/v1/flocks/{flockId}/care-records` | GET | CareRecordResponse |
| Vaccination | (custom) | POST/GET | Vaccination DTOs |
| Knowledge | `/api/v1/knowledge` | GET/POST | KnowledgeArticleResponse / CreateKnowledgeArticleRequest |

---

## 5. Validation Rules

| Entity | Rule |
|--------|------|
| FeedRecord | One record per flock per day per feed_type |
| WaterRecord | One record per flock per day |
| CareSchedule | `scheduledAt` must be future or today |
| CareRecord | `completedAt` cannot be before `schedule.scheduledAt` (warning only) |
| Vaccination | `batchNumber` unique per vaccine + flock |
| KnowledgeArticle | `slug` auto-generated from title, unique |
| All | `sourceType` required — no silent defaults |

---

## 6. Migration SQL (V2__farm_operations.sql)

```sql
-- Feed Types
CREATE TABLE feed_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    unit VARCHAR(20) NOT NULL DEFAULT 'KG',
    protein_percent DECIMAL(5,2),
    energy_kcal_kg DECIMAL(10,2),
    stage VARCHAR(50),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Feed Records
CREATE TABLE feed_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    flock_id UUID NOT NULL REFERENCES flocks(id) ON DELETE CASCADE,
    feed_type_id UUID REFERENCES feed_types(id) ON DELETE SET NULL,
    record_date DATE NOT NULL,
    amount DECIMAL(12,3) NOT NULL,
    unit VARCHAR(20) NOT NULL DEFAULT 'KG',
    source_type VARCHAR(20) NOT NULL DEFAULT 'MANUAL_ENTRY',
    notes TEXT,
    recorded_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (flock_id, record_date, feed_type_id)
);

-- Water Records
CREATE TABLE water_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    flock_id UUID NOT NULL REFERENCES flocks(id) ON DELETE CASCADE,
    record_date DATE NOT NULL,
    amount DECIMAL(12,3) NOT NULL,
    unit VARCHAR(20) NOT NULL DEFAULT 'L',
    source_type VARCHAR(20) NOT NULL DEFAULT 'MANUAL_ENTRY',
    notes TEXT,
    recorded_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (flock_id, record_date)
);

-- Care Schedules
CREATE TABLE care_schedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    flock_id UUID NOT NULL REFERENCES flocks(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    care_type VARCHAR(50) NOT NULL,
    scheduled_at TIMESTAMPTZ NOT NULL,
    frequency VARCHAR(50),
    assignee_id UUID REFERENCES users(id),
    description TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    source_type VARCHAR(20) NOT NULL DEFAULT 'MANUAL_ENTRY',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Care Records
CREATE TABLE care_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    schedule_id UUID NOT NULL REFERENCES care_schedules(id) ON DELETE CASCADE,
    flock_id UUID NOT NULL REFERENCES flocks(id) ON DELETE CASCADE,
    completed_at TIMESTAMPTZ NOT NULL,
    result VARCHAR(20) NOT NULL,
    notes TEXT,
    performed_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Vaccinations
CREATE TABLE vaccinations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    flock_id UUID NOT NULL REFERENCES flocks(id) ON DELETE CASCADE,
    vaccine_name VARCHAR(255) NOT NULL,
    vaccine_type VARCHAR(50),
    manufacturer VARCHAR(255),
    batch_number VARCHAR(100),
    administered_at TIMESTAMPTZ NOT NULL,
    dosage VARCHAR(100),
    route VARCHAR(50),
    administered_by UUID REFERENCES users(id),
    notes TEXT,
    source_type VARCHAR(20) NOT NULL DEFAULT 'MANUAL_ENTRY',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (flock_id, vaccine_name, batch_number)
);

-- Knowledge Articles
CREATE TABLE knowledge_articles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(500) NOT NULL,
    slug VARCHAR(500) NOT NULL UNIQUE,
    content TEXT NOT NULL,
    category VARCHAR(50) NOT NULL,
    applicable_stages VARCHAR(100)[],
    source_reference VARCHAR(500),
    source_type VARCHAR(20) NOT NULL,
    tags VARCHAR(100)[],
    is_published BOOLEAN NOT NULL DEFAULT false,
    published_at TIMESTAMPTZ,
    last_reviewed_at TIMESTAMPTZ,
    reviewed_by UUID REFERENCES users(id),
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_feed_records_flock_date ON feed_records(flock_id, record_date DESC);
CREATE INDEX idx_water_records_flock_date ON water_records(flock_id, record_date DESC);
CREATE INDEX idx_care_schedules_flock_status ON care_schedules(flock_id, status);
CREATE INDEX idx_care_records_schedule ON care_records(schedule_id);
CREATE INDEX idx_vaccinations_flock_date ON vaccinations(flock_id, administered_at DESC);
CREATE INDEX idx_knowledge_category_published ON knowledge_articles(category, is_published);
```

---

## 7. Relationship to Flock/House

```
Flock (1) ─────< (N) FeedRecord
Flock (1) ─────< (N) WaterRecord
Flock (1) ─────< (N) CareSchedule
CareSchedule (1) ─────< (N) CareRecord
Flock (1) ─────< (N) Vaccination
```

All records inherit `house_id` via `flock.house_id` — no direct house FK needed.

---

## 8. Data Provenance (BR-DATA-001, BR-DATA-002)

Every record **must** have `source_type`:
- `MANUAL_ENTRY` — Staff typed in
- `SIMULATED` — Demo/mock data
- `IOT_MEASURED` — From sensor (water flow meter, feed scale)
- `REAL_OBSERVATION` — Human observed
- `PUBLIC_DATASET` — Imported from research
- `AI_INFERENCE` — AI suggested (care schedule only, not prescriptions)

**Never mix** these in analytics without explicit filtering.

---

## 9. TV2/TV3 Handoff Checklist

- [ ] TV2 creates V2 migration from this spec
- [ ] TV2 implements JPA entities, repositories, mappers
- [ ] TV2 implements REST controllers with DTOs above
- [ ] TV3 implements business logic in Service layer (validation, calculations)
- [ ] TV3 writes unit tests for validation rules
- [ ] Both: Integration test with Testcontainers
- [ ] Both: Swagger/OpenAPI docs generated