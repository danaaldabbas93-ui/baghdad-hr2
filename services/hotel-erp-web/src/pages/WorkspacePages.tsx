import {
  Badge,
  Button,
  Card,
  CardHeader,
  Divider,
  Input,
  MessageBar,
  MessageBarBody,
  ProgressBar,
  Tab,
  TabList,
  Text,
  Title1,
  Title2,
  Title3,
  Toolbar,
} from '@fluentui/react-components';
import {
  AddRegular,
  ArrowClockwiseRegular,
  ArrowDownloadRegular,
  ArrowTrendingRegular,
  BedRegular,
  BuildingRegular,
  CalendarLtrRegular,
  ChartMultipleRegular,
  CheckmarkCircleRegular,
  ContactCardRegular,
  DocumentRegular,
  FoodRegular,
  MoneyRegular,
  PeopleRegular,
  PersonRegular,
  SearchRegular,
  ShieldCheckmarkRegular,
  StarRegular,
  WrenchRegular,
  BoxRegular,
  CalendarRegular,
  ArrowSyncRegular,
  WalletRegular,
} from '@fluentui/react-icons';
import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import type { CreateOperationInput, DashboardData, FrontDeskData, OperationRecord, RevenueReport } from '../types/models';
import { useLanguage, type TranslationKey } from '../i18n';
import { CreateRecordDialog } from '../components/CreateRecordDialog';
import { DataStates } from '../components/DataStates';
import { OperationTable, type RecordColumn } from '../components/OperationTable';
import { useApiData } from '../components/useApiData';

function PageHeading({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: TranslationKey;
  description: TranslationKey;
  action?: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <header className="page-header">
      <div className="page-title-group">
        <span className="page-title-icon">{icon}</span>
        <div>
          <Title2>{t(title)}</Title2>
          <Text className="muted-text">{t(description)}</Text>
        </div>
      </div>
      {action}
    </header>
  );
}

function SectionHeading({
  icon,
  title,
  detail,
}: {
  icon: ReactNode;
  title: TranslationKey;
  detail?: string;
}) {
  const { t } = useLanguage();
  return (
    <div className="section-heading">
      <span className="section-heading-icon">{icon}</span>
      <div>
        <Title3>{t(title)}</Title3>
        {detail && <Text className="muted-text">{detail}</Text>}
      </div>
    </div>
  );
}

function downloadCsv(filename: string, headers: string[], rows: string[][]): void {
  const escapeCell = (cell: string) => `"${cell.replace(/"/g, '""')}"`;
  const contents = [headers, ...rows].map((row) => row.map(escapeCell).join(',')).join('\r\n');
  const file = new Blob([`\uFEFF${contents}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(file);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

const reservationColumns: RecordColumn[] = [
  { key: 'id', label: 'confirmation' },
  { key: 'title', label: 'guest' },
  { key: 'location', label: 'room' },
  { key: 'date', label: 'dates' },
  { key: 'category', label: 'channel' },
  { key: 'status', label: 'status' },
];

const roomColumns: RecordColumn[] = [
  { key: 'title', label: 'room' },
  { key: 'category', label: 'category' },
  { key: 'location', label: 'location' },
  { key: 'status', label: 'status' },
  { key: 'date', label: 'date' },
];

const taskColumns: RecordColumn[] = [
  { key: 'title', label: 'task' },
  { key: 'assignedTo', label: 'employee' },
  { key: 'category', label: 'category' },
  { key: 'status', label: 'status' },
  { key: 'date', label: 'date' },
];

const posColumns: RecordColumn[] = [
  { key: 'category', label: 'outlet' },
  { key: 'location', label: 'folio' },
  { key: 'title', label: 'item' },
  { key: 'amount', label: 'amount' },
  { key: 'status', label: 'status' },
];

const financeColumns: RecordColumn[] = [
  { key: 'id', label: 'folio' },
  { key: 'title', label: 'guest' },
  { key: 'location', label: 'room' },
  { key: 'details', label: 'details' },
  { key: 'amount', label: 'guestBalance' },
  { key: 'status', label: 'status' },
];

const inventoryColumns: RecordColumn[] = [
  { key: 'title', label: 'item' },
  { key: 'category', label: 'category' },
  { key: 'location', label: 'location' },
  { key: 'status', label: 'stock' },
  { key: 'amount', label: 'amount' },
  { key: 'date', label: 'date' },
];

const employeeColumns: RecordColumn[] = [
  { key: 'title', label: 'employee' },
  { key: 'category', label: 'category' },
  { key: 'location', label: 'location' },
  { key: 'status', label: 'status' },
  { key: 'date', label: 'date' },
];

const workOrderColumns: RecordColumn[] = [
  { key: 'id', label: 'reference' },
  { key: 'title', label: 'task' },
  { key: 'location', label: 'location' },
  { key: 'assignedTo', label: 'assignedTo' },
  { key: 'date', label: 'date' },
  { key: 'status', label: 'priority' },
];

const eventColumns: RecordColumn[] = [
  { key: 'title', label: 'event' },
  { key: 'location', label: 'venue' },
  { key: 'category', label: 'category' },
  { key: 'date', label: 'date' },
  { key: 'amount', label: 'amount' },
  { key: 'status', label: 'status' },
];

const guestColumns: RecordColumn[] = [
  { key: 'title', label: 'guest' },
  { key: 'category', label: 'loyalty' },
  { key: 'location', label: 'location' },
  { key: 'status', label: 'status' },
  { key: 'date', label: 'date' },
];

const channelColumns: RecordColumn[] = [
  { key: 'title', label: 'channel' },
  { key: 'category', label: 'details' },
  { key: 'location', label: 'integration' },
  { key: 'date', label: 'lastSync' },
  { key: 'status', label: 'sync' },
];

interface FilterOption {
  value: string;
  label: TranslationKey;
  match: (record: OperationRecord) => boolean;
}

interface OperationWorkspaceProps {
  title: TranslationKey;
  description: TranslationKey;
  icon: ReactNode;
  load: () => Promise<OperationRecord[]>;
  columns: RecordColumn[];
  actionLabel?: TranslationKey;
  create?: (input: CreateOperationInput) => Promise<OperationRecord>;
  filters?: FilterOption[];
  emptyAction?: boolean;
  headerAction?: ReactNode;
  children?: ReactNode;
}

function OperationWorkspace({
  title,
  description,
  icon,
  load,
  columns,
  actionLabel,
  create,
  filters = [{ value: 'all', label: 'all', match: () => true }],
  emptyAction = true,
  headerAction,
  children,
}: OperationWorkspaceProps) {
  const { language, t } = useLanguage();
  const { data, loading, error, retry } = useApiData(load);
  const [filter, setFilter] = useState(filters[0]?.value ?? 'all');
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const selectedFilter = filters.find((option) => option.value === filter) ?? filters[0];
  const visibleRows = useMemo(() => (data ?? []).filter((row) => {
    const matchesFilter = selectedFilter?.match(row) ?? true;
    const query = search.trim().toLocaleLowerCase(language === 'ar' ? 'ar' : 'en');
    const searchableText = [
      row.title,
      row.titleEn,
      row.category,
      row.categoryEn,
      row.location,
      row.locationEn,
      row.id,
    ].join(' ').toLocaleLowerCase(language === 'ar' ? 'ar' : 'en');
    return matchesFilter && (!query || searchableText.includes(query));
  }), [data, language, search, selectedFilter]);
  const action = headerAction ?? (actionLabel && create ? (
    <Button appearance="primary" icon={<AddRegular />} onClick={() => setDialogOpen(true)}>
      {t(actionLabel)}
    </Button>
  ) : undefined);

  return (
    <section className="page-view">
      <PageHeading icon={icon} title={title} description={description} action={action} />
      <Card className="content-panel" appearance="outline">
        <div className="section-panel-header">
          <SectionHeading icon={icon} title={title} detail={`${data?.length ?? 0} · ${t('results')}`} />
          <Button
            appearance="subtle"
            icon={<ArrowClockwiseRegular />}
            aria-label={t('refresh')}
            onClick={retry}
          >
            {t('refresh')}
          </Button>
        </div>
        <Toolbar className="list-toolbar">
          <Input
            className="search-input"
            contentBefore={<SearchRegular />}
            placeholder={t('search')}
            value={search}
            onChange={(_, next) => setSearch(next.value)}
            aria-label={t('search')}
          />
          <TabList
            className="filter-tabs"
            size="small"
            selectedValue={filter}
            onTabSelect={(_, next) => {
              if (typeof next.value === 'string') setFilter(next.value);
            }}
          >
            {filters.map((option) => (
              <Tab key={option.value} value={option.value}>{t(option.label)}</Tab>
            ))}
          </TabList>
        </Toolbar>
        {notice && (
          <MessageBar intent="success" className="inline-notice">
            <MessageBarBody>{notice}</MessageBarBody>
          </MessageBar>
        )}
        <DataStates
          loading={loading}
          error={error}
          empty={visibleRows.length === 0}
          retry={retry}
          onEmptyAction={actionLabel && create && emptyAction ? () => setDialogOpen(true) : undefined}
          emptyActionLabel={actionLabel ? t(actionLabel) : undefined}
        >
          <OperationTable rows={visibleRows} columns={columns} ariaLabel={t(title)} />
        </DataStates>
        {children}
      </Card>
      {create && actionLabel && (
        <CreateRecordDialog
          open={dialogOpen}
          title={t(actionLabel)}
          submitLabel={t('saveChanges')}
          onClose={() => setDialogOpen(false)}
          onCreate={create}
          onCreated={() => {
            setNotice(t('createSuccess'));
            retry();
          }}
        />
      )}
    </section>
  );
}

const loadReservations = () => api.listReservations();
const loadWorkOrders = () => api.listMaintenanceWorkOrders();
const loadEvents = () => api.listEvents();
const loadGuests = () => api.listGuests();
const loadChannels = () => api.listChannelStatuses();
const createReservation = (input: Parameters<typeof api.createReservation>[0]) => api.createReservation(input);
const createWorkOrder = (input: Parameters<typeof api.createMaintenanceWorkOrder>[0]) => api.createMaintenanceWorkOrder(input);
const createEvent = (input: Parameters<typeof api.createEvent>[0]) => api.createEvent(input);
const createGuest = (input: Parameters<typeof api.createGuest>[0]) => api.createGuest(input);

export function ReservationsPage() {
  const { t } = useLanguage();
  return (
    <OperationWorkspace
      title="titleReservations"
      description="descReservations"
      icon={<CalendarLtrRegular />}
      load={loadReservations}
      columns={reservationColumns}
      actionLabel="newReservation"
      create={createReservation}
      filters={[
        { value: 'all', label: 'allBookings', match: () => true },
        { value: 'confirmed', label: 'all', match: (row) => row.status.includes('مؤكد') || row.statusEn.includes('Confirmed') },
        { value: 'in-house', label: 'occupied', match: (row) => row.status.includes('الفندق') || row.statusEn.includes('house') },
        { value: 'pending', label: 'pending', match: (row) => row.status.includes('انتظار') || row.statusEn.includes('Pending') },
      ]}
    >
      <Card className="reservation-note" appearance="filled-alternative">
        <ShieldCheckmarkRegular />
        <Text>{t('occupiedRooms')}</Text>
        <Badge appearance="tint" color="success">{t('statusOnTarget')}</Badge>
      </Card>
    </OperationWorkspace>
  );
}

const loadDashboard = (): Promise<DashboardData> => api.getDashboardData();

const metricIcons: Record<string, ReactNode> = {
  occupancy: <BedRegular />,
  adr: <MoneyRegular />,
  arrivals: <CalendarLtrRegular />,
  revenue: <WalletRegular />,
};

export function DashboardPage() {
  const { language, t } = useLanguage();
  const navigate = useNavigate();
  const { data, loading, error, retry } = useApiData(loadDashboard);
  const [reportReady, setReportReady] = useState(false);
  const empty = Boolean(data && data.arrivals.length === 0 && data.alerts.length === 0);

  return (
    <section className="page-view dashboard-view">
      <DataStates loading={loading} error={error} empty={empty} retry={retry} onEmptyAction={retry}>
        <>
          <Card className="dashboard-hero" appearance="filled-alternative">
            <svg className="hero-mesh" aria-hidden="true" viewBox="0 0 800 400" preserveAspectRatio="none">
              <defs>
                <radialGradient id="hotel-glow-amber" cx="0%" cy="0%" r="80%">
                  <stop offset="0%" stopColor="var(--brand-accent)" stopOpacity="0.55" />
                  <stop offset="100%" stopColor="var(--brand-accent)" stopOpacity="0" />
                </radialGradient>
                <radialGradient id="hotel-glow-teal" cx="100%" cy="100%" r="80%">
                  <stop offset="0%" stopColor="var(--brand-primary)" stopOpacity="0.55" />
                  <stop offset="100%" stopColor="var(--brand-primary)" stopOpacity="0" />
                </radialGradient>
              </defs>
              <rect width="800" height="400" fill="url(#hotel-glow-amber)" />
              <rect width="800" height="400" fill="url(#hotel-glow-teal)" />
            </svg>
            <div className="hero-content">
              <Text className="hero-eyebrow">{t('executiveEyebrow')}</Text>
              <Title1>{t('executiveHeadline')}</Title1>
              <Text className="hero-subtitle">{t('executiveSubtitle')}</Text>
              <div className="hero-actions">
                <Button
                  className="hero-primary"
                  appearance="primary"
                  icon={<ArrowDownloadRegular />}
                  onClick={() => {
                    downloadCsv(
                      'amman-grand-daily-report.csv',
                      [t('metric'), t('amount')],
                      (data?.metrics ?? []).map((metric) => [
                        language === 'ar' ? metric.label : metric.labelEn,
                        metric.value,
                      ]),
                    );
                    setReportReady(true);
                  }}
                >
                  {t('exportReport')}
                </Button>
                <Button appearance="subtle" onClick={() => {
                  navigate('/reservations');
                }}>
                  {t('viewOperations')}
                </Button>
              </div>
            </div>
            <div className="hero-art" aria-hidden="true">
              <img
                src="https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=860&q=85"
                alt=""
              />
              <span className="hero-art-caption"><StarRegular /> Amman Grand · 5-star hospitality</span>
            </div>
          </Card>
          {reportReady && <MessageBar intent="success" className="inline-notice"><MessageBarBody>{t('createSuccess')}</MessageBarBody></MessageBar>}
          <div className="kpi-grid">
            {data?.metrics.map((metric) => (
              <Card key={metric.id} className="kpi-card" appearance="outline">
                <CardHeader
                  image={<span className={`kpi-icon kpi-icon-${metric.id}`}>{metricIcons[metric.id] ?? <ChartMultipleRegular />}</span>}
                  header={<Text className="kpi-label">{language === 'ar' ? metric.label : metric.labelEn}</Text>}
                  action={<Badge appearance="tint" color={metric.trend === 'up' ? 'success' : 'informative'}>{metric.change}</Badge>}
                />
                <div className="kpi-value">{metric.value}</div>
                <div className="kpi-footer">
                  <span className="kpi-meta">{metric.id === 'revenue' ? t('targetMet') : t('statusOnTarget')}</span>
                  <ProgressBar value={metric.id === 'revenue' ? 0.92 : 0.74} />
                </div>
              </Card>
            ))}
          </div>
          <div className="dashboard-lower-grid">
            <Card className="content-panel" appearance="outline">
              <div className="section-panel-header">
                <SectionHeading icon={<CalendarRegular />} title="latestArrivals" detail={t('arrivalsToday')} />
                <Button appearance="subtle" icon={<ArrowClockwiseRegular />} onClick={retry}>{t('refresh')}</Button>
              </div>
              <OperationTable
                rows={data?.arrivals ?? []}
                columns={[
                  { key: 'title', label: 'guest' },
                  { key: 'location', label: 'room' },
                  { key: 'date', label: 'date' },
                  { key: 'status', label: 'status' },
                ]}
                ariaLabel={t('latestArrivals')}
              />
            </Card>
            <Card className="content-panel alert-panel" appearance="outline">
              <div className="section-panel-header">
                <SectionHeading icon={<ShieldCheckmarkRegular />} title="alerts" detail={t('updatedAt')} />
                <Badge appearance="tint" color="warning">{data?.alerts.length ?? 0}</Badge>
              </div>
              <div className="alert-list">
                {data?.alerts.map((alert) => (
                  <article className="alert-item" key={alert.id}>
                    <span className="alert-icon"><WrenchRegular /></span>
                    <div className="alert-copy">
                      <Text className="alert-title">{language === 'ar' ? alert.title : alert.titleEn}</Text>
                      <Text className="muted-text">{language === 'ar' ? alert.category : alert.categoryEn}</Text>
                    </div>
                    <Badge appearance="tint" color="warning">{language === 'ar' ? alert.status : alert.statusEn}</Badge>
                  </article>
                ))}
              </div>
            </Card>
          </div>
        </>
      </DataStates>
    </section>
  );
}

const loadFrontDesk = (): Promise<FrontDeskData> => api.getFrontDeskData();

export function FrontDeskPage() {
  const { language, t } = useLanguage();
  const { data, loading, error, retry } = useApiData(loadFrontDesk);
  const [activeTab, setActiveTab] = useState('arrivals');
  const [notice, setNotice] = useState<string | null>(null);
  const isEmpty = Boolean(data && data.arrivals.length + data.departures.length + data.inHouse.length === 0);
  const tableRows = activeTab === 'arrivals' ? data?.arrivals : activeTab === 'departures' ? data?.departures : data?.inHouse;
  const handleCheckIn = async () => {
    const reservation = data?.arrivals[0];
    if (!reservation) return;
    try {
      await api.checkInReservation(reservation.id);
      setNotice(t('createSuccess'));
      retry();
    } catch (reason: unknown) {
      setNotice(reason instanceof Error ? reason.message : t('errorTitle'));
    }
  };
  const handleCheckOut = async () => {
    const reservation = data?.inHouse[0];
    if (!reservation) return;
    try {
      await api.checkOutReservation(reservation.id);
      setNotice(t('createSuccess'));
      retry();
    } catch (reason: unknown) {
      setNotice(reason instanceof Error ? reason.message : t('errorTitle'));
    }
  };

  return (
    <section className="page-view">
      <PageHeading
        icon={<PersonRegular />}
        title="titleFrontDesk"
        description="descFrontDesk"
        action={<Button appearance="primary" icon={<CheckmarkCircleRegular />} onClick={() => void handleCheckIn()}>{t('registerArrival')}</Button>}
      />
      <DataStates loading={loading} error={error} empty={isEmpty} retry={retry}>
        <div className="front-desk-layout">
          <Card className="content-panel" appearance="outline">
            <div className="section-panel-header">
              <SectionHeading icon={<CalendarLtrRegular />} title="latestArrivals" detail={t('businessDate')} />
              <Button appearance="secondary" icon={<CheckmarkCircleRegular />} onClick={() => void handleCheckOut()}>{t('completeDeparture')}</Button>
            </div>
            {notice && <MessageBar intent="success" className="inline-notice"><MessageBarBody>{notice}</MessageBarBody></MessageBar>}
            <TabList
              className="page-tabs"
              selectedValue={activeTab}
              onTabSelect={(_, next) => { if (typeof next.value === 'string') setActiveTab(next.value); }}
            >
              <Tab value="arrivals">{t('arrivals')} ({data?.arrivals.length ?? 0})</Tab>
              <Tab value="departures">{t('departures')} ({data?.departures.length ?? 0})</Tab>
              <Tab value="in-house">{t('inHouse')} ({data?.inHouse.length ?? 0})</Tab>
            </TabList>
            <OperationTable
              rows={tableRows ?? []}
              columns={[
                { key: 'date', label: 'date' },
                { key: 'title', label: 'guest' },
                { key: 'location', label: 'room' },
                { key: 'category', label: 'details' },
                { key: 'status', label: 'status' },
              ]}
              ariaLabel={t(activeTab === 'arrivals' ? 'arrivals' : activeTab === 'departures' ? 'departures' : 'inHouse')}
            />
          </Card>
          <Card className="content-panel folio-panel" appearance="outline">
            <SectionHeading icon={<WalletRegular />} title="financeReview" detail={t('sectionDetails')} />
            <div className="folio-lines">
              {data?.folioLines.map((line) => (
                <div className="folio-line" key={line.label}>
                  <Text>{language === 'ar' ? line.label : line.labelEn}</Text>
                  <Text weight="semibold">{line.amount}</Text>
                </div>
              ))}
            </div>
            <Divider />
            <div className="folio-total">
              <Text>{t('guestBalance')}</Text>
              <Text weight="bold">451.92 د.أ</Text>
            </div>
          </Card>
        </div>
      </DataStates>
    </section>
  );
}

interface RoomsData {
  rooms: OperationRecord[];
  tasks: OperationRecord[];
}
const loadRooms = async (): Promise<RoomsData> => Promise.all([
  api.getRoomsStatus(),
  api.listHousekeepingTasks(),
]).then(([rooms, tasks]) => ({ rooms, tasks }));

export function RoomsPage() {
  const { t } = useLanguage();
  const { data, loading, error, retry } = useApiData(loadRooms);
  const [dialogOpen, setDialogOpen] = useState(false);
  const createTask = async (input: { title: string; category: string; location: string; date: string; amount: number; assignedTo: string; details: string }) =>
    api.createHousekeepingTask({
      roomNumber: input.location.replace(/\D/g, '') || '000',
      task: input.title,
      priority: 'medium',
    });

  return (
    <section className="page-view">
      <PageHeading
        icon={<BedRegular />}
        title="titleRooms"
        description="descRooms"
        action={<Button appearance="primary" icon={<AddRegular />} onClick={() => setDialogOpen(true)}>{t('newHousekeeping')}</Button>}
      />
      <DataStates loading={loading} error={error} empty={Boolean(data && data.rooms.length === 0 && data.tasks.length === 0)} retry={retry} onEmptyAction={() => setDialogOpen(true)} emptyActionLabel={t('newHousekeeping')}>
        <div className="rooms-workspace">
          <Card className="content-panel" appearance="outline">
            <div className="section-panel-header">
              <SectionHeading icon={<BedRegular />} title="roomStatus" detail={t('occupiedRooms')} />
              <Badge appearance="tint" color="brand">{data?.rooms.length ?? 0} / 124</Badge>
            </div>
            <OperationTable rows={data?.rooms ?? []} columns={roomColumns} ariaLabel={t('roomStatus')} />
          </Card>
          <Card className="content-panel" appearance="outline">
            <div className="section-panel-header">
              <SectionHeading icon={<PeopleRegular />} title="housekeepingTasks" detail={t('tasks')} />
              <Button appearance="subtle" icon={<ArrowClockwiseRegular />} onClick={retry}>{t('refresh')}</Button>
            </div>
            <OperationTable rows={data?.tasks ?? []} columns={taskColumns} ariaLabel={t('housekeepingTasks')} />
          </Card>
        </div>
      </DataStates>
      <CreateRecordDialog
        open={dialogOpen}
        title={t('newHousekeeping')}
        submitLabel={t('saveChanges')}
        onClose={() => setDialogOpen(false)}
        onCreate={createTask}
        onCreated={retry}
      />
    </section>
  );
}

interface PosData {
  postings: OperationRecord[];
  inventory: OperationRecord[];
}
const loadPos = async (): Promise<PosData> => Promise.all([
  api.listPosPostings(),
  api.listInventoryItems(),
]).then(([postings, inventory]) => ({ postings, inventory }));
const createPosPosting = (input: CreateOperationInput) => api.createPosPosting({
  ...input,
  outlet: input.category,
  tableOrRoom: input.location,
});

export function PosPage() {
  const { t } = useLanguage();
  const { data, loading, error, retry } = useApiData(loadPos);
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <section className="page-view">
      <PageHeading icon={<FoodRegular />} title="titlePos" description="descPos" action={
        <Button appearance="primary" icon={<AddRegular />} onClick={() => setDialogOpen(true)}>{t('newPosting')}</Button>
      } />
      <DataStates loading={loading} error={error} empty={Boolean(data && data.postings.length === 0 && data.inventory.length === 0)} retry={retry}>
        <div className="dashboard-lower-grid">
          <Card className="content-panel" appearance="outline">
            <div className="section-panel-header"><SectionHeading icon={<FoodRegular />} title="openOrders" detail={t('outletsOpen')} /></div>
            <OperationTable rows={data?.postings ?? []} columns={posColumns} ariaLabel={t('openOrders')} />
          </Card>
          <Card className="content-panel stock-alert-panel" appearance="outline">
            <SectionHeading icon={<BoxRegular />} title="inventoryAlerts" detail={t('sectionDetails')} />
            {(data?.inventory ?? []).slice(0, 3).map((item) => (
              <div className="stock-alert-row" key={item.id}>
                <span className="stock-alert-icon"><BoxRegular /></span>
                <div><Text weight="semibold">{item.title}</Text><Text className="muted-text">{item.status}</Text></div>
                <Badge appearance="tint" color={item.status.includes('منخفض') ? 'warning' : 'success'}>{item.amount} د.أ</Badge>
              </div>
            ))}
          </Card>
        </div>
      </DataStates>
      <CreateRecordDialog
        open={dialogOpen}
        title={t('newPosting')}
        submitLabel={t('saveChanges')}
        onClose={() => setDialogOpen(false)}
        onCreate={createPosPosting}
        onCreated={retry}
      />
    </section>
  );
}

const loadFinance = () => api.getFinanceSummary();

export function FinancePage() {
  const { t } = useLanguage();
  const { data, loading, error, retry } = useApiData(loadFinance);
  const [auditMessage, setAuditMessage] = useState<string | null>(null);
  const [auditBusy, setAuditBusy] = useState(false);
  const runAudit = async () => {
    setAuditBusy(true);
    setAuditMessage(null);
    try {
      const result = await api.runNightAudit({ businessDate: '2026-04-29' });
      setAuditMessage(`${t('nightAuditSuccess')} (${result.exceptions})`);
    } catch (reason: unknown) {
      setAuditMessage(reason instanceof Error ? reason.message : t('errorTitle'));
    } finally {
      setAuditBusy(false);
    }
  };

  return (
    <section className="page-view">
      <PageHeading icon={<MoneyRegular />} title="titleFinance" description="descFinance" action={
        <Button appearance="primary" icon={<CheckmarkCircleRegular />} onClick={() => void runAudit()} disabled={auditBusy}>
          {auditBusy ? t('loading') : t('runAudit')}
        </Button>
      } />
      <DataStates loading={loading} error={error} empty={Boolean(data && data.length === 0)} retry={retry}>
        <Card className="content-panel" appearance="outline">
          <div className="section-panel-header">
            <SectionHeading icon={<DocumentRegular />} title="dailyRevenue" detail={t('nightClose')} />
            <Badge appearance="tint" color="warning">{t('pending')}</Badge>
          </div>
          {auditMessage && <MessageBar intent="success" className="inline-notice"><MessageBarBody>{auditMessage}</MessageBarBody></MessageBar>}
          <OperationTable rows={data ?? []} columns={financeColumns} ariaLabel={t('dailyRevenue')} />
        </Card>
        <Card className="reconciliation-card" appearance="filled-alternative">
          <SectionHeading icon={<ChartMultipleRegular />} title="reconciliation" detail={t('businessDate')} />
          <div className="reconciliation-stats">
            <div><Text className="muted-text">{t('roomRevenue')}</Text><Text weight="bold">18,940 د.أ</Text></div>
            <div><Text className="muted-text">{t('salesToday')}</Text><Text weight="bold">6,630 د.أ</Text></div>
            <div><Text className="muted-text">{t('amount')}</Text><Text weight="bold">27,730 د.أ</Text></div>
          </div>
        </Card>
      </DataStates>
    </section>
  );
}

interface InventoryData {
  purchases: OperationRecord[];
  items: OperationRecord[];
  suppliers: OperationRecord[];
}
const loadInventory = async (): Promise<InventoryData> => Promise.all([
  api.listPurchaseRequests(),
  api.listInventoryItems(),
  api.listSuppliers(),
]).then(([purchases, items, suppliers]) => ({ purchases, items, suppliers }));

export function InventoryPage() {
  const { t } = useLanguage();
  const { data, loading, error, retry } = useApiData(loadInventory);
  const [activeTab, setActiveTab] = useState('stock');
  const [dialogOpen, setDialogOpen] = useState(false);
  const rows = activeTab === 'stock' ? data?.items : activeTab === 'purchases' ? data?.purchases : data?.suppliers;
  const createPurchase = (input: Parameters<typeof api.createPurchaseRequest>[0]) => api.createPurchaseRequest(input);

  return (
    <section className="page-view">
      <PageHeading icon={<BoxRegular />} title="titleInventory" description="descInventory" action={
        <Button appearance="primary" icon={<AddRegular />} onClick={() => setDialogOpen(true)}>{t('newPurchase')}</Button>
      } />
      <DataStates
        loading={loading}
        error={error}
        empty={Boolean(data && data.items.length + data.purchases.length + data.suppliers.length === 0)}
        retry={retry}
        onEmptyAction={() => setDialogOpen(true)}
        emptyActionLabel={t('newPurchase')}
      >
        <Card className="content-panel" appearance="outline">
          <div className="section-panel-header">
            <SectionHeading icon={<BoxRegular />} title="stockList" detail={t('sectionDetails')} />
            <Button appearance="subtle" icon={<ArrowClockwiseRegular />} onClick={retry}>{t('refresh')}</Button>
          </div>
          <TabList
            className="page-tabs"
            selectedValue={activeTab}
            onTabSelect={(_, next) => { if (typeof next.value === 'string') setActiveTab(next.value); }}
          >
            <Tab value="stock">{t('stockList')} ({data?.items.length ?? 0})</Tab>
            <Tab value="purchases">{t('requestList')} ({data?.purchases.length ?? 0})</Tab>
            <Tab value="suppliers">{t('supplierList')} ({data?.suppliers.length ?? 0})</Tab>
          </TabList>
          <OperationTable rows={rows ?? []} columns={activeTab === 'stock' ? inventoryColumns : activeTab === 'purchases' ? reservationColumns : employeeColumns} ariaLabel={t(activeTab === 'stock' ? 'stockList' : activeTab === 'purchases' ? 'requestList' : 'supplierList')} />
        </Card>
      </DataStates>
      <CreateRecordDialog open={dialogOpen} title={t('newPurchase')} submitLabel={t('saveChanges')} onClose={() => setDialogOpen(false)} onCreate={createPurchase} onCreated={retry} />
    </section>
  );
}

interface HrData {
  employees: OperationRecord[];
  attendance: OperationRecord[];
  leave: OperationRecord[];
  payroll: OperationRecord[];
}
const loadHr = async (): Promise<HrData> => Promise.all([
  api.listEmployees(),
  api.listAttendance(),
  api.listLeaveRequests(),
  api.getPayrollSummary(),
]).then(([employees, attendance, leave, payroll]) => ({ employees, attendance, leave, payroll }));

export function HrPage() {
  const { t } = useLanguage();
  const { data, loading, error, retry } = useApiData(loadHr);
  const [tab, setTab] = useState('team');
  const [dialogOpen, setDialogOpen] = useState(false);
  const dataset = tab === 'team' ? data?.employees : tab === 'attendance' ? data?.attendance : tab === 'leave' ? data?.leave : data?.payroll;
  const columns: RecordColumn[] = tab === 'payroll'
    ? [{ key: 'title', label: 'request' }, { key: 'category', label: 'employee' }, { key: 'amount', label: 'payroll' }, { key: 'status', label: 'status' }]
    : tab === 'leave'
      ? [{ key: 'title', label: 'request' }, { key: 'category', label: 'employee' }, { key: 'date', label: 'date' }, { key: 'status', label: 'status' }]
      : employeeColumns;
  const empty = Boolean(data && data.employees.length + data.attendance.length + data.leave.length + data.payroll.length === 0);

  return (
    <section className="page-view">
      <PageHeading icon={<PeopleRegular />} title="titleHr" description="descHr" action={
        <Button appearance="primary" icon={<AddRegular />} onClick={() => setDialogOpen(true)}>{t('newEmployee')}</Button>
      } />
      <DataStates loading={loading} error={error} empty={empty} retry={retry} onEmptyAction={() => setDialogOpen(true)} emptyActionLabel={t('newEmployee')}>
        <Card className="content-panel" appearance="outline">
          <div className="section-panel-header"><SectionHeading icon={<PeopleRegular />} title="directory" detail={t('teamAttendance')} /></div>
          <TabList className="page-tabs" selectedValue={tab} onTabSelect={(_, next) => { if (typeof next.value === 'string') setTab(next.value); }}>
            <Tab value="team">{t('directory')} ({data?.employees.length ?? 0})</Tab>
            <Tab value="attendance">{t('teamAttendance')} ({data?.attendance.length ?? 0})</Tab>
            <Tab value="leave">{t('leaveRequests')} ({data?.leave.length ?? 0})</Tab>
            <Tab value="payroll">{t('payrollSummary')} ({data?.payroll.length ?? 0})</Tab>
          </TabList>
          <OperationTable rows={dataset ?? []} columns={columns} ariaLabel={t(tab === 'team' ? 'directory' : tab === 'attendance' ? 'teamAttendance' : tab === 'leave' ? 'leaveRequests' : 'payrollSummary')} />
        </Card>
      </DataStates>
      <CreateRecordDialog
        open={dialogOpen}
        title={t('newEmployee')}
        submitLabel={t('saveChanges')}
        onClose={() => setDialogOpen(false)}
        onCreate={(input) => api.createEmployee(input)}
        onCreated={retry}
      />
    </section>
  );
}

export function MaintenancePage() {
  return (
    <OperationWorkspace
      title="titleMaintenance"
      description="descMaintenance"
      icon={<WrenchRegular />}
      load={loadWorkOrders}
      columns={workOrderColumns}
      actionLabel="newWorkOrder"
      create={createWorkOrder}
    />
  );
}

export function EventsPage() {
  return (
    <OperationWorkspace
      title="titleEvents"
      description="descEvents"
      icon={<CalendarRegular />}
      load={loadEvents}
      columns={eventColumns}
      actionLabel="newEvent"
      create={createEvent}
    />
  );
}

const loadRevenue = (): Promise<RevenueReport> => api.getRevenueReport();

export function RevenuePage() {
  const { language, t } = useLanguage();
  const { data, loading, error, retry } = useApiData(loadRevenue);
  const [occupancy, setOccupancy] = useState<OperationRecord[] | null>(null);
  const [occupancyError, setOccupancyError] = useState<string | null>(null);
  const empty = Boolean(data && data.metrics.length === 0 && data.channels.length === 0);

  const loadOccupancy = async () => {
    try {
      setOccupancy(await api.getOccupancyReport({ from: '2026-04-29', to: '2026-05-29' }));
      setOccupancyError(null);
    } catch (reason: unknown) {
      setOccupancyError(reason instanceof Error ? reason.message : t('errorTitle'));
    }
  };

  return (
    <section className="page-view">
      <PageHeading icon={<ChartMultipleRegular />} title="titleRevenue" description="descRevenue" action={
        <Button appearance="secondary" icon={<ArrowDownloadRegular />} onClick={() => void loadOccupancy()}>{t('forecastTitle')}</Button>
      } />
      <DataStates loading={loading} error={error} empty={empty} retry={retry} onEmptyAction={retry}>
        <div className="kpi-grid">
          {data?.metrics.map((metric, index) => (
            <Card className="kpi-card revenue-kpi" key={metric.id} appearance="outline">
              <CardHeader
                image={<span className="kpi-icon"><ChartMultipleRegular /></span>}
                header={<Text className="kpi-label">{language === 'ar' ? metric.label : metric.labelEn}</Text>}
                action={<Badge appearance="tint" color="success">{metric.change}</Badge>}
              />
              <div className="kpi-value">{metric.value}</div>
              <ProgressBar value={[0.82, 0.76, 0.69, 0.78][index] ?? 0.7} />
            </Card>
          ))}
        </div>
        <Card className="content-panel" appearance="outline">
          <div className="section-panel-header"><SectionHeading icon={<ArrowTrendingRegular />} title="channelPerformance" detail={t('forecastTitle')} /></div>
          <OperationTable rows={data?.channels ?? []} columns={channelColumns} ariaLabel={t('channelPerformance')} />
        </Card>
        {occupancyError && <MessageBar intent="error"><MessageBarBody>{occupancyError}</MessageBarBody></MessageBar>}
        {occupancy && (
          <Card className="content-panel" appearance="outline">
            <SectionHeading icon={<BedRegular />} title="occupancyForecast" detail={t('businessDate')} />
            <OperationTable rows={occupancy} columns={roomColumns} ariaLabel={t('occupancyForecast')} />
          </Card>
        )}
      </DataStates>
    </section>
  );
}

export function GuestsPage() {
  return (
    <OperationWorkspace
      title="titleGuests"
      description="descGuests"
      icon={<ContactCardRegular />}
      load={loadGuests}
      columns={guestColumns}
      actionLabel="newGuest"
      create={createGuest}
    />
  );
}

export function ChannelsPage() {
  const { t } = useLanguage();
  const [syncResult, setSyncResult] = useState<string | null>(null);
  const syncChannels = async () => {
    try {
      const result = await api.runChannelSync();
      setSyncResult(`${t('channelSyncSuccess')} (${result.processedChannels})`);
    } catch (reason: unknown) {
      setSyncResult(reason instanceof Error ? reason.message : t('errorTitle'));
    }
  };

  return (
    <OperationWorkspace
      title="titleChannels"
      description="descChannels"
      icon={<ArrowSyncRegular />}
      load={loadChannels}
      columns={channelColumns}
      headerAction={<Button appearance="primary" icon={<ArrowSyncRegular />} onClick={() => void syncChannels()}>{t('syncChannels')}</Button>}
    >
      {syncResult && <MessageBar intent="success" className="inline-notice"><MessageBarBody>{syncResult}</MessageBarBody></MessageBar>}
    </OperationWorkspace>
  );
}

interface ReportsData {
  definitions: Awaited<ReturnType<typeof api.getReportDefinitions>>;
  property: Awaited<ReturnType<typeof api.getPropertySettings>>;
  integrations: Awaited<ReturnType<typeof api.listIntegrationStatuses>>;
}
const loadReports = async (): Promise<ReportsData> => Promise.all([
  api.getReportDefinitions(),
  api.getPropertySettings(),
  api.listIntegrationStatuses(),
]).then(([definitions, property, integrations]) => ({ definitions, property, integrations }));

export function ReportsPage() {
  const { language, t } = useLanguage();
  const { data, loading, error, retry } = useApiData(loadReports);
  const empty = Boolean(data && data.definitions.length === 0 && data.integrations.length === 0 && !data.property.property);
  const exportReports = () => {
    downloadCsv(
      'amman-grand-report-schedule.csv',
      [t('report'), t('schedule'), t('owner')],
      (data?.definitions ?? []).map((report) => [report.name, report.schedule, report.owner]),
    );
  };

  return (
    <section className="page-view">
      <PageHeading icon={<DocumentRegular />} title="titleReports" description="descReports" action={
        <Button appearance="primary" icon={<ArrowDownloadRegular />} onClick={exportReports}>{t('exportReport')}</Button>
      } />
      <DataStates loading={loading} error={error} empty={empty} retry={retry}>
        <div className="reports-grid">
          <Card className="content-panel" appearance="outline">
            <div className="section-panel-header"><SectionHeading icon={<DocumentRegular />} title="definitions" detail={t('sectionDetails')} /></div>
            <div className="report-list">
              {data?.definitions.map((report) => (
                <article className="report-row" key={report.id}>
                  <span className="report-icon"><DocumentRegular /></span>
                  <div className="report-main"><Text weight="semibold">{report.name}</Text><Text className="muted-text">{report.schedule}</Text></div>
                  <Text className="report-owner">{report.owner}</Text>
                  <Button
                    appearance="subtle"
                    aria-label={t('exportReport')}
                    icon={<ArrowDownloadRegular />}
                    onClick={() => downloadCsv(
                      `${report.id.toLowerCase()}-report.csv`,
                      [t('report'), t('schedule'), t('owner')],
                      [[report.name, report.schedule, report.owner]],
                    )}
                  />
                </article>
              ))}
            </div>
          </Card>
          <Card className="content-panel property-settings" appearance="outline">
            <div className="section-panel-header"><SectionHeading icon={<BuildingRegular />} title="propertySettings" detail={t('appName')} /></div>
            <dl>
              <div><dt>{t('property')}</dt><dd>{language === 'ar' ? data?.property.property : 'Amman Grand Hotel'}</dd></div>
              <div><dt>{t('currency')}</dt><dd>{language === 'ar' ? data?.property.currency : 'JOD · Jordanian dinar'}</dd></div>
              <div><dt>{t('timeZone')}</dt><dd>{language === 'ar' ? data?.property.timeZone : 'Asia/Amman · Amman'}</dd></div>
              <div><dt>{t('languages')}</dt><dd>{language === 'ar' ? data?.property.languages : 'Arabic · English'}</dd></div>
            </dl>
          </Card>
          <Card className="content-panel integrations-panel" appearance="outline">
            <div className="section-panel-header"><SectionHeading icon={<ArrowSyncRegular />} title="integrations" detail={t('sectionDetails')} /></div>
            <div className="integration-list">
              {data?.integrations.map((integration) => (
                <div className="integration-row" key={integration.id}>
                  <span className="integration-icon"><ArrowSyncRegular /></span>
                  <div><Text weight="semibold">{integration.name}</Text><Text className="muted-text">{integration.lastSync}</Text></div>
                  <Badge appearance="tint" color={integration.status.includes('متصل') ? 'success' : 'warning'}>{integration.status}</Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </DataStates>
    </section>
  );
}
