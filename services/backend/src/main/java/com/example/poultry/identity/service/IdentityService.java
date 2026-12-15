package com.example.poultry.identity.service;

import java.time.Instant;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import com.example.poultry.audit.domain.AuditActorType;
import com.example.poultry.audit.domain.AuditOutcome;
import com.example.poultry.audit.service.AuditPublisher;
import com.example.poultry.audit.service.AuditPublisher.AuditEventDraft;
import com.example.poultry.common.exception.BusinessException;
import com.example.poultry.common.exception.ErrorCode;
import com.example.poultry.common.response.PageResponse;
import com.example.poultry.common.util.UuidV7Generator;
import com.example.poultry.farm.service.HouseCatalogService;
import com.example.poultry.identity.domain.RoleCode;
import com.example.poultry.identity.domain.RoleEntity;
import com.example.poultry.identity.domain.UserEntity;
import com.example.poultry.identity.domain.UserHouseAssignmentEntity;
import com.example.poultry.identity.domain.UserRoleEntity;
import com.example.poultry.identity.dto.request.CreateUserRequest;
import com.example.poultry.identity.dto.request.LoginRequest;
import com.example.poultry.identity.dto.request.UpdateOwnProfileRequest;
import com.example.poultry.identity.dto.request.UpdateUserRequest;
import com.example.poultry.identity.dto.request.UpdateUserStatusRequest;
import com.example.poultry.identity.dto.response.AuthUserSummaryResponse;
import com.example.poultry.identity.dto.response.LoginResponse;
import com.example.poultry.identity.dto.response.UserProfileResponse;
import com.example.poultry.identity.repository.RoleRepository;
import com.example.poultry.identity.repository.UserHouseAssignmentRepository;
import com.example.poultry.identity.repository.UserRepository;
import com.example.poultry.identity.repository.UserRoleRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class IdentityService {

	private static final Logger log = LoggerFactory.getLogger(IdentityService.class);

	private static final int MAX_FAILED_LOGIN_ATTEMPTS = 5;

	private final UserRepository userRepository;

	private final RoleRepository roleRepository;

	private final UserRoleRepository userRoleRepository;

	private final UserHouseAssignmentRepository userHouseAssignmentRepository;

	private final HouseCatalogService houseCatalogService;

	private final PasswordEncoder passwordEncoder;

	private final JwtTokenService jwtTokenService;

	private final AuditPublisher auditPublisher;

	public IdentityService(UserRepository userRepository, RoleRepository roleRepository,
			UserRoleRepository userRoleRepository, UserHouseAssignmentRepository userHouseAssignmentRepository,
			HouseCatalogService houseCatalogService, PasswordEncoder passwordEncoder, JwtTokenService jwtTokenService,
			AuditPublisher auditPublisher) {
		this.userRepository = userRepository;
		this.roleRepository = roleRepository;
		this.userRoleRepository = userRoleRepository;
		this.userHouseAssignmentRepository = userHouseAssignmentRepository;
		this.houseCatalogService = houseCatalogService;
		this.passwordEncoder = passwordEncoder;
		this.jwtTokenService = jwtTokenService;
		this.auditPublisher = auditPublisher;
	}

	@Transactional(noRollbackFor = BusinessException.class)
	public LoginResponse login(LoginRequest request) {
		Instant now = Instant.now();
		UserEntity user = this.userRepository.findByUsernameIgnoreCase(request.username().trim())
			.orElseThrow(() -> new BusinessException(ErrorCode.UNAUTHENTICATED, "Invalid username or password"));

		if (!user.isActive() || user.isLocked()) {
			throw new BusinessException(ErrorCode.FORBIDDEN, "User account is inactive or locked");
		}

		if (!this.passwordEncoder.matches(request.password(), user.getPasswordHash())) {
			user.recordFailedLogin(now, MAX_FAILED_LOGIN_ATTEMPTS);
			this.userRepository.save(user);
			throw new BusinessException(ErrorCode.UNAUTHENTICATED, "Invalid username or password");
		}

		user.recordSuccessfulLogin(now);
		this.userRepository.save(user);

		List<RoleCode> roles = resolveUserRoleCodes(user.getId());
		String accessToken = this.jwtTokenService.issueAccessToken(user, roles, now);
		log.info("User {} logged in", user.getId());
		return new LoginResponse(accessToken, null, this.jwtTokenService.getAccessTokenTtlSeconds(),
				new AuthUserSummaryResponse(user.getId(), user.getUsername(), roles));
	}

	@Transactional(readOnly = true)
	public UserProfileResponse getCurrentProfile(String userId) {
		UserEntity user = findUserOrThrow(userId);
		return buildUserProfile(user);
	}

	@Transactional
	public UserProfileResponse updateCurrentProfile(String userId, UpdateOwnProfileRequest request) {
		UserEntity user = findUserOrThrow(userId);
		if (request.email() != null && !request.email().equalsIgnoreCase(user.getEmail())) {
			ensureEmailAvailable(request.email());
		}
		user.updateProfile(normalizeNullable(request.email()), request.fullName(), request.phone(),
				request.avatarUrl());
		this.userRepository.save(user);
		return buildUserProfile(user);
	}

	@Transactional(readOnly = true)
	public PageResponse<UserProfileResponse> listUsers(Pageable pageable) {
		Page<UserEntity> userPage = this.userRepository.findAll(pageable);
		List<String> userIds = userPage.getContent().stream().map(UserEntity::getId).toList();
		Map<String, List<RoleCode>> rolesByUser = resolveRoleCodesByUserIds(userIds);
		Map<String, List<String>> housesByUser = resolveHouseIdsByUserIds(userIds);

		Page<UserProfileResponse> mapped = userPage.map(user -> toProfileResponse(user,
				rolesByUser.getOrDefault(user.getId(), List.of()), housesByUser.getOrDefault(user.getId(), List.of())));
		return PageResponse.from(mapped);
	}

	@Transactional
	public UserProfileResponse createUser(CreateUserRequest request, String actorUserId) {
		String normalizedUsername = request.username().trim();
		String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
		if (this.userRepository.existsByUsernameIgnoreCase(normalizedUsername)) {
			throw new BusinessException(ErrorCode.RESOURCE_CONFLICT, "Username already exists");
		}
		ensureEmailAvailable(normalizedEmail);

		if (request.houseIds() != null && !request.houseIds().isEmpty()) {
			this.houseCatalogService.requireHousesExist(request.houseIds());
		}

		List<RoleEntity> roles = resolveRoleEntities(request.roles());
		UserEntity user = new UserEntity(UuidV7Generator.generate(), normalizedUsername, normalizedEmail,
				this.passwordEncoder.encode(request.password()), request.fullName(), request.phone());
		this.userRepository.save(user);

		replaceUserRoles(user.getId(), roles, actorUserId);
		if (request.houseIds() != null && !request.houseIds().isEmpty()) {
			replaceHouseAssignments(user.getId(), request.houseIds(), actorUserId);
		}

		log.info("Created user {} by actor {}", user.getId(), actorUserId);
		return buildUserProfile(user);
	}

	@Transactional
	public UserProfileResponse updateUser(String userId, UpdateUserRequest request, String actorUserId) {
		UserEntity user = findUserOrThrow(userId);
		if (request.email() != null && !request.email().equalsIgnoreCase(user.getEmail())) {
			ensureEmailAvailable(request.email());
		}
		if (request.houseIds() != null && !request.houseIds().isEmpty()) {
			this.houseCatalogService.requireHousesExist(request.houseIds());
		}

		user.updateProfile(normalizeNullable(request.email()), request.fullName(), request.phone(),
				request.avatarUrl());
		this.userRepository.save(user);

		if (request.roles() != null) {
			if (request.roles().isEmpty()) {
				throw new BusinessException(ErrorCode.VALIDATION_ERROR, "User must have at least one role");
			}
			List<RoleEntity> roles = resolveRoleEntities(request.roles());
			replaceUserRoles(user.getId(), roles, actorUserId);
		}

		if (request.houseIds() != null) {
			replaceHouseAssignments(user.getId(), request.houseIds(), actorUserId);
		}

		log.info("Updated user {} by actor {}", user.getId(), actorUserId);
		return buildUserProfile(user);
	}

	@Transactional
	public UserProfileResponse updateUserStatus(String userId, UpdateUserStatusRequest request, String actorUserId) {
		if (request.isActive() == null && request.isLocked() == null) {
			throw new BusinessException(ErrorCode.VALIDATION_ERROR, "At least one status field must be provided");
		}
		UserEntity user = findUserOrThrow(userId);
		Map<String, Object> before = Map.of("active", user.isActive(), "locked", user.isLocked());
		user.updateStatus(request.isActive(), request.isLocked(), Instant.now());
		this.userRepository.save(user);
		this.auditPublisher.recordAudit(new AuditEventDraft(actorUserId, AuditActorType.USER, "USER_STATUS_UPDATED",
				"USER", user.getId(), before, Map.of("active", user.isActive(), "locked", user.isLocked()),
				AuditOutcome.SUCCESS, null));
		log.info("Updated status for user {} by actor {}", user.getId(), actorUserId);
		return buildUserProfile(user);
	}

	@Transactional
	public void ensureBootstrapAdmin(String username, String email, String rawPassword) {
		if (this.userRepository.count() > 0) {
			return;
		}
		RoleEntity adminRole = this.roleRepository.findByCode(RoleCode.ADMIN)
			.orElseThrow(() -> new BusinessException(ErrorCode.INTERNAL_ERROR, "Default ADMIN role is missing"));
		UserEntity admin = new UserEntity(UuidV7Generator.generate(), username.trim(),
				email.trim().toLowerCase(Locale.ROOT), this.passwordEncoder.encode(rawPassword), "System Administrator",
				null);
		this.userRepository.save(admin);
		this.userRoleRepository.save(new UserRoleEntity(admin.getId(), adminRole.getId(), null));
		log.info("Bootstrapped initial ADMIN user {}", admin.getUsername());
	}

	@Transactional
	public void ensureDevAccount(String username, String email, String rawPassword, String fullName, RoleCode roleCode,
			List<String> optionalHouseIds) {
		String normalizedUsername = username.trim();
		if (this.userRepository.findByUsernameIgnoreCase(normalizedUsername).isPresent()) {
			return;
		}
		RoleEntity role = this.roleRepository.findByCode(roleCode)
			.orElseThrow(() -> new BusinessException(ErrorCode.INTERNAL_ERROR, "Role is missing: " + roleCode));
		UserEntity user = new UserEntity(UuidV7Generator.generate(), normalizedUsername,
				email.trim().toLowerCase(Locale.ROOT), this.passwordEncoder.encode(rawPassword), fullName, null);
		this.userRepository.save(user);
		this.userRoleRepository.save(new UserRoleEntity(user.getId(), role.getId(), null));
		if (optionalHouseIds != null) {
			for (String houseId : optionalHouseIds) {
				if (this.houseCatalogService.resolveHouseId(houseId).isPresent()) {
					this.userHouseAssignmentRepository.save(new UserHouseAssignmentEntity(user.getId(), houseId, null));
				}
			}
		}
		log.info("Seeded dev test user {} with role {}", user.getUsername(), roleCode);
	}

	private UserEntity findUserOrThrow(String userId) {
		return this.userRepository.findById(userId)
			.orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "User not found"));
	}

	private void ensureEmailAvailable(String email) {
		if (this.userRepository.existsByEmailIgnoreCase(email.trim())) {
			throw new BusinessException(ErrorCode.RESOURCE_CONFLICT, "Email already exists");
		}
	}

	private String normalizeNullable(String email) {
		return email == null ? null : email.trim().toLowerCase(Locale.ROOT);
	}

	private List<RoleEntity> resolveRoleEntities(Set<RoleCode> codes) {
		List<RoleEntity> found = this.roleRepository.findByCodeIn(codes);
		if (found.size() != codes.size()) {
			throw new BusinessException(ErrorCode.VALIDATION_ERROR, "One or more roles do not exist");
		}
		return found;
	}

	private void replaceUserRoles(String userId, List<RoleEntity> roles, String assignedBy) {
		this.userRoleRepository.deleteByIdUserId(userId);
		this.userRoleRepository.flush();
		List<UserRoleEntity> links = roles.stream()
			.map(role -> new UserRoleEntity(userId, role.getId(), assignedBy))
			.toList();
		this.userRoleRepository.saveAll(links);
	}

	private void replaceHouseAssignments(String userId, Collection<String> houseIds, String assignedBy) {
		this.userHouseAssignmentRepository.deleteByIdUserId(userId);
		this.userHouseAssignmentRepository.flush();
		List<UserHouseAssignmentEntity> links = houseIds.stream()
			.distinct()
			.map(houseId -> new UserHouseAssignmentEntity(userId, houseId, assignedBy))
			.toList();
		this.userHouseAssignmentRepository.saveAll(links);
	}

	@Transactional(readOnly = true)
	public void requireUserExists(String userId) {
		if (userId == null || userId.isBlank() || !this.userRepository.existsById(userId.trim())) {
			throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "User not found: " + userId);
		}
	}

	private UserProfileResponse buildUserProfile(UserEntity user) {
		List<RoleCode> roles = resolveUserRoleCodes(user.getId());
		List<String> houseIds = this.userHouseAssignmentRepository.findByIdUserId(user.getId())
			.stream()
			.map(link -> link.getId().getHouseId())
			.sorted()
			.toList();
		return toProfileResponse(user, roles, houseIds);
	}

	private List<RoleCode> resolveUserRoleCodes(String userId) {
		List<String> roleIds = this.userRoleRepository.findByIdUserId(userId)
			.stream()
			.map(link -> link.getId().getRoleId())
			.toList();
		if (roleIds.isEmpty()) {
			return List.of();
		}
		return this.roleRepository.findAllById(roleIds)
			.stream()
			.map(RoleEntity::getCode)
			.sorted(Comparator.comparing(Enum::name))
			.toList();
	}

	private Map<String, List<RoleCode>> resolveRoleCodesByUserIds(List<String> userIds) {
		if (userIds.isEmpty()) {
			return Map.of();
		}
		Map<String, RoleCode> codeByRoleId = this.roleRepository.findAll()
			.stream()
			.collect(Collectors.toMap(RoleEntity::getId, RoleEntity::getCode));
		return this.userRoleRepository.findByIdUserIdIn(userIds)
			.stream()
			.filter(link -> codeByRoleId.containsKey(link.getId().getRoleId()))
			.collect(Collectors.groupingBy(link -> link.getId().getUserId(),
					Collectors.mapping(link -> codeByRoleId.get(link.getId().getRoleId()),
							Collectors.collectingAndThen(Collectors.toList(),
									list -> list.stream().sorted(Comparator.comparing(Enum::name)).toList()))));
	}

	private Map<String, List<String>> resolveHouseIdsByUserIds(List<String> userIds) {
		if (userIds.isEmpty()) {
			return Map.of();
		}
		return this.userHouseAssignmentRepository.findByIdUserIdIn(userIds)
			.stream()
			.collect(Collectors
				.groupingBy(link -> link.getId().getUserId(), Collectors.mapping(link -> link.getId().getHouseId(),
						Collectors.collectingAndThen(Collectors.toList(), list -> list.stream().sorted().toList()))));
	}

	private UserProfileResponse toProfileResponse(UserEntity user, List<RoleCode> roles, List<String> houseIds) {
		return new UserProfileResponse(user.getId(), user.getUsername(), user.getEmail(), user.getFullName(),
				user.getPhone(), user.getAvatarUrl(), user.isActive(), user.isLocked(), roles, houseIds,
				user.getLastLoginAt(), user.getCreatedAt());
	}

}
