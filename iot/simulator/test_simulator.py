"""Unit tests for the 1-command Smart Poultry IoT simulator (P2-TV3-02, P2-TV3-03)."""

from __future__ import annotations

import json
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer

from run_scenario import (
    SAFE_STATE_FAN_SPEED_PCT,
    DeviceRuntimeState,
    build_ack_payload,
    build_telemetry_payload,
    fetch_simulation_clock_iso,
    generate_zone_readings,
    parse_simulation_clock_response,
)


class SimulatorScenarioTests(unittest.TestCase):
    def test_normal_scenario_matches_v1_contract(self) -> None:
        readings = generate_zone_readings("normal", 0, "ZONE_A")
        self.assertIsNotNone(readings)
        assert readings is not None
        metrics = {r["metric"]: r for r in readings}
        self.assertEqual(metrics["TEMPERATURE"]["unit"], "CEL")
        self.assertEqual(metrics["HUMIDITY"]["unit"], "PERCENT")
        self.assertEqual(metrics["AIR_QUALITY"]["unit"], "INDEX")
        self.assertEqual(metrics["NH3"]["unit"], "PPM")
        self.assertTrue(all(r["quality"] == "GOOD" for r in readings))

        payload = build_telemetry_payload("ESP32_POULTRY_01", "HOUSE_01", "ZONE_A", readings)
        self.assertEqual(payload["sourceType"], "SIMULATED")
        self.assertTrue(payload["measuredAt"].endswith("Z"))
        self.assertIn("ESP32_POULTRY_01-ZONE_A-", payload["messageId"])

    def test_overheat_scenario_ramps_into_critical_range(self) -> None:
        early = generate_zone_readings("overheat", 0, "ZONE_A")
        late = generate_zone_readings("overheat", 10, "ZONE_A")
        assert early is not None and late is not None
        early_temp = next(r["value"] for r in early if r["metric"] == "TEMPERATURE")
        late_temp = next(r["value"] for r in late if r["metric"] == "TEMPERATURE")
        late_nh3 = next(r["value"] for r in late if r["metric"] == "NH3")
        self.assertGreater(late_temp, early_temp)
        self.assertGreater(late_temp, 37.0)
        self.assertGreater(late_nh3, 30.0)

    def test_cold_scenario_and_heater_commands(self) -> None:
        early = generate_zone_readings("cold", 0, "ZONE_A")
        late = generate_zone_readings("cold", 8, "ZONE_A")
        assert early is not None and late is not None
        early_temp = next(r["value"] for r in early if r["metric"] == "TEMPERATURE")
        late_temp = next(r["value"] for r in late if r["metric"] == "TEMPERATURE")
        self.assertLess(early_temp, 18.0)
        self.assertLess(late_temp, 15.0)

        state = DeviceRuntimeState()
        ok_on, err_on = state.apply_command(
            {"commandType": "TURN_ON", "desiredState": {"targetC": 20.0}, "idempotencyKey": "htr-1"},
            is_heater=True,
        )
        self.assertTrue(ok_on)
        self.assertIsNone(err_on)
        self.assertTrue(state.heater_on)

        ok_target, _ = state.apply_command(
            {"commandType": "SET_TARGET", "desiredState": {"power": "ON", "targetC": 30}, "idempotencyKey": "htr-2"},
            is_heater=True,
        )
        self.assertTrue(ok_target)
        self.assertTrue(state.heater_on)

        ok_bad, reason = state.apply_command(
            {"commandType": "SET_TARGET", "desiredState": {"targetC": 60}, "idempotencyKey": "htr-3"},
            is_heater=True,
        )
        self.assertFalse(ok_bad)
        self.assertIsNotNone(reason)

        ok_off, _ = state.apply_command(
            {"commandType": "TURN_OFF", "desiredState": {}, "idempotencyKey": "htr-4"},
            is_heater=True,
        )
        self.assertTrue(ok_off)
        self.assertFalse(state.heater_on)

    def test_sensor_fault_emits_bad_quality_then_disconnects(self) -> None:
        bad_readings = generate_zone_readings("sensor-fault", 0, "ZONE_A")
        self.assertIsNotNone(bad_readings)
        assert bad_readings is not None
        self.assertTrue(all(r["quality"] == "BAD" for r in bad_readings))

        disconnected = generate_zone_readings("sensor-fault", 2, "ZONE_A")
        self.assertIsNone(disconnected)

    def test_command_execution_idempotency_and_bounds(self) -> None:
        state = DeviceRuntimeState()
        ok, err = state.apply_command(
            {"commandType": "SET_SPEED", "desiredState": {"speed": 75}, "idempotencyKey": "k-1"}
        )
        self.assertTrue(ok)
        self.assertIsNone(err)
        self.assertTrue(state.fan_on)
        self.assertEqual(state.fan_speed, 75)

        # Duplicate idempotencyKey must not fail or alter state
        ok_dup, _ = state.apply_command(
            {"commandType": "SET_SPEED", "desiredState": {"speed": 10}, "idempotencyKey": "k-1"}
        )
        self.assertTrue(ok_dup)
        self.assertEqual(state.fan_speed, 75)

        # Out-of-bounds speed rejected with FAILED ACK payload
        ok_bad, reason = state.apply_command(
            {"commandType": "SET_SPEED", "desiredState": {"speed": 150}, "idempotencyKey": "k-2"}
        )
        self.assertFalse(ok_bad)
        self.assertIsNotNone(reason)
        ack = build_ack_payload(ok_bad, state, reason)
        self.assertEqual(ack["status"], "FAILED")
        self.assertIn("failureReason", ack)

    def test_watchdog_enters_and_exits_safe_state(self) -> None:
        state = DeviceRuntimeState(last_backend_contact_ts=100.0)
        state.heater_on = True

        # Backend timeout -> safe-state turns fan ON 50% and heater OFF
        msg = state.evaluate_watchdog(now_mono=200.0, watchdog_timeout_sec=90.0, check_backend=True)
        self.assertIsNotNone(msg)
        self.assertTrue(state.safe_state_active)
        self.assertEqual(state.safe_state_reason, "BACKEND_WATCHDOG_TIMEOUT")
        self.assertTrue(state.fan_on)
        self.assertEqual(state.fan_speed, SAFE_STATE_FAN_SPEED_PCT)
        self.assertFalse(state.heater_on)

        # Recovery when backend contact resumes
        state.last_backend_contact_ts = 205.0
        exit_msg = state.evaluate_watchdog(now_mono=210.0, watchdog_timeout_sec=90.0, check_backend=True)
        self.assertIsNotNone(exit_msg)
        self.assertFalse(state.safe_state_active)

        # Consecutive sensor faults -> safe-state
        state.consecutive_sensor_faults = 3
        fault_msg = state.evaluate_watchdog(now_mono=215.0, watchdog_timeout_sec=90.0, check_backend=True)
        self.assertIsNotNone(fault_msg)
        self.assertTrue(state.safe_state_active)
        self.assertEqual(state.safe_state_reason, "CONSECUTIVE_SENSOR_FAULT")

    def test_parse_simulation_clock_response_and_http_sync(self) -> None:
        parsed = parse_simulation_clock_response(
            {
                "success": True,
                "data": {
                    "mode": "SIMULATED",
                    "simulated": True,
                    "currentTime": "2026-12-25T08:30:00+00:00",
                    "simulationDate": "2026-12-25",
                },
            }
        )
        self.assertEqual(parsed, ("2026-12-25T08:30:00Z", "SIMULATED", True))
        self.assertIsNone(parse_simulation_clock_response({"success": False}))

        class ClockHandler(BaseHTTPRequestHandler):
            def do_GET(self) -> None:  # noqa: N802
                if self.path == "/api/v1/simulation/clock":
                    body = json.dumps(
                        {
                            "success": True,
                            "data": {
                                "mode": "SIMULATED",
                                "simulated": True,
                                "currentTime": "2026-12-28T12:00:00Z",
                            },
                        }
                    ).encode("utf-8")
                    self.send_response(200)
                    self.send_header("Content-Type", "application/json")
                    self.send_header("Content-Length", str(len(body)))
                    self.end_headers()
                    self.wfile.write(body)
                else:
                    self.send_response(404)
                    self.end_headers()

            def log_message(self, format: str, *args: object) -> None:  # noqa: A002
                return

        server = HTTPServer(("127.0.0.1", 0), ClockHandler)
        port = server.server_address[1]
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            iso_time, mode, is_sim = fetch_simulation_clock_iso(f"http://127.0.0.1:{port}", "tok")
            self.assertEqual(iso_time, "2026-12-28T12:00:00Z")
            self.assertEqual(mode, "SIMULATED")
            self.assertTrue(is_sim)
        finally:
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    unittest.main()
