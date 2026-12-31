import { useMockApi } from './index';

export interface HrEmployee {
  id: string;
  name: string;
  role: string;
  department: string;
  branch: string;
  shift: string;
  dailyWorkHours: number;
  hireDate: string;
  exitDate?: string | null;
  resignationType?: 'Immediate' | 'NoticePeriod' | null;
  noticeEndDate?: string | null;
  exitReason?: string | null;
  status: string;
  salary: number;
  allowances: number;
  sscStatus: string;
  sscNumber?: string | null;
  sscRegistrationDate?: string | null;
  phone?: string | null;
}

export interface HrSscRow {
  employeeId: string;
  employeeName: string;
  department: string;
  branch: string;
  sscStatus: string;
  sscNumber?: string | null;
  sscRegistrationDate?: string | null;
  baseSalary: number;
  employeeShare: number;
  employerShare: number;
}

export interface HrSettings {
  employeeSscRate: number;
  employerSscRate: number;
  overtimeMultiplier: number;
  defaultDailyHours: number;
  maxLoanInstallmentRatio: number;
  branches: string[];
}

export interface HrAuditEntry {
  id: string;
  loggedAt: string;
  userName: string;
  roleLabel: string;
  action: string;
  summary: string;
}

export interface HrResignPayload {
  resignationType: 'Immediate' | 'NoticePeriod';
  effectiveDate: string;
  noticeEndDate?: string;
  reason: string;
}

export interface HrPayrollLine {
  employeeId: string;
  employeeName: string;
  branch: string;
  baseSalary: number;
  allowances: number;
  overtimeHours: number;
  overtimePay: number;
  sscEmployeeDeduction: number;
  sscEmployerContribution: number;
  attendanceDeduction: number;
  loanDeduction: number;
  netSalary: number;
}

export interface HrPayrollRun {
  monthKey: string;
  lockedAt: string;
  lockedBy: string;
  totalGross: number;
  totalOvertime: number;
  totalSscEmployee: number;
  totalSscEmployer: number;
  totalLoanDeductions: number;
  totalAttendanceDeductions: number;
  totalNet: number;
  items: HrPayrollLine[];
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '/api';
const TOKEN_KEY = 'hotel_erp_access_token';
const MOCK_STORE_KEY = 'alfanar_hr_suite_v1';

interface MockState {
  employees: HrEmployee[];
  settings: HrSettings;
  audit: HrAuditEntry[];
  payrollRuns: HrPayrollRun[];
}

const DEFAULT_MOCK_STATE: MockState = {
  employees: [
    {
      id: 'EMP-1001',
      name: 'أحمد منصور العلي',
      role: 'مدير استقبال',
      department: 'Front Desk',
      branch: 'المقر الرئيسي - JO Space',
      shift: 'A1',
      dailyWorkHours: 8,
      hireDate: '2024-03-01',
      status: 'نشط',
      salary: 950,
      allowances: 120,
      sscStatus: 'مسجل',
      sscNumber: 'SSC-44102',
      sscRegistrationDate: '2024-03-01',
      phone: '0795550101',
    },
    {
      id: 'EMP-1002',
      name: 'رنا خالد السالم',
      role: 'مشرفة تدبير فندقي',
      department: 'Housekeeping',
      branch: 'الاستقبال والغرف',
      shift: 'B1',
      dailyWorkHours: 8,
      hireDate: '2025-01-15',
      status: 'نشط',
      salary: 620,
      allowances: 80,
      sscStatus: 'مسجل',
      sscNumber: 'SSC-51890',
      sscRegistrationDate: '2025-02-01',
      phone: '0795550102',
    },
    {
      id: 'EMP-1003',
      name: 'طارق زياد الخطيب',
      role: 'شيف قسم الحلويات',
      department: 'F&B',
      branch: 'المطاعم والفعاليات',
      shift: 'A2',
      dailyWorkHours: 9,
      hireDate: '2025-06-10',
      status: 'نشط',
      salary: 800,
      allowances: 100,
      sscStatus: 'قيد التسجيل',
      phone: '0795550103',
    },
    {
      id: 'EMP-1004',
      name: 'سامي فؤاد حسن',
      role: 'محاسب مناوب',
      department: 'Finance',
      branch: 'المقر الرئيسي - JO Space',
      shift: 'A1',
      dailyWorkHours: 8,
      hireDate: '2023-09-01',
      exitDate: '2026-11-30',
      resignationType: 'Immediate',
      exitReason: 'انتقال إلى خارج البلاد',
      status: 'تسوية',
      salary: 880,
      allowances: 70,
      sscStatus: 'مسجل',
      sscNumber: 'SSC-33219',
      sscRegistrationDate: '2023-09-01',
      phone: '0795550104',
    },
  ],
  settings: {
    employeeSscRate: 0.075,
    employerSscRate: 0.1425,
    overtimeMultiplier: 1.25,
    defaultDailyHours: 8,
    maxLoanInstallmentRatio: 0.4,
    branches: [
      'المقر الرئيسي - JO Space',
      'العمليات والمبيعات',
      'المستودعات واللوجستيك',
    ],
  },
  audit: [
    {
      id: 'AUD-1',
      loggedAt: '2026-12-28T09:15:00Z',
      userName: 'JO Space Admin',
      roleLabel: 'hr_manager',
      action: 'EMPLOYEE_RESIGNATION',
      summary: 'Immediate resignation for EMP-1004 (سامي فؤاد حسن), last day 2026-11-30',
    },
  ],
  payrollRuns: [],
};

function readMockState(): MockState {
  try {
    const raw = window.localStorage.getItem(MOCK_STORE_KEY);
    if (raw) return JSON.parse(raw) as MockState;
  } catch {
    // ignore
  }
  return structuredClone(DEFAULT_MOCK_STATE);
}

function writeMockState(state: MockState): void {
  try {
    window.localStorage.setItem(MOCK_STORE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = window.sessionStorage.getItem(TOKEN_KEY);
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { error?: { message?: string } };
      if (data.error?.message) msg = data.error.message;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

export async function fetchHrEmployees(): Promise<HrEmployee[]> {
  if (useMockApi) return readMockState().employees;
  const res = await apiRequest<{ employees: HrEmployee[] }>('/hr/employees');
  return res.employees;
}

export async function saveHrEmployee(emp: Omit<HrEmployee, 'id'> & { id?: string }): Promise<HrEmployee> {
  if (Boolean(emp.sscNumber?.trim()) !== Boolean(emp.sscRegistrationDate)) {
    throw new Error('يجب إدخال رقم الضمان وتاريخ التسجيل معاً.');
  }
  if (emp.hireDate && emp.sscRegistrationDate && emp.sscRegistrationDate < emp.hireDate) {
    throw new Error('تاريخ تسجيل الضمان لا يمكن أن يسبق تاريخ التعيين.');
  }

  if (useMockApi) {
    const state = readMockState();
    const id = emp.id || `EMP-${Math.floor(1000 + Math.random() * 9000)}`;
    const record: HrEmployee = { ...emp, id };
    const idx = state.employees.findIndex((e) => e.id === id);
    if (idx >= 0) state.employees[idx] = record;
    else state.employees.unshift(record);
    state.audit.unshift({
      id: `AUD-${Date.now()}`,
      loggedAt: new Date().toISOString(),
      userName: 'JO Space Admin',
      roleLabel: 'hr_manager',
      action: idx >= 0 ? 'EMPLOYEE_UPDATE' : 'EMPLOYEE_CREATE',
      summary: `${idx >= 0 ? 'Updated' : 'Created'} employee ${id} (${record.name})`,
    });
    writeMockState(state);
    return record;
  }

  const res = emp.id
    ? await apiRequest<{ employee: HrEmployee }>(`/hr/employees/${encodeURIComponent(emp.id)}`, {
        method: 'PUT',
        body: JSON.stringify(emp),
      })
    : await apiRequest<{ employee: HrEmployee }>('/hr/employees', {
        method: 'POST',
        body: JSON.stringify(emp),
      });
  return res.employee;
}

export async function resignHrEmployee(id: string, payload: HrResignPayload): Promise<HrEmployee> {
  if (useMockApi) {
    const state = readMockState();
    const emp = state.employees.find((e) => e.id === id);
    if (!emp) throw new Error('Employee not found.');
    const isImmediate = payload.resignationType === 'Immediate';
    emp.resignationType = payload.resignationType;
    emp.exitDate = isImmediate ? payload.effectiveDate : payload.noticeEndDate ?? payload.effectiveDate;
    emp.noticeEndDate = isImmediate ? null : payload.noticeEndDate ?? null;
    emp.exitReason = payload.reason;
    if (isImmediate) emp.status = 'تسوية';
    state.audit.unshift({
      id: `AUD-${Date.now()}`,
      loggedAt: new Date().toISOString(),
      userName: 'JO Space Admin',
      roleLabel: 'hr_manager',
      action: 'EMPLOYEE_RESIGNATION',
      summary: isImmediate
        ? `Immediate resignation for ${emp.id} (${emp.name}), last day ${payload.effectiveDate}`
        : `Notice-period resignation for ${emp.id} (${emp.name}), active until ${payload.noticeEndDate}`,
    });
    writeMockState(state);
    return emp;
  }

  const res = await apiRequest<{ employee: HrEmployee }>(`/hr/employees/${encodeURIComponent(id)}/resign`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.employee;
}

export async function fetchSscStatement(): Promise<{
  rows: HrSscRow[];
  employeeRate: number;
  employerRate: number;
  totalEmployeeShare: number;
  totalEmployerShare: number;
}> {
  if (useMockApi) {
    const state = readMockState();
    const { employeeSscRate, employerSscRate } = state.settings;
    const rows = state.employees
      .filter((e) => Boolean(e.sscNumber && e.sscRegistrationDate))
      .map((e) => ({
        employeeId: e.id,
        employeeName: e.name,
        department: e.department,
        branch: e.branch,
        sscStatus: e.sscStatus,
        sscNumber: e.sscNumber,
        sscRegistrationDate: e.sscRegistrationDate,
        baseSalary: e.salary,
        employeeShare: Math.round(e.salary * employeeSscRate * 100) / 100,
        employerShare: Math.round(e.salary * employerSscRate * 100) / 100,
      }));
    return {
      rows,
      employeeRate: employeeSscRate,
      employerRate: employerSscRate,
      totalEmployeeShare: rows.reduce((s, r) => s + r.employeeShare, 0),
      totalEmployerShare: rows.reduce((s, r) => s + r.employerShare, 0),
    };
  }
  return apiRequest('/hr/ssc-statement');
}

export async function fetchHrSettings(): Promise<HrSettings> {
  if (useMockApi) return readMockState().settings;
  const res = await apiRequest<{ settings: HrSettings }>('/hr/settings');
  return res.settings;
}

export async function saveHrSettings(settings: HrSettings): Promise<HrSettings> {
  if (useMockApi) {
    const state = readMockState();
    state.settings = settings;
    state.audit.unshift({
      id: `AUD-${Date.now()}`,
      loggedAt: new Date().toISOString(),
      userName: 'JO Space Admin',
      roleLabel: 'hr_manager',
      action: 'HR_SETTINGS_UPDATE',
      summary: 'Updated HR, SSC, overtime, and loan policy settings',
    });
    writeMockState(state);
    return settings;
  }
  const res = await apiRequest<{ settings: HrSettings }>('/hr/settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });
  return res.settings;
}

export async function fetchPayrollRuns(): Promise<HrPayrollRun[]> {
  if (useMockApi) return readMockState().payrollRuns;
  const res = await apiRequest<{ runs: HrPayrollRun[] }>('/hr/payroll-runs');
  return res.runs;
}

export async function lockPayrollRun(monthKey: string): Promise<HrPayrollRun> {
  if (useMockApi) {
    const state = readMockState();
    if (state.payrollRuns.some((r) => r.monthKey === monthKey)) {
      throw new Error(`مسير الرواتب للشهر ${monthKey} مقفل بالفعل.`);
    }
    const { employeeSscRate, employerSscRate } = state.settings;
    const active = state.employees.filter((e) => e.status !== 'تسوية');
    const items: HrPayrollLine[] = active.map((e) => {
      const enrolled = Boolean(e.sscNumber && e.sscRegistrationDate);
      const sscEmp = enrolled ? Math.round(e.salary * employeeSscRate * 100) / 100 : 0;
      const sscCo = enrolled ? Math.round(e.salary * employerSscRate * 100) / 100 : 0;
      return {
        employeeId: e.id,
        employeeName: e.name,
        branch: e.branch,
        baseSalary: e.salary,
        allowances: e.allowances,
        overtimeHours: 0,
        overtimePay: 0,
        sscEmployeeDeduction: sscEmp,
        sscEmployerContribution: sscCo,
        attendanceDeduction: 0,
        loanDeduction: 0,
        netSalary: Math.round((e.salary + e.allowances - sscEmp) * 100) / 100,
      };
    });
    const run: HrPayrollRun = {
      monthKey,
      lockedAt: new Date().toISOString(),
      lockedBy: 'Al-Fanar Palace Admin',
      totalGross: items.reduce((s, i) => s + i.baseSalary + i.allowances, 0),
      totalOvertime: 0,
      totalSscEmployee: items.reduce((s, i) => s + i.sscEmployeeDeduction, 0),
      totalSscEmployer: items.reduce((s, i) => s + i.sscEmployerContribution, 0),
      totalLoanDeductions: 0,
      totalAttendanceDeductions: 0,
      totalNet: items.reduce((s, i) => s + i.netSalary, 0),
      items,
    };
    state.payrollRuns.unshift(run);
    state.audit.unshift({
      id: `AUD-${Date.now()}`,
      loggedAt: new Date().toISOString(),
      userName: 'JO Space Admin',
      roleLabel: 'hr_manager',
      action: 'PAYROLL_RUN',
      summary: `Locked payroll run ${monthKey} (Net: ${run.totalNet.toFixed(2)})`,
    });
    writeMockState(state);
    return run;
  }
  const res = await apiRequest<{ run: HrPayrollRun }>('/hr/payroll-runs', {
    method: 'POST',
    body: JSON.stringify({ monthKey }),
  });
  return res.run;
}

export async function fetchAuditLogs(): Promise<HrAuditEntry[]> {
  if (useMockApi) return readMockState().audit;
  const res = await apiRequest<{ entries: HrAuditEntry[] }>('/hr/audit');
  return res.entries;
}

export function exportCsv(filename: string, headers: string[], rows: (string | number | null | undefined)[][]): void {
  const escapeCell = (val: string | number | null | undefined): string => {
    const s = val == null ? '' : String(val);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
