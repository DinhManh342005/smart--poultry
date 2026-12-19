package com.example.poultry.identity.service;

import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import com.example.poultry.common.exception.BusinessException;
import com.example.poultry.common.exception.ErrorCode;
import com.example.poultry.common.security.CurrentUser;
import com.example.poultry.common.security.HouseAccessService;
import com.example.poultry.common.security.SecurityUtils;
import com.example.poultry.identity.domain.RoleCode;
import com.example.poultry.identity.repository.UserHouseAssignmentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserHouseAccessService implements HouseAccessService {

	private final UserHouseAssignmentRepository userHouseAssignmentRepository;

	public UserHouseAccessService(UserHouseAssignmentRepository userHouseAssignmentRepository) {
		this.userHouseAssignmentRepository = userHouseAssignmentRepository;
	}

	@Override
	public boolean isHouseScopedUser() {
		return SecurityUtils.getCurrentUserOptional().map(this::isScoped).orElse(false);
	}

	@Override
	@Transactional(readOnly = true)
	public Set<String> getAssignedHouseIds() {
		return SecurityUtils.getCurrentUserOptional()
			.map(user -> this.userHouseAssignmentRepository.findByIdUserId(user.userId())
				.stream()
				.map(link -> link.getId().getHouseId())
				.collect(Collectors.toUnmodifiableSet()))
			.orElse(Set.of());
	}

	@Override
	@Transactional(readOnly = true)
	public void requireHouseAccess(String houseId) {
		Optional<CurrentUser> currentOpt = SecurityUtils.getCurrentUserOptional();
		if (currentOpt.isEmpty() || !isScoped(currentOpt.get())) {
			return;
		}
		if (houseId == null || houseId.isBlank() || !getAssignedHouseIds().contains(houseId.trim())) {
			throw new BusinessException(ErrorCode.FORBIDDEN,
					"You do not have permission to access resources for this house");
		}
	}

	@Override
	@Transactional(readOnly = true)
	public void requireOwnedOrAssignedHouseAccess(String houseId, String ownerUserId) {
		Optional<CurrentUser> currentOpt = SecurityUtils.getCurrentUserOptional();
		if (currentOpt.isEmpty() || !isScoped(currentOpt.get())) {
			return;
		}
		CurrentUser user = currentOpt.get();
		if (houseId != null && !houseId.isBlank()) {
			if (!getAssignedHouseIds().contains(houseId.trim())) {
				throw new BusinessException(ErrorCode.FORBIDDEN,
						"You do not have permission to access resources for this house");
			}
			return;
		}
		if (ownerUserId == null || !ownerUserId.equals(user.userId())) {
			throw new BusinessException(ErrorCode.FORBIDDEN, "You do not have permission to access this resource");
		}
	}

	private boolean isScoped(CurrentUser user) {
		return !user.hasRole(RoleCode.ADMIN.name()) && !user.hasRole(RoleCode.FARM_MANAGER.name());
	}

}
