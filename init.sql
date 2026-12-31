CREATE TABLE IF NOT EXISTS workstations (
  id TEXT PRIMARY KEY,
  ip INET NOT NULL,
  dept TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('hr_manager','hr_specialist','accountant','executive','it_admin')),
  password_hash TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS employees (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  dept TEXT NOT NULL,
  branch TEXT NOT NULL DEFAULT '',
  manager TEXT,
  shift TEXT NOT NULL DEFAULT 'A1',
  contract_type TEXT NOT NULL DEFAULT 'عقد دائم',
  contract_months INT,
  contract_end_date DATE,
  hire_date DATE,
  exit_date DATE,
  exit_reason TEXT,
  status TEXT NOT NULL DEFAULT 'فترة تجربة (3 أشهر)',
  salary NUMERIC(12,2) NOT NULL DEFAULT 0,
  allowances NUMERIC(12,2) NOT NULL DEFAULT 0,
  insurance TEXT NOT NULL DEFAULT 'NONE',
  ssc_status TEXT NOT NULL DEFAULT 'قيد التسجيل',
  ssc_number TEXT,
  ssc_registration_date DATE,
  national_id TEXT,
  iban TEXT,
  phone TEXT,
  address TEXT,
  opening_leave_balance NUMERIC(8,3) NOT NULL DEFAULT 0,
  target NUMERIC(12,2) NOT NULL DEFAULT 0,
  achieved NUMERIC(12,2) NOT NULL DEFAULT 0,
  commission NUMERIC(12,2) NOT NULL DEFAULT 0,
  rating NUMERIC(3,2) DEFAULT 4.50,
  photo_url TEXT,
  daily_work_hours NUMERIC(4,2) NOT NULL DEFAULT 8,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS attendance (
  id BIGSERIAL PRIMARY KEY,
  emp_id TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  work_date DATE NOT NULL,
  shift_code TEXT,
  expected_shift TEXT,
  check_in TIME,
  check_out TIME,
  status TEXT NOT NULL,
  deduction NUMERIC(12,2) NOT NULL DEFAULT 0,
  manual_override BOOLEAN NOT NULL DEFAULT FALSE,
  reason TEXT,
  source TEXT NOT NULL DEFAULT 'ZKTeco',
  device_sn TEXT,
  UNIQUE (emp_id, work_date)
);

CREATE TABLE IF NOT EXISTS leaves (
  id BIGSERIAL PRIMARY KEY,
  emp_id TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  leave_type TEXT NOT NULL,
  leave_date DATE,
  days NUMERIC(6,2) NOT NULL,
  hours NUMERIC(6,2) NOT NULL DEFAULT 0,
  manager TEXT,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'معلق'
);

CREATE TABLE IF NOT EXISTS loans (
  id BIGSERIAL PRIMARY KEY,
  emp_id TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  loan_type TEXT NOT NULL,
  total NUMERIC(12,2) NOT NULL,
  installment NUMERIC(12,2) NOT NULL,
  remaining NUMERIC(12,2) NOT NULL,
  note TEXT
);

CREATE TABLE IF NOT EXISTS payroll_runs (
  month_key TEXT PRIMARY KEY,
  locked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  locked_by TEXT NOT NULL,
  payload JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_log (
  id BIGSERIAL PRIMARY KEY,
  logged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  user_name TEXT NOT NULL,
  role_label TEXT,
  workstation_id TEXT,
  action TEXT NOT NULL,
  summary TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_state (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
