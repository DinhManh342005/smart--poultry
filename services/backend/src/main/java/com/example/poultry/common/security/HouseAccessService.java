package com.example.poultry.common.security;

import java.util.Set;

/**
 * Enforces house-level resource authorization for house-scoped roles (e.g. STAFF via
 * user_house_assignments per DEC-020). ADMIN and FARM_MANAGER are unrestricted.
 */
public interface HouseAccessService {

	boolean isHouseScopedUser();

	Set<String> getAssignedHouseIds();

	void requireHouseAccess(String houseId);

	void requireOwnedOrAssignedHouseAccess(String houseId, String ownerUserId);

}
