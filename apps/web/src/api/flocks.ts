import { api } from "./client";
import type {
  CreateFlockDailyRecordInput,
  CreateFlockEventInput,
  CreateFlockInput,
  Flock,
  FlockDailyRecord,
  FlockEvent,
  FlockStatus,
  PageResponse,
  UpdateFlockInput,
} from "./types";

function daysAgoDate(days: number): string {
  const date = new Date(Date.now() - days * 86_400_000);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function hoursAgoIso(hours: number): string {
  return new Date(Date.now() - hours * 3_600_000).toISOString();
}

export const DEMO_FLOCK_LIST: Flock[] = [
  {
    id: "demo-flock-a",
    houseId: "h-a",
    code: "DAN-A-1225",
    breedType: "Ross 308",
    startDate: daysAgoDate(12),
    initialCount: 2000,
    currentCount: 1988,
    ageInDays: 12,
    developmentStage: "BROODING",
    status: "ACTIVE",
    sourceType: "SIMULATED",
    notes: "Đàn úm đợt 12, phân bố đều dưới đèn sưởi.",
  },
  {
    id: "demo-flock-b",
    houseId: "h-b",
    code: "DAN-B-1216",
    breedType: "Cobb 500",
    startDate: daysAgoDate(21),
    initialCount: 2000,
    currentCount: 1965,
    ageInDays: 21,
    developmentStage: "GROWING",
    status: "ACTIVE",
    sourceType: "SIMULATED",
    notes: "Tăng trọng ổn định, đã chuyển cám sinh trưởng.",
  },
  {
    id: "demo-flock-c",
    houseId: "h-c",
    code: "DAN-C-1102",
    breedType: "Ross 308",
    startDate: daysAgoDate(34),
    initialCount: 1500,
    currentCount: 1462,
    ageInDays: 34,
    developmentStage: "FINISHING",
    status: "ACTIVE",
    sourceType: "SIMULATED",
    notes: "Giai đoạn vỗ béo, dự kiến xuất chuồng sau 8 ngày.",
  },
  {
    id: "demo-flock-d-done",
    houseId: "h-d",
    code: "DAN-D-0918",
    breedType: "Cobb 500",
    startDate: daysAgoDate(58),
    initialCount: 1800,
    currentCount: 1744,
    ageInDays: 42,
    developmentStage: "FINISHING",
    status: "COMPLETED",
    sourceType: "SIMULATED",
    completedAt: hoursAgoIso(16 * 24),
    notes: "Đã xuất chuồng hoàn tất, đang vệ sinh sát trùng.",
  },
];

export const DEMO_DAILY_RECORDS: Record<string, FlockDailyRecord[]> = {
  "demo-flock-a": [
    {
      id: "demo-dr-a3",
      flockId: "demo-flock-a",
      recordDate: daysAgoDate(0),
      ageInDays: 12,
      currentCount: 1988,
      averageWeight: "345",
      feedAmount: "72.5",
      waterAmount: "148.0",
      mortalityCount: 1,
      cullCount: 0,
      sourceType: "SIMULATED",
      notes: "Gà ăn khoẻ, nhiệt độ nền ổn định.",
    },
    {
      id: "demo-dr-a2",
      flockId: "demo-flock-a",
      recordDate: daysAgoDate(1),
      ageInDays: 11,
      currentCount: 1989,
      averageWeight: "312",
      feedAmount: "68.0",
      waterAmount: "139.5",
      mortalityCount: 2,
      cullCount: 0,
      sourceType: "SIMULATED",
    },
    {
      id: "demo-dr-a1",
      flockId: "demo-flock-a",
      recordDate: daysAgoDate(2),
      ageInDays: 10,
      currentCount: 1991,
      averageWeight: "280",
      feedAmount: "63.4",
      waterAmount: "128.0",
      mortalityCount: 1,
      cullCount: 1,
      sourceType: "SIMULATED",
    },
    {
      id: "demo-dr-a0b",
      flockId: "demo-flock-a",
      recordDate: daysAgoDate(4),
      ageInDays: 8,
      currentCount: 1994,
      averageWeight: "218",
      feedAmount: "54.2",
      waterAmount: "110.0",
      mortalityCount: 1,
      cullCount: 0,
      sourceType: "SIMULATED",
    },
    {
      id: "demo-dr-a0a",
      flockId: "demo-flock-a",
      recordDate: daysAgoDate(6),
      ageInDays: 6,
      currentCount: 1996,
      averageWeight: "162",
      feedAmount: "45.0",
      waterAmount: "92.0",
      mortalityCount: 2,
      cullCount: 0,
      sourceType: "SIMULATED",
    },
  ],
  "demo-flock-b": [
    {
      id: "demo-dr-b2",
      flockId: "demo-flock-b",
      recordDate: daysAgoDate(0),
      ageInDays: 21,
      currentCount: 1965,
      averageWeight: "890",
      feedAmount: "162.0",
      waterAmount: "315.0",
      mortalityCount: 2,
      cullCount: 0,
      sourceType: "SIMULATED",
      notes: "Bổ sung điện giải buổi trưa.",
    },
    {
      id: "demo-dr-b1",
      flockId: "demo-flock-b",
      recordDate: daysAgoDate(1),
      ageInDays: 20,
      currentCount: 1967,
      averageWeight: "835",
      feedAmount: "155.5",
      waterAmount: "302.0",
      mortalityCount: 1,
      cullCount: 1,
      sourceType: "SIMULATED",
    },
    {
      id: "demo-dr-b0b",
      flockId: "demo-flock-b",
      recordDate: daysAgoDate(3),
      ageInDays: 18,
      currentCount: 1971,
      averageWeight: "720",
      feedAmount: "141.0",
      waterAmount: "276.0",
      mortalityCount: 2,
      cullCount: 0,
      sourceType: "SIMULATED",
    },
    {
      id: "demo-dr-b0a",
      flockId: "demo-flock-b",
      recordDate: daysAgoDate(5),
      ageInDays: 16,
      currentCount: 1974,
      averageWeight: "615",
      feedAmount: "126.0",
      waterAmount: "248.0",
      mortalityCount: 1,
      cullCount: 0,
      sourceType: "SIMULATED",
    },
  ],
  "demo-flock-c": [
    {
      id: "demo-dr-c3",
      flockId: "demo-flock-c",
      recordDate: daysAgoDate(0),
      ageInDays: 34,
      currentCount: 1462,
      averageWeight: "1980",
      feedAmount: "238.0",
      waterAmount: "465.0",
      mortalityCount: 1,
      cullCount: 0,
      sourceType: "SIMULATED",
      notes: "Khối lượng đạt chuẩn Ross 308 ngày 34.",
    },
    {
      id: "demo-dr-c2",
      flockId: "demo-flock-c",
      recordDate: daysAgoDate(2),
      ageInDays: 32,
      currentCount: 1464,
      averageWeight: "1820",
      feedAmount: "226.5",
      waterAmount: "442.0",
      mortalityCount: 1,
      cullCount: 1,
      sourceType: "SIMULATED",
    },
    {
      id: "demo-dr-c1",
      flockId: "demo-flock-c",
      recordDate: daysAgoDate(4),
      ageInDays: 30,
      currentCount: 1467,
      averageWeight: "1655",
      feedAmount: "212.0",
      waterAmount: "415.0",
      mortalityCount: 2,
      cullCount: 0,
      sourceType: "SIMULATED",
    },
  ],
};

export const DEMO_FLOCK_EVENTS: Record<string, FlockEvent[]> = {
  "demo-flock-a": [
    {
      id: "demo-ev-a2",
      flockId: "demo-flock-a",
      eventType: "VACCINATION",
      quantity: 1989,
      occurredAt: hoursAgoIso(28),
      reason: "Nhỏ mắt vắc-xin Gumboro đợt 1",
      sourceType: "SIMULATED",
      performedBy: "demo",
    },
    {
      id: "demo-ev-a1",
      flockId: "demo-flock-a",
      eventType: "MORTALITY",
      quantity: 2,
      occurredAt: hoursAgoIso(52),
      reason: "Gà yếu còi tự nhiên trong tuần đầu",
      sourceType: "SIMULATED",
      performedBy: "demo",
    },
  ],
  "demo-flock-b": [
    {
      id: "demo-ev-b1",
      flockId: "demo-flock-b",
      eventType: "TREATMENT",
      quantity: 1965,
      occurredAt: hoursAgoIso(18),
      reason: "Bổ sung vitamin C + điện giải khi nắng nóng",
      sourceType: "SIMULATED",
      performedBy: "demo",
    },
  ],
};

export interface FlockFilter {
  houseId?: string;
  status?: FlockStatus | "";
  breedType?: string;
  page?: number;
  size?: number;
}

export function buildFlocksQuery(filter: FlockFilter = {}): string {
  const params = new URLSearchParams();
  if (filter.houseId) {
    params.set("houseId", filter.houseId);
  }
  if (filter.status) {
    params.set("status", filter.status);
  }
  if (filter.breedType) {
    params.set("breedType", filter.breedType);
  }
  if (filter.page !== undefined) {
    params.set("page", String(filter.page));
  }
  if (filter.size !== undefined) {
    params.set("size", String(filter.size));
  }
  const query = params.toString();
  return query ? `/flocks?${query}` : "/flocks";
}

export function filterFlocks(
  flocks: Flock[],
  filter: { status?: FlockStatus | ""; houseId?: string },
): Flock[] {
  return flocks.filter((flock) => {
    if (filter.status && flock.status !== filter.status) {
      return false;
    }
    if (filter.houseId && flock.houseId !== filter.houseId) {
      return false;
    }
    return true;
  });
}

export function survivalRatePercent(
  flock: Pick<Flock, "initialCount" | "currentCount">,
): number | null {
  if (flock.initialCount <= 0) {
    return null;
  }
  return Math.max(0, Math.min(100, (flock.currentCount / flock.initialCount) * 100));
}

export async function fetchFlocks(filter: FlockFilter = { page: 0, size: 100 }): Promise<Flock[]> {
  const page = await api.get<PageResponse<Flock>>(buildFlocksQuery(filter));
  return page.content;
}

export function fetchFlock(flockId: string): Promise<Flock> {
  return api.get<Flock>(`/flocks/${flockId}`);
}

export function createFlock(input: CreateFlockInput): Promise<Flock> {
  return api.post<Flock>("/flocks", input);
}

export function updateFlock(flockId: string, input: UpdateFlockInput): Promise<Flock> {
  return api.patch<Flock>(`/flocks/${flockId}`, input);
}

export function completeFlock(flockId: string): Promise<Flock> {
  return api.post<Flock>(`/flocks/${flockId}/complete`);
}

export function fetchDailyRecords(flockId: string): Promise<FlockDailyRecord[]> {
  return api.get<FlockDailyRecord[]>(`/flocks/${flockId}/daily-records`);
}

export function addDailyRecord(
  flockId: string,
  input: CreateFlockDailyRecordInput,
): Promise<FlockDailyRecord> {
  return api.post<FlockDailyRecord>(`/flocks/${flockId}/daily-records`, input);
}

export function fetchFlockEvents(flockId: string): Promise<FlockEvent[]> {
  return api.get<FlockEvent[]>(`/flocks/${flockId}/events`);
}

export function addFlockEvent(flockId: string, input: CreateFlockEventInput): Promise<FlockEvent> {
  return api.post<FlockEvent>(`/flocks/${flockId}/events`, input);
}
