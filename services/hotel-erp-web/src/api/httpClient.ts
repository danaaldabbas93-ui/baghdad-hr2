import type { ApiClient } from './types';
import { mockClient } from './mockClient';
import type {
  DashboardData,
  FrontDeskData,
  HealthStatus,
  OccupancyFilters,
  OperationRecord,
  User,
} from '../types/models';

const TOKEN_KEY = 'hotel_erp_access_token';
const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '/api';

interface ApiErrorPayload {
  error?: { code?: string; message?: string };
}

interface LoginResponseDto {
  accessToken: string;
  tokenType: string;
  expiresAt: string;
  user: { id: string; email: string; displayName: string; role: string };
}

interface ReservationDto {
  id: string;
  confirmationCode: string;
  guestName: string;
  email?: string | null;
  phone?: string | null;
  roomType: string;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  children: number;
  rate: number;
  channel: string;
  status: string;
  assignedRoomNumber?: string | null;
}

interface RoomStatusDto {
  id: string;
  roomNumber: string;
  roomType: string;
  housekeepingStatus: string;
  frontDeskStatus: string;
  maintenanceNote?: string | null;
}

interface DashboardKpisDto {
  occupancy: number;
  adr: number;
  revenue: number;
  arrivals: number;
}

interface OccupancyReportDto {
  from: string;
  to: string;
  availableRoomNights: number;
  occupiedRoomNights: number;
  occupancy: number;
}

interface HealthResponseDto {
  status: string;
  dependencies?: Record<string, boolean>;
}

function getToken(): string | null {
  try {
    return window.sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function setToken(token: string | null): void {
  try {
    if (token) {
      window.sessionStorage.setItem(TOKEN_KEY, token);
    } else {
      window.sessionStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage failures in restricted environments.
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const payload = (await response.json()) as ApiErrorPayload;
      if (payload.error?.message) {
        message = payload.error.message;
      }
    } catch {
      // Keep fallback message.
    }
    if (response.status === 401) {
      setToken(null);
    }
    throw new Error(message);
  }

  return (await response.json()) as T;
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('') || 'HE';
}

function mapUser(dto: { id: string; email: string; displayName: string; role: string }): User {
  return {
    id: dto.id,
    name: dto.displayName,
    nameEn: dto.displayName,
    email: dto.email,
    role: dto.role,
    roleEn: dto.role,
    initials: initialsOf(dto.displayName),
    avatar: '',
  };
}

function mapReservation(dto: ReservationDto): OperationRecord {
  return {
    id: dto.id,
    title: dto.guestName,
    titleEn: dto.guestName,
    category: dto.roomType,
    categoryEn: dto.roomType,
    location: dto.assignedRoomNumber ? `Room ${dto.assignedRoomNumber}` : dto.channel,
    locationEn: dto.assignedRoomNumber ? `Room ${dto.assignedRoomNumber}` : dto.channel,
    date: `${dto.checkInDate} → ${dto.checkOutDate}`,
    amount: dto.rate,
    assignedTo: dto.confirmationCode,
    details: dto.email ?? dto.phone ?? '',
    status: dto.status,
    statusEn: dto.status,
    initials: initialsOf(dto.guestName),
    image: '',
  };
}

function mapRoom(dto: RoomStatusDto): OperationRecord {
  return {
    id: dto.id,
    title: `Room ${dto.roomNumber}`,
    titleEn: `Room ${dto.roomNumber}`,
    category: dto.roomType,
    categoryEn: dto.roomType,
    location: dto.housekeepingStatus,
    locationEn: dto.housekeepingStatus,
    date: new Date().toISOString().slice(0, 10),
    amount: 0,
    assignedTo: dto.frontDeskStatus,
    details: dto.maintenanceNote ?? '',
    status: dto.frontDeskStatus,
    statusEn: dto.frontDeskStatus,
    initials: dto.roomNumber,
    image: '',
  };
}

function nextIsoDate(daysFromNow: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysFromNow);
  return d.toISOString().slice(0, 10);
}

export const httpClient: ApiClient = {
  // ---- Real HotelErp.Api endpoints ----
  async getHealth(): Promise<HealthStatus> {
    const res = await request<HealthResponseDto>('/health');
    const deps = res.dependencies ?? {};
    const statusOf = (ok: boolean | undefined): 'healthy' | 'degraded' | 'unknown' =>
      ok === undefined ? 'unknown' : ok ? 'healthy' : 'degraded';
    return {
      status: res.status === 'healthy' ? 'healthy' : 'degraded',
      dependencies: {
        database: statusOf(deps.sql ?? deps.database),
        storage: statusOf(deps.storage),
        channels: statusOf(deps.serviceBus ?? deps.channels),
      },
    };
  },

  async login(input) {
    const res = await request<LoginResponseDto>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    setToken(res.accessToken);
    return mapUser(res.user);
  },

  async logout() {
    setToken(null);
  },

  async getCurrentUser() {
    if (!getToken()) return null;
    try {
      const user = await request<{ id: string; email: string; displayName: string; role: string }>('/auth/me');
      return mapUser(user);
    } catch {
      return null;
    }
  },

  async getDashboardData(): Promise<DashboardData> {
    const [kpis, reservationsRes] = await Promise.all([
      request<DashboardKpisDto>('/dashboard/kpis'),
      request<{ reservations: ReservationDto[] }>('/reservations?limit=10'),
    ]);
    const arrivals = reservationsRes.reservations.map(mapReservation);
    return {
      metrics: [
        { id: 'occupancy', label: 'نسبة الإشغال', labelEn: 'Occupancy', value: `${kpis.occupancy}%`, change: '', trend: 'neutral' },
        { id: 'adr', label: 'متوسط السعر اليومي', labelEn: 'ADR', value: `${kpis.adr.toFixed(2)} JOD`, change: '', trend: 'neutral' },
        { id: 'revenue', label: 'إيرادات اليوم', labelEn: 'Today Revenue', value: `${kpis.revenue.toFixed(2)} JOD`, change: '', trend: 'neutral' },
        { id: 'arrivals', label: 'الوصول اليوم', labelEn: 'Arrivals', value: String(kpis.arrivals), change: '', trend: 'neutral' },
      ],
      arrivals,
      alerts: [],
    };
  },

  async listReservations() {
    const res = await request<{ reservations: ReservationDto[] }>('/reservations?limit=100');
    return res.reservations.map(mapReservation);
  },

  async createReservation(input) {
    const checkInDate = input.date && input.date >= nextIsoDate(0) ? input.date : nextIsoDate(0);
    const checkOutDate = nextIsoDate(2);
    const res = await request<{ reservation: ReservationDto }>('/reservations', {
      method: 'POST',
      body: JSON.stringify({
        guestName: input.title,
        roomType: input.category || 'Standard King',
        checkInDate,
        checkOutDate,
        adults: 1,
        children: 0,
        rate: input.amount > 0 ? input.amount : 100,
        channel: input.location || 'Direct',
      }),
    });
    return mapReservation(res.reservation);
  },

  async checkInReservation(id) {
    await request(`/reservations/${encodeURIComponent(id)}/check-in`, {
      method: 'POST',
      body: JSON.stringify({
        identityDocumentType: 'Passport',
        identityDocumentNumber: 'TEMP-CHECKIN',
        paymentMethod: 'Card',
      }),
    });
    const list = await httpClient.listReservations();
    const updated = list.find((r) => r.id === id);
    if (!updated) throw new Error('Reservation not found after check-in.');
    return updated;
  },

  async checkOutReservation(id) {
    await request(`/reservations/${encodeURIComponent(id)}/check-out`, {
      method: 'POST',
      body: JSON.stringify({ paymentMethod: 'Card' }),
    });
    const list = await httpClient.listReservations();
    const updated = list.find((r) => r.id === id);
    if (!updated) throw new Error('Reservation not found after check-out.');
    return updated;
  },

  async getFrontDeskData(): Promise<FrontDeskData> {
    const reservations = await httpClient.listReservations();
    return {
      arrivals: reservations.filter((r) => r.status === 'Confirmed'),
      inHouse: reservations.filter((r) => r.status === 'CheckedIn'),
      departures: reservations.filter((r) => r.status === 'CheckedOut'),
      folioLines: [],
    };
  },

  async getRoomsStatus() {
    const res = await request<{ rooms: RoomStatusDto[] }>('/rooms/status');
    return res.rooms.map(mapRoom);
  },

  async createPosPosting(input) {
    const res = await request<{
      posting: { id: string; folioId: string; outlet: string; item: string; amount: number; currency: string; createdAt: string };
    }>('/pos/postings', {
      method: 'POST',
      body: JSON.stringify({
        folioId: input.tableOrRoom,
        outlet: input.outlet || 'Restaurant',
        item: input.title,
        amount: input.amount > 0 ? input.amount : 1,
        currency: 'JOD',
      }),
    });
    return {
      id: res.posting.id,
      title: res.posting.item,
      titleEn: res.posting.item,
      category: res.posting.outlet,
      categoryEn: res.posting.outlet,
      location: res.posting.folioId,
      locationEn: res.posting.folioId,
      date: res.posting.createdAt.slice(0, 10),
      amount: res.posting.amount,
      assignedTo: res.posting.currency,
      details: input.details,
      status: 'Posted',
      statusEn: 'Posted',
      initials: 'POS',
      image: '',
    };
  },

  async runNightAudit(input) {
    const res = await request<{ postedRevenue: number; exceptions: string[] }>('/night-audit/run', {
      method: 'POST',
      body: JSON.stringify({ auditDate: input.businessDate }),
    });
    return { postedRevenue: res.postedRevenue, exceptions: res.exceptions.length };
  },

  async createMaintenanceWorkOrder(input) {
    const res = await request<{
      workOrder: { id: string; roomId: string; title: string; description?: string | null; priority: string; status: string; createdAt: string };
    }>('/maintenance/work-orders', {
      method: 'POST',
      body: JSON.stringify({
        roomId: input.location,
        title: input.title,
        description: input.details || null,
        priority: input.category || 'Normal',
      }),
    });
    return {
      id: res.workOrder.id,
      title: res.workOrder.title,
      titleEn: res.workOrder.title,
      category: res.workOrder.priority,
      categoryEn: res.workOrder.priority,
      location: res.workOrder.roomId,
      locationEn: res.workOrder.roomId,
      date: res.workOrder.createdAt.slice(0, 10),
      amount: 0,
      assignedTo: input.assignedTo,
      details: res.workOrder.description ?? '',
      status: res.workOrder.status,
      statusEn: res.workOrder.status,
      initials: 'WO',
      image: '',
    };
  },

  async runChannelSync() {
    const res = await request<{ processedChannels: number; exceptions: string[] }>('/channel-sync/run', {
      method: 'POST',
      body: JSON.stringify({ scope: 'all' }),
    });
    return { processedChannels: res.processedChannels, exceptions: res.exceptions.length };
  },

  async getOccupancyReport(filters: OccupancyFilters) {
    const params = new URLSearchParams();
    if (filters.from) params.set('from', filters.from);
    if (filters.to) params.set('to', filters.to);
    const res = await request<{ report: OccupancyReportDto }>(`/reports/occupancy?${params.toString()}`);
    const r = res.report;
    return [
      {
        id: `occ-${r.from}-${r.to}`,
        title: `${r.from} → ${r.to}`,
        titleEn: `${r.from} → ${r.to}`,
        category: `${r.occupiedRoomNights} / ${r.availableRoomNights}`,
        categoryEn: `${r.occupiedRoomNights} / ${r.availableRoomNights}`,
        location: 'Hotel',
        locationEn: 'Hotel',
        date: r.to,
        amount: r.occupancy,
        assignedTo: `${r.occupancy}%`,
        details: 'Occupancy report',
        status: 'Ready',
        statusEn: 'Ready',
        initials: 'OC',
        image: '',
      },
    ];
  },

  // ---- Real HR & Payroll endpoints (ported from JO Space HR) ----
  async listEmployees() {
    const res = await request<{
      employees: Array<{
        id: string; name: string; role: string; department: string; branch: string;
        status: string; salary: number; hireDate?: string | null; sscNumber?: string | null;
        sscStatus: string; phone?: string | null;
      }>;
    }>('/hr/employees');
    return res.employees.map((e) => ({
      id: e.id,
      title: e.name,
      titleEn: e.name,
      category: e.role,
      categoryEn: e.role,
      location: `${e.department} · ${e.branch}`,
      locationEn: `${e.department} · ${e.branch}`,
      date: e.hireDate ?? '',
      amount: e.salary,
      assignedTo: e.sscNumber ? `SSC: ${e.sscNumber}` : e.sscStatus,
      details: e.phone ?? '',
      status: e.status,
      statusEn: e.status,
      initials: initialsOf(e.name),
      image: '',
    }));
  },

  async createEmployee(input) {
    const res = await request<{
      employee: {
        id: string; name: string; role: string; department: string; branch: string;
        status: string; salary: number; hireDate?: string | null; sscStatus: string;
      };
    }>('/hr/employees', {
      method: 'POST',
      body: JSON.stringify({
        name: input.title,
        role: input.category || 'Staff',
        department: input.location || 'General',
        branch: 'المقر الرئيسي - فندق الفنار بالاس',
        hireDate: input.date || nextIsoDate(0),
        salary: input.amount > 0 ? input.amount : 500,
        dailyWorkHours: 8,
      }),
    });
    const e = res.employee;
    return {
      id: e.id,
      title: e.name,
      titleEn: e.name,
      category: e.role,
      categoryEn: e.role,
      location: `${e.department} · ${e.branch}`,
      locationEn: `${e.department} · ${e.branch}`,
      date: e.hireDate ?? '',
      amount: e.salary,
      assignedTo: e.sscStatus,
      details: input.details,
      status: e.status,
      statusEn: e.status,
      initials: initialsOf(e.name),
      image: '',
    };
  },

  async listAttendance() {
    const res = await request<{
      records: Array<{
        id: string; employeeId: string; workDate: string; shiftCode?: string | null;
        status: string; overtimeHours: number; deduction: number; source: string;
      }>;
    }>('/hr/attendance');
    return res.records.map((a) => ({
      id: a.id,
      title: a.employeeId,
      titleEn: a.employeeId,
      category: a.shiftCode ?? 'A1',
      categoryEn: a.shiftCode ?? 'A1',
      location: a.source,
      locationEn: a.source,
      date: a.workDate,
      amount: a.deduction,
      assignedTo: `OT: ${a.overtimeHours}h`,
      details: '',
      status: a.status,
      statusEn: a.status,
      initials: 'AT',
      image: '',
    }));
  },

  async listLeaveRequests() {
    const res = await request<{
      leaves: Array<{
        id: string; employeeId: string; leaveType: string; leaveDate: string;
        days: number; manager?: string | null; reason?: string | null; status: string;
      }>;
    }>('/hr/leaves');
    return res.leaves.map((l) => ({
      id: l.id,
      title: l.employeeId,
      titleEn: l.employeeId,
      category: l.leaveType,
      categoryEn: l.leaveType,
      location: `${l.days} d`,
      locationEn: `${l.days} d`,
      date: l.leaveDate,
      amount: l.days,
      assignedTo: l.manager ?? '',
      details: l.reason ?? '',
      status: l.status,
      statusEn: l.status,
      initials: 'LV',
      image: '',
    }));
  },

  async getPayrollSummary() {
    const res = await request<{
      runs: Array<{
        monthKey: string; lockedAt: string; lockedBy: string;
        totalGross: number; totalNet: number; totalSscEmployee: number; totalOvertime: number;
      }>;
    }>('/hr/payroll-runs');
    return res.runs.map((r) => ({
      id: r.monthKey,
      title: `Payroll ${r.monthKey}`,
      titleEn: `Payroll ${r.monthKey}`,
      category: `SSC: ${r.totalSscEmployee.toFixed(2)}`,
      categoryEn: `SSC: ${r.totalSscEmployee.toFixed(2)}`,
      location: `OT: ${r.totalOvertime.toFixed(2)}`,
      locationEn: `OT: ${r.totalOvertime.toFixed(2)}`,
      date: r.lockedAt.slice(0, 10),
      amount: r.totalNet,
      assignedTo: r.lockedBy,
      details: `Gross: ${r.totalGross.toFixed(2)}`,
      status: 'Locked',
      statusEn: 'Locked',
      initials: 'PR',
      image: '',
    }));
  },

  // ---- Modules not yet implemented in HotelErp.Api (fallback to mockClient) ----
  createAccount: (input) => mockClient.createAccount(input),
  listUsers: () => mockClient.listUsers(),
  listHousekeepingTasks: () => mockClient.listHousekeepingTasks(),
  createHousekeepingTask: (input) => mockClient.createHousekeepingTask(input),
  listPosPostings: () => mockClient.listPosPostings(),
  getFinanceSummary: () => mockClient.getFinanceSummary(),
  listPurchaseRequests: () => mockClient.listPurchaseRequests(),
  listInventoryItems: () => mockClient.listInventoryItems(),
  listSuppliers: () => mockClient.listSuppliers(),
  createPurchaseRequest: (input) => mockClient.createPurchaseRequest(input),
  receiveInventory: (input) => mockClient.receiveInventory(input),
  listMaintenanceWorkOrders: () => mockClient.listMaintenanceWorkOrders(),
  listEvents: () => mockClient.listEvents(),
  createEvent: (input) => mockClient.createEvent(input),
  getRevenueReport: () => mockClient.getRevenueReport(),
  listGuests: () => mockClient.listGuests(),
  getGuestProfile: (id) => mockClient.getGuestProfile(id),
  createGuest: (input) => mockClient.createGuest(input),
  listChannelStatuses: () => mockClient.listChannelStatuses(),
  getReportDefinitions: () => mockClient.getReportDefinitions(),
  getPropertySettings: () => mockClient.getPropertySettings(),
  listIntegrationStatuses: () => mockClient.listIntegrationStatuses(),
};
