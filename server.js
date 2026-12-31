const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const { Pool, types } = require("pg");

// Keep PostgreSQL DATE columns (OID 1082) as exact YYYY-MM-DD strings instead of JS Date objects
types.setTypeParser(1082, (val) => val);

const app = express();
const port = Number(process.env.PORT || 3000);
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Trust Nginx reverse proxy so rate limiting and req.ip reflect the real client IP
app.set("trust proxy", 1);

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://cdn.tailwindcss.com", "https://cdn.jsdelivr.net"],
      scriptSrcAttr: ["'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
      imgSrc: ["'self'", "data:", "blob:"],
      connectSrc: ["'self'"],
      frameSrc: ["'self'", "blob:"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: null
    }
  },
  crossOriginEmbedderPolicy: false
}));

app.use(cors({
  origin: process.env.ALLOWED_ORIGIN || "http://localhost:8080",
  credentials: true
}));
app.use(express.json({ limit: "15mb" }));
app.use(cookieParser());

const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret || jwtSecret.length < 32) {
  console.error("JWT_SECRET must be set and contain at least 32 characters");
  process.exit(1);
}

const permissions = {
  hr_manager: [
    "emp_read", "emp_write", "emp_archive", "att_write", "att_override",
    "leave_write", "leave_approve", "loan_write", "asset_write", "comm_write",
    "payroll_read", "payroll_approve", "export_csv", "export_json",
    "reset_data", "audit_read", "admin_ws", "user_mgmt",
    "procurement_read", "procurement_write", "procurement_approve", "procurement_receive", "accounting_post"
  ],
  hr_specialist: ["emp_read", "emp_write", "att_write", "leave_write", "asset_write"],
  accountant: ["emp_read", "payroll_read", "payroll_approve", "loan_write", "export_csv", "audit_read", "procurement_read", "procurement_approve", "accounting_post"],
  executive: ["emp_read", "payroll_read", "leave_approve", "audit_read"],
  it_admin: ["emp_read", "admin_ws", "export_json", "reset_data", "audit_read"]
};

const WRITE_PERMISSIONS = [
  "emp_write", "emp_archive", "att_write", "att_override",
  "leave_write", "leave_approve", "loan_write", "asset_write",
  "comm_write", "payroll_approve", "admin_ws", "reset_data",
  "procurement_write", "procurement_approve", "procurement_receive", "accounting_post"
];

const DEFAULT_WORKSTATIONS = [
  { id: "PC-HR-01", ip: "10.10.20.11", dept: "الموارد البشرية", active: true },
  { id: "PC-FO-01", ip: "10.10.20.21", dept: "الاستقبال والحجوزات", active: true },
  { id: "PC-FIN-01", ip: "10.10.20.22", dept: "المالية والمحاسبة", active: true }
];

const ROLE_LABELS = {
  hr_manager: "مدير الموارد البشرية والفندق",
  hr_specialist: "أخصائي الموارد البشرية",
  accountant: "المالية والمحاسبة",
  executive: "الإدارة التنفيذية",
  it_admin: "مدير تقنية المعلومات"
};

function hasPerm(user, perm) {
  return Boolean(user && permissions[user.role]?.includes(perm));
}

function hasAnyPerm(user, list) {
  return list.some((p) => hasPerm(user, p));
}

function formatDateYMD(value) {
  if (!value) return "";
  if (typeof value === "string") {
    const s = value.trim();
    const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
    if (m) return m[1];
    return "";
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const y = value.getFullYear();
    const mo = String(value.getMonth() + 1).padStart(2, "0");
    const d = String(value.getDate()).padStart(2, "0");
    return `${y}-${mo}-${d}`;
  }
  return "";
}

function safeDate(value) {
  const s = formatDateYMD(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
}

function hasSscRegistrationBeforeHireDate(emp) {
  if (!emp || typeof emp !== "object") return false;
  const hireDate = safeDate(emp.hireDate || emp.hire_date);
  const registrationDate = safeDate(emp.sscRegistrationDate || emp.ssc_registration_date);
  return Boolean(hireDate && registrationDate && registrationDate < hireDate);
}

function hasSscNumberWithoutRegistrationDate(emp) {
  if (!emp || typeof emp !== "object") return false;
  const sscNumber = String(emp.sscNumber || emp.ssc_number || "").trim();
  const registrationDate = safeDate(emp.sscRegistrationDate || emp.ssc_registration_date);
  return Boolean(sscNumber && !registrationDate);
}

function hasSscRegistrationDateWithoutNumber(emp) {
  if (!emp || typeof emp !== "object") return false;
  const sscNumber = String(emp.sscNumber || emp.ssc_number || "").trim();
  const registrationDate = String(emp.sscRegistrationDate || emp.ssc_registration_date || "").trim();
  return Boolean(registrationDate && !sscNumber);
}

function hasUnpairedSscRegistrationData(emp) {
  return hasSscNumberWithoutRegistrationDate(emp) || hasSscRegistrationDateWithoutNumber(emp);
}

function hasSscRegistrationDataChanged(emp, existing) {
  if (!existing) return true;
  const registrationDate = safeDate(emp.sscRegistrationDate || emp.ssc_registration_date) || "";
  const existingRegistrationDate = formatDateYMD(existing.ssc_registration_date);
  const hireDate = safeDate(emp.hireDate || emp.hire_date) || "";
  const existingHireDate = formatDateYMD(existing.hire_date);
  return (
    String(emp.sscNumber || emp.ssc_number || "").trim() !== String(existing.ssc_number || "").trim() ||
    registrationDate !== existingRegistrationDate ||
    hireDate !== existingHireDate
  );
}

function safeTime(value) {
  if (!value) return null;
  const s = String(value).trim();
  return /^\d{2}:\d{2}(:\d{2})?$/.test(s) ? s : null;
}

function safeNum(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function safeIp(value) {
  const s = String(value || "").trim();
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(s)) return s;
  if (s.includes(":") && /^[0-9a-fA-F:]+$/.test(s)) return s;
  return "127.0.0.1";
}

function safeError(res, err, label) {
  console.error(`[API ERROR] ${label}:`, err);
  return res.status(500).json({ error: "حدث خطأ داخلي في الخادم" });
}

function normalizeEmpId(val) {
  const s = String(val ?? "").trim();
  if (!s) return "";
  const digits = s.replace(/\D+/g, "");
  return digits ? String(Number(digits)) : s;
}

function signSession(user) {
  return jwt.sign(
    { sub: String(user.id), username: user.username, role: user.role, name: user.full_name },
    jwtSecret,
    { expiresIn: "8h", issuer: "jo-space" }
  );
}

async function logAudit(db, user, action, summary, wsId = null) {
  try {
    await db.query(
      "INSERT INTO audit_log (user_name, role_label, workstation_id, action, summary) VALUES ($1,$2,$3,$4,$5)",
      [
        user?.full_name || user?.name || "النظام",
        ROLE_LABELS[user?.role] || user?.role || "system",
        wsId || null,
        String(action || "تحديث").slice(0, 120),
        String(summary || "").slice(0, 1000)
      ]
    );
  } catch (err) {
    console.error("[AUDIT ERROR]:", err.message);
  }
}

async function authenticate(req, res, next) {
  const token = req.cookies?.hr_session;
  if (!token) return res.status(401).json({ error: "Authentication required" });
  try {
    req.user = jwt.verify(token, jwtSecret, { issuer: "jo-space" });
    const { rows } = await pool.query(
      "SELECT id, username, full_name, role, active FROM users WHERE id = $1",
      [req.user.sub]
    );
    if (!rows[0]?.active) return res.status(401).json({ error: "User is inactive" });
    req.user.full_name = rows[0].full_name;
    req.user.role = rows[0].role;
    next();
  } catch {
    res.clearCookie("hr_session");
    res.status(401).json({ error: "Invalid or expired session" });
  }
}

function requirePermission(...needed) {
  return (req, res, next) => {
    if (!hasAnyPerm(req.user, needed)) {
      return res.status(403).json({ error: "Permission denied" });
    }
    next();
  };
}

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "محاولات دخول كثيرة جداً، يرجى المحاولة بعد 15 دقيقة" }
});

const writeLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: "draft-7",
  legacyHeaders: false
});

async function initDb() {
  const migrationCheck = await pool.query(`
    SELECT
      EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = current_schema() AND table_name = 'employees'
      ) AS employees_existed,
      EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema()
          AND table_name = 'employees'
          AND column_name = 'daily_work_hours'
      ) AS daily_hours_existed
  `);
  const shouldMigrateDailyHours = migrationCheck.rows[0].employees_existed
    && !migrationCheck.rows[0].daily_hours_existed;

  await pool.query(`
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

    CREATE TABLE IF NOT EXISTS procurement_suppliers (
      id BIGSERIAL PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'عام',
      tax_number TEXT,
      contact_name TEXT,
      phone TEXT,
      email TEXT,
      address TEXT,
      active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS procurement_items (
      id BIGSERIAL PRIMARY KEY,
      sku TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'عام',
      uom TEXT NOT NULL DEFAULT 'قطعة',
      min_stock NUMERIC(12,3) NOT NULL DEFAULT 0,
      current_stock NUMERIC(12,3) NOT NULL DEFAULT 0,
      last_cost NUMERIC(12,3) NOT NULL DEFAULT 0,
      active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS purchase_requests (
      id BIGSERIAL PRIMARY KEY,
      request_no TEXT UNIQUE NOT NULL,
      department TEXT NOT NULL,
      requested_by TEXT NOT NULL,
      required_date DATE,
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'pending_department',
      estimated_total NUMERIC(12,3) NOT NULL DEFAULT 0,
      department_approved_by TEXT,
      department_approved_at TIMESTAMPTZ,
      finance_approved_by TEXT,
      finance_approved_at TIMESTAMPTZ,
      rejection_reason TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS purchase_request_items (
      id BIGSERIAL PRIMARY KEY,
      request_id BIGINT NOT NULL REFERENCES purchase_requests(id) ON DELETE CASCADE,
      item_id BIGINT REFERENCES procurement_items(id),
      item_name TEXT NOT NULL,
      quantity NUMERIC(12,3) NOT NULL,
      uom TEXT NOT NULL,
      estimated_unit_cost NUMERIC(12,3) NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS supplier_quotations (
      id BIGSERIAL PRIMARY KEY,
      quotation_no TEXT UNIQUE NOT NULL,
      request_id BIGINT REFERENCES purchase_requests(id),
      supplier_id BIGINT NOT NULL REFERENCES procurement_suppliers(id),
      currency TEXT NOT NULL DEFAULT 'JOD',
      valid_until DATE,
      total_amount NUMERIC(12,3) NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'submitted',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS purchase_orders (
      id BIGSERIAL PRIMARY KEY,
      po_no TEXT UNIQUE NOT NULL,
      request_id BIGINT REFERENCES purchase_requests(id),
      supplier_id BIGINT NOT NULL REFERENCES procurement_suppliers(id),
      quotation_id BIGINT REFERENCES supplier_quotations(id),
      status TEXT NOT NULL DEFAULT 'draft',
      order_date DATE NOT NULL DEFAULT CURRENT_DATE,
      expected_date DATE,
      subtotal NUMERIC(12,3) NOT NULL DEFAULT 0,
      tax NUMERIC(12,3) NOT NULL DEFAULT 0,
      total NUMERIC(12,3) NOT NULL DEFAULT 0,
      created_by TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS purchase_order_items (
      id BIGSERIAL PRIMARY KEY,
      po_id BIGINT NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
      item_id BIGINT REFERENCES procurement_items(id),
      item_name TEXT NOT NULL,
      quantity NUMERIC(12,3) NOT NULL,
      received_quantity NUMERIC(12,3) NOT NULL DEFAULT 0,
      uom TEXT NOT NULL,
      unit_cost NUMERIC(12,3) NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS goods_receipts (
      id BIGSERIAL PRIMARY KEY,
      receipt_no TEXT UNIQUE NOT NULL,
      po_id BIGINT NOT NULL REFERENCES purchase_orders(id),
      warehouse TEXT NOT NULL DEFAULT 'المخزن الرئيسي',
      receipt_date DATE NOT NULL DEFAULT CURRENT_DATE,
      received_by TEXT,
      status TEXT NOT NULL DEFAULT 'posted',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS goods_receipt_items (
      id BIGSERIAL PRIMARY KEY,
      receipt_id BIGINT NOT NULL REFERENCES goods_receipts(id) ON DELETE CASCADE,
      po_item_id BIGINT REFERENCES purchase_order_items(id),
      item_id BIGINT REFERENCES procurement_items(id),
      item_name TEXT NOT NULL,
      quantity NUMERIC(12,3) NOT NULL,
      unit_cost NUMERIC(12,3) NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS inventory_movements (
      id BIGSERIAL PRIMARY KEY,
      item_id BIGINT NOT NULL REFERENCES procurement_items(id),
      movement_type TEXT NOT NULL,
      reference_type TEXT,
      reference_id BIGINT,
      quantity NUMERIC(12,3) NOT NULL,
      unit_cost NUMERIC(12,3) NOT NULL DEFAULT 0,
      warehouse TEXT,
      notes TEXT,
      created_by TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS procurement_journal_entries (
      id BIGSERIAL PRIMARY KEY,
      entry_no TEXT UNIQUE NOT NULL,
      reference_type TEXT NOT NULL,
      reference_id BIGINT,
      entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
      description TEXT,
      total_debit NUMERIC(12,3) NOT NULL DEFAULT 0,
      total_credit NUMERIC(12,3) NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'posted',
      created_by TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE employees ADD COLUMN IF NOT EXISTS ssc_registration_date DATE;
    ALTER TABLE employees ADD COLUMN IF NOT EXISTS daily_work_hours NUMERIC(4,2) NOT NULL DEFAULT 8;
    ALTER TABLE employees ADD COLUMN IF NOT EXISTS branch TEXT NOT NULL DEFAULT '';
  `);

  if (shouldMigrateDailyHours) {
    const legacyConfig = await pool.query(
      "SELECT value #>> '{config,dailyHours}' AS daily_hours FROM app_state WHERE key = 'hr_state_meta'"
    );
    const configuredHours = Number(legacyConfig.rows[0]?.daily_hours);
    const dailyHours = Number.isFinite(configuredHours)
      ? Math.min(12, Math.max(1, configuredHours))
      : 8;
    await pool.query("UPDATE employees SET daily_work_hours = $1", [dailyHours]);
  }

  const initialPassword = process.env.INITIAL_ADMIN_PASSWORD;
  if (!initialPassword) throw new Error("INITIAL_ADMIN_PASSWORD is required");

  const seedUsers = [
    ["admin", "مدير عام الفندق والموارد البشرية", "hr_manager"],
    ["hr_spec", "أخصائي الموارد البشرية", "hr_specialist"],
    ["acc", "مدير المالية والمحاسبة", "accountant"],
    ["exec", "المدير التنفيذي للفندق", "executive"],
    ["it", "مدير تقنية المعلومات", "it_admin"]
  ];
  const passwordHash = await bcrypt.hash(initialPassword, 12);
  for (const [username, fullName, role] of seedUsers) {
    await pool.query(
      `INSERT INTO users (username, full_name, role, password_hash)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (username) DO NOTHING`,
      [username, fullName, role, passwordHash]
    );
  }

  for (const ws of DEFAULT_WORKSTATIONS) {
    await pool.query(
      `INSERT INTO workstations (id, ip, dept, active)
       VALUES ($1, $2::inet, $3, $4)
       ON CONFLICT (id) DO NOTHING`,
      [ws.id, ws.ip, ws.dept, ws.active]
    );
  }
}

function mapEmployeeRow(r) {
  return {
    id: r.id,
    name: r.name,
    role: r.role,
    dept: r.dept,
    branch: r.branch || "",
    manager: r.manager || "",
    shift: r.shift || "A1",
    contractType: r.contract_type || "عقد دائم",
    contractMonths: r.contract_months ?? null,
    contractEndDate: formatDateYMD(r.contract_end_date),
    hireDate: formatDateYMD(r.hire_date),
    exitDate: formatDateYMD(r.exit_date),
    exitReason: r.exit_reason || "",
    status: r.status,
    salary: Number(r.salary || 0),
    allowances: Number(r.allowances || 0),
    insurance: r.insurance || "NONE",
    sscStatus: r.ssc_status || "قيد التسجيل",
    sscNumber: r.ssc_number || "",
    sscRegistrationDate: formatDateYMD(r.ssc_registration_date),
    nationalId: r.national_id || "",
    iban: r.iban || "",
    phone: r.phone || "",
    address: r.address || "",
    openingLeaveBalance: Number(r.opening_leave_balance || 0),
    target: Number(r.target || 0),
    achieved: Number(r.achieved || 0),
    commission: Number(r.commission || 0),
    rating: r.rating !== null && r.rating !== undefined ? String(r.rating) : "4.5",
    photo: r.photo_url || "",
    dailyHours: Number(r.daily_work_hours ?? 8)
  };
}

function extractEmployeeParams(emp) {
  return [
    normalizeEmpId(emp.id),
    String(emp.name || "").trim(),
    String(emp.role || "موظف").trim(),
    String(emp.dept || "المبيعات").trim(),
    String(emp.manager || "").trim(),
    String(emp.shift || "A1").trim(),
    String(emp.contractType || emp.contract_type || "عقد دائم").trim(),
    emp.contractMonths ?? emp.contract_months ? parseInt(emp.contractMonths ?? emp.contract_months, 10) : null,
    safeDate(emp.contractEndDate || emp.contract_end_date),
    safeDate(emp.hireDate || emp.hire_date),
    safeDate(emp.exitDate || emp.exit_date),
    String(emp.exitReason || emp.exit_reason || "").trim() || null,
    String(emp.status || "فترة تجربة (3 أشهر)").trim(),
    Math.max(0, safeNum(emp.salary, 0)),
    Math.max(0, safeNum(emp.allowances, 0)),
    String(emp.insurance || "NONE").trim(),
    String(emp.sscStatus || emp.ssc_status || "قيد التسجيل").trim(),
    String(emp.sscNumber || emp.ssc_number || "").trim() || null,
    safeDate(emp.sscRegistrationDate || emp.ssc_registration_date),
    String(emp.nationalId || emp.national_id || "").trim() || null,
    String(emp.iban || "").trim() || null,
    String(emp.phone || "").trim() || null,
    String(emp.address || "").trim() || null,
    safeNum(emp.openingLeaveBalance ?? emp.opening_leave_balance, 0),
    Math.max(0, safeNum(emp.target, 0)),
    Math.max(0, safeNum(emp.achieved, 0)),
    Math.max(0, safeNum(emp.commission, 0)),
    Math.min(5, Math.max(0, safeNum(emp.rating, 4.5))),
    emp.photo || emp.photo_url ? String(emp.photo || emp.photo_url) : null,
    Math.min(12, Math.max(1, safeNum(emp.dailyHours ?? emp.daily_work_hours, 8))),
    String(emp.branch || "").trim()
  ];
}

const UPSERT_EMPLOYEE_SQL = `
  INSERT INTO employees (
    id, name, role, dept, manager, shift, contract_type, contract_months,
    contract_end_date, hire_date, exit_date, exit_reason, status, salary,
    allowances, insurance, ssc_status, ssc_number, ssc_registration_date, national_id, iban, phone,
    address, opening_leave_balance, target, achieved, commission, rating, photo_url, daily_work_hours, branch, updated_at
  ) VALUES (
    $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    role = EXCLUDED.role,
    dept = EXCLUDED.dept,
    manager = EXCLUDED.manager,
    shift = EXCLUDED.shift,
    contract_type = EXCLUDED.contract_type,
    contract_months = EXCLUDED.contract_months,
    contract_end_date = EXCLUDED.contract_end_date,
    hire_date = EXCLUDED.hire_date,
    exit_date = EXCLUDED.exit_date,
    exit_reason = EXCLUDED.exit_reason,
    status = EXCLUDED.status,
    salary = EXCLUDED.salary,
    allowances = EXCLUDED.allowances,
    insurance = EXCLUDED.insurance,
    ssc_status = EXCLUDED.ssc_status,
    ssc_number = EXCLUDED.ssc_number,
    ssc_registration_date = EXCLUDED.ssc_registration_date,
    national_id = EXCLUDED.national_id,
    iban = EXCLUDED.iban,
    phone = EXCLUDED.phone,
    address = EXCLUDED.address,
    opening_leave_balance = EXCLUDED.opening_leave_balance,
    target = EXCLUDED.target,
    achieved = EXCLUDED.achieved,
    commission = EXCLUDED.commission,
    rating = EXCLUDED.rating,
    photo_url = EXCLUDED.photo_url,
    daily_work_hours = EXCLUDED.daily_work_hours,
    branch = EXCLUDED.branch,
    updated_at = NOW()
  RETURNING *`;

/* ======================== HEALTH & AUTH ======================== */

app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ ok: true, db: "connected" });
  } catch (err) {
    console.error("[HEALTH ERROR]:", err.message);
    res.status(500).json({ ok: false, error: "Database unavailable" });
  }
});

app.post("/api/auth/login", loginLimiter, async (req, res) => {
  try {
    const username = String(req.body?.username || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    const workstationId = String(req.body?.workstationId || "").trim() || null;
    if (!username || !password) {
      return res.status(400).json({ error: "اسم المستخدم وكلمة المرور مطلوبان" });
    }

    const { rows } = await pool.query(
      "SELECT id, username, full_name, role, password_hash, active FROM users WHERE username = $1",
      [username]
    );
    const user = rows[0];
    if (!user?.active || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: "اسم المستخدم أو كلمة المرور غير صحيحة" });
    }

    const token = signSession(user);
    res.cookie("hr_session", token, {
      httpOnly: true,
      secure: String(process.env.COOKIE_SECURE || "false").toLowerCase() === "true",
      sameSite: "lax",
      maxAge: 8 * 60 * 60 * 1000
    });
    await logAudit(pool, user, "دخول", `تسجيل دخول المستخدم ${user.username}`, workstationId);
    res.json({ user: { id: user.id, username: user.username, name: user.full_name, role: user.role } });
  } catch (err) {
    return safeError(res, err, "login");
  }
});

app.get("/api/auth/me", authenticate, (req, res) => {
  res.json({
    user: {
      id: req.user.sub,
      username: req.user.username,
      name: req.user.full_name,
      role: req.user.role
    }
  });
});

app.post("/api/auth/logout", authenticate, async (req, res) => {
  await logAudit(pool, req.user, "خروج", `تسجيل خروج المستخدم ${req.user.username}`);
  res.clearCookie("hr_session");
  res.json({ ok: true });
});

app.post("/api/auth/password", authenticate, async (req, res) => {
  try {
    const targetUsername = String(req.body?.username || req.user.username).trim().toLowerCase();
    const currentPassword = String(req.body?.currentPassword || "");
    const newPassword = String(req.body?.newPassword || "");

    if (newPassword.length < 8 || !/[A-Za-z0-9]/.test(newPassword)) {
      return res.status(400).json({ error: "كلمة المرور يجب أن تكون 8 أحرف أو أرقام على الأقل" });
    }

    const canManageUsers = hasPerm(req.user, "user_mgmt");
    if (targetUsername !== req.user.username && !canManageUsers) {
      return res.status(403).json({ error: "Permission denied" });
    }

    const { rows } = await pool.query(
      "SELECT id, username, password_hash FROM users WHERE username = $1",
      [targetUsername]
    );
    const target = rows[0];
    if (!target) return res.status(404).json({ error: "المستخدم غير موجود" });

    if (targetUsername === req.user.username || !canManageUsers) {
      const { rows: selfRows } = await pool.query(
        "SELECT password_hash FROM users WHERE id = $1",
        [req.user.sub]
      );
      if (!currentPassword || !(await bcrypt.compare(currentPassword, selfRows[0]?.password_hash || ""))) {
        return res.status(401).json({ error: "كلمة المرور الحالية غير صحيحة" });
      }
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await pool.query("UPDATE users SET password_hash = $1 WHERE id = $2", [passwordHash, target.id]);
    await logAudit(pool, req.user, "تغيير كلمة مرور", `تم تحديث كلمة مرور الحساب ${targetUsername}`);
    res.json({ ok: true });
  } catch (err) {
    return safeError(res, err, "password");
  }
});

app.get("/api/users", authenticate, requirePermission("user_mgmt"), async (_req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT id, username, full_name AS name, role, active, created_at FROM users ORDER BY id ASC"
    );
    res.json(rows);
  } catch (err) {
    return safeError(res, err, "get_users");
  }
});

/* ======================== EMPLOYEES ======================== */

app.get("/api/employees", authenticate, requirePermission("emp_read"), async (_req, res) => {
  try {
    const { rows } = await pool.query("SELECT * FROM employees ORDER BY id ASC");
    res.json(rows.map(mapEmployeeRow));
  } catch (err) {
    return safeError(res, err, "get_employees");
  }
});

app.post("/api/employees", authenticate, requirePermission("emp_write"), async (req, res) => {
  try {
    const emp = req.body || {};
    const id = normalizeEmpId(emp.id);
    if (!id || !String(emp.name || "").trim()) {
      return res.status(400).json({ error: "رقم الموظف والاسم مطلوبان" });
    }
    const { rows: existingRows } = await pool.query(
      "SELECT ssc_number, ssc_registration_date, hire_date FROM employees WHERE id = $1",
      [id]
    );
    const existing = existingRows[0];
    const shouldValidateSscData = hasSscRegistrationDataChanged(emp, existing);
    if (shouldValidateSscData && hasSscRegistrationBeforeHireDate(emp)) {
      return res.status(400).json({ error: "تاريخ التسجيل في الضمان لا يمكن أن يسبق تاريخ بداية التوظيف" });
    }
    if (shouldValidateSscData && hasUnpairedSscRegistrationData(emp)) {
      return res.status(400).json({ error: "يجب إدخال رقم الضمان وتاريخ التسجيل معًا" });
    }
    const { rows } = await pool.query(UPSERT_EMPLOYEE_SQL, extractEmployeeParams({ ...emp, id }));
    await logAudit(pool, req.user, "حفظ موظف", `إضافة/تحديث بيانات الموظف ${rows[0].name} (${rows[0].id})`);
    res.status(201).json(mapEmployeeRow(rows[0]));
  } catch (err) {
    return safeError(res, err, "save_employee");
  }
});

app.delete("/api/employees/:id", authenticate, requirePermission("emp_write", "emp_archive"), async (req, res) => {
  try {
    const id = normalizeEmpId(req.params.id);
    const { rows } = await pool.query("DELETE FROM employees WHERE id = $1 RETURNING id, name", [id]);
    if (!rows[0]) return res.status(404).json({ error: "الموظف غير موجود" });
    await logAudit(pool, req.user, "حذف موظف", `حذف سجل الموظف ${rows[0].name} (${rows[0].id})`);
    res.json({ ok: true, id: rows[0].id });
  } catch (err) {
    return safeError(res, err, "delete_employee");
  }
});

/* ======================== ATTENDANCE ======================== */

app.get("/api/attendance", authenticate, requirePermission("emp_read"), async (req, res) => {
  try {
    const month = String(req.query.month || "").trim();
    const q = /^\d{4}-\d{2}$/.test(month)
      ? await pool.query(
          "SELECT * FROM attendance WHERE TO_CHAR(work_date, 'YYYY-MM') = $1 ORDER BY work_date DESC, emp_id ASC",
          [month]
        )
      : await pool.query("SELECT * FROM attendance ORDER BY work_date DESC, emp_id ASC");
    res.json(q.rows);
  } catch (err) {
    return safeError(res, err, "get_attendance");
  }
});

app.post("/api/attendance", authenticate, requirePermission("att_write", "att_override"), async (req, res) => {
  try {
    const a = req.body || {};
    const empId = normalizeEmpId(a.empId || a.emp_id);
    const workDate = safeDate(a.date || a.work_date);
    if (!empId || !workDate) return res.status(400).json({ error: "empId and valid date (YYYY-MM-DD) are required" });

    const { rows } = await pool.query(
      `INSERT INTO attendance (emp_id, work_date, shift_code, expected_shift, check_in, check_out, status, deduction, manual_override, reason, source, device_sn)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       ON CONFLICT (emp_id, work_date) DO UPDATE SET
         shift_code = EXCLUDED.shift_code,
         expected_shift = EXCLUDED.expected_shift,
         check_in = EXCLUDED.check_in,
         check_out = EXCLUDED.check_out,
         status = EXCLUDED.status,
         deduction = EXCLUDED.deduction,
         manual_override = EXCLUDED.manual_override,
         reason = EXCLUDED.reason,
         source = EXCLUDED.source,
         device_sn = EXCLUDED.device_sn
       RETURNING *`,
      [
        empId, workDate, a.shift || a.shift_code || null, a.expectedShift || a.expected_shift || null,
        safeTime(a.checkIn || a.check_in), safeTime(a.checkOut || a.check_out),
        String(a.status || "Present"), safeNum(a.deduction, 0),
        Boolean(a.manualOverride || a.manual_override), a.reason || null,
        String(a.source || "نظام"), a.deviceSn || a.device_sn || null
      ]
    );
    await logAudit(pool, req.user, "تحديث دوام", `تسجيل/تعديل دوام الموظف ${empId} بتاريخ ${workDate}`);
    res.status(201).json(rows[0]);
  } catch (err) {
    return safeError(res, err, "save_attendance");
  }
});

/* ======================== LEAVES ======================== */

app.get("/api/leaves", authenticate, requirePermission("emp_read"), async (_req, res) => {
  try {
    const { rows } = await pool.query("SELECT * FROM leaves ORDER BY id DESC");
    res.json(rows);
  } catch (err) {
    return safeError(res, err, "get_leaves");
  }
});

app.post("/api/leaves", authenticate, requirePermission("leave_write", "leave_approve"), async (req, res) => {
  try {
    const l = req.body || {};
    const empId = normalizeEmpId(l.empId || l.emp_id);
    if (!empId) return res.status(400).json({ error: "empId is required" });

    const { rows } = await pool.query(
      `INSERT INTO leaves (emp_id, leave_type, leave_date, days, hours, manager, reason, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING *`,
      [
        empId, String(l.type || l.leave_type || "Vacation"), safeDate(l.date || l.leave_date),
        safeNum(l.days, 0), safeNum(l.hours, 0), l.manager || null, l.reason || null,
        String(l.status || "معلق")
      ]
    );
    await logAudit(pool, req.user, "طلب إجازة", `إضافة طلب ${rows[0].leave_type} للموظف ${empId}`);
    res.status(201).json(rows[0]);
  } catch (err) {
    return safeError(res, err, "save_leave");
  }
});

app.delete("/api/leaves/:id", authenticate, requirePermission("leave_write"), async (req, res) => {
  try {
    const { rows } = await pool.query("DELETE FROM leaves WHERE id = $1 RETURNING id", [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: "السجل غير موجود" });
    await logAudit(pool, req.user, "حذف إجازة", `حذف طلب إجازة رقم ${req.params.id}`);
    res.json({ ok: true });
  } catch (err) {
    return safeError(res, err, "delete_leave");
  }
});

/* ======================== LOANS ======================== */

app.get("/api/loans", authenticate, requirePermission("emp_read"), async (_req, res) => {
  try {
    const { rows } = await pool.query("SELECT * FROM loans ORDER BY id DESC");
    res.json(rows);
  } catch (err) {
    return safeError(res, err, "get_loans");
  }
});

app.post("/api/loans", authenticate, requirePermission("loan_write"), async (req, res) => {
  try {
    const l = req.body || {};
    const empId = normalizeEmpId(l.empId || l.emp_id);
    if (!empId) return res.status(400).json({ error: "empId is required" });

    const { rows } = await pool.query(
      `INSERT INTO loans (emp_id, loan_type, total, installment, remaining, note)
       VALUES ($1,$2,$3,$4,$5,$6)
       RETURNING *`,
      [
        empId, String(l.type || l.loan_type || "Emergency"),
        Math.max(0, safeNum(l.total, 0)),
        Math.max(0, safeNum(l.installment, 0)),
        Math.max(0, safeNum(l.remaining, safeNum(l.total, 0))),
        l.note || null
      ]
    );
    await logAudit(pool, req.user, "إضافة سلفة", `إضافة سلفة بقيمة ${rows[0].total} للموظف ${empId}`);
    res.status(201).json(rows[0]);
  } catch (err) {
    return safeError(res, err, "save_loan");
  }
});

app.delete("/api/loans/:id", authenticate, requirePermission("loan_write"), async (req, res) => {
  try {
    const { rows } = await pool.query("DELETE FROM loans WHERE id = $1 RETURNING id", [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: "السلفة غير موجودة" });
    await logAudit(pool, req.user, "حذف سلفة", `حذف سلفة رقم ${req.params.id}`);
    res.json({ ok: true });
  } catch (err) {
    return safeError(res, err, "delete_loan");
  }
});

/* ======================== PAYROLL RUNS ======================== */

app.get("/api/payroll-runs", authenticate, requirePermission("payroll_read"), async (_req, res) => {
  try {
    const { rows } = await pool.query("SELECT * FROM payroll_runs ORDER BY month_key DESC");
    res.json(rows);
  } catch (err) {
    return safeError(res, err, "get_payroll_runs");
  }
});

app.post("/api/payroll-runs", authenticate, requirePermission("payroll_approve"), async (req, res) => {
  try {
    const monthKey = String(req.body?.monthKey || req.body?.month_key || "").trim();
    if (!/^\d{4}-\d{2}$/.test(monthKey)) {
      return res.status(400).json({ error: "monthKey must be YYYY-MM" });
    }
    const payload = req.body?.payload || {};
    const { rows } = await pool.query(
      `INSERT INTO payroll_runs (month_key, locked_by, payload, locked_at)
       VALUES ($1,$2,$3,NOW())
       ON CONFLICT (month_key) DO UPDATE SET
         locked_by = EXCLUDED.locked_by,
         payload = EXCLUDED.payload,
         locked_at = NOW()
       RETURNING *`,
      [monthKey, req.user.full_name, JSON.stringify(payload)]
    );
    await logAudit(pool, req.user, "اعتماد رواتب", `إقفال واعتماد مسير رواتب شهر ${monthKey}`);
    res.status(201).json(rows[0]);
  } catch (err) {
    return safeError(res, err, "save_payroll_run");
  }
});

/* ======================== WORKSTATIONS ======================== */

app.get("/api/workstations", authenticate, requirePermission("emp_read"), async (_req, res) => {
  try {
    const { rows } = await pool.query("SELECT id, host(ip) AS ip, dept, active FROM workstations ORDER BY id ASC");
    res.json(rows);
  } catch (err) {
    return safeError(res, err, "get_workstations");
  }
});

app.post("/api/workstations", authenticate, requirePermission("admin_ws"), async (req, res) => {
  try {
    const { id, ip, dept, active } = req.body || {};
    if (!id) return res.status(400).json({ error: "id is required" });
    const { rows } = await pool.query(
      `INSERT INTO workstations (id, ip, dept, active)
       VALUES ($1, $2::inet, $3, $4)
       ON CONFLICT (id) DO UPDATE SET ip = EXCLUDED.ip, dept = EXCLUDED.dept, active = EXCLUDED.active
       RETURNING id, host(ip) AS ip, dept, active`,
      [String(id).trim(), safeIp(ip), String(dept || "عام").trim(), active !== false]
    );
    await logAudit(pool, req.user, "إدارة أجهزة", `إضافة/تحديث المحطة ${rows[0].id} (${rows[0].ip})`);
    res.status(201).json(rows[0]);
  } catch (err) {
    return safeError(res, err, "save_workstation");
  }
});

app.delete("/api/workstations/:id", authenticate, requirePermission("admin_ws"), async (req, res) => {
  try {
    const { rows } = await pool.query("DELETE FROM workstations WHERE id = $1 RETURNING id", [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: "الجهاز غير موجود" });
    await logAudit(pool, req.user, "حذف جهاز", `حذف المحطة ${rows[0].id}`);
    res.json({ ok: true });
  } catch (err) {
    return safeError(res, err, "delete_workstation");
  }
});

/* ======================== AUDIT LOG ======================== */

app.get("/api/audit", authenticate, requirePermission("audit_read"), async (_req, res) => {
  try {
    const { rows } = await pool.query("SELECT * FROM audit_log ORDER BY id DESC LIMIT 200");
    res.json(rows);
  } catch (err) {
    return safeError(res, err, "get_audit");
  }
});

/* ======================== PROCUREMENT ======================== */

app.get("/api/procurement/dashboard", authenticate, requirePermission("procurement_read"), async (_req, res) => {
  try {
    const [suppliers, items, requests, orders, receipts, lowStock] = await Promise.all([
      pool.query("SELECT count(*)::int AS count FROM procurement_suppliers WHERE active=true"),
      pool.query("SELECT count(*)::int AS count FROM procurement_items WHERE active=true"),
      pool.query("SELECT count(*)::int AS count, COALESCE(sum(estimated_total),0)::float AS value FROM purchase_requests WHERE status NOT IN ('rejected','cancelled')"),
      pool.query("SELECT count(*)::int AS count, COALESCE(sum(total),0)::float AS value FROM purchase_orders WHERE status NOT IN ('cancelled')"),
      pool.query("SELECT count(*)::int AS count FROM goods_receipts"),
      pool.query("SELECT count(*)::int AS count FROM procurement_items WHERE active=true AND current_stock <= min_stock")
    ]);
    res.json({
      suppliers: suppliers.rows[0].count,
      items: items.rows[0].count,
      openRequests: requests.rows[0].count,
      requestValue: requests.rows[0].value,
      purchaseOrders: orders.rows[0].count,
      orderValue: orders.rows[0].value,
      receipts: receipts.rows[0].count,
      lowStock: lowStock.rows[0].count
    });
  } catch (err) {
    return safeError(res, err, "procurement_dashboard");
  }
});

app.get("/api/procurement/suppliers", authenticate, requirePermission("procurement_read"), async (_req, res) => {
  try {
    const { rows } = await pool.query("SELECT * FROM procurement_suppliers ORDER BY name ASC");
    res.json(rows);
  } catch (err) {
    return safeError(res, err, "get_suppliers");
  }
});

app.post("/api/procurement/suppliers", authenticate, requirePermission("procurement_write"), async (req, res) => {
  try {
    const b = req.body || {};
    const code = String(b.code || "").trim();
    const name = String(b.name || "").trim();
    if (!code || !name) return res.status(400).json({ error: "رمز المورد واسم المورد مطلوبان" });
    const { rows } = await pool.query(
      `INSERT INTO procurement_suppliers (code,name,category,tax_number,contact_name,phone,email,address)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [code, name, String(b.category || "عام").trim(), b.taxNumber || null, b.contactName || null, b.phone || null, b.email || null, b.address || null]
    );
    await logAudit(pool, req.user, "إضافة مورد", `إضافة المورد ${name}`);
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === "23505") return res.status(409).json({ error: "رمز المورد مستخدم بالفعل" });
    return safeError(res, err, "create_supplier");
  }
});

app.get("/api/procurement/items", authenticate, requirePermission("procurement_read"), async (_req, res) => {
  try {
    const { rows } = await pool.query("SELECT * FROM procurement_items ORDER BY name ASC");
    res.json(rows);
  } catch (err) {
    return safeError(res, err, "get_procurement_items");
  }
});

app.post("/api/procurement/items", authenticate, requirePermission("procurement_write"), async (req, res) => {
  try {
    const b = req.body || {};
    let sku = String(b.sku || "").trim();
    const name = String(b.name || "").trim();
    if (!name) return res.status(400).json({ error: "اسم الصنف مطلوب" });
    if (!sku) {
      const next = await pool.query("SELECT COALESCE(max(id),0)+1 AS next FROM procurement_items");
      const cat = String(b.category || "عام").trim();
      const catCode = cat.normalize('NFKD').replace(/[^\w\s]/g, '').trim().split(/\s+/).map(p => p.charAt(0)).join('').toUpperCase() || 'GEN';
      const nameCode = name.normalize('NFKD').replace(/[^\w\s]/g, '').trim().split(/\s+/).map(p => p.charAt(0)).join('').toUpperCase() || 'ITEM';
      sku = `${catCode}-${nameCode}-${String(next.rows[0].next).padStart(4,'0')}`;
    }
    if (Number(b.minStock || 0) < 0 || Number(b.currentStock || 0) < 0) {
      return res.status(400).json({ error: "حد الطلب والرصيد الافتتاحي لا يمكن أن يكونا سالبين" });
    }
    const { rows } = await pool.query(
      `INSERT INTO procurement_items (sku,name,category,uom,min_stock,current_stock,last_cost)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [sku, name, String(b.category || "عام").trim(), String(b.uom || "قطعة").trim(), Number(b.minStock || 0), Number(b.currentStock || 0), Number(b.lastCost || 0)]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === "23505") return res.status(409).json({ error: "رمز الصنف مستخدم بالفعل" });
    return safeError(res, err, "create_procurement_item");
  }
});

app.get("/api/procurement/requests", authenticate, requirePermission("procurement_read"), async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT pr.*, COALESCE(json_agg(json_build_object(
        'id', pri.id, 'itemId', pri.item_id, 'itemName', pri.item_name,
        'quantity', pri.quantity, 'uom', pri.uom, 'estimatedUnitCost', pri.estimated_unit_cost
      )) FILTER (WHERE pri.id IS NOT NULL), '[]') AS items
      FROM purchase_requests pr
      LEFT JOIN purchase_request_items pri ON pri.request_id=pr.id
      GROUP BY pr.id
      ORDER BY pr.created_at DESC
    `);
    res.json(rows);
  } catch (err) {
    return safeError(res, err, "get_purchase_requests");
  }
});

app.post("/api/procurement/requests", authenticate, requirePermission("procurement_write"), async (req, res) => {
  const client = await pool.connect();
  try {
    const b = req.body || {};
    const items = Array.isArray(b.items) ? b.items : [];
    if (!String(b.department || "").trim() || !items.length) return res.status(400).json({ error: "القسم وسطور الطلب مطلوبان" });
    if (items.some(item => Number(item.quantity || 0) <= 0)) {
      return res.status(400).json({ error: "كمية كل صنف في طلب الشراء يجب أن تكون أكبر من صفر" });
    }
    if (items.some(item => Number(item.estimatedUnitCost || 0) < 0)) {
      return res.status(400).json({ error: "التكلفة التقديرية لا يمكن أن تكون سالبة" });
    }
    await client.query("BEGIN");
    const seq = await client.query("SELECT COALESCE(max(id),0)+1 AS next FROM purchase_requests");
    const requestNo = `PR-${new Date().getFullYear()}-${String(seq.rows[0].next).padStart(5,"0")}`;
    const total = items.reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.estimatedUnitCost || 0), 0);
    const request = await client.query(
      `INSERT INTO purchase_requests (request_no,department,requested_by,required_date,notes,estimated_total)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [requestNo, String(b.department).trim(), req.user.full_name || req.user.username, b.requiredDate || null, b.notes || null, total]
    );
    for (const item of items) {
      let itemId = item.itemId || null;
      if (!itemId && item.itemName) {
        const itemRes = await client.query("SELECT id FROM procurement_items WHERE name=$1 LIMIT 1", [String(item.itemName).trim()]);
        itemId = itemRes.rows[0]?.id || null;
      }
      await client.query(
        `INSERT INTO purchase_request_items (request_id,item_id,item_name,quantity,uom,estimated_unit_cost)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [request.rows[0].id, itemId, String(item.itemName || "").trim(), Number(item.quantity || 0), String(item.uom || "قطعة").trim(), Number(item.estimatedUnitCost || 0)]
      );
    }
    await client.query("COMMIT");
    await logAudit(pool, req.user, "طلب شراء", `إنشاء طلب شراء ${requestNo}`);
    res.status(201).json(request.rows[0]);
  } catch (err) {
    await client.query("ROLLBACK");
    return safeError(res, err, "create_purchase_request");
  } finally {
    client.release();
  }
});

app.post("/api/procurement/requests/:id/approve-department", authenticate, requirePermission("procurement_approve"), async (req, res) => {
  try {
    const { rows } = await pool.query(
      `UPDATE purchase_requests SET status='pending_finance',department_approved_by=$2,department_approved_at=NOW()
       WHERE id=$1 AND status='pending_department' RETURNING *`,
      [req.params.id, req.user.full_name || req.user.username]
    );
    if (!rows[0]) return res.status(409).json({ error: "الطلب غير متاح لاعتماد القسم" });
    res.json(rows[0]);
  } catch (err) {
    return safeError(res, err, "approve_request_department");
  }
});

app.post("/api/procurement/requests/:id/approve-finance", authenticate, requirePermission("procurement_approve"), async (req, res) => {
  try {
    const { rows } = await pool.query(
      `UPDATE purchase_requests SET status='approved',finance_approved_by=$2,finance_approved_at=NOW()
       WHERE id=$1 AND status='pending_finance' RETURNING *`,
      [req.params.id, req.user.full_name || req.user.username]
    );
    if (!rows[0]) return res.status(409).json({ error: "الطلب غير متاح لاعتماد المالية" });
    res.json(rows[0]);
  } catch (err) {
    return safeError(res, err, "approve_request_finance");
  }
});

app.get("/api/procurement/quotations", authenticate, requirePermission("procurement_read"), async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT sq.*, ps.name AS supplier_name
      FROM supplier_quotations sq
      JOIN procurement_suppliers ps ON ps.id=sq.supplier_id
      ORDER BY sq.created_at DESC
    `);
    res.json(rows);
  } catch (err) {
    return safeError(res, err, "get_quotations");
  }
});

app.post("/api/procurement/quotations", authenticate, requirePermission("procurement_write"), async (req, res) => {
  try {
    const b = req.body || {};
    if (!b.supplierId) return res.status(400).json({ error: "المورد مطلوب" });
    if (Number(b.totalAmount || 0) < 0) return res.status(400).json({ error: "إجمالي العرض لا يمكن أن يكون سالبًا" });
    const seq = await pool.query("SELECT COALESCE(max(id),0)+1 AS next FROM supplier_quotations");
    const quotationNo = `QT-${new Date().getFullYear()}-${String(seq.rows[0].next).padStart(5,"0")}`;
    const { rows } = await pool.query(
      `INSERT INTO supplier_quotations (quotation_no,request_id,supplier_id,currency,valid_until,total_amount,status)
       VALUES ($1,$2,$3,$4,$5,$6,'submitted') RETURNING *`,
      [quotationNo, b.requestId || null, b.supplierId, b.currency || "JOD", b.validUntil || null, Number(b.totalAmount || 0)]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    return safeError(res, err, "create_quotation");
  }
});

app.get("/api/procurement/orders", authenticate, requirePermission("procurement_read"), async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT po.*, ps.name AS supplier_name,
        COALESCE(json_agg(json_build_object(
          'id', poi.id, 'itemId', poi.item_id, 'itemName', poi.item_name,
          'quantity', poi.quantity, 'receivedQuantity', poi.received_quantity,
          'uom', poi.uom, 'unitCost', poi.unit_cost
        )) FILTER (WHERE poi.id IS NOT NULL), '[]') AS items
      FROM purchase_orders po
      JOIN procurement_suppliers ps ON ps.id=po.supplier_id
      LEFT JOIN purchase_order_items poi ON poi.po_id=po.id
      GROUP BY po.id,ps.name
      ORDER BY po.created_at DESC
    `);
    res.json(rows);
  } catch (err) {
    return safeError(res, err, "get_purchase_orders");
  }
});

app.post("/api/procurement/orders", authenticate, requirePermission("procurement_write"), async (req, res) => {
  const client = await pool.connect();
  try {
    const b = req.body || {};
    const items = Array.isArray(b.items) ? b.items : [];
    if (!b.supplierId || !items.length) return res.status(400).json({ error: "المورد وسطور أمر الشراء مطلوبان" });
    if (items.some(item => Number(item.quantity || 0) <= 0)) {
      return res.status(400).json({ error: "كمية كل صنف في أمر الشراء يجب أن تكون أكبر من صفر" });
    }
    if (items.some(item => Number(item.unitCost || 0) < 0)) {
      return res.status(400).json({ error: "تكلفة الصنف لا يمكن أن تكون سالبة" });
    }
    if (b.requestId) {
      const requestRes = await client.query("SELECT status FROM purchase_requests WHERE id=$1", [b.requestId]);
      if (!requestRes.rows[0] || !['approved','ordered'].includes(requestRes.rows[0].status)) {
        await client.query("ROLLBACK");
        return res.status(409).json({ error: "لا يمكن إصدار أمر شراء إلا لطلب معتمد" });
      }
    }
    await client.query("BEGIN");
    const seq = await client.query("SELECT COALESCE(max(id),0)+1 AS next FROM purchase_orders");
    const poNo = `PO-${new Date().getFullYear()}-${String(seq.rows[0].next).padStart(5,"0")}`;
    const subtotal = items.reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.unitCost || 0), 0);
    const tax = subtotal * Number(b.taxRate || 0);
    const total = subtotal + tax;
    const po = await client.query(
      `INSERT INTO purchase_orders (po_no,request_id,supplier_id,quotation_id,status,order_date,expected_date,subtotal,tax,total,created_by)
       VALUES ($1,$2,$3,$4,'issued',$5,$6,$7,$8,$9,$10) RETURNING *`,
      [poNo, b.requestId || null, b.supplierId, b.quotationId || null, b.orderDate || new Date().toISOString().slice(0,10), b.expectedDate || null, subtotal, tax, total, req.user.full_name || req.user.username]
    );
    for (const item of items) {
      let itemId = item.itemId || null;
      if (!itemId && item.itemName) {
        const itemRes = await client.query("SELECT id FROM procurement_items WHERE name=$1 LIMIT 1", [String(item.itemName).trim()]);
        itemId = itemRes.rows[0]?.id || null;
      }
      await client.query(
        `INSERT INTO purchase_order_items (po_id,item_id,item_name,quantity,uom,unit_cost)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [po.rows[0].id, itemId, String(item.itemName || "").trim(), Number(item.quantity || 0), String(item.uom || "قطعة").trim(), Number(item.unitCost || 0)]
      );
    }
    if (b.requestId) await client.query("UPDATE purchase_requests SET status='ordered' WHERE id=$1", [b.requestId]);
    await client.query("COMMIT");
    await logAudit(pool, req.user, "أمر شراء", `إنشاء أمر شراء ${poNo}`);
    res.status(201).json(po.rows[0]);
  } catch (err) {
    await client.query("ROLLBACK");
    return safeError(res, err, "create_purchase_order");
  } finally {
    client.release();
  }
});

app.get("/api/procurement/receipts", authenticate, requirePermission("procurement_read"), async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT gr.*, po.po_no, ps.name AS supplier_name
      FROM goods_receipts gr
      JOIN purchase_orders po ON po.id=gr.po_id
      JOIN procurement_suppliers ps ON ps.id=po.supplier_id
      ORDER BY gr.created_at DESC
    `);
    res.json(rows);
  } catch (err) {
    return safeError(res, err, "get_receipts");
  }
});

app.post("/api/procurement/receipts", authenticate, requirePermission("procurement_receive"), async (req, res) => {
  const client = await pool.connect();
  try {
    const b = req.body || {};
    if (!b.poId) return res.status(400).json({ error: "أمر الشراء مطلوب" });
    const poRes = await client.query("SELECT * FROM purchase_orders WHERE id=$1", [b.poId]);
    if (!poRes.rows[0]) return res.status(404).json({ error: "أمر الشراء غير موجود" });
    const po = poRes.rows[0];
    const items = Array.isArray(b.items) ? b.items : [];
    if (!items.length) return res.status(400).json({ error: "أصناف الاستلام مطلوبة" });

    await client.query("BEGIN");
    const seq = await client.query("SELECT COALESCE(max(id),0)+1 AS next FROM goods_receipts");
    const receiptNo = `GR-${new Date().getFullYear()}-${String(seq.rows[0].next).padStart(5,"0")}`;
    const receipt = await client.query(
      `INSERT INTO goods_receipts (receipt_no,po_id,warehouse,receipt_date,received_by,status)
       VALUES ($1,$2,$3,$4,$5,'posted') RETURNING *`,
      [receiptNo, b.poId, b.warehouse || "المخزن الرئيسي", b.receiptDate || new Date().toISOString().slice(0,10), req.user.full_name || req.user.username]
    );

    let receiptTotal = 0;
    for (const item of items) {
      const poItemRes = await client.query("SELECT * FROM purchase_order_items WHERE id=$1 AND po_id=$2", [item.poItemId, b.poId]);
      const poItem = poItemRes.rows[0];
      if (!poItem) throw new Error("أحد أصناف الاستلام غير مرتبط بأمر الشراء");
      const quantity = Number(item.quantity || 0);
      if (quantity <= 0) throw new Error("كمية الاستلام يجب أن تكون أكبر من صفر");
      const remaining = Number(poItem.quantity) - Number(poItem.received_quantity);
      if (quantity > remaining) throw new Error(`كمية الاستلام للصنف ${poItem.item_name} تجاوزت الكمية المتبقية`);
      await client.query(
        `INSERT INTO goods_receipt_items (receipt_id,po_item_id,item_id,item_name,quantity,unit_cost)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [receipt.rows[0].id, poItem.id, poItem.item_id, poItem.item_name, quantity, poItem.unit_cost]
      );
      await client.query(
        "UPDATE purchase_order_items SET received_quantity=received_quantity+$1 WHERE id=$2",
        [quantity, poItem.id]
      );
      if (poItem.item_id) {
        await client.query(
          `UPDATE procurement_items SET current_stock=current_stock+$1,last_cost=$2 WHERE id=$3`,
          [quantity, poItem.unit_cost, poItem.item_id]
        );
        await client.query(
          `INSERT INTO inventory_movements (item_id,movement_type,reference_type,reference_id,quantity,unit_cost,warehouse,notes,created_by)
           VALUES ($1,'IN','goods_receipt',$2,$3,$4,$5,$6,$7)`,
          [poItem.item_id, receipt.rows[0].id, quantity, poItem.unit_cost, b.warehouse || "المخزن الرئيسي", `استلام أمر شراء ${po.po_no}`, req.user.full_name || req.user.username]
        );
      }
      receiptTotal += quantity * Number(poItem.unit_cost);
    }

    const poItemsStatus = await client.query(
      "SELECT count(*) FILTER (WHERE received_quantity >= quantity) AS complete_count, count(*) AS total_count FROM purchase_order_items WHERE po_id=$1",
      [b.poId]
    );
    const status = Number(poItemsStatus.rows[0].complete_count) === Number(poItemsStatus.rows[0].total_count) ? "received" : "partial";
    await client.query("UPDATE purchase_orders SET status=$1 WHERE id=$2", [status, b.poId]);
    if (po.request_id) await client.query("UPDATE purchase_requests SET status=$1 WHERE id=$2", [status === "received" ? "received" : "partial_received", po.request_id]);

    const entrySeq = await client.query("SELECT COALESCE(max(id),0)+1 AS next FROM procurement_journal_entries");
    const entryNo = `JE-${new Date().getFullYear()}-${String(entrySeq.rows[0].next).padStart(5,"0")}`;
    await client.query(
      `INSERT INTO procurement_journal_entries (entry_no,reference_type,reference_id,entry_date,description,total_debit,total_credit,status,created_by)
       VALUES ($1,'goods_receipt',$2,$3,$4,$5,$5,'posted',$6)`,
      [entryNo, receipt.rows[0].id, b.receiptDate || new Date().toISOString().slice(0,10), `استلام مخزون - ${po.po_no}`, receiptTotal, req.user.full_name || req.user.username]
    );
    await client.query("COMMIT");
    await logAudit(pool, req.user, "استلام مشتريات", `تسجيل استلام ${receiptNo} بأمر شراء ${po.po_no}`);
    res.status(201).json({ receipt: receipt.rows[0], total: receiptTotal, poStatus: status, journalEntry: entryNo });
  } catch (err) {
    await client.query("ROLLBACK");
    return safeError(res, err, "create_goods_receipt");
  } finally {
    client.release();
  }
});

app.get("/api/procurement/journal", authenticate, requirePermission("accounting_post"), async (_req, res) => {
  try {
    const { rows } = await pool.query("SELECT * FROM procurement_journal_entries ORDER BY entry_date DESC, id DESC");
    res.json(rows);
  } catch (err) {
    return safeError(res, err, "get_procurement_journal");
  }
});

/* ======================== UNIFIED STATE SYNC ======================== */

app.get("/api/state", authenticate, async (_req, res) => {
  try {
    const [metaRes, empRes, attRes, leaveRes, loanRes, wsRes, auditRes] = await Promise.all([
      pool.query("SELECT value, updated_at, updated_by FROM app_state WHERE key = 'hr_state_meta'"),
      pool.query("SELECT * FROM employees ORDER BY id ASC"),
      pool.query("SELECT * FROM attendance ORDER BY work_date DESC, id ASC"),
      pool.query("SELECT * FROM leaves ORDER BY id ASC"),
      pool.query("SELECT * FROM loans ORDER BY id ASC"),
      pool.query("SELECT id, host(ip) AS ip, dept, active FROM workstations ORDER BY id ASC"),
      pool.query("SELECT * FROM audit_log ORDER BY id DESC LIMIT 150")
    ]);

    const metaRow = metaRes.rows[0];
    const hasData = Boolean(metaRow || empRes.rows.length > 0);
    if (!hasData) {
      return res.json({
        hasData: false,
        updatedAt: null,
        state: null,
        workstations: wsRes.rows
      });
    }

    const meta = metaRow?.value || {};
    const empExtras = meta._employeeExtras || {};

    const employees = empRes.rows.length
      ? empRes.rows.map((r) => {
          const base = mapEmployeeRow(r);
          const extra = empExtras[base.id] || {};
          return { ...extra, ...base, branch: base.branch || extra.branch || "" };
        })
      : [];

    const attendance = attRes.rows.map((r) => ({
      id: Number(r.id),
      empId: r.emp_id,
      date: formatDateYMD(r.work_date),
      shift: r.shift_code || "",
      expectedShift: r.expected_shift || "",
      checkIn: r.check_in ? String(r.check_in).slice(0, 5) : "",
      checkOut: r.check_out ? String(r.check_out).slice(0, 5) : "",
      status: r.status,
      deduction: Number(r.deduction || 0),
      manualOverride: Boolean(r.manual_override),
      reason: r.reason || "",
      source: r.source || "نظام",
      deviceSn: r.device_sn || ""
    }));

    const leaves = leaveRes.rows.map((r) => ({
      id: Number(r.id),
      empId: r.emp_id,
      type: r.leave_type,
      date: formatDateYMD(r.leave_date),
      days: Number(r.days || 0),
      hours: Number(r.hours || 0),
      manager: r.manager || "",
      reason: r.reason || "",
      status: r.status
    }));

    const loans = loanRes.rows.map((r) => ({
      id: Number(r.id),
      empId: r.emp_id,
      type: r.loan_type,
      total: Number(r.total || 0),
      installment: Number(r.installment || 0),
      remaining: Number(r.remaining || 0),
      note: r.note || ""
    }));

    const auditLog = auditRes.rows.map((r) => ({
      time: new Date(r.logged_at).toLocaleString("ar-JO"),
      user: r.user_name,
      role: r.role_label || "",
      ws: r.workstation_id || "-",
      action: r.action,
      summary: r.summary
    }));

    const { _employeeExtras, ...cleanMeta } = meta;
    res.json({
      hasData: true,
      updatedAt: metaRow?.updated_at || null,
      updatedBy: metaRow?.updated_by || null,
      state: {
        ...cleanMeta,
        employees,
        attendance,
        leaves,
        loans,
        workstations: wsRes.rows.length ? wsRes.rows : DEFAULT_WORKSTATIONS,
        auditLog
      }
    });
  } catch (err) {
    return safeError(res, err, "get_state");
  }
});

app.put("/api/state", authenticate, writeLimiter, async (req, res) => {
  if (!hasAnyPerm(req.user, WRITE_PERMISSIONS)) {
    return res.status(403).json({ error: "Permission denied" });
  }

  const incoming = req.body?.state;
  if (!incoming || typeof incoming !== "object") {
    return res.status(400).json({ error: "state object is required" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const canEmp = hasAnyPerm(req.user, ["emp_write", "emp_archive", "comm_write", "reset_data"]);
    if (canEmp && Array.isArray(incoming.employees)) {
      const { rows: existingSscRows } = await client.query(
        "SELECT id, ssc_number, ssc_registration_date, hire_date FROM employees"
      );
      const existingById = new Map(existingSscRows.map((row) => [row.id, row]));
      const invalidEmployee = incoming.employees.find((emp) => {
        const id = normalizeEmpId(emp?.id);
        if (!id || !String(emp?.name || "").trim()) return false;
        const existing = existingById.get(id);
        if (!hasSscRegistrationDataChanged(emp, existing)) return false;
        return hasSscRegistrationBeforeHireDate(emp) || hasUnpairedSscRegistrationData(emp);
      });
      if (invalidEmployee) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          error: "يجب إدخال رقم الضمان وتاريخ التسجيل معًا، ولا يجوز أن يسبق التاريخ بداية التوظيف"
        });
      }
    }

    const canAtt = hasAnyPerm(req.user, ["att_write", "att_override", "reset_data"]);
    const canLeave = hasAnyPerm(req.user, ["leave_write", "leave_approve", "reset_data"]);
    const canLoan = hasAnyPerm(req.user, ["loan_write", "reset_data"]);
    const canWs = hasAnyPerm(req.user, ["admin_ws", "reset_data"]);
    const canPayroll = hasAnyPerm(req.user, ["payroll_approve", "reset_data"]);
    const canMeta = hasAnyPerm(req.user, [
      "emp_write", "emp_archive", "att_write", "att_override", "leave_write",
      "leave_approve", "loan_write", "asset_write", "comm_write", "payroll_approve",
      "admin_ws", "reset_data"
    ]);

    const existingMetaRes = await client.query("SELECT value FROM app_state WHERE key = 'hr_state_meta'");
    const prevMeta = existingMetaRes.rows[0]?.value || {};
    const empExtras = { ...(prevMeta._employeeExtras || {}) };

    if (canEmp && Array.isArray(incoming.employees)) {
      const keepIds = [];
      for (const emp of incoming.employees) {
        const id = normalizeEmpId(emp?.id);
        if (!id || !String(emp?.name || "").trim()) continue;
        keepIds.push(id);
        await client.query(UPSERT_EMPLOYEE_SQL, extractEmployeeParams({ ...emp, id }));
        empExtras[id] = {
          certs: emp.certs || "",
          refName: emp.refName || "",
          refPhone: emp.refPhone || "",
          docs: Array.isArray(emp.docs) ? emp.docs : [],
          evaluations: emp.evaluations || {},
          records: Array.isArray(emp.records) ? emp.records : [],
          grade: String(emp.grade || ""),
          branch: emp.branch || "",
          resignationNoticeDate: emp.resignationNoticeDate || "",
          plannedExitDate: emp.plannedExitDate || "",
          weeklyOffDays: Number(emp.weeklyOffDays) === 2 ? 2 : 1,
          restDays: Number(emp.weeklyOffDays) === 2 ? [5, 6] : [5]
        };
      }
      if (keepIds.length > 0) {
        await client.query("DELETE FROM employees WHERE NOT (id = ANY($1::text[]))", [keepIds]);
      } else if (hasPerm(req.user, "reset_data") || hasPerm(req.user, "emp_archive")) {
        await client.query("DELETE FROM employees");
      }
      for (const key of Object.keys(empExtras)) {
        if (!keepIds.includes(key)) delete empExtras[key];
      }
    }

    const { rows: validEmpRows } = await client.query("SELECT id FROM employees");
    const validEmpIds = new Set(validEmpRows.map((r) => r.id));

    if (canAtt && Array.isArray(incoming.attendance)) {
      const seenPairs = new Set();
      await client.query("DELETE FROM attendance");
      for (const a of incoming.attendance) {
        const empId = normalizeEmpId(a?.empId);
        const workDate = safeDate(a?.date);
        if (!empId || !workDate || !validEmpIds.has(empId)) continue;
        const pairKey = `${empId}|${workDate}`;
        if (seenPairs.has(pairKey)) continue;
        seenPairs.add(pairKey);
        await client.query(
          `INSERT INTO attendance (emp_id, work_date, shift_code, expected_shift, check_in, check_out, status, deduction, manual_override, reason, source, device_sn)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
          [
            empId, workDate, a.shift || null, a.expectedShift || null,
            safeTime(a.checkIn), safeTime(a.checkOut),
            String(a.status || "Present"), safeNum(a.deduction, 0),
            Boolean(a.manualOverride), a.reason || null,
            String(a.source || "نظام"), a.deviceSn || null
          ]
        );
      }
    }

    if (canLeave && Array.isArray(incoming.leaves)) {
      await client.query("DELETE FROM leaves");
      for (const l of incoming.leaves) {
        const empId = normalizeEmpId(l?.empId);
        if (!empId || !validEmpIds.has(empId)) continue;
        await client.query(
          `INSERT INTO leaves (emp_id, leave_type, leave_date, days, hours, manager, reason, status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [
            empId, String(l.type || "Vacation"), safeDate(l.date),
            safeNum(l.days, 0), safeNum(l.hours, 0), l.manager || null,
            l.reason || null, String(l.status || "معلق")
          ]
        );
      }
    }

    if (canLoan && Array.isArray(incoming.loans)) {
      await client.query("DELETE FROM loans");
      for (const l of incoming.loans) {
        const empId = normalizeEmpId(l?.empId);
        if (!empId || !validEmpIds.has(empId)) continue;
        await client.query(
          `INSERT INTO loans (emp_id, loan_type, total, installment, remaining, note)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [
            empId, String(l.type || "Emergency"),
            Math.max(0, safeNum(l.total, 0)),
            Math.max(0, safeNum(l.installment, 0)),
            Math.max(0, safeNum(l.remaining, 0)),
            l.note || null
          ]
        );
      }
    }

    if (canWs && Array.isArray(incoming.workstations)) {
      const keepWs = [];
      for (const ws of incoming.workstations) {
        const id = String(ws?.id || "").trim();
        if (!id) continue;
        keepWs.push(id);
        await client.query(
          `INSERT INTO workstations (id, ip, dept, active)
           VALUES ($1, $2::inet, $3, $4)
           ON CONFLICT (id) DO UPDATE SET ip = EXCLUDED.ip, dept = EXCLUDED.dept, active = EXCLUDED.active`,
          [id, safeIp(ws.ip), String(ws.dept || "عام").trim(), ws.active !== false]
        );
      }
      if (keepWs.length > 0) {
        await client.query("DELETE FROM workstations WHERE NOT (id = ANY($1::text[]))", [keepWs]);
      }
    }

    if (canPayroll && Array.isArray(incoming.config?.lockedMonths)) {
      for (const m of incoming.config.lockedMonths) {
        const monthKey = String(m || "").trim();
        if (!/^\d{4}-\d{2}$/.test(monthKey)) continue;
        await client.query(
          `INSERT INTO payroll_runs (month_key, locked_by, payload)
           VALUES ($1, $2, $3::jsonb)
           ON CONFLICT (month_key) DO NOTHING`,
          [monthKey, req.user.full_name, JSON.stringify({ lockedFromState: true })]
        );
      }
    }

    if (canMeta) {
      const nextMeta = { ...prevMeta, _employeeExtras: empExtras };
      if (canEmp || canPayroll) nextMeta.config = incoming.config ?? prevMeta.config;
      if (canEmp || hasPerm(req.user, "reset_data")) {
        nextMeta.policies = incoming.policies ?? prevMeta.policies;
        nextMeta.jobLadder = incoming.jobLadder ?? prevMeta.jobLadder;
        nextMeta.alumni = incoming.alumni ?? prevMeta.alumni;
        nextMeta.settlements = incoming.settlements ?? prevMeta.settlements;
      }
      if (canAtt || canLeave) {
        nextMeta.publicHolidays = incoming.publicHolidays ?? prevMeta.publicHolidays;
        nextMeta.shifts = incoming.shifts ?? prevMeta.shifts;
        nextMeta.expectedRosters = incoming.expectedRosters ?? prevMeta.expectedRosters;
        if (incoming.dailyShifts && typeof incoming.dailyShifts === "object") {
          nextMeta.dailyShifts = incoming.dailyShifts;
        }
      }
      if (canLoan) {
        nextMeta.loanRequests = incoming.loanRequests ?? prevMeta.loanRequests;
        if (Array.isArray(incoming.loanPayments)) {
          nextMeta.loanPayments = incoming.loanPayments;
        }
      }
      if (hasAnyPerm(req.user, ["asset_write", "emp_write", "reset_data"])) {
        nextMeta.assets = incoming.assets ?? prevMeta.assets;
      }
      if (incoming.activeMonth !== undefined) nextMeta.activeMonth = incoming.activeMonth;
      if (incoming.month !== undefined) nextMeta.month = incoming.month;
      if (incoming.payrollMonth !== undefined) nextMeta.payrollMonth = incoming.payrollMonth;

      await client.query(
        `INSERT INTO app_state (key, value, updated_by, updated_at)
         VALUES ('hr_state_meta', $1::jsonb, $2, NOW())
         ON CONFLICT (key) DO UPDATE SET
           value = EXCLUDED.value,
           updated_by = EXCLUDED.updated_by,
           updated_at = NOW()`,
        [JSON.stringify(nextMeta), req.user.full_name]
      );
    }

    if (req.body?.auditAction) {
      await logAudit(client, req.user, req.body.auditAction, req.body.auditSummary || "مزامنة البيانات", req.body.workstationId || null);
    }

    await client.query("COMMIT");
    res.json({ ok: true, updatedAt: new Date().toISOString() });
  } catch (err) {
    await client.query("ROLLBACK");
    return safeError(res, err, "put_state");
  } finally {
    client.release();
  }
});

initDb()
  .then(() => {
    app.listen(port, () => console.log(`HR API listening on port ${port}`));
  })
  .catch((err) => {
    console.error("DB init failed:", err);
    process.exit(1);
  });
