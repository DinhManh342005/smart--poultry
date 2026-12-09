package com.example.poultry.common.security;

import java.util.Set;

public record CurrentUser(String userId, String username, Set<String> roles) {

	public boolean hasRole(String roleCode) {
		return this.roles != null && this.roles.contains(roleCode);
	}

}
