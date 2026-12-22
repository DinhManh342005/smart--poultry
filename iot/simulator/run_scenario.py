#!/usr/bin/env python3
"""Smart Poultry 1-Command IoT Telemetry, Command-ACK & Safe-State Simulator.

Implements P2-TV3-01, P2-TV3-02, and P2-TV3-03 with zero third-party dependencies:
  - 3 reproducible scenarios: `normal`, `overheat`, `sensor-fault`
  - Strict TELEMETRY_CONTRACT.md v1.0 & COMMAND_CONTRACT.md v1.0 compliance
  - Sends `X-Device-Token` and `ngrok-skip-browser-warning: true`
  - Polls pending commands, deduplicates by `idempotencyKey`, and posts ACK
  - Local Watchdog Safe-State (DEC-015) on backend timeout or consecutive sensor faults
"""

from __future__ import annotations

import argparse
import json
import math
import os
import sys
import time
import urllib.error
import urllib.request
import uuid
from collections import deque
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any

DEFAULT_BASE_URL = "http://localhost:8080"
DEFAULT_DEVICE_ID = "ESP32_POULTRY_01"
DEFAULT_HOUSE_ID = "HOUSE_01"
DEFAULT_TOKEN = "local-dev-device-token-change-in-env"
ZONES = ("ZONE_A", "ZONE_B")

SAFE_STATE_FAN_SPEED_PCT = 50
SENSOR_FAULT_SAFE_THRESHOLD = 3
DEFAULT_WATCHDOG_TIMEOUT_SEC = 90.0


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse_simulation_clock_response(resp: dict[str, Any] | str) -> tuple[str, str, bool] | None:
    """Extract (iso_utc_time, mode, simulated) from GET /api/v1/simulation/clock response."""
    if not isinstance(resp, dict) or resp.get("success") is not True:
        return None
    data = resp.get("data")
    if not isinstance(data, dict):
        return None
    raw_time = data.get("currentTime")
    if not isinstance(raw_time, str) or not raw_time.strip():
        return None
    normalized = raw_time.strip()
    if normalized.endswith("+00:00"):
        normalized = normalized[:-6] + "Z"
    mode = str(data.get("mode") or "REAL_TIME")
    simulated = bool(data.get("simulated", False))
    return normalized, mode, simulated


def fetch_simulation_clock_iso(base_url: str, token: str, timeout_sec: float = 5.0) -> tuple[str, str, bool]:
    """Query Backend GET /api/v1/simulation/clock (DEC-011); fall back to local UTC if unavailable."""
    clock_url = f"{base_url.rstrip('/')}/api/v1/simulation/clock"
    status, resp = http_json_request("GET", clock_url, token, timeout_sec=timeout_sec)
    if 200 <= status < 300:
        parsed = parse_simulation_clock_response(resp)
        if parsed is not None:
            return parsed
    return utc_now_iso(), "LOCAL_FALLBACK", False


@dataclass
class DeviceRuntimeState:
    fan_on: bool = False
    fan_speed: int = 0
    heater_on: bool = False
    safe_state_active: bool = False
    safe_state_reason: str = "NONE"
    consecutive_sensor_faults: int = 0
    last_backend_contact_ts: float = field(default_factory=time.monotonic)
    executed_keys: deque[str] = field(default_factory=lambda: deque(maxlen=16))

    def enter_safe_state(self, reason: str) -> bool:
        changed = (not self.safe_state_active) or (self.safe_state_reason != reason)
        self.safe_state_active = True
        self.safe_state_reason = reason
        # Safe-state policy (DEC-015): keep ventilation at safe 50%, turn off heater.
        self.fan_on = True
        self.fan_speed = SAFE_STATE_FAN_SPEED_PCT
        self.heater_on = False
        return changed

    def exit_safe_state(self) -> bool:
        if not self.safe_state_active:
            return False
        self.safe_state_active = False
        self.safe_state_reason = "NONE"
        return True

    def evaluate_watchdog(self, now_mono: float, watchdog_timeout_sec: float, check_backend: bool) -> str | None:
        if self.consecutive_sensor_faults >= SENSOR_FAULT_SAFE_THRESHOLD:
            if self.enter_safe_state("CONSECUTIVE_SENSOR_FAULT"):
                return f"[SAFE ] ENTER SAFE-STATE (CONSECUTIVE_SENSOR_FAULT) -> FAN=ON {self.fan_speed}%, HEATER=OFF"
            return None
        if check_backend and (now_mono - self.last_backend_contact_ts) >= watchdog_timeout_sec:
            if self.enter_safe_state("BACKEND_WATCHDOG_TIMEOUT"):
                return f"[SAFE ] ENTER SAFE-STATE (BACKEND_WATCHDOG_TIMEOUT) -> FAN=ON {self.fan_speed}%, HEATER=OFF"
            return None
        if self.exit_safe_state():
            return "[SAFE ] EXIT SAFE-STATE -> normal control resumed"
        return None

    def apply_command(self, cmd: dict[str, Any], is_heater: bool = False) -> tuple[bool, str | None]:
        cmd_type = str(cmd.get("commandType", "")).upper()
        desired = cmd.get("desiredState") or {}
        idem_key = str(cmd.get("idempotencyKey") or "")

        if idem_key and idem_key in self.executed_keys:
            return True, None

        if is_heater:
            if cmd_type == "TURN_ON":
                self.heater_on = True
            elif cmd_type == "TURN_OFF":
                self.heater_on = False
            elif cmd_type == "SET_TARGET":
                raw_target = desired.get("targetC")
                if raw_target is not None:
                    if not isinstance(raw_target, (int, float)) or isinstance(raw_target, bool):
                        return False, "Invalid numeric targetC in desiredState"
                    if raw_target < 10.0 or raw_target > 45.0:
                        return False, f"targetC {raw_target} out of safe bounds (10..45)"
                self.heater_on = str(desired.get("power", "ON")).upper() != "OFF"
            else:
                return False, f"Unsupported heater commandType: {cmd_type}"
            if idem_key:
                self.executed_keys.append(idem_key)
            return True, None

        if cmd_type == "TURN_ON":
            self.fan_on = True
            self.fan_speed = 100
        elif cmd_type == "TURN_OFF":
            self.fan_on = False
            self.fan_speed = 0
        elif cmd_type == "SET_SPEED":
            raw_speed = desired.get("speed")
            if not isinstance(raw_speed, (int, float)) or isinstance(raw_speed, bool):
                return False, "Missing numeric speed in desiredState"
            speed = int(round(raw_speed))
            if speed < 0 or speed > 100:
                return False, f"Speed {speed} out of hard bounds (0..100)"
            self.fan_speed = speed
            self.fan_on = speed > 0
        elif cmd_type == "CALIBRATE":
            self.consecutive_sensor_faults = 0
        else:
            return False, f"Unsupported commandType: {cmd_type}"

        if idem_key:
            self.executed_keys.append(idem_key)
        return True, None

    def actual_state_dict(self) -> dict[str, Any]:
        return {
            "fanOn": self.fan_on,
            "speed": self.fan_speed,
            "heaterOn": self.heater_on,
            "safeState": self.safe_state_active,
        }


def generate_zone_readings(scenario: str, cycle_index: int, zone_id: str) -> list[dict[str, Any]] | None:
    """Return telemetry readings[] for one zone, or None when simulating total disconnect."""
    zone_offset = 0.4 if zone_id == "ZONE_B" else 0.0
    wave = math.sin(cycle_index * 0.6 + (0.8 if zone_id == "ZONE_B" else 0.0))

    if scenario == "normal":
        temp = round(27.4 + 0.8 * wave + zone_offset, 1)
        hum = round(62.0 + 3.0 * wave, 1)
        aqi = int(round(130 + 18 * wave))
        nh3 = round(10.5 + 2.0 * wave, 1)
        return [
            {"metric": "TEMPERATURE", "value": temp, "unit": "CEL", "quality": "GOOD"},
            {"metric": "HUMIDITY", "value": hum, "unit": "PERCENT", "quality": "GOOD"},
            {"metric": "AIR_QUALITY", "value": aqi, "unit": "INDEX", "quality": "GOOD"},
            {"metric": "NH3", "value": nh3, "unit": "PPM", "quality": "GOOD"},
        ]

    if scenario == "overheat":
        # Ramp progressively from ATTENTION (~31.5 C, NH3 ~18 ppm) into CRITICAL (>37.5 C, NH3 >30 ppm)
        progress = min(cycle_index, 10)
        temp = round(31.5 + progress * 0.8 + zone_offset, 1)
        hum = round(70.0 + progress * 1.4, 1)
        aqi = int(round(190 + progress * 18))
        nh3 = round(18.0 + progress * 2.1, 1)
        return [
            {"metric": "TEMPERATURE", "value": temp, "unit": "CEL", "quality": "GOOD"},
            {"metric": "HUMIDITY", "value": hum, "unit": "PERCENT", "quality": "GOOD"},
            {"metric": "AIR_QUALITY", "value": aqi, "unit": "INDEX", "quality": "GOOD"},
            {"metric": "NH3", "value": nh3, "unit": "PPM", "quality": "GOOD"},
        ]

    if scenario == "cold":
        # Drop progressively from ~17.5 C into CRITICAL low temperature (<15.0 C) to test heater activation
        progress = min(cycle_index, 10)
        temp = round(17.5 - progress * 0.4 + zone_offset, 1)
        hum = round(60.0 + 1.5 * wave, 1)
        aqi = int(round(105 + 10 * wave))
        nh3 = round(9.5 + 1.2 * wave, 1)
        return [
            {"metric": "TEMPERATURE", "value": temp, "unit": "CEL", "quality": "GOOD"},
            {"metric": "HUMIDITY", "value": hum, "unit": "PERCENT", "quality": "GOOD"},
            {"metric": "AIR_QUALITY", "value": aqi, "unit": "INDEX", "quality": "GOOD"},
            {"metric": "NH3", "value": nh3, "unit": "PPM", "quality": "GOOD"},
        ]

    if scenario == "sensor-fault":
        # First 2 cycles publish explicit BAD quality to trigger Backend DATA_QUALITY alert;
        # subsequent cycles simulate total sensor disconnect (no fake numeric values published).
        if cycle_index < 2:
            return [
                {"metric": "TEMPERATURE", "value": 25.0, "unit": "CEL", "quality": "BAD"},
                {"metric": "HUMIDITY", "value": 50.0, "unit": "PERCENT", "quality": "BAD"},
            ]
        return None

    raise ValueError(f"Unsupported scenario: {scenario}")


def build_telemetry_payload(
    device_id: str,
    house_id: str,
    zone_id: str,
    readings: list[dict[str, Any]],
    measured_at: str | None = None,
    message_id: str | None = None,
) -> dict[str, Any]:
    return {
        "deviceId": device_id,
        "houseId": house_id,
        "zoneId": zone_id,
        "messageId": message_id or f"{device_id}-{zone_id}-{uuid.uuid4().hex[:12]}",
        "measuredAt": measured_at or utc_now_iso(),
        "sourceType": "SIMULATED",
        "readings": readings,
    }


def build_ack_payload(ok: bool, state: DeviceRuntimeState, failure_reason: str | None = None) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "status": "ACKNOWLEDGED" if ok else "FAILED",
        "actualState": state.actual_state_dict(),
        "executedAt": utc_now_iso(),
    }
    if not ok:
        payload["failureReason"] = failure_reason or "Command execution failed"
    return payload


def http_json_request(
    method: str,
    url: str,
    token: str,
    body: dict[str, Any] | None = None,
    timeout_sec: float = 10.0,
) -> tuple[int, dict[str, Any] | str]:
    headers = {
        "Accept": "application/json",
        "X-Device-Token": token,
        "ngrok-skip-browser-warning": "true",
    }
    data_bytes = None
    if body is not None:
        headers["Content-Type"] = "application/json"
        data_bytes = json.dumps(body).encode("utf-8")

    req = urllib.request.Request(url=url, data=data_bytes, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
            try:
                return resp.status, json.loads(raw)
            except json.JSONDecodeError:
                return resp.status, raw
    except urllib.error.HTTPError as exc:
        raw = exc.read().decode("utf-8", errors="replace")
        try:
            return exc.code, json.loads(raw)
        except json.JSONDecodeError:
            return exc.code, raw
    except Exception as exc:  # noqa: BLE001
        return -1, str(exc)


def poll_and_ack_commands(
    base_url: str,
    device_id: str,
    token: str,
    state: DeviceRuntimeState,
    dry_run: bool,
    is_heater: bool = False,
) -> bool:
    if dry_run or not device_id:
        return True
    poll_url = f"{base_url}/api/v1/devices/{device_id}/commands/pending"
    status, resp = http_json_request("GET", poll_url, token)
    if status == 404 and is_heater:
        return True
    if not (200 <= status < 300) or not isinstance(resp, dict):
        print(f"[POLL ][{device_id}] FAIL HTTP {status}: {resp}")
        return False

    state.last_backend_contact_ts = time.monotonic()
    commands = resp.get("data") or []
    for cmd in commands:
        cmd_id = cmd.get("commandId")
        if not cmd_id:
            continue
        ok, failure_reason = state.apply_command(cmd, is_heater=is_heater)
        if is_heater:
            print(
                f"[ACT  ][{device_id}] cmd={cmd_id} type={cmd.get('commandType')} -> "
                f"HEATER={'ON' if state.heater_on else 'OFF'}"
            )
        else:
            print(
                f"[ACT  ][{device_id}] cmd={cmd_id} type={cmd.get('commandType')} -> "
                f"FAN={'ON' if state.fan_on else 'OFF'} ({state.fan_speed}%)"
            )
        ack_url = f"{base_url}/api/v1/devices/{device_id}/commands/{cmd_id}/ack"
        ack_body = build_ack_payload(ok, state, failure_reason)
        ack_status, ack_resp = http_json_request("POST", ack_url, token, ack_body)
        print(f"[ACK  ][{device_id}] cmd={cmd_id} status={ack_body['status']} -> HTTP {ack_status} {ack_resp}")
    return True


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Smart Poultry 1-command IoT simulator (P2-TV3-02)")
    parser.add_argument(
        "--scenario",
        choices=("normal", "overheat", "cold", "sensor-fault"),
        default="normal",
        help="Simulation scenario: normal | overheat | cold | sensor-fault",
    )
    parser.add_argument("--base-url", default=os.environ.get("BACKEND_BASE_URL", DEFAULT_BASE_URL))
    parser.add_argument("--device-id", default=os.environ.get("IOT_DEVICE_ID", DEFAULT_DEVICE_ID))
    parser.add_argument(
        "--heater-device-id",
        default=os.environ.get("IOT_HEATER_DEVICE_ID", "HEATER_01"),
        help="Optional heater actuator deviceCode to poll/ACK alongside the fan gateway (set empty to skip)",
    )
    parser.add_argument("--house-id", default=os.environ.get("IOT_HOUSE_ID", DEFAULT_HOUSE_ID))
    parser.add_argument("--token", default=os.environ.get("IOT_DEVICE_TOKEN", DEFAULT_TOKEN))
    parser.add_argument("--cycles", type=int, default=12, help="Number of cycles (0 = run forever)")
    parser.add_argument("--interval", type=float, default=5.0, help="Seconds between cycles")
    parser.add_argument(
        "--watchdog-timeout",
        type=float,
        default=DEFAULT_WATCHDOG_TIMEOUT_SEC,
        help="Backend contact timeout in seconds before entering Safe-State",
    )
    parser.add_argument(
        "--use-sim-clock",
        action="store_true",
        help="Sync measuredAt from Backend GET /api/v1/simulation/clock (DEC-011)",
    )
    parser.add_argument("--dry-run", action="store_true", help="Print JSON payloads without HTTP calls")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    base_url = args.base_url.rstrip("/")
    state = DeviceRuntimeState()

    print(
        f"=== Smart Poultry IoT Simulator | scenario={args.scenario} | device={args.device_id} "
        f"| house={args.house_id} | target={base_url} | useSimClock={args.use_sim_clock} | dryRun={args.dry_run} ==="
    )

    cycle = 0
    try:
        while args.cycles == 0 or cycle < args.cycles:
            if args.use_sim_clock and not args.dry_run:
                cycle_measured_at, clock_mode, is_sim = fetch_simulation_clock_iso(base_url, args.token)
                print(
                    f"\n--- Cycle {cycle + 1} (simClock={cycle_measured_at} mode={clock_mode} simulated={is_sim}) ---"
                )
            else:
                cycle_measured_at = utc_now_iso()
                print(f"\n--- Cycle {cycle + 1} ({cycle_measured_at}) ---")
            for zone_id in ZONES:
                readings = generate_zone_readings(args.scenario, cycle, zone_id)
                if readings is None:
                    state.consecutive_sensor_faults += 1
                    print(
                        f"[WARN ][{zone_id}] Sensor disconnected -> skip telemetry "
                        f"(faultStreak={state.consecutive_sensor_faults})"
                    )
                    continue

                if all(item.get("quality") == "BAD" for item in readings):
                    state.consecutive_sensor_faults += 1
                else:
                    state.consecutive_sensor_faults = 0

                payload = build_telemetry_payload(
                    args.device_id,
                    args.house_id,
                    zone_id,
                    readings,
                    measured_at=cycle_measured_at,
                )
                if args.dry_run:
                    print(f"[DRY  ][{zone_id}] {json.dumps(payload, ensure_ascii=False)}")
                else:
                    tel_url = f"{base_url}/api/v1/iot/telemetry"
                    status, resp = http_json_request("POST", tel_url, args.token, payload)
                    if 200 <= status < 300:
                        state.last_backend_contact_ts = time.monotonic()
                        print(f"[SEND ][{zone_id}] OK HTTP {status}: {resp}")
                    else:
                        print(f"[SEND ][{zone_id}] FAIL HTTP {status}: {resp}")

            poll_and_ack_commands(base_url, args.device_id, args.token, state, args.dry_run, is_heater=False)
            if args.heater_device_id:
                poll_and_ack_commands(
                    base_url, args.heater_device_id, args.token, state, args.dry_run, is_heater=True
                )

            safe_msg = state.evaluate_watchdog(
                now_mono=time.monotonic(),
                watchdog_timeout_sec=args.watchdog_timeout,
                check_backend=not args.dry_run,
            )
            if safe_msg:
                print(safe_msg)

            cycle += 1
            if args.cycles == 0 or cycle < args.cycles:
                time.sleep(max(0.1, args.interval))
    except KeyboardInterrupt:
        print("\n[SIM  ] Stopped by user.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
