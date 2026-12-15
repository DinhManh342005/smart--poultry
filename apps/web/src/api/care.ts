import { api } from "./client";
import type {
  CareRecord,
  CareSchedule,
  CreateCareRecordInput,
  CreateCareScheduleInput,
  CreateFeedRecordInput,
  CreateVaccinationInput,
  CreateWaterRecordInput,
  FeedRecord,
  FeedType,
  Vaccination,
  WaterRecord,
} from "./types";

function daysAgoDate(days: number): string {
  const date = new Date(Date.now() - days * 86_400_000);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function hoursOffsetIso(hoursOffset: number): string {
  return new Date(Date.now() + hoursOffset * 3_600_000).toISOString();
}

export const DEMO_FEED_TYPES: FeedType[] = [
  {
    id: "demo-ft-starter",
    code: "CAM-UM-01",
    name: "Cám hỗn hợp gà con 0–14 ngày",
    unit: "kg",
    proteinPercent: "21.5",
    energyKcalKg: "3050",
    stage: "STARTER",
    active: true,
  },
  {
    id: "demo-ft-grower",
    code: "CAM-ST-02",
    name: "Cám gà thịt sinh trưởng 15–28 ngày",
    unit: "kg",
    proteinPercent: "19.5",
    energyKcalKg: "3150",
    stage: "GROWER",
    active: true,
  },
];

export const DEMO_FEED_RECORDS: Record<string, FeedRecord[]> = {
  "demo-flock-a": [
    {
      id: "demo-feed-a2",
      flockId: "demo-flock-a",
      feedTypeId: "demo-ft-starter",
      feedTypeName: "Cám hỗn hợp gà con 0–14 ngày",
      recordDate: daysAgoDate(0),
      amount: "72.5",
      unit: "kg",
      sourceType: "SIMULATED",
      notes: "Chia 3 bữa sáng / trưa / chiều.",
    },
    {
      id: "demo-feed-a1",
      flockId: "demo-flock-a",
      feedTypeId: "demo-ft-starter",
      feedTypeName: "Cám hỗn hợp gà con 0–14 ngày",
      recordDate: daysAgoDate(1),
      amount: "68.0",
      unit: "kg",
      sourceType: "SIMULATED",
    },
  ],
  "demo-flock-b": [
    {
      id: "demo-feed-b1",
      flockId: "demo-flock-b",
      feedTypeId: "demo-ft-grower",
      feedTypeName: "Cám gà thịt sinh trưởng 15–28 ngày",
      recordDate: daysAgoDate(0),
      amount: "162.0",
      unit: "kg",
      sourceType: "SIMULATED",
    },
  ],
};

export const DEMO_WATER_RECORDS: Record<string, WaterRecord[]> = {
  "demo-flock-a": [
    {
      id: "demo-water-a2",
      flockId: "demo-flock-a",
      recordDate: daysAgoDate(0),
      amount: "148.0",
      unit: "L",
      sourceType: "SIMULATED",
      notes: "Pha vitamin tổng hợp buổi sáng.",
    },
    {
      id: "demo-water-a1",
      flockId: "demo-flock-a",
      recordDate: daysAgoDate(1),
      amount: "139.5",
      unit: "L",
      sourceType: "SIMULATED",
    },
  ],
  "demo-flock-b": [
    {
      id: "demo-water-b1",
      flockId: "demo-flock-b",
      recordDate: daysAgoDate(0),
      amount: "315.0",
      unit: "L",
      sourceType: "SIMULATED",
      notes: "Pha điện giải giảm stress nhiệt.",
    },
  ],
};

export const DEMO_CARE_SCHEDULES: Record<string, CareSchedule[]> = {
  "demo-flock-a": [
    {
      id: "demo-sched-a1",
      flockId: "demo-flock-a",
      title: "Kiểm tra độ ẩm đệm lót & đảo trấu",
      type: "CLEANING",
      scheduledAt: hoursOffsetIso(3),
      frequency: "DAILY",
      status: "PENDING",
      description: "Kiểm tra khu vực quanh máng uống, rắc thêm trấu khô nếu ẩm.",
      sourceType: "SIMULATED",
    },
    {
      id: "demo-sched-a2",
      flockId: "demo-flock-a",
      title: "Cân mẫu 50 con cuối tuần 2",
      type: "WEIGHING",
      scheduledAt: hoursOffsetIso(24),
      frequency: "WEEKLY",
      status: "PENDING",
      description: "Chọn ngẫu nhiên 3 điểm trong chuồng.",
      sourceType: "SIMULATED",
    },
    {
      id: "demo-sched-a3",
      flockId: "demo-flock-a",
      title: "Phun sát trùng hành lang ngoài chuồng",
      type: "DISINFECTION",
      scheduledAt: hoursOffsetIso(-16),
      frequency: "WEEKLY",
      status: "COMPLETED",
      sourceType: "SIMULATED",
    },
  ],
  "demo-flock-b": [
    {
      id: "demo-sched-b1",
      flockId: "demo-flock-b",
      title: "Kiểm tra hệ thống núm uống",
      type: "WATERING",
      scheduledAt: hoursOffsetIso(-2),
      frequency: "DAILY",
      status: "OVERDUE",
      description: "Xả cặn cuối đường ống nước.",
      sourceType: "SIMULATED",
    },
  ],
};

export const DEMO_CARE_RECORDS: Record<string, CareRecord[]> = {
  "demo-flock-a": [
    {
      id: "demo-crec-a1",
      scheduleId: "demo-sched-a3",
      flockId: "demo-flock-a",
      completedAt: hoursOffsetIso(-15),
      result: "SUCCESS",
      note: "Đã phun sát trùng khu vực cửa ra vào và hành lang.",
      performedBy: "demo",
    },
  ],
};

export const DEMO_VACCINATIONS: Record<string, Vaccination[]> = {
  "demo-flock-a": [
    {
      id: "demo-vac-a2",
      flockId: "demo-flock-a",
      vaccineName: "Gumboro đợt 1",
      vaccineType: "LIVE",
      manufacturer: "Navetco",
      batchNumber: "GB-2612A",
      administeredAt: hoursOffsetIso(-28),
      dosage: "1 giọt / con",
      route: "EYE_DROP",
      notes: "Đàn phản ứng bình thường sau nhỏ.",
      sourceType: "SIMULATED",
    },
    {
      id: "demo-vac-a1",
      flockId: "demo-flock-a",
      vaccineName: "ND-IB (Lasota)",
      vaccineType: "LIVE",
      manufacturer: "Hanvet",
      batchNumber: "ND-2611B",
      administeredAt: hoursOffsetIso(-168),
      dosage: "Pha 20L nước sạch",
      route: "DRINKING_WATER",
      sourceType: "SIMULATED",
    },
  ],
};

export function sumAmounts(records: Array<{ amount: string | number }>): number {
  return records.reduce((total, record) => {
    const value = typeof record.amount === "number" ? record.amount : Number(record.amount);
    return Number.isFinite(value) ? total + value : total;
  }, 0);
}

export function fetchFeedTypes(activeOnly = true): Promise<FeedType[]> {
  return api.get<FeedType[]>(`/feed-types?activeOnly=${String(activeOnly)}`);
}

export function fetchFeedRecords(flockId: string): Promise<FeedRecord[]> {
  return api.get<FeedRecord[]>(`/flocks/${flockId}/feed-records`);
}

export function addFeedRecord(flockId: string, input: CreateFeedRecordInput): Promise<FeedRecord> {
  return api.post<FeedRecord>(`/flocks/${flockId}/feed-records`, input);
}

export function fetchWaterRecords(flockId: string): Promise<WaterRecord[]> {
  return api.get<WaterRecord[]>(`/flocks/${flockId}/water-records`);
}

export function addWaterRecord(
  flockId: string,
  input: CreateWaterRecordInput,
): Promise<WaterRecord> {
  return api.post<WaterRecord>(`/flocks/${flockId}/water-records`, input);
}

export function fetchCareSchedules(flockId: string): Promise<CareSchedule[]> {
  return api.get<CareSchedule[]>(`/flocks/${flockId}/care-schedules`);
}

export function createCareSchedule(
  flockId: string,
  input: CreateCareScheduleInput,
): Promise<CareSchedule> {
  return api.post<CareSchedule>(`/flocks/${flockId}/care-schedules`, input);
}

export function completeCareSchedule(
  scheduleId: string,
  input: CreateCareRecordInput,
): Promise<CareRecord> {
  return api.post<CareRecord>(`/care-schedules/${scheduleId}/records`, input);
}

export function fetchCareRecords(flockId: string): Promise<CareRecord[]> {
  return api.get<CareRecord[]>(`/flocks/${flockId}/care-records`);
}

export function fetchVaccinations(flockId: string): Promise<Vaccination[]> {
  return api.get<Vaccination[]>(`/flocks/${flockId}/vaccinations`);
}

export function addVaccination(
  flockId: string,
  input: CreateVaccinationInput,
): Promise<Vaccination> {
  return api.post<Vaccination>(`/flocks/${flockId}/vaccinations`, input);
}
