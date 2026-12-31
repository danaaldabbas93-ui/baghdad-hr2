import { useEffect, useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  Select,
  Tab,
  TabList,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Text,
} from '@fluentui/react-components';
import {
  AddRegular,
  ArrowDownloadRegular,
  PrintRegular,
  ShieldCheckmarkRegular,
} from '@fluentui/react-icons';
import {
  exportCsv,
  fetchAuditLogs,
  fetchHrEmployees,
  fetchHrSettings,
  fetchPayrollRuns,
  fetchSscStatement,
  lockPayrollRun,
  resignHrEmployee,
  saveHrEmployee,
  saveHrSettings,
  type HrAuditEntry,
  type HrEmployee,
  type HrPayrollRun,
  type HrSettings,
  type HrSscRow,
} from '../api/hrClient';
import { useLanguage } from '../i18n';

type HrTab = 'employees' | 'ssc' | 'payroll' | 'archive' | 'settings';

const fmtNum = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function HrSuitePage() {
  const { language } = useLanguage();
  const ar = language === 'ar';

  const [tab, setTab] = useState<HrTab>('employees');
  const [employees, setEmployees] = useState<HrEmployee[]>([]);
  const [sscRows, setSscRows] = useState<HrSscRow[]>([]);
  const [sscMeta, setSscMeta] = useState({ employeeRate: 0.075, employerRate: 0.1425, totalEmployeeShare: 0, totalEmployerShare: 0 });
  const [payrollRuns, setPayrollRuns] = useState<HrPayrollRun[]>([]);
  const [settings, setSettings] = useState<HrSettings>({
    employeeSscRate: 0.075,
    employerSscRate: 0.1425,
    overtimeMultiplier: 1.25,
    defaultDailyHours: 8,
    maxLoanInstallmentRatio: 0.4,
    branches: [],
  });
  const [audit, setAudit] = useState<HrAuditEntry[]>([]);
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [notice, setNotice] = useState<{ intent: 'success' | 'error'; text: string } | null>(null);

  // Add employee modal
  const [addOpen, setAddOpen] = useState(false);
  const [empForm, setEmpForm] = useState({
    name: '',
    role: '',
    department: 'Front Desk',
    branch: 'المقر الرئيسي - JO Space',
    dailyWorkHours: '8',
    hireDate: new Date().toISOString().slice(0, 10),
    salary: '600',
    allowances: '0',
    sscNumber: '',
    sscRegistrationDate: '',
    phone: '',
  });

  // Resign modal
  const [resignTarget, setResignTarget] = useState<HrEmployee | null>(null);
  const [resignType, setResignType] = useState<'Immediate' | 'NoticePeriod'>('Immediate');
  const [effectiveDate, setEffectiveDate] = useState(new Date().toISOString().slice(0, 10));
  const [noticeEndDate, setNoticeEndDate] = useState('');
  const [resignReason, setResignReason] = useState('');

  // Payroll lock input
  const [monthKey, setMonthKey] = useState(new Date().toISOString().slice(0, 7));

  async function refreshAll() {
    const [emps, ssc, runs, cfg, logs] = await Promise.all([
      fetchHrEmployees(),
      fetchSscStatement(),
      fetchPayrollRuns(),
      fetchHrSettings(),
      fetchAuditLogs(),
    ]);
    setEmployees(emps);
    setSscRows(ssc.rows);
    setSscMeta({
      employeeRate: ssc.employeeRate,
      employerRate: ssc.employerRate,
      totalEmployeeShare: ssc.totalEmployeeShare,
      totalEmployerShare: ssc.totalEmployerShare,
    });
    setPayrollRuns(runs);
    setSettings(cfg);
    setAudit(logs);
  }

  useEffect(() => {
    void refreshAll().catch((err: unknown) => {
      setNotice({ intent: 'error', text: err instanceof Error ? err.message : 'Failed to load HR data.' });
    });
  }, []);

  const filteredEmployees = useMemo(
    () => employees.filter((e) => branchFilter === 'ALL' || e.branch === branchFilter),
    [employees, branchFilter],
  );

  const formerEmployees = useMemo(
    () => employees.filter((e) => e.status === 'تسوية' || Boolean(e.exitDate)),
    [employees],
  );

  async function handleSaveEmployee() {
    setNotice(null);
    try {
      await saveHrEmployee({
        name: empForm.name.trim(),
        role: empForm.role.trim(),
        department: empForm.department.trim(),
        branch: empForm.branch,
        shift: 'A1',
        dailyWorkHours: Number(empForm.dailyWorkHours) || 8,
        hireDate: empForm.hireDate,
        status: 'نشط',
        salary: Number(empForm.salary) || 0,
        allowances: Number(empForm.allowances) || 0,
        sscStatus: empForm.sscNumber ? 'مسجل' : 'قيد التسجيل',
        sscNumber: empForm.sscNumber.trim() || null,
        sscRegistrationDate: empForm.sscRegistrationDate || null,
        phone: empForm.phone.trim() || null,
      });
      setAddOpen(false);
      setEmpForm({
        name: '', role: '', department: 'Front Desk', branch: settings.branches[0] ?? 'غير محدد',
        dailyWorkHours: '8', hireDate: new Date().toISOString().slice(0, 10),
        salary: '600', allowances: '0', sscNumber: '', sscRegistrationDate: '', phone: '',
      });
      setNotice({ intent: 'success', text: ar ? 'تم حفظ ملف الموظف بنجاح.' : 'Employee profile saved.' });
      await refreshAll();
    } catch (err) {
      setNotice({ intent: 'error', text: err instanceof Error ? err.message : 'Error saving employee.' });
    }
  }

  async function handleResign() {
    if (!resignTarget) return;
    setNotice(null);
    try {
      await resignHrEmployee(resignTarget.id, {
        resignationType: resignType,
        effectiveDate,
        noticeEndDate: resignType === 'NoticePeriod' ? noticeEndDate : undefined,
        reason: resignReason.trim(),
      });
      setResignTarget(null);
      setResignReason('');
      setNotice({ intent: 'success', text: ar ? 'تم تسجيل الاستقالة وتحديث سجل التدقيق.' : 'Resignation recorded and audited.' });
      await refreshAll();
    } catch (err) {
      setNotice({ intent: 'error', text: err instanceof Error ? err.message : 'Error recording resignation.' });
    }
  }

  async function handleLockPayroll() {
    setNotice(null);
    try {
      const run = await lockPayrollRun(monthKey);
      setNotice({
        intent: 'success',
        text: ar
          ? `تم قفل مسير الرواتب للشهر ${run.monthKey} (الصافي: ${fmtNum(run.totalNet)} د.أ)`
          : `Payroll locked for ${run.monthKey} (Net: ${fmtNum(run.totalNet)} JOD)`,
      });
      await refreshAll();
    } catch (err) {
      setNotice({ intent: 'error', text: err instanceof Error ? err.message : 'Error locking payroll.' });
    }
  }

  async function handleSaveSettings() {
    setNotice(null);
    try {
      await saveHrSettings(settings);
      setNotice({ intent: 'success', text: ar ? 'تم حفظ إعدادات الرواتب والضمان.' : 'HR settings saved.' });
      await refreshAll();
    } catch (err) {
      setNotice({ intent: 'error', text: err instanceof Error ? err.message : 'Error saving settings.' });
    }
  }

  return (
    <section className="page-view" dir="ltr">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <div>
          <Text as="h1" size={600} weight="semibold" block>
            {ar ? 'الموارد البشرية والرواتب — شركة JO Space' : 'HR & Payroll — JO Space'}
          </Text>
          <Text size={300}>
            {ar
              ? 'الفروع، الضمان الاجتماعي، الاستقالات والإنذار، الأرشيف والتسويات، مسير الرواتب وسجل التدقيق.'
              : 'Branches, SSC statement, resignations, archive & settlements, payroll runs, and audit log.'}
          </Text>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button appearance="primary" icon={<AddRegular />} onClick={() => setAddOpen(true)}>
            {ar ? 'إضافة موظف' : 'Add employee'}
          </Button>
          <Button icon={<PrintRegular />} onClick={() => window.print()}>
            {ar ? 'طباعة' : 'Print'}
          </Button>
        </div>
      </div>

      {notice && (
        <MessageBar intent={notice.intent} style={{ marginBottom: 12 }}>
          <MessageBarBody>{notice.text}</MessageBarBody>
        </MessageBar>
      )}

      <TabList selectedValue={tab} onTabSelect={(_, d) => setTab(d.value as HrTab)} style={{ marginBottom: 16 }}>
        <Tab value="employees">{ar ? `الموظفون والفروع (${employees.length})` : `Employees & Branches (${employees.length})`}</Tab>
        <Tab value="ssc" icon={<ShieldCheckmarkRegular />}>{ar ? `كشف الضمان (${sscRows.length})` : `SSC Statement (${sscRows.length})`}</Tab>
        <Tab value="payroll">{ar ? 'مسير الرواتب' : 'Payroll Runs'}</Tab>
        <Tab value="archive">{ar ? `الأرشيف والتسويات (${formerEmployees.length})` : `Archive & Settlements (${formerEmployees.length})`}</Tab>
        <Tab value="settings">{ar ? 'الإعدادات والتدقيق' : 'Settings & Audit'}</Tab>
      </TabList>

      {tab === 'employees' && (
        <Card appearance="outline" className="table-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: 12, flexWrap: 'wrap' }}>
            <Select value={branchFilter} onChange={(_, d) => setBranchFilter(d.value)}>
              <option value="ALL">{ar ? 'كل الفروع' : 'All branches'}</option>
              {settings.branches.map((b) => <option key={b} value={b}>{b}</option>)}
            </Select>
            <Button
              icon={<ArrowDownloadRegular />}
              onClick={() => exportCsv(
                'employees.csv',
                ['ID', 'Name', 'Role', 'Department', 'Branch', 'HireDate', 'DailyHours', 'Salary', 'SSCNumber', 'SSCDate', 'Status'],
                filteredEmployees.map((e) => [e.id, e.name, e.role, e.department, e.branch, e.hireDate, e.dailyWorkHours, e.salary, e.sscNumber, e.sscRegistrationDate, e.status]),
              )}
            >
              {ar ? 'تصدير CSV' : 'Export CSV'}
            </Button>
          </div>
          <div className="table-scroll">
            <Table size="small">
              <TableHeader>
                <TableRow>
                  <TableHeaderCell>ID</TableHeaderCell>
                  <TableHeaderCell>{ar ? 'الاسم' : 'Name'}</TableHeaderCell>
                  <TableHeaderCell>{ar ? 'الوظيفة' : 'Role'}</TableHeaderCell>
                  <TableHeaderCell>{ar ? 'الفرع' : 'Branch'}</TableHeaderCell>
                  <TableHeaderCell>{ar ? 'الساعات/يوم' : 'Hrs/Day'}</TableHeaderCell>
                  <TableHeaderCell>{ar ? 'الراتب الأساسي' : 'Base Salary'}</TableHeaderCell>
                  <TableHeaderCell>{ar ? 'الضمان' : 'SSC'}</TableHeaderCell>
                  <TableHeaderCell>{ar ? 'الحالة' : 'Status'}</TableHeaderCell>
                  <TableHeaderCell>{ar ? 'إجراء' : 'Action'}</TableHeaderCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEmployees.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>{e.id}</TableCell>
                    <TableCell>{e.name}</TableCell>
                    <TableCell>{e.role}</TableCell>
                    <TableCell>{e.branch}</TableCell>
                    <TableCell>{e.dailyWorkHours}</TableCell>
                    <TableCell>{fmtNum(e.salary)} JOD</TableCell>
                    <TableCell>
                      <Badge color={e.sscNumber ? 'success' : 'warning'}>
                        {e.sscNumber ? `${e.sscNumber} (${e.sscRegistrationDate})` : e.sscStatus}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge color={e.status === 'تسوية' ? 'danger' : e.noticeEndDate ? 'warning' : 'success'}>
                        {e.noticeEndDate ? `${e.status} · إنذار حتى ${e.noticeEndDate}` : e.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {e.status !== 'تسوية' && (
                        <Button size="small" onClick={() => setResignTarget(e)}>
                          {ar ? 'استقالة' : 'Resign'}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      {tab === 'ssc' && (
        <Card appearance="outline" className="table-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 12, flexWrap: 'wrap', gap: 12 }}>
            <Text weight="semibold">
              {ar
                ? `حصة الموظف (${(sscMeta.employeeRate * 100).toFixed(2)}%): ${fmtNum(sscMeta.totalEmployeeShare)} JOD | حصة الشركة (${(sscMeta.employerRate * 100).toFixed(2)}%): ${fmtNum(sscMeta.totalEmployerShare)} JOD`
                : `Employee (${(sscMeta.employeeRate * 100).toFixed(2)}%): ${fmtNum(sscMeta.totalEmployeeShare)} JOD | Employer (${(sscMeta.employerRate * 100).toFixed(2)}%): ${fmtNum(sscMeta.totalEmployerShare)} JOD`}
            </Text>
            <Button
              icon={<ArrowDownloadRegular />}
              onClick={() => exportCsv(
                'ssc-statement.csv',
                ['EmployeeID', 'Name', 'Branch', 'SSCNumber', 'RegistrationDate', 'BaseSalary', 'EmployeeShare', 'EmployerShare'],
                sscRows.map((r) => [r.employeeId, r.employeeName, r.branch, r.sscNumber, r.sscRegistrationDate, r.baseSalary, r.employeeShare, r.employerShare]),
              )}
            >
              {ar ? 'تصدير كشف الضمان CSV' : 'Export SSC CSV'}
            </Button>
          </div>
          <div className="table-scroll">
            <Table size="small">
              <TableHeader>
                <TableRow>
                  <TableHeaderCell>ID</TableHeaderCell>
                  <TableHeaderCell>{ar ? 'الموظف' : 'Employee'}</TableHeaderCell>
                  <TableHeaderCell>{ar ? 'رقم الضمان' : 'SSC Number'}</TableHeaderCell>
                  <TableHeaderCell>{ar ? 'تاريخ التسجيل' : 'Reg Date'}</TableHeaderCell>
                  <TableHeaderCell>{ar ? 'الراتب الأساسي' : 'Base Salary'}</TableHeaderCell>
                  <TableHeaderCell>{ar ? 'حصة الموظف' : 'Employee Share'}</TableHeaderCell>
                  <TableHeaderCell>{ar ? 'حصة الشركة' : 'Employer Share'}</TableHeaderCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sscRows.map((r) => (
                  <TableRow key={r.employeeId}>
                    <TableCell>{r.employeeId}</TableCell>
                    <TableCell>{r.employeeName}</TableCell>
                    <TableCell>{r.sscNumber}</TableCell>
                    <TableCell>{r.sscRegistrationDate}</TableCell>
                    <TableCell>{fmtNum(r.baseSalary)} JOD</TableCell>
                    <TableCell>{fmtNum(r.employeeShare)} JOD</TableCell>
                    <TableCell>{fmtNum(r.employerShare)} JOD</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      {tab === 'payroll' && (
        <Card appearance="outline" className="table-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 12, flexWrap: 'wrap' }}>
            <Input type="month" value={monthKey} onChange={(_, d) => setMonthKey(d.value)} />
            <Button appearance="primary" onClick={handleLockPayroll}>
              {ar ? 'احتساب وقفل مسير الرواتب' : 'Run & Lock Payroll'}
            </Button>
          </div>
          <div className="table-scroll">
            <Table size="small">
              <TableHeader>
                <TableRow>
                  <TableHeaderCell>{ar ? 'الشهر' : 'Month'}</TableHeaderCell>
                  <TableHeaderCell>{ar ? 'الإجمالي' : 'Gross'}</TableHeaderCell>
                  <TableHeaderCell>{ar ? 'الإضافي' : 'Overtime'}</TableHeaderCell>
                  <TableHeaderCell>{ar ? 'ضمان موظف' : 'SSC Emp'}</TableHeaderCell>
                  <TableHeaderCell>{ar ? 'ضمان شركة' : 'SSC Co'}</TableHeaderCell>
                  <TableHeaderCell>{ar ? 'الصافي' : 'Net Total'}</TableHeaderCell>
                  <TableHeaderCell>{ar ? 'المقفِل' : 'Locked By'}</TableHeaderCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payrollRuns.map((r) => (
                  <TableRow key={r.monthKey}>
                    <TableCell>{r.monthKey}</TableCell>
                    <TableCell>{fmtNum(r.totalGross)} JOD</TableCell>
                    <TableCell>{fmtNum(r.totalOvertime)} JOD</TableCell>
                    <TableCell>{fmtNum(r.totalSscEmployee)} JOD</TableCell>
                    <TableCell>{fmtNum(r.totalSscEmployer)} JOD</TableCell>
                    <TableCell>{fmtNum(r.totalNet)} JOD</TableCell>
                    <TableCell>{r.lockedBy}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      {tab === 'archive' && (
        <Card appearance="outline" className="table-card">
          <div style={{ display: 'flex', justifyContent: 'flex-end', padding: 12 }}>
            <Button
              icon={<ArrowDownloadRegular />}
              onClick={() => exportCsv(
                'former-employees-archive.csv',
                ['ID', 'Name', 'Branch', 'HireDate', 'ExitDate', 'ResignationType', 'Reason', 'Salary'],
                formerEmployees.map((e) => [e.id, e.name, e.branch, e.hireDate, e.exitDate, e.resignationType, e.exitReason, e.salary]),
              )}
            >
              {ar ? 'تصدير الأرشيف CSV' : 'Export Archive CSV'}
            </Button>
          </div>
          <div className="table-scroll">
            <Table size="small">
              <TableHeader>
                <TableRow>
                  <TableHeaderCell>ID</TableHeaderCell>
                  <TableHeaderCell>{ar ? 'الموظف' : 'Employee'}</TableHeaderCell>
                  <TableHeaderCell>{ar ? 'الفرع' : 'Branch'}</TableHeaderCell>
                  <TableHeaderCell>{ar ? 'نوع الاستقالة' : 'Type'}</TableHeaderCell>
                  <TableHeaderCell>{ar ? 'آخر دوام' : 'Last Day'}</TableHeaderCell>
                  <TableHeaderCell>{ar ? 'السبب' : 'Reason'}</TableHeaderCell>
                  <TableHeaderCell>{ar ? 'الراتب المسجل' : 'Salary'}</TableHeaderCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {formerEmployees.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>{e.id}</TableCell>
                    <TableCell>{e.name}</TableCell>
                    <TableCell>{e.branch}</TableCell>
                    <TableCell>{e.resignationType ?? 'Immediate'}</TableCell>
                    <TableCell>{e.exitDate ?? '—'}</TableCell>
                    <TableCell>{e.exitReason ?? '—'}</TableCell>
                    <TableCell>{fmtNum(e.salary)} JOD</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      {tab === 'settings' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <Card appearance="outline" style={{ padding: 16 }}>
            <Text weight="semibold" size={400} block style={{ marginBottom: 12 }}>
              {ar ? 'إعدادات الرواتب والضمان وسياسة السلف' : 'Payroll, SSC & Loan Policy Settings'}
            </Text>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
              <Field label={ar ? 'نسبة ضمان الموظف' : 'Employee SSC Rate'}>
                <Input type="number" step="0.005" value={String(settings.employeeSscRate)} onChange={(_, d) => setSettings({ ...settings, employeeSscRate: Number(d.value) || 0 })} />
              </Field>
              <Field label={ar ? 'نسبة ضمان الشركة' : 'Employer SSC Rate'}>
                <Input type="number" step="0.005" value={String(settings.employerSscRate)} onChange={(_, d) => setSettings({ ...settings, employerSscRate: Number(d.value) || 0 })} />
              </Field>
              <Field label={ar ? 'معامل الإضافي' : 'Overtime Multiplier'}>
                <Input type="number" step="0.05" value={String(settings.overtimeMultiplier)} onChange={(_, d) => setSettings({ ...settings, overtimeMultiplier: Number(d.value) || 1 })} />
              </Field>
              <Field label={ar ? 'ساعات العمل اليومية الافتراضية' : 'Default Daily Hours'}>
                <Input type="number" value={String(settings.defaultDailyHours)} onChange={(_, d) => setSettings({ ...settings, defaultDailyHours: Number(d.value) || 8 })} />
              </Field>
              <Field label={ar ? 'الحد الأقصى لقسط السلفة (نسبة)' : 'Max Loan Ratio'}>
                <Input type="number" step="0.05" value={String(settings.maxLoanInstallmentRatio)} onChange={(_, d) => setSettings({ ...settings, maxLoanInstallmentRatio: Number(d.value) || 0.4 })} />
              </Field>
            </div>
            <div style={{ marginTop: 12 }}>
              <Button appearance="primary" onClick={handleSaveSettings}>
                {ar ? 'حفظ الإعدادات' : 'Save settings'}
              </Button>
            </div>
          </Card>

          <Card appearance="outline" className="table-card">
            <Text weight="semibold" size={400} block style={{ padding: 12 }}>
              {ar ? 'سجل التدقيق (Audit Log)' : 'Audit Log'}
            </Text>
            <div className="table-scroll">
              <Table size="small">
                <TableHeader>
                  <TableRow>
                    <TableHeaderCell>{ar ? 'الوقت' : 'Time'}</TableHeaderCell>
                    <TableHeaderCell>{ar ? 'المستخدم' : 'User'}</TableHeaderCell>
                    <TableHeaderCell>{ar ? 'الإجراء' : 'Action'}</TableHeaderCell>
                    <TableHeaderCell>{ar ? 'التفاصيل' : 'Summary'}</TableHeaderCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {audit.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell>{a.loggedAt.slice(0, 16).replace('T', ' ')}</TableCell>
                      <TableCell>{a.userName}</TableCell>
                      <TableCell><Badge>{a.action}</Badge></TableCell>
                      <TableCell>{a.summary}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>
        </div>
      )}

      {/* Add Employee Dialog */}
      <Dialog open={addOpen} onOpenChange={(_, d) => setAddOpen(d.open)}>
        <DialogSurface dir="ltr">
          <DialogBody>
            <DialogTitle>{ar ? 'إضافة موظف جديد' : 'Add New Employee'}</DialogTitle>
            <DialogContent style={{ display: 'grid', gap: 10 }}>
              <Field label={ar ? 'الاسم الكامل' : 'Full Name'} required>
                <Input value={empForm.name} onChange={(_, d) => setEmpForm({ ...empForm, name: d.value })} />
              </Field>
              <Field label={ar ? 'المسمى الوظيفي' : 'Role'} required>
                <Input value={empForm.role} onChange={(_, d) => setEmpForm({ ...empForm, role: d.value })} />
              </Field>
              <Field label={ar ? 'الفرع' : 'Branch'}>
                <Select value={empForm.branch} onChange={(_, d) => setEmpForm({ ...empForm, branch: d.value })}>
                  {settings.branches.map((b) => <option key={b} value={b}>{b}</option>)}
                </Select>
              </Field>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <Field label={ar ? 'تاريخ التعيين' : 'Hire Date'}>
                  <Input type="date" value={empForm.hireDate} onChange={(_, d) => setEmpForm({ ...empForm, hireDate: d.value })} />
                </Field>
                <Field label={ar ? 'ساعات العمل اليومية' : 'Daily Hours'}>
                  <Input type="number" value={empForm.dailyWorkHours} onChange={(_, d) => setEmpForm({ ...empForm, dailyWorkHours: d.value })} />
                </Field>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <Field label={ar ? 'الراتب الأساسي (JOD)' : 'Base Salary (JOD)'}>
                  <Input type="number" value={empForm.salary} onChange={(_, d) => setEmpForm({ ...empForm, salary: d.value })} />
                </Field>
                <Field label={ar ? 'البدلات (JOD)' : 'Allowances (JOD)'}>
                  <Input type="number" value={empForm.allowances} onChange={(_, d) => setEmpForm({ ...empForm, allowances: d.value })} />
                </Field>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <Field label={ar ? 'رقم الضمان (مع التاريخ)' : 'SSC Number (paired)'}>
                  <Input value={empForm.sscNumber} onChange={(_, d) => setEmpForm({ ...empForm, sscNumber: d.value })} />
                </Field>
                <Field label={ar ? 'تاريخ تسجيل الضمان' : 'SSC Registration Date'}>
                  <Input type="date" value={empForm.sscRegistrationDate} onChange={(_, d) => setEmpForm({ ...empForm, sscRegistrationDate: d.value })} />
                </Field>
              </div>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setAddOpen(false)}>{ar ? 'إلغاء' : 'Cancel'}</Button>
              <Button appearance="primary" onClick={handleSaveEmployee}>{ar ? 'حفظ' : 'Save'}</Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>

      {/* Resignation Dialog */}
      <Dialog open={Boolean(resignTarget)} onOpenChange={(_, d) => !d.open && setResignTarget(null)}>
        <DialogSurface dir="ltr">
          <DialogBody>
            <DialogTitle>{ar ? `تسجيل استقالة — ${resignTarget?.name ?? ''}` : `Record Resignation — ${resignTarget?.name ?? ''}`}</DialogTitle>
            <DialogContent style={{ display: 'grid', gap: 10 }}>
              <Field label={ar ? 'نوع الاستقالة' : 'Resignation Type'}>
                <Select value={resignType} onChange={(_, d) => setResignType(d.value as 'Immediate' | 'NoticePeriod')}>
                  <option value="Immediate">{ar ? 'استقالة فورية (تحويل للتسوية)' : 'Immediate (move to Settlement)'}</option>
                  <option value="NoticePeriod">{ar ? 'إنذار شهر (يبقى نشطاً حتى نهاية الإنذار)' : 'Notice Period (stays active until end)'}</option>
                </Select>
              </Field>
              <Field label={ar ? 'تاريخ آخر دوام / بداية الإنذار' : 'Effective Date'}>
                <Input type="date" value={effectiveDate} onChange={(_, d) => setEffectiveDate(d.value)} />
              </Field>
              {resignType === 'NoticePeriod' && (
                <Field label={ar ? 'تاريخ نهاية الإنذار' : 'Notice End Date'}>
                  <Input type="date" value={noticeEndDate} onChange={(_, d) => setNoticeEndDate(d.value)} />
                </Field>
              )}
              <Field label={ar ? 'السبب' : 'Reason'}>
                <Input value={resignReason} onChange={(_, d) => setResignReason(d.value)} />
              </Field>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setResignTarget(null)}>{ar ? 'إلغاء' : 'Cancel'}</Button>
              <Button appearance="primary" onClick={handleResign}>{ar ? 'اعتماد الاستقالة' : 'Confirm Resignation'}</Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>
    </section>
  );
}
