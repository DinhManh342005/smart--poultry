package com.example.poultry.identity.dto.response;

import java.util.List;

import com.example.poultry.identity.domain.RoleCode;

public record AuthUserSummaryResponse(String id, String username, List<RoleCode> roles) {

}
