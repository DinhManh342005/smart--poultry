package com.example.poultry.iot.dto.response;

import com.example.poultry.iot.domain.CommandStatus;

public record CommandAckResponse(String commandId, CommandStatus status) {

}
