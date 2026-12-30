import { api } from "./client";

export type SimulationClockMode = "REALTIME" | "SIMULATED";

export interface SimulationClockState {
  mode: SimulationClockMode;
  simulated: boolean;
  sourceType: string;
  currentTime: string;
  simulationDate: string;
  realTime: string;
  speedMultiplier: number;
  offsetSeconds: number;
  updatedBy?: string | null;
  updatedAt?: string | null;
}

export interface UpdateSimulationClockInput {
  mode: SimulationClockMode;
  simulatedAt?: string;
  simulationDate?: string;
  advanceDays?: number;
  advanceMinutes?: number;
  speedMultiplier?: number;
}

export function buildDemoSimulationClock(offsetSeconds = 0, mode: SimulationClockMode = "REALTIME"): SimulationClockState {
  const nowMs = Date.now();
  const effectiveMs = mode === "SIMULATED" ? nowMs + offsetSeconds * 1000 : nowMs;
  const iso = new Date(effectiveMs).toISOString();
  return {
    mode,
    simulated: mode === "SIMULATED",
    sourceType: mode === "SIMULATED" ? "SIMULATED" : "REALTIME",
    currentTime: iso,
    simulationDate: iso.slice(0, 10),
    realTime: new Date(nowMs).toISOString(),
    speedMultiplier: 1,
    offsetSeconds: mode === "SIMULATED" ? offsetSeconds : 0,
    updatedBy: "demo",
    updatedAt: new Date(nowMs).toISOString(),
  };
}

export function fetchSimulationClock(): Promise<SimulationClockState> {
  return api.get<SimulationClockState>("/simulation/clock");
}

export function updateSimulationClock(
  input: UpdateSimulationClockInput,
): Promise<SimulationClockState> {
  return api.put<SimulationClockState>("/simulation/clock", input);
}
