import type {
  CreateAccountInput,
  CreateOperationInput,
  DashboardData,
  FrontDeskData,
  HealthStatus,
  HousekeepingTaskInput,
  IntegrationStatus,
  InventoryReceiptInput,
  OccupancyFilters,
  OperationRecord,
  PosPostingInput,
  PropertySettings,
  ReportDefinition,
  RevenueReport,
  User,
  NightAuditInput,
} from '../types/models';

export interface ApiClient {
  getHealth(): Promise<HealthStatus>;
  createAccount(input: CreateAccountInput): Promise<User>;
  login(input: { email: string; password: string }): Promise<User>;
  logout(): Promise<void>;
  getCurrentUser(): Promise<User | null>;
  listUsers(): Promise<User[]>;
  getDashboardData(): Promise<DashboardData>;
  listReservations(): Promise<OperationRecord[]>;
  createReservation(input: CreateOperationInput): Promise<OperationRecord>;
  checkInReservation(id: string): Promise<OperationRecord>;
  checkOutReservation(id: string): Promise<OperationRecord>;
  getFrontDeskData(): Promise<FrontDeskData>;
  getRoomsStatus(): Promise<OperationRecord[]>;
  listHousekeepingTasks(): Promise<OperationRecord[]>;
  createHousekeepingTask(input: HousekeepingTaskInput): Promise<OperationRecord>;
  listPosPostings(): Promise<OperationRecord[]>;
  createPosPosting(input: PosPostingInput): Promise<OperationRecord>;
  getFinanceSummary(): Promise<OperationRecord[]>;
  runNightAudit(input: NightAuditInput): Promise<{ postedRevenue: number; exceptions: number }>;
  listPurchaseRequests(): Promise<OperationRecord[]>;
  listInventoryItems(): Promise<OperationRecord[]>;
  listSuppliers(): Promise<OperationRecord[]>;
  createPurchaseRequest(input: CreateOperationInput): Promise<OperationRecord>;
  receiveInventory(input: InventoryReceiptInput): Promise<OperationRecord>;
  listEmployees(): Promise<OperationRecord[]>;
  listAttendance(): Promise<OperationRecord[]>;
  listLeaveRequests(): Promise<OperationRecord[]>;
  getPayrollSummary(): Promise<OperationRecord[]>;
  createEmployee(input: CreateOperationInput): Promise<OperationRecord>;
  listMaintenanceWorkOrders(): Promise<OperationRecord[]>;
  createMaintenanceWorkOrder(input: CreateOperationInput): Promise<OperationRecord>;
  listEvents(): Promise<OperationRecord[]>;
  createEvent(input: CreateOperationInput): Promise<OperationRecord>;
  getRevenueReport(): Promise<RevenueReport>;
  getOccupancyReport(filters: OccupancyFilters): Promise<OperationRecord[]>;
  listGuests(): Promise<OperationRecord[]>;
  getGuestProfile(id: string): Promise<OperationRecord | null>;
  createGuest(input: CreateOperationInput): Promise<OperationRecord>;
  listChannelStatuses(): Promise<OperationRecord[]>;
  runChannelSync(): Promise<{ processedChannels: number; exceptions: number }>;
  getReportDefinitions(): Promise<ReportDefinition[]>;
  getPropertySettings(): Promise<PropertySettings>;
  listIntegrationStatuses(): Promise<IntegrationStatus[]>;
}
