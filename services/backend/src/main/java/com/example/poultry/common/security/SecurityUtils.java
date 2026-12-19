package com.example.poultry.common.security;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import com.example.poultry.common.exception.BusinessException;
import com.example.poultry.common.exception.ErrorCode;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;

public final class SecurityUtils {

	private SecurityUtils() {
	}

	public static Optional<CurrentUser> getCurrentUserOptional() {
		Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
		if (authentication == null || !authentication.isAuthenticated()
				|| !(authentication.getPrincipal() instanceof Jwt jwt)) {
			return Optional.empty();
		}
		String userId = jwt.getSubject();
		String username = jwt.getClaimAsString("username");
		List<String> claimRoles = jwt.getClaimAsStringList("roles");
		Set<String> roles = claimRoles == null ? Set.of() : claimRoles.stream().collect(Collectors.toUnmodifiableSet());
		return Optional.of(new CurrentUser(userId, username, roles));
	}

	public static CurrentUser requireCurrentUser() {
		return getCurrentUserOptional()
			.orElseThrow(() -> new BusinessException(ErrorCode.UNAUTHENTICATED, "Authentication is required"));
	}

}
