package com.example.poultry.simulation.service;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;

import com.example.poultry.audit.domain.AuditActorType;
import com.example.poultry.audit.domain.AuditOutcome;
import com.example.poultry.audit.service.AuditPublisher;
import com.example.poultry.audit.service.AuditPublisher.AuditEventDraft;
import com.example.poultry.common.security.SecurityUtils;
import com.example.poultry.simulation.domain.SimulationClockMode;
import com.example.poultry.simulation.dto.request.UpdateSimulationClockRequest;
import com.example.poultry.simulation.dto.response.SimulationClockResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Global demo simulation clock (DEC-011). Defaults to REALTIME; when switched to
 * SIMULATED, flock age calculations, simulator telemetry timestamps, and reports can
 * fast-forward reproducibly while guaranteeing SIMULATED data provenance.
 */
@Service
public class SimulationClockService {

	private static final Logger log = LoggerFactory.getLogger(SimulationClockService.class);

	private final AtomicReference<ClockState> stateRef = new AtomicReference<>(ClockState.realtime(null, null));

	private final AuditPublisher auditPublisher;

	public SimulationClockService(AuditPublisher auditPublisher) {
		this.auditPublisher = auditPublisher;
	}

	public boolean isSimulated() {
		return this.stateRef.get().mode() == SimulationClockMode.SIMULATED;
	}

	public Instant currentInstant() {
		return computeCurrentInstant(this.stateRef.get(), Instant.now());
	}

	public LocalDate currentBusinessDate() {
		return currentInstant().atZone(ZoneOffset.UTC).toLocalDate();
	}

	public SimulationClockResponse getClock() {
		Instant realNow = Instant.now();
		return toResponse(this.stateRef.get(), realNow);
	}

	public SimulationClockResponse updateClock(UpdateSimulationClockRequest request) {
		String actorId = SecurityUtils.requireCurrentUser().userId();
		Instant realNow = Instant.now();
		ClockState previous = this.stateRef.get();
		Instant previousEffective = computeCurrentInstant(previous, realNow);

		ClockState next;
		if (request.mode() == SimulationClockMode.REALTIME) {
			next = ClockState.realtime(actorId, realNow);
		}
		else {
			Instant baseInstant;
			if (request.simulatedAt() != null) {
				baseInstant = request.simulatedAt();
			}
			else if (request.simulationDate() != null) {
				baseInstant = request.simulationDate().atTime(12, 0).toInstant(ZoneOffset.UTC);
			}
			else {
				baseInstant = previousEffective;
			}

			if (request.advanceDays() != null) {
				baseInstant = baseInstant.plus(Duration.ofDays(request.advanceDays()));
			}
			if (request.advanceMinutes() != null) {
				baseInstant = baseInstant.plus(Duration.ofMinutes(request.advanceMinutes()));
			}

			double multiplier = request.speedMultiplier() != null ? request.speedMultiplier()
					: (previous.mode() == SimulationClockMode.SIMULATED ? previous.speedMultiplier() : 1.0);
			next = new ClockState(SimulationClockMode.SIMULATED, baseInstant, realNow, multiplier, actorId, realNow);
		}

		this.stateRef.set(next);
		SimulationClockResponse response = toResponse(next, realNow);

		Map<String, Object> beforeState = new LinkedHashMap<>();
		beforeState.put("mode", previous.mode().name());
		beforeState.put("currentTime", previousEffective.toString());
		beforeState.put("speedMultiplier", previous.speedMultiplier());

		Map<String, Object> afterState = new LinkedHashMap<>();
		afterState.put("mode", response.mode().name());
		afterState.put("currentTime", response.currentTime().toString());
		afterState.put("simulationDate", response.simulationDate().toString());
		afterState.put("speedMultiplier", response.speedMultiplier());

		this.auditPublisher.recordAudit(new AuditEventDraft(actorId, AuditActorType.USER, "SIMULATION_CLOCK_UPDATED",
				"SIMULATION_CLOCK", "global", beforeState, afterState, AuditOutcome.SUCCESS, null));
		log.info("Updated simulation clock to mode={} currentTime={} speed={}x by {}", response.mode(),
				response.currentTime(), response.speedMultiplier(), actorId);
		return response;
	}

	public void resetToRealtime() {
		this.stateRef.set(ClockState.realtime(null, Instant.now()));
	}

	private Instant computeCurrentInstant(ClockState state, Instant realNow) {
		if (state.mode() == SimulationClockMode.REALTIME) {
			return realNow;
		}
		if (state.speedMultiplier() <= 0.0 || state.anchorRealAt() == null) {
			return state.anchorSimAt();
		}
		long elapsedMillis = Duration.between(state.anchorRealAt(), realNow).toMillis();
		long scaledMillis = Math.round(elapsedMillis * state.speedMultiplier());
		return state.anchorSimAt().plusMillis(scaledMillis);
	}

	private SimulationClockResponse toResponse(ClockState state, Instant realNow) {
		Instant current = computeCurrentInstant(state, realNow);
		LocalDate businessDate = current.atZone(ZoneOffset.UTC).toLocalDate();
		boolean simulated = state.mode() == SimulationClockMode.SIMULATED;
		long offsetSeconds = Duration.between(realNow, current).getSeconds();
		String sourceType = simulated ? "SIMULATED" : "REAL_OBSERVATION";
		return new SimulationClockResponse(state.mode(), simulated, sourceType, current, businessDate, realNow,
				state.speedMultiplier(), offsetSeconds, state.updatedBy(), state.updatedAt());
	}

	private record ClockState(SimulationClockMode mode, Instant anchorSimAt, Instant anchorRealAt,
			double speedMultiplier, String updatedBy, Instant updatedAt) {

		static ClockState realtime(String updatedBy, Instant updatedAt) {
			return new ClockState(SimulationClockMode.REALTIME, null, null, 1.0, updatedBy, updatedAt);
		}

	}

}
