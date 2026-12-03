# DOC-03 — Backend Specification (Java / Spring Boot)

## 1. Vai trò 🎯

Backend là trung tâm nghiệp vụ và điều phối. Backend chịu trách nhiệm:
- Authentication/authorization.
- Quản lý farm, house, flock, care.
- Nhận và xác thực telemetry.
- Quản lý media metadata và AI jobs.
- Lưu kết quả AI đã được kiểm tra.
- Tạo alert và quản lý vòng đời alert.
- Quản lý control mode, policy, safety check và device command.
- Cung cấp API cho Web/Android/Desktop.
- Audit và reporting.

AI Service không được truy cập database Backend trực tiếp.

## 2. Technology baseline 🛠️

- Java + Spring Boot.
- Spring Web, Bean Validation.
- Spring Security.
- Spring Data JPA / Hibernate.
- MySQL.
- Migration tool: `PROPOSED` Flyway hoặc Liquibase; chọn một.
- Test: JUnit 5, Spring Boot Test, Testcontainers nếu môi trường cho phép.

Không khóa version tại đây. Version cụ thể phải được pin trong build file và ghi trong README kỹ thuật.

## 3. Package/module structure 📦

```text
com.example.poultry
├── common
│   ├── config
│   ├── exception
│   ├── response
│   ├── security
│   ├── validation
│   └── util
├── identity
├── farm
├── flock
├── care
├── iot
├── media
├── aiintegration
├── alert
├── control
├── knowledge
├── reporting
└── audit
```

Mỗi module nên tổ chức theo feature:
```text
module/
├── controller/
├── dto/
│   ├── request/
│   └── response/
├── service/
├── domain/
├── repository/
├── mapper/
└── exception/
```

Quy tắc:
- Controller chỉ nhận request, validate, gọi application service và trả response.
- Service/application layer điều phối use case và transaction.
- Domain/entity chứa trạng thái và quy tắc phù hợp; không đặt toàn bộ logic trong controller.
- Repository chỉ thực hiện persistence.
- DTO không dùng JPA Entity làm request/response công khai.
- Mapper chuyển đổi DTO/entity; có thể dùng MapStruct hoặc mapper thủ công.
- Không để module khác sửa entity bằng cách truy cập repository nội bộ.

## 4. Domain modules 🏗️

### 4.1 Identity 👤
Entities: User, Role, UserRole, UserHouseAssignment (nếu áp dụng).
Use cases: login, logout, profile, account management, role management, lock/unlock.
Security:
- Password hash bằng thuật toán phù hợp (ví dụ BCrypt/Argon2 qua Spring Security).
- JWT access token; refresh-token strategy `TBD` trước khi triển khai production-like.
- Không lưu plaintext password/token.
- Authorization ở cả endpoint và resource scope.
- CORS chỉ cho origin được cấu hình.

### 4.2 Farm / House 🏠
Use cases: create/update/deactivate farm/house; capacity; device assignment; thresholds.
Validation: mã duy nhất trong phạm vi phù hợp; không xóa cứng house đang có flock/history liên quan.

### 4.3 Flock 🐔
Use cases: create flock, update status, daily record, flock event, close flock, query timeline.
Rules:
- `ageInDays` nên được tính từ `startDate` và `simulationDate`/business date; tránh lưu hai nguồn tuổi không nhất quán.
- Count hiện tại được suy ra hoặc cập nhật từ initial count và các event có kiểm soát; không cho nhập liệu làm mất lịch sử.
- Cần quy định timezone và ngày nghiệp vụ.

### 4.4 Care 🥣
Feed, water, schedule, care log, vaccination/medication records.
Không cho AI tạo prescription. Nội dung lịch chăm sóc phải có nguồn hoặc do người dùng cấu hình.

### 4.5 IoT 🌡️
- Device registry.
- Telemetry ingestion.
- Sensor latest state.
- Data validity/freshness.
- Device connectivity status.
- Threshold evaluation.
Telemetry phải có deviceId, houseId (hoặc mapping xác định), measuredAt, receivedAt, sourceType, values và unit.

### 4.6 Media / AI integration 🤖
- Upload media metadata.
- Create analysis job.
- Job state: QUEUED, RUNNING, SUCCEEDED, FAILED, CANCELLED.
- Gọi AI Service qua HTTP client có timeout.
- Validate AI response trước khi lưu.
- Hỗ trợ retry có giới hạn và idempotency.
- Không giữ HTTP request mở trong thời gian xử lý video.

### 4.7 Alert 🚨
- Alert lifecycle: OPEN, ACKNOWLEDGED, IN_PROGRESS, RESOLVED, DISMISSED (final enum cần duyệt).
- Severity: INFO, WARNING, CRITICAL (PROPOSED).
- Deduplication key và cooldown.
- Evidence JSON có schema/version, không chỉ lưu một đoạn text tự do.

### 4.8 Control ⚙️
- Control mode per house/device: MANUAL, AI_ASSISTED, AUTOMATIC.
- Control policy có phiên bản, trạng thái enable và safety bounds.
- Decision record lưu input/evidence/policy version.
- Command record lưu actor/source, desired state, issuedAt, acknowledgement, final status.
- AI Service chỉ gửi prediction/recommendation; Backend tự quyết định có tạo command hay không.

## 5. API conventions 📡

- Prefix: `/api/v1`.
- JSON UTF-8.
- Dùng DTO riêng.
- Pagination: `page`, `size`, `sort`.
- Filter bằng query parameters.
- Timestamp dùng ISO-8601 có timezone/offset; thống nhất lưu UTC.
- Không trả stack trace hoặc thông tin nội bộ.
- Dùng HTTP status đúng ngữ nghĩa.
- Tạo endpoint command có idempotency key khi retry có thể gây tác động kép.

Response envelope đề xuất:
```json
{
  "success": true,
  "data": {},
  "meta": {},
  "error": null
}
```
Lỗi:
```json
{
  "success": false,
  "data": null,
  "meta": {
    "requestId": "..."
  },
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": []
  }
}
```

## 6. Error handling ❌

Tập trung bằng `@RestControllerAdvice`.
- VALIDATION_ERROR
- UNAUTHENTICATED
- FORBIDDEN
- RESOURCE_NOT_FOUND
- RESOURCE_CONFLICT
- BUSINESS_RULE_VIOLATION
- DEVICE_UNAVAILABLE
- AI_SERVICE_UNAVAILABLE
- AI_RESPONSE_INVALID
- INTERNAL_ERROR

Không dùng HTTP 200 cho lỗi nghiệp vụ.

## 7. Transaction and consistency 🔄

- Transaction đặt ở application service/use-case.
- Không giữ transaction DB trong lúc chờ AI inference hoặc device network call.
- Với luồng nhiều bước, lưu trạng thái job/command và cập nhật theo state transition.
- Không giả định DB transaction có thể rollback tác động vật lý của actuator.
- Cần idempotency cho ingestion và command dispatch khi retry.

## 8. Audit and observability 🔍

Audit tối thiểu:
- actor/user hoặc system source.
- action.
- resource type/id.
- timestamp.
- before/after summary khi phù hợp.
- request/correlation ID.
- outcome.

Không log mật khẩu, token, secret hoặc nội dung riêng tư không cần thiết.

## 9. Backend Definition of Done ✅

- Build thành công.
- DTO validation và authorization có test.
- Business rule quan trọng có unit test.
- Repository/integration test cho truy vấn quan trọng.
- API contract được cập nhật.
- Migration được kiểm tra trên database sạch.
- Log không chứa secret.
- Requirement liên quan được đánh dấu đúng trạng thái.

## Chi tiết bổ sung — Module, nghiệp vụ, bảo mật và quy tắc xử lý

### Cấu trúc package/module

```
com.example.poultry
├── common
│   ├── config
│   ├── exception
│   ├── response
│   ├── security
│   ├── validation
│   └── util
├── identity        (users, roles, auth, authorization, audit)
├── farm            (farms, houses, assignments)
├── flock           (flock lifecycle, daily records, events)
├── care            (feed, water, schedules, records, vaccination)
├── iot             (device registry, telemetry ingestion, sensor state)
├── media           (media metadata, upload lifecycle)
├── aiintegration   (AI job orchestration, result persistence)
├── alert           (alert lifecycle, deduplication)
├── control         (modes, policies, safety validation, commands)
├── knowledge       (curated content, sources)
├── reporting       (dashboard queries, export)
└── audit           (sensitive action history)
```

Mỗi module tổ chức theo feature:
```
module/
├── controller/
├── dto/ (request/, response/)
├── service/
├── domain/ (entity)
├── repository/
├── mapper/
└── exception/
```

Quy tắc phân lớp:
- Controller: chỉ nhận request, validate, gọi service, trả response. Không chứa business logic.
- Service: điều phối use case, đặt `@Transactional`, gọi repository.
- Domain/entity: trạng thái + quy tắc domain phù hợp; không để toàn bộ logic trong controller.
- Repository: chỉ thực hiện persistence.
- DTO: không dùng JPA Entity làm request/response công khai.
- Mapper: chuyển đổi DTO/entity (MapStruct hoặc thủ công).
- Module khác không truy cập repository nội bộ của module này; giao tiếp qua application service/interface hoặc domain event nội bộ.

### Chi tiết module và nghiệp vụ

#### Identity
Entities: `User`, `Role`, `UserRole`, `UserHouseAssignment`.
Use cases: login, logout, profile, account management, role management, lock/unlock.
Bảo mật:
- Hash mật khẩu bằng BCrypt/Argon2 qua Spring Security.
- JWT access token; refresh-token strategy TBD.
- Không lưu plaintext password/token.
- Authorization ở cả endpoint và resource scope (kiểm tra quyền truy cập tài nguyên cụ thể, không chỉ role).
- CORS chỉ cho origin được cấu hình.

#### Farm / House
Use cases: tạo/cập nhật/ngừng sử dụng farm/house; sức chứa; gán thiết bị; cấu hình ngưỡng.
Validation: mã duy nhất trong phạm vi phù hợp; không xóa cứng house đang có flock/history liên quan.

#### Flock
Use cases: tạo flock, cập nhật trạng thái, bản ghi hằng ngày, sự kiện đàn, đóng flock, truy vấn timeline.
Quy tắc:
- `ageInDays` tính từ `startDate` và `simulationDate`/ngày nghiệp vụ; tránh lưu hai nguồn tuổi không nhất quán.
- Count hiện tại suy ra từ initial count + sự kiện có kiểm soát; không cho nhập liệu làm mất lịch sử.
- Quy định múi giờ và ngày nghiệp vụ.

#### Care
Thức ăn, nước, lịch chăm sóc, bản ghi chăm sóc, tiêm phòng, thuốc (nhập bởi người dùng).
Không cho AI tạo đơn thuốc/liều dùng. Nội dung chăm sóc phải có nguồn hoặc do người dùng cấu hình.

#### IoT
Device registry, telemetry ingestion, sensor latest state, data validity/freshness, device connectivity, threshold evaluation.
Telemetry phải có: deviceId, houseId, measuredAt, receivedAt, sourceType, values, unit.
Quy tắc: messageId hỗ trợ deduplication; invalid/missing fields bị từ chối hoặc cách ly; out-of-order không ghi đè latest-state mới hơn; freshness tính từ timestamp + ngưỡng cấu hình.

#### Media / AI integration
Upload metadata, tạo analysis job (QUEUED/RUNNING/SUCCEEDED/FAILED/CANCELLED).
Gọi AI Service qua HTTP client có timeout; validate response trước khi lưu; retry có giới hạn và idempotency; không giữ HTTP request mở trong thời gian xử lý video.

#### Alert
Vòng đời: OPEN, ACKNOWLEDGED, IN_PROGRESS, RESOLVED, DISMISSED.
Severity: INFO, WARNING, CRITICAL (DEC-018).
Deduplication key + cooldown. Evidence JSON có schema/version, không chỉ text tự do.

#### Control
Mode per house/device: MANUAL, AI_ASSISTED, AUTOMATIC.
Policy có phiên bản, trạng thái enable, safety bounds.
Decision record lưu input/evidence/policy version.
Command record lưu actor/source, desiredState, issuedAt, acknowledgement, finalStatus.
AI Service chỉ gửi prediction/recommendation; Backend tự quyết định tạo command hay không.

### Quy tắc bảo mật

- Endpoint được bảo vệ phải xác thực (Bearer access token) và kiểm tra quyền.
- Authorization ở cả endpoint và resource scope.
- Không trả stack trace hoặc thông tin nội bộ cho client.
- Không log mật khẩu, token, secret, nội dung riêng tư không cần thiết.
- File upload: kiểm tra loại file, dung lượng, tên lưu trữ, quyền truy cập.
- CORS chỉ origin được cấu hình.
- Thao tác nhạy cảm phải có audit (actor, action, resource, timestamp, correlationId, outcome).
- Không cho AI Service gọi actuator thiết bị trực tiếp (BR-CTRL-001).
- Automatic mode phải có policy, safety limits, manual override, audit (BR-CTRL-002).

### Quy tắc xử lý (transaction & consistency)

- Transaction đặt ở application service/use-case, không giữ DB transaction khi chờ AI inference hoặc gọi thiết bị mạng.
- Với luồng nhiều bước, lưu trạng thái job/command và cập nhật theo state transition.
- Không giả định DB transaction có thể rollback tác động vật lý của actuator.
- Cần idempotency cho ingestion (messageId) và command dispatch khi retry.
- Không retry actuator command mù quáng; phải kiểm tra status/idempotency key trước.
- Phân biệt lỗi transient và invalid input trong retry policy.

### Xử lý lỗi (REST Controller Advice)

Mã lỗi chuẩn và HTTP status:
- `VALIDATION_ERROR` → 400
- `UNAUTHENTICATED` → 401
- `FORBIDDEN` → 403
- `RESOURCE_NOT_FOUND` → 404
- `RESOURCE_CONFLICT` → 409
- `BUSINESS_RULE_VIOLATION` → 422
- `DEVICE_UNAVAILABLE` → 503
- `AI_SERVICE_UNAVAILABLE` → 503
- `AI_RESPONSE_INVALID` → 422
- `INTERNAL_ERROR` → 500

Response envelope theo [API Contract](../../contracts/api/API_CONTRACT.md).

### Audit và observability

Audit tối thiểu: actor/user hoặc system source, action, resource type/id, timestamp, before/after summary, correlation ID, outcome.
Log có correlation/request/job ID; không log secret.

## Quy ước lập trình — Java / Spring Boot ☕🟢

**Trạng thái:** `PROPOSED` — Tech Lead duyệt trước khi dùng làm điều kiện review bắt buộc. Không thay thế [DOC-00](../../00_PROJECT_GUIDE.md) hay [DOC-10](../../operations/LOCAL_DEVELOPMENT.md).

### 1. Ngôn ngữ và build 🛠️

- Java 21 LTS (`<java.version>21</java.version>`); không dùng preview feature.
- Spring Boot 3.4.x; version khai báo **một lần** ở `pom.xml` (hiện `3.4.5`). Không ghi version cho dependency do Spring Boot quản lý.
- Chỉ dùng Maven wrapper (`./mvnw`); không yêu cầu Maven cài global.
- Encoding UTF-8, xuống dòng LF, thụt lề 4 space, không tab.
- Thêm dependency mới phải nêu: mục đích, license, có trùng chức năng với dependency sẵn có không. Không thêm thư viện chỉ để viết ngắn hơn vài dòng.

### 2. Đặt tên 🏷️

| Thành phần | Quy ước | Ví dụ |
|---|---|---|
| Package | lowercase, danh từ số ít | `com.example.poultry.flock.service` |
| Class / Enum | PascalCase | `FlockService`, `AlertSeverity` |
| Interface | PascalCase, **không** prefix `I` | `TelemetryPublisher` |
| Abstract class | tiền tố `Abstract` | `AbstractDeviceAdapter` |
| Method | camelCase, bắt đầu bằng động từ | `createFlock()`, `ingestTelemetry()` |
| Biến / tham số | camelCase | `houseId`, `measuredAt` |
| Hằng số | UPPER_SNAKE | `MAX_PAGE_SIZE` |
| Boolean | tiền tố `is/has/can/should` | `isEnabled()`, `hasActiveFlock()` |
| Controller | hậu tố `Controller` | `FlockController` |
| Service | hậu tố `Service` | `ControlService` |
| Repository | hậu tố `Repository` | `FlockRepository` |
| Mapper | hậu tố `Mapper` | `FlockMapper` |
| DTO request | hậu tố `Request` | `CreateFlockRequest` |
| DTO response | hậu tố `Response` | `FlockDetailResponse` |
| Exception | hậu tố `Exception` | `BusinessException` |
| Config | hậu tố `Config` / `Properties` | `SecurityConfig`, `AiClientProperties` |
| Unit test | hậu tố `Tests` | `FlockServiceTests` |
| Integration test | hậu tố `IntegrationTests` | `TelemetryIngestionIntegrationTests` |

Quy ước biểu diễn dữ liệu:
- JSON field: **camelCase** (khớp [API Contract](../../contracts/api/API_CONTRACT.md)).
- Cột DB: **snake_case** (khớp [Data Architecture](../../architecture/DATA_ARCHITECTURE.md)).
- Field Java: camelCase. Chỉ map tên ở biên (JPA `@Column`, Jackson).
- Enum serialize theo **tên**, không theo `ordinal()`.
- Giữ thuật ngữ domain gốc: `flock`, `house`, `telemetry`, `actuator`, `policy`. Không dịch nửa vời (`DanGa`, `ChuongGa`).

### 3. Cấu trúc package (bắt buộc) 📦

Feature-first, mỗi module sở hữu đủ layer của nó:

```text
com.example.poultry.<module>
├── controller/      # HTTP adapter, không logic nghiệp vụ
├── dto/request/     # record + Bean Validation
├── dto/response/    # record, read-only
├── service/         # use case + transaction boundary
├── domain/          # entity, value object, domain rule
├── repository/      # Spring Data interface
├── mapper/          # entity <-> DTO
└── exception/       # exception riêng của module
```

Quy tắc:
- `common/` chỉ chứa hạ tầng cross-cutting (response envelope, exception handler, security, config, util thuần kỹ thuật). **Không** đặt logic nghiệp vụ vào `common/`.
- Không tạo package `util` trong module nghiệp vụ; hàm dùng chung phải thuộc domain tương ứng.
- Module khác không import `repository/` hay `domain/` của module này; giao tiếp qua `service` public interface hoặc domain event nội bộ.
- Không có package `impl/` lồng nhiều tầng; đặt cạnh interface.

### 4. Controller 🎮

```java
@RestController
@RequestMapping("/api/v1/flocks")
public class FlockController {

    private final FlockService flockService;

    public FlockController(FlockService flockService) {
        this.flockService = flockService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<FlockDetailResponse> create(@Valid @RequestBody CreateFlockRequest request) {
        return ApiResponse.ok(flockService.createFlock(request));
    }
}
```

- `@RestController` + `@RequestMapping("/api/v1/<resource>")`; đường dẫn method không lặp prefix.
- Tham số body: `@Valid @RequestBody`; tham số path/query có ràng buộc phải có `@Validated` ở class.
- Trả `ApiResponse<T>`; dùng `@ResponseStatus` hoặc `ResponseEntity` khi cần status cụ thể, không set status bằng tay trong service.
- **Không** `try/catch` trong controller — lỗi đi qua `GlobalExceptionHandler`.
- **Không** trả entity, `Map<String,Object>` hay `Object`.
- Endpoint command có `Idempotency-Key` header; validate format và trả lại kết quả cũ khi trùng key.
- Không đặt `@Transactional` ở controller.

### 5. DTO 📄

```java
public record CreateFlockRequest(
        @NotNull @Positive Integer initialCount,
        @NotNull LocalDate startDate,
        @Size(max = 200) String note) {}

public record FlockDetailResponse(
        String id, String code, int ageInDays, FlockStatus status) {}
```

- Dùng `record`; immutable; không setter.
- Request mang Bean Validation; message lỗi ngắn, không lộ chi tiết nội bộ.
- Response chỉ chứa field client cần; không expose field audit nội bộ.
- Không dùng entity làm DTO, kể cả khi "tạm".
- Thời gian: `Instant` hoặc `OffsetDateTime`; **không** `java.util.Date`/`Calendar`.
- Tiền/số đo: `BigDecimal` cho giá trị cần chính xác; `double` chỉ cho cảm biến đã có đơn vị rõ.
- Enum trong DTO dùng enum Java thật, không `String` tự do.

### 6. Service ⚙️

- `@Service`; constructor injection; field `final`.
- Write: `@Transactional`; read: `@Transactional(readOnly = true)`.
- Không gọi HTTP (AI Service) hoặc thiết bị trong transaction DB.
- Tên method = use case: `createFlock`, `acknowledgeAlert`, `dispatchCommand`; không `handle`, `process`, `doSomething`.
- Chỉ tạo interface khi có ≥ 2 implementation hoặc là boundary giữa module. Không tạo `XxxServiceImpl` mặc định.
- Service trả DTO/domain result, **không** trả `ResponseEntity`.

### 7. Entity và repository 🗄️

- `@Entity` class thường, constructor no-arg `protected`; trạng thái thay đổi qua business method (`close()`, `assignToHouse()`), không qua setter công khai.
- `FetchType.LAZY` mặc định; chỉ `EAGER` khi có lý do đo được.
- Hạn chế quan hệ hai chiều; nếu buộc phải có, chỉ một phía quản lý (`mappedBy`).
- `equals`/`hashCode` dựa trên `id` + class, không dựa toàn bộ field; không dùng `@Data` của Lombok trên entity.
- Khóa chính theo `DEC-001` (chưa chốt): code dùng chung không giả định kiểu ID; dùng type parameter/`Id` wrapper nếu cần.
- Repository: interface `extends JpaRepository<T, Id>`; ưu tiên derived query; `@Query` khi cần join/aggregate; không đặt business logic hay `default` method phức tạp.
- `ddl-auto: none`; schema do migration quản lý (`DEC-003`).

### 8. Lombok và mapper 🧱

- **Không dùng Lombok** trong entity/domain (che giấu `equals/hashCode`, constructor và hành vi). Với DTO đã dùng `record` nên không cần.
- Mapper: viết tay cho map đơn giản; MapStruct khi map nhiều field hoặc nested. Mapper là `@Component`/static utility thuần, không phụ thuộc Spring context khi test được.

### 9. Exception và error code ❌

```java
public class BusinessException extends RuntimeException {
    private final ErrorCode code;
    private final transient List<FieldViolation> details;
    // constructor + getters
}
```

- `ErrorCode` enum khớp danh sách mã ở [API Contract](../../contracts/api/API_CONTRACT.md); không tự thêm mã mới mà không cập nhật contract.
- Chỉ một `@RestControllerAdvice`; map `ErrorCode` → HTTP status theo bảng ở mục 6.
- Lỗi 4xx log `WARN` không stack trace; 5xx log `ERROR` có stack trace nhưng **không** trả ra client.
- Không nuốt exception (`catch (Exception e) {}`).

### 10. Logging 📝

- `private static final Logger log = LoggerFactory.getLogger(XxxClass.class);`
- Parameterized: `log.info("flock {} closed by {}", flockId, actorId);` — không nối chuỗi.
- `requestId`/`correlationId` đưa vào MDC ở filter; log format có ID này.
- Không log: password, token, `Authorization` header, nội dung file, dữ liệu cá nhân không cần thiết.
- Không `System.out.println`; không log trong vòng lặp nóng (telemetry ingest) ở mức `INFO`.

### 11. Cấu hình ⚙️🔧

- `@ConfigurationProperties` + `record` + `@Validated`; không rải `@Value` khắp nơi.
- Secret lấy từ env (`SPRING_DATASOURCE_*`, `JWT_SECRET`); giá trị mặc định trong `application.yml` chỉ dành cho local và phải ghi rõ.
- Profile: `local`, `test`, `docker`; không commit cấu hình production.
- Không hardcode URL/timeout; đưa vào properties có default hợp lý.

### 12. Format, import và static analysis ✨🧹

- `io.spring.javaformat:spring-javaformat-maven-plugin` bắt buộc; goal `validate` gắn vào phase `validate` → build fail khi sai format.
- Sửa format bằng `./mvnw spring-javaformat:apply` (`make backend-format`).
- Thụt lề 4 space; độ dài dòng theo formatter của Spring Java Format; không tự căn tay.
- Không wildcard import (`import java.util.*`).
- Không import thừa; IDE tự xóa trước khi commit.
- `make backend-lint` = format validate + compile; `make backend-test` phải pass trước khi mở PR.

### 13. Test ✅

- Tên test: `given<Context>_when<Action>_then<Expected>`, ví dụ `givenFreshTelemetry_whenEvaluatePolicy_thenDispatchCommand`.
- Unit test: không khởi động Spring context; Mockito cho collaborator.
- Integration test: `@SpringBootTest` + profile `test` (H2 MySQL mode) hoặc Testcontainers MySQL khi Docker sẵn; controller test dùng `MockMvc`/`@WebMvcTest`.
- Không `Thread.sleep`; dùng Awaitility hoặc `Clock` inject được.
- Mỗi bug fix phải kèm regression test tái hiện lỗi.
- Không assert trên log; assert trên state/response.
- Test data builder đặt trong `src/test/java/.../support/`.
- Test phải độc lập thứ tự và không phụ thuộc dữ liệu còn lại từ test khác.

### 14. Migration (khi `DEC-003` được chốt) 🗄️📈

- Tên file: `V<version>__<snake_case_description>.sql`, ví dụ `V12__add_flock_status_index.sql`.
- Migration đã merge là bất biến; sửa bằng migration mới.
- Mỗi migration chạy được trên DB sạch và trên DB có dữ liệu hiện tại.
- Không đặt DDL trong code (`ddl-auto: none`).

### 15. Checklist review nhanh 📋

- [ ] Đúng package/layer, không gọi repository chéo module.
- [ ] DTO là `record`, có validation; không trả entity.
- [ ] Transaction đúng chỗ; không giữ transaction khi gọi AI/thiết bị.
- [ ] Error code khớp contract; không lộ stack trace.
- [ ] Log có correlation ID, không có secret.
- [ ] Format validate pass; test mới có ý nghĩa.
- [ ] Docs/contract cập nhật nếu hành vi đổi.