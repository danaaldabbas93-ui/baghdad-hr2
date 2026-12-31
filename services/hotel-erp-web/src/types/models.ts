export type Language = 'ar' | 'en';
export type ThemeMode = 'light' | 'dark' | 'system';

export interface User {
  id: string;
  name: string;
  nameEn: string;
  email: string;
  role: string;
  roleEn: string;
  initials: string;
  avatar: string;
}

export interface Credentials {
  email: string;
  password: string;
}

export interface CreateAccountInput extends Credentials {
  name: string;
  propertyName: string;
}

export interface CreateOperationInput {
  title: string;
  category: string;
  location: string;
  date: string;
  amount: number;
  assignedTo: string;
  details: string;
}

export interface OperationRecord extends CreateOperationInput {
  id: string;
  titleEn: string;
  categoryEn: string;
  locationEn: string;
  status: string;
  statusEn: string;
  initials: string;
  image: string;
}

export interface Metric {
  id: string;
  label: string;
  labelEn: string;
  value: string;
  change: string;
  trend: 'up' | 'down' | 'neutral';
}

export interface DashboardData {
  metrics: Metric[];
  arrivals: OperationRecord[];
  alerts: OperationRecord[];
}

export interface FrontDeskData {
  arrivals: OperationRecord[];
  departures: OperationRecord[];
  inHouse: OperationRecord[];
  folioLines: { label: string; labelEn: string; amount: string }[];
}

export interface HousekeepingTaskInput {
  roomNumber: string;
  task: string;
  priority: 'low' | 'medium' | 'high';
}

export interface PosPostingInput extends CreateOperationInput {
  outlet: string;
  tableOrRoom: string;
}

export interface NightAuditInput {
  businessDate: string;
}

export interface InventoryReceiptInput {
  itemId: string;
  quantity: number;
}

export interface RevenueReport {
  metrics: Metric[];
  channels: OperationRecord[];
}

export interface OccupancyFilters {
  from: string;
  to: string;
}

export interface PropertySettings {
  property: string;
  currency: string;
  timeZone: string;
  languages: string;
}

export interface ReportDefinition {
  id: string;
  name: string;
  schedule: string;
  owner: string;
}

export interface IntegrationStatus {
  id: string;
  name: string;
  status: string;
  lastSync: string;
}

export interface HealthStatus {
  status: 'healthy' | 'degraded' | 'unknown';
  dependencies: {
    database: 'healthy' | 'degraded' | 'unknown';
    storage: 'healthy' | 'degraded' | 'unknown';
    channels: 'healthy' | 'degraded' | 'unknown';
  };
}
