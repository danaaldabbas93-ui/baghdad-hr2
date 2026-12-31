import { getPreviewState } from './previewState';
import type { ApiClient } from './types';
import type {
  CreateAccountInput,
  CreateOperationInput,
  DashboardData,
  FrontDeskData,
  HealthStatus,
  IntegrationStatus,
  InventoryReceiptInput,
  OperationRecord,
  PosPostingInput,
  PropertySettings,
  ReportDefinition,
  RevenueReport,
  User,
} from '../types/models';

const delay = (milliseconds = 180) =>
  new Promise<void>((resolve) => window.setTimeout(resolve, milliseconds));

async function read<T>(value: () => T, empty: () => T): Promise<T> {
  const state = getPreviewState();
  if (state === 'loading') await delay(1_100);
  if (state === 'error') throw new Error('تعذر تحميل البيانات. تحقق من الاتصال ثم أعد المحاولة.');
  if (state === 'empty') {
    await delay();
    return empty();
  }
  await delay();
  return value();
}

async function beforeWrite(errorMessage: string, milliseconds = 180): Promise<void> {
  const state = getPreviewState();
  if (state === 'loading') await delay(1_100);
  if (state === 'error') throw new Error(errorMessage);
  await delay(milliseconds);
}

function record(
  id: string,
  title: string,
  titleEn: string,
  category: string,
  categoryEn: string,
  location: string,
  locationEn: string,
  status: string,
  statusEn: string,
  date: string,
  amount: number,
  details: string,
  assignedTo = 'ليث حسن',
): OperationRecord {
  return {
    id,
    title,
    titleEn,
    category,
    categoryEn,
    location,
    locationEn,
    status,
    statusEn,
    date,
    amount,
    details,
    assignedTo,
    image: `https://i.pravatar.cc/96?u=${encodeURIComponent(id)}`,
    initials: title
      .split(' ')
      .slice(0, 2)
      .map((part) => part[0] ?? '')
      .join(''),
  };
}

const demoUser: User = {
  id: 'usr-ahmad',
  name: 'أحمد منصور',
  nameEn: 'Ahmad Mansour',
  email: 'ahmad.mansour@amgrandhotel.com',
  role: 'مدير عام',
  roleEn: 'General Manager',
  initials: 'أم',
  avatar: 'https://i.pravatar.cc/96?u=ahmad-mansour',
};

const reservations: OperationRecord[] = [
  record('HB-260329', 'عمر المجالي', 'Omar Al-Majali', 'حجز مؤكد', 'Confirmed', 'Deluxe King 407', 'Deluxe King 407', 'مؤكد', 'Confirmed', '29 أبريل – 02 مايو', 430.92, 'Booking.com · ضيفان', 'رنا أحمد'),
  record('HB-260330', 'سارة حداد', 'Sara Haddad', 'إقامة حالية', 'In house', 'Executive 612', 'Executive 612', 'داخل الفندق', 'Checked in', '29 أبريل – 01 مايو', 275.48, 'مباشر · طلب إفطار مبكر', 'خالد أنور'),
  record('HB-260331', 'James Wilson', 'James Wilson', 'طلب ضمان', 'Guarantee pending', 'Royal Suite 801', 'Royal Suite 801', 'بانتظار الضمان', 'Pending', '30 أبريل – 03 مايو', 890, 'Expedia · وصول 14:00', 'سمر هاني'),
  record('HB-260332', 'ليلى النجار', 'Layla Al-Najjar', 'حجز مؤكد', 'Confirmed', 'Premium 905', 'Premium 905', 'مؤكد', 'Confirmed', '30 أبريل – 04 مايو', 612, 'مباشر · نزيل مميز', 'رنا أحمد'),
];

const roomRecords: OperationRecord[] = [
  record('room-407', '407', '407', 'Deluxe King', 'Deluxe King', 'الطابق الرابع', 'Floor 4', 'نظيفة وجاهزة', 'Vacant ready', '10:42 ص', 0, 'جاهزة للتسكين'),
  record('room-612', '612 · سارة حداد', '612 · Sara Haddad', 'Executive', 'Executive', 'الطابق السادس', 'Floor 6', 'مشغولة', 'Occupied', '10:38 ص', 0, 'تنظيف يومي · مغادرة 1 مايو'),
  record('room-801', '801 · Royal Suite', '801 · Royal Suite', 'صيانة', 'Maintenance', 'الطابق الثامن', 'Floor 8', 'فحص تكييف', 'AC check', '10:18 ص', 0, 'بلاغ صيانة رقم MT-0281', 'ليث حسن'),
  record('room-905', '905', '905', 'Premium', 'Premium', 'الطابق التاسع', 'Floor 9', 'محجوزة', 'Reserved', 'اليوم 14:00', 0, 'وصول متوقع 14:00'),
  record('room-404', '404', '404', 'Deluxe Twin', 'Deluxe Twin', 'الطابق الرابع', 'Floor 4', 'قيد التنظيف', 'Cleaning', '10:51 ص', 0, 'تنظيف مغادرة', 'نور سامي'),
];

const posPostings: OperationRecord[] = [
  record('pos-612', 'عشاء لشخصين', 'Dinner for two', 'مطعم الشرق', 'Levantine Restaurant', 'غرفة 612', 'Room 612', 'مرحّل للفاتورة', 'Posted', '10:16 م', 48, 'مائدة 8 · فاتورة 4123', 'سمر هاني'),
  record('pos-14', 'قهوة عربية وحلويات', 'Arabic coffee & dessert', 'صالة الاستراحة', 'Lobby Lounge', 'طاولة 14', 'Table 14', 'مفتوح', 'Open', '10:32 م', 12, 'طلب 581 · بانتظار الترحيل', 'نادر يوسف'),
  record('pos-407', 'إفطار أمريكي', 'American breakfast', 'خدمة الغرف', 'Room Service', 'غرفة 407', 'Room 407', 'مرحّل للفاتورة', 'Posted', '08:11 ص', 21, 'طلب خدمة غرف 1092', 'هبة عادل'),
];

const financeRecords: OperationRecord[] = [
  record('folio-14288', '14288 · عمر المجالي', '14288 · Omar Al-Majali', 'إقامة 354 د.أ', 'Room 354 JOD', 'غرفة 407', 'Room 407', 'بانتظار الإقفال', 'Pending close', '29 أبريل', 430.92, 'مبيعات 48 · ضرائب 28.92', 'رنا أحمد'),
  record('folio-14291', '14291 · سارة حداد', '14291 · Sara Haddad', 'إقامة 236 د.أ', 'Room 236 JOD', 'غرفة 612', 'Room 612', 'قيد المراجعة', 'Under review', '29 أبريل', 275.48, 'مبيعات 21 · ضرائب 18.48', 'رنا أحمد'),
];

const housekeepingTasks: OperationRecord[] = [
  record('hk-407', '407 · فحص نهائي للخزانة', '407 · Final wardrobe check', 'تدبير فندقي', 'Housekeeping', 'الطابق الرابع', 'Floor 4', 'مكتملة', 'Completed', '10:34 ص', 0, 'جاهزة للتسكين', 'ليث حسن'),
  record('hk-612', '612 · تنظيف يومي', '612 · Daily service', 'تدبير فندقي', 'Housekeeping', 'الطابق السادس', 'Floor 6', 'قيد التنفيذ', 'In progress', '10:48 ص', 0, 'طلب النزيل: مناشف إضافية', 'نور سامي'),
  record('hk-404', '404 · تنظيف مغادرة', '404 · Departure clean', 'تدبير فندقي', 'Housekeeping', 'الطابق الرابع', 'Floor 4', 'مجدولة', 'Scheduled', '11:00 ص', 0, 'مغادرة مبكرة', 'هبة عادل'),
];

const purchaseRequests: OperationRecord[] = [
  record('PR-1042', 'بن أرابيكا فاخر', 'Premium Arabica coffee', 'مشروبات', 'Beverages', 'مخزن المطبخ', 'Kitchen store', 'بانتظار الموافقة', 'Awaiting approval', 'اليوم', 485, 'مخزون يكفي 3 أيام', 'محمد عودة'),
  record('PR-1041', 'مناشف حمام فاخرة', 'Luxury bath towels', 'مستلزمات غرف', 'Guest supplies', 'المخزن الرئيسي', 'Main store', 'طلب شراء', 'Purchase order', '28 أبريل', 720, '240 قطعة · المورد النخبة', 'منى فارس'),
];

const inventoryItems: OperationRecord[] = [
  record('INV-01', 'قهوة أرابيكا', 'Arabica coffee', 'مواد غذائية', 'Food & beverage', 'مخزن المطبخ', 'Kitchen store', 'منخفض · 12 كجم', 'Low · 12 kg', 'محدّث 09:40', 84, 'حد إعادة الطلب: 30 كجم', 'فارس عيسى'),
  record('INV-02', 'ماء معدني 500 مل', 'Mineral water 500 ml', 'مشروبات', 'Beverages', 'المخزن البارد', 'Cold store', 'متوسط · 186 عبوة', 'Medium · 186 units', 'محدّث 09:22', 56, 'حد إعادة الطلب: 100 عبوة', 'فارس عيسى'),
  record('INV-03', 'مناشف حمام فاخرة', 'Luxury bath towels', 'مستلزمات غرف', 'Guest supplies', 'المخزن الرئيسي', 'Main store', 'متوفر · 420 قطعة', 'In stock · 420 pcs', 'محدّث 08:12', 6.5, 'حد إعادة الطلب: 120 قطعة', 'منى فارس'),
];

const suppliers: OperationRecord[] = [
  record('SUP-1', 'شركة النخبة للتوريد', 'Elite Hospitality Supply', 'مستلزمات فندقية', 'Hotel supplies', 'عمّان', 'Amman', 'نشط', 'Active', 'آخر توريد 25 أبريل', 0, 'مدير الحساب: نادر سمير'),
  record('SUP-2', 'المطاحن الأردنية', 'Jordanian Mills', 'أغذية ومشروبات', 'Food & beverage', 'سحاب', 'Sahab', 'نشط', 'Active', 'آخر توريد 28 أبريل', 0, 'توريد يومي للمخبز'),
];

const employees: OperationRecord[] = [
  record('EMP-104', 'ليث حسن', 'Laith Hassan', 'التدبير الفندقي', 'Housekeeping', 'الطابق الرابع', 'Floor 4', 'مناوبة صباحية', 'Morning shift', '07:00 – 15:00', 0, 'مشرف طابق · 4 سنوات', 'ليان عادل'),
  record('EMP-118', 'سمر هاني', 'Samar Hani', 'المطاعم', 'Food & beverage', 'مطعم الشرق', 'Levantine Restaurant', 'على رأس العمل', 'On duty', '08:00 – 16:00', 0, 'رئيسة مناوبة · 6 سنوات', 'فادي ناصر'),
  record('EMP-131', 'خالد أنور', 'Khaled Anwar', 'الاستقبال', 'Front desk', 'اللوبي', 'Lobby', 'على رأس العمل', 'On duty', '07:00 – 15:00', 0, 'موظف استقبال · 2 سنة', 'رنا أحمد'),
];

const attendance: OperationRecord[] = [
  record('ATT-104', 'ليث حسن', 'Laith Hassan', 'حضور 06:54', 'Present 06:54', 'التدبير الفندقي', 'Housekeeping', 'حاضر', 'Present', '29 أبريل', 0, 'بداية المناوبة 07:00', 'ليان عادل'),
  record('ATT-118', 'سمر هاني', 'Samar Hani', 'حضور 07:48', 'Present 07:48', 'المطاعم', 'Food & beverage', 'حاضر', 'Present', '29 أبريل', 0, 'بداية المناوبة 08:00', 'فادي ناصر'),
];

const leaveRequests: OperationRecord[] = [
  record('LV-204', 'إجازة سنوية · 3 أيام', 'Annual leave · 3 days', 'ليان عادل', 'Layan Adel', 'الموارد البشرية', 'Human resources', 'بانتظار الموافقة', 'Awaiting approval', '05 – 07 مايو', 0, 'رصيد الإجازات المتبقي 11 يومًا', 'رنا أحمد'),
];

const payroll: OperationRecord[] = [
  record('PAY-APR', 'مسير رواتب أبريل', 'April payroll', '124 موظفًا', '124 employees', 'الرواتب', 'Payroll', 'جاهز للمراجعة', 'Ready for review', 'استحقاق 30 أبريل', 86240, 'بدء تدقيق الحوافز والبدلات', 'منى فارس'),
  record('PAY-INS', 'استقطاعات التأمينات', 'Social security deductions', '124 موظفًا', '124 employees', 'المزايا', 'Benefits', 'مكتمل', 'Complete', '29 أبريل', 6410, 'مراجع من الموارد البشرية', 'منى فارس'),
];

const workOrders: OperationRecord[] = [
  record('MT-0281', 'فحص وحدة التكييف', 'Inspect the AC unit', 'الغرفة 801', 'Room 801', 'الطابق الثامن', 'Floor 8', 'عاجل', 'Urgent', 'قبل 12:00 م', 180, 'صوت غير معتاد · طلب 2.5 ساعة', 'سامي عبيدات'),
  record('MT-0278', 'صيانة المصعد الشرقي', 'East elevator maintenance', 'صيانة دورية', 'Preventive', 'الطابق الأرضي', 'Ground floor', 'مجدول', 'Scheduled', '30 أبريل', 340, 'فحص دوري · المورد المصاعد الحديثة', 'فادي حمزة'),
  record('MT-0274', 'تسريب صنبور المغسلة', 'Repair washbasin tap leak', 'الغرفة 322', 'Room 322', 'الطابق الثالث', 'Floor 3', 'قيد التنفيذ', 'In progress', '29 أبريل', 65, 'تم إبلاغ الاستقبال', 'سامي عبيدات'),
];

const events: OperationRecord[] = [
  record('EV-210', 'مؤتمر عمّان للاستدامة', 'Amman Sustainability Forum', 'قاعة البتراء', 'Petra Ballroom', '180 ضيفًا', '180 guests', 'عقد مؤكد', 'Contracted', '12 مايو', 13800, 'تجهيز تقني ومأدبة غداء', 'نادر يوسف'),
  record('EV-214', 'حفل زفاف عائلة النجار', 'Al-Najjar family wedding', 'الحديقة الملكية', 'Royal Garden', '240 ضيفًا', '240 guests', 'عرض سعر مرسل', 'Quote sent', '18 مايو', 24600, 'النسخة الرابعة من عرض السعر', 'سمر هاني'),
  record('EV-216', 'اجتماع مجلس الإدارة', 'Board of directors meeting', 'قاعة جرش', 'Jerash Meeting Room', '24 ضيفًا', '24 guests', 'قيد التجهيز', 'In preparation', '21 مايو', 2650, 'قهوة واستراحة صباحية', 'خالد أنور'),
];

const channelStatuses: OperationRecord[] = [
  record('CH-01', 'Booking.com', 'Booking.com', 'الحجوزات · الأسعار', 'Reservations · rates', 'واجهة API', 'API connection', 'متزامن الآن', 'Synced now', 'آخر مزامنة 10:42', 0, '124 غرفة · مخزون مفتوح'),
  record('CH-02', 'Expedia', 'Expedia', 'الحجوزات · الأسعار', 'Reservations · rates', 'واجهة API', 'API connection', 'مزامنة مطلوبة', 'Sync required', 'آخر مزامنة 09:18', 0, 'تحذير اختلاف سعر على 3 غرف'),
  record('CH-03', 'الموقع المباشر', 'Direct website', 'التوافر · العروض', 'Availability · offers', 'محرك الحجز', 'Booking engine', 'متصل', 'Connected', 'آخر مزامنة 10:40', 0, 'حجوزات مباشرة 32%'),
];

const guests: OperationRecord[] = [
  record('GST-5001', 'عمر المجالي', 'Omar Al-Majali', 'ذهبي · 18 إقامة', 'Gold · 18 stays', 'عمّان، الأردن', 'Amman, Jordan', 'ضيف عائد', 'Returning guest', 'آخر زيارة 03 فبراير', 0, 'وسادة إضافية · لا ريش · قهوة عربية', 'رنا أحمد'),
  record('GST-5002', 'سارة حداد', 'Sara Haddad', 'فضي · 7 إقامات', 'Silver · 7 stays', 'بيروت، لبنان', 'Beirut, Lebanon', 'مسجلة حاليًا', 'In house', 'آخر زيارة 29 أبريل', 0, 'حساسية المكسرات · غرفة هادئة', 'خالد أنور'),
  record('GST-5003', 'James Wilson', 'James Wilson', 'بلاتيني · 24 إقامة', 'Platinum · 24 stays', 'لندن، المملكة المتحدة', 'London, UK', 'وصول اليوم', 'Arriving today', 'أول زيارة 2022', 0, 'خدمة سيارة خاصة · تسجيل متأخر', 'رنا أحمد'),
];

const dashboard: DashboardData = {
  metrics: [
    { id: 'occupancy', label: 'الإشغال الليلي', labelEn: 'Tonight occupancy', value: '87.4%', change: 'ضمن المستهدف', trend: 'up' },
    { id: 'adr', label: 'متوسط سعر الغرفة', labelEn: 'Average daily rate', value: '118 د.أ', change: '+6.2% الليلة', trend: 'up' },
    { id: 'arrivals', label: 'الوصول اليوم', labelEn: 'Arrivals today', value: '42 نزيلًا', change: '31 تم تسجيلهم', trend: 'neutral' },
    { id: 'revenue', label: 'إيراد الغرف', labelEn: 'Room revenue', value: '18,940 د.أ', change: '92% من الخطة', trend: 'up' },
  ],
  arrivals: reservations.slice(0, 3),
  alerts: [
    record('alert-801', 'فحص غلاية الماء', 'Water heater inspection', 'صيانة · الغرفة 801', 'Maintenance · Room 801', 'الطابق الثامن', 'Floor 8', 'خلال ساعة', 'Within an hour', '10:18 ص', 0, 'أمر صيانة MT-0281 يحتاج استجابة سريعة', 'سامي عبيدات'),
    record('alert-7', 'حجوزات تحتاج تأكيدًا', 'Reservations awaiting confirmation', 'خدمة الحجز', 'Reservations', 'مكتب الاستقبال', 'Front desk', '7 حجوزات', '7 bookings', 'آخر تحديث 10:42', 0, 'مراجعة بيانات الضمان'),
    record('alert-12', 'غرف تنتظر الفحص', 'Rooms awaiting inspection', 'التدبير الفندقي', 'Housekeeping', 'الأدوار 4 – 9', 'Floors 4 – 9', '12 غرفة', '12 rooms', 'آخر تحديث 10:44', 0, '3 غرف متوقع دخولها اليوم'),
  ],
};

const frontDesk: FrontDeskData = {
  arrivals: reservations.slice(0, 3),
  departures: [
    record('dep-402', 'نادين الشامي', 'Nadine Al-Shami', 'Executive 402', 'Executive 402', 'الغرفة 402', 'Room 402', 'بانتظار التسوية', 'Settlement pending', '12:00 م', 312, 'التحقق من بار الميني'),
    record('dep-515', 'بيتر هولمز', 'Peter Holmes', 'Deluxe King 515', 'Deluxe King 515', 'الغرفة 515', 'Room 515', 'جاهز للمغادرة', 'Ready to check out', '12:00 م', 468, 'سيارة الأجرة 11:45'),
  ],
  inHouse: reservations.filter((reservation) => reservation.id === 'HB-260330'),
  folioLines: [
    { label: 'إقامة الغرفة', labelEn: 'Room revenue', amount: '354 د.أ' },
    { label: 'المطعم', labelEn: 'Restaurant', amount: '48 د.أ' },
    { label: 'خدمة الغرف', labelEn: 'Room service', amount: '21 د.أ' },
    { label: 'الضرائب والخدمة', labelEn: 'Taxes & service', amount: '28.92 د.أ' },
  ],
};

const revenueReport: RevenueReport = {
  metrics: [
    { id: 'forecast', label: 'إيراد الشهر المتوقع', labelEn: 'Month revenue forecast', value: '412,800 د.أ', change: '+4.8% عن الخطة', trend: 'up' },
    { id: 'occupancy', label: 'إشغال الشهر', labelEn: 'Month occupancy', value: '81.2%', change: '+2.4 نقطة', trend: 'up' },
    { id: 'adr', label: 'متوسط السعر', labelEn: 'Average rate', value: '124 د.أ', change: 'مقابل 119 د.أ العام الماضي', trend: 'up' },
    { id: 'revpar', label: 'إيراد الغرفة المتاحة', labelEn: 'Revenue per available room', value: '100.69 د.أ', change: 'مستقر', trend: 'neutral' },
  ],
  channels: channelStatuses,
};

let workOrderRecords = workOrders;
let eventRecords = events;
let posRecords = posPostings;
const registeredUsers = new Map<string, { password: string; user: User }>();

function emptyDashboard(): DashboardData {
  return { metrics: [], arrivals: [], alerts: [] };
}

function emptyFrontDesk(): FrontDeskData {
  return { arrivals: [], departures: [], inHouse: [], folioLines: [] };
}

function createRecord(input: CreateOperationInput, collection: OperationRecord[]): OperationRecord {
  const created = record(
    `NEW-${Date.now()}`,
    input.title,
    input.title,
    input.category,
    input.category,
    input.location,
    input.location,
    'جديد',
    'New',
    input.date,
    input.amount,
    input.details,
    input.assignedTo,
  );
  collection.unshift(created);
  return created;
}

function readCollection(value: () => OperationRecord[]): Promise<OperationRecord[]> {
  return read(() => value().map((item) => ({ ...item })), () => []);
}

function currentUserFromStorage(): User | null {
  const userId = window.localStorage.getItem('hotel-erp-user-id');
  if (!userId) return null;
  return [...registeredUsers.values()].find(({ user }) => user.id === userId)?.user
    ?? (demoUser.id === userId ? demoUser : null);
}

export const mockClient: ApiClient = {
  async getHealth(): Promise<HealthStatus> {
    return read<HealthStatus>(
      () => ({ status: 'healthy', dependencies: { database: 'healthy', storage: 'healthy', channels: 'healthy' } }),
      () => ({ status: 'unknown', dependencies: { database: 'unknown', storage: 'unknown', channels: 'unknown' } }),
    );
  },
  async createAccount(input: CreateAccountInput): Promise<User> {
    await delay();
    const email = input.email.trim().toLowerCase();
    if (registeredUsers.has(email) || email === demoUser.email) {
      throw new Error('هذا البريد الإلكتروني مسجل بالفعل. سجّل الدخول أو استخدم بريدًا آخر.');
    }
    if (input.password.length < 8) {
      throw new Error('يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.');
    }
    const user: User = {
      id: `usr-${Date.now()}`,
      name: input.name.trim(),
      nameEn: input.name.trim(),
      email,
      role: 'مدير الفندق',
      roleEn: 'Hotel manager',
      initials: input.name.trim().slice(0, 2),
      avatar: `https://i.pravatar.cc/96?u=${encodeURIComponent(email)}`,
    };
    registeredUsers.set(email, { password: input.password, user });
    window.localStorage.setItem('hotel-erp-user-id', user.id);
    window.localStorage.setItem('hotel-erp-token', `mock-token-${user.id}`);
    return user;
  },
  async login(input): Promise<User> {
    await delay();
    const email = input.email.trim().toLowerCase();
    const account = registeredUsers.get(email);
    if (account && account.password === input.password) {
      window.localStorage.setItem('hotel-erp-user-id', account.user.id);
      window.localStorage.setItem('hotel-erp-token', `mock-token-${account.user.id}`);
      return account.user;
    }
    if (email === demoUser.email && input.password === 'hotel-demo') {
      window.localStorage.setItem('hotel-erp-user-id', demoUser.id);
      window.localStorage.setItem('hotel-erp-token', 'mock-token-ahmad');
      return demoUser;
    }
    throw new Error('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
  },
  async logout(): Promise<void> {
    await delay(80);
    window.localStorage.removeItem('hotel-erp-token');
    window.localStorage.removeItem('hotel-erp-user-id');
  },
  async getCurrentUser(): Promise<User | null> {
    return read(currentUserFromStorage, () => null);
  },
  async listUsers(): Promise<User[]> {
    return read(() => [demoUser, ...[...registeredUsers.values()].map(({ user }) => user)], () => []);
  },
  async getDashboardData(): Promise<DashboardData> {
    return read(() => dashboard, emptyDashboard);
  },
  async listReservations(): Promise<OperationRecord[]> {
    return readCollection(() => reservations);
  },
  async createReservation(input: CreateOperationInput): Promise<OperationRecord> {
    await beforeWrite('تعذر إنشاء الحجز.');
    return createRecord(input, reservations);
  },
  async checkInReservation(id: string): Promise<OperationRecord> {
    await beforeWrite('تعذر تسجيل دخول النزيل.');
    const reservation = reservations.find((item) => item.id === id);
    if (!reservation) throw new Error('لم يتم العثور على الحجز.');
    reservation.status = 'داخل الفندق';
    reservation.statusEn = 'Checked in';
    return { ...reservation };
  },
  async checkOutReservation(id: string): Promise<OperationRecord> {
    await beforeWrite('تعذر إكمال مغادرة النزيل.');
    const reservation = reservations.find((item) => item.id === id);
    if (!reservation) throw new Error('لم يتم العثور على الحجز.');
    reservation.status = 'تمت المغادرة';
    reservation.statusEn = 'Checked out';
    return { ...reservation };
  },
  async getFrontDeskData(): Promise<FrontDeskData> {
    return read(() => frontDesk, emptyFrontDesk);
  },
  async getRoomsStatus(): Promise<OperationRecord[]> {
    return readCollection(() => roomRecords);
  },
  async listHousekeepingTasks(): Promise<OperationRecord[]> {
    return readCollection(() => housekeepingTasks);
  },
  async createHousekeepingTask(input): Promise<OperationRecord> {
    await beforeWrite('تعذر إنشاء مهمة التدبير الفندقي.');
    return createRecord(
      {
        title: `${input.roomNumber} · ${input.task}`,
        category: 'تدبير فندقي',
        location: `الغرفة ${input.roomNumber}`,
        date: 'اليوم',
        amount: 0,
        assignedTo: 'فريق التدبير',
        details: `الأولوية: ${input.priority}`,
      },
      housekeepingTasks,
    );
  },
  async listPosPostings(): Promise<OperationRecord[]> {
    return readCollection(() => posRecords);
  },
  async createPosPosting(input: PosPostingInput): Promise<OperationRecord> {
    await beforeWrite('تعذر تسجيل طلب نقطة البيع.');
    return createRecord(input, posRecords);
  },
  async getFinanceSummary(): Promise<OperationRecord[]> {
    return readCollection(() => financeRecords);
  },
  async runNightAudit(): Promise<{ postedRevenue: number; exceptions: number }> {
    const state = getPreviewState();
    if (state === 'loading') await delay(1_100);
    if (state === 'error') throw new Error('تعذر تشغيل التدقيق الليلي.');
    await delay(700);
    if (state === 'empty') return { postedRevenue: 0, exceptions: 0 };
    return { postedRevenue: 27_730, exceptions: 2 };
  },
  async listPurchaseRequests(): Promise<OperationRecord[]> {
    return readCollection(() => purchaseRequests);
  },
  async listInventoryItems(): Promise<OperationRecord[]> {
    return readCollection(() => inventoryItems);
  },
  async listSuppliers(): Promise<OperationRecord[]> {
    return readCollection(() => suppliers);
  },
  async createPurchaseRequest(input: CreateOperationInput): Promise<OperationRecord> {
    await beforeWrite('تعذر إنشاء طلب الشراء.');
    return createRecord(input, purchaseRequests);
  },
  async receiveInventory(input: InventoryReceiptInput): Promise<OperationRecord> {
    await beforeWrite('تعذر استلام الصنف.');
    const item = inventoryItems.find((inventoryItem) => inventoryItem.id === input.itemId);
    if (!item) throw new Error('لم يتم العثور على الصنف.');
    item.details = `تم استلام ${input.quantity} وحدة. ${item.details}`;
    return { ...item };
  },
  async listEmployees(): Promise<OperationRecord[]> {
    return readCollection(() => employees);
  },
  async listAttendance(): Promise<OperationRecord[]> {
    return readCollection(() => attendance);
  },
  async listLeaveRequests(): Promise<OperationRecord[]> {
    return readCollection(() => leaveRequests);
  },
  async getPayrollSummary(): Promise<OperationRecord[]> {
    return readCollection(() => payroll);
  },
  async createEmployee(input: CreateOperationInput): Promise<OperationRecord> {
    await beforeWrite('تعذرت إضافة الموظف.');
    return createRecord(input, employees);
  },
  async listMaintenanceWorkOrders(): Promise<OperationRecord[]> {
    return readCollection(() => workOrderRecords);
  },
  async createMaintenanceWorkOrder(input: CreateOperationInput): Promise<OperationRecord> {
    await beforeWrite('تعذر إنشاء أمر الصيانة.');
    workOrderRecords = [...workOrderRecords];
    return createRecord(input, workOrderRecords);
  },
  async listEvents(): Promise<OperationRecord[]> {
    return readCollection(() => eventRecords);
  },
  async createEvent(input: CreateOperationInput): Promise<OperationRecord> {
    await beforeWrite('تعذر إنشاء الفعالية.');
    eventRecords = [...eventRecords];
    return createRecord(input, eventRecords);
  },
  async getRevenueReport(): Promise<RevenueReport> {
    return read(() => revenueReport, () => ({ metrics: [], channels: [] }));
  },
  async getOccupancyReport(): Promise<OperationRecord[]> {
    return readCollection(() => roomRecords);
  },
  async listGuests(): Promise<OperationRecord[]> {
    return readCollection(() => guests);
  },
  async getGuestProfile(id: string): Promise<OperationRecord | null> {
    return read(
      () => guests.find((guest) => guest.id === id) ?? null,
      () => null,
    );
  },
  async createGuest(input: CreateOperationInput): Promise<OperationRecord> {
    await beforeWrite('تعذر إنشاء ملف النزيل.');
    return createRecord(input, guests);
  },
  async listChannelStatuses(): Promise<OperationRecord[]> {
    return readCollection(() => channelStatuses);
  },
  async runChannelSync(): Promise<{ processedChannels: number; exceptions: number }> {
    const state = getPreviewState();
    if (state === 'loading') await delay(1_100);
    if (state === 'error') throw new Error('تعذرت مزامنة قنوات الحجز.');
    await delay(600);
    if (state === 'empty') return { processedChannels: 0, exceptions: 0 };
    return { processedChannels: channelStatuses.length, exceptions: 1 };
  },
  async getReportDefinitions(): Promise<ReportDefinition[]> {
    return read(
      () => [
        { id: 'RPT-01', name: 'تقرير الإشغال اليومي', schedule: 'يومي · 06:00 ص', owner: 'رنا أحمد' },
        { id: 'RPT-02', name: 'ملخص الإيراد الشهري', schedule: 'شهري · يوم 1', owner: 'أحمد منصور' },
        { id: 'RPT-03', name: 'حركة قنوات التوزيع', schedule: 'أسبوعي · الأحد', owner: 'فادي ناصر' },
      ],
      () => [],
    );
  },
  async getPropertySettings(): Promise<PropertySettings> {
    return read(
      () => ({ property: 'فندق عمان الكبير', currency: 'JOD · دينار أردني', timeZone: 'Asia/Amman · عمّان', languages: 'العربية · English' }),
      () => ({ property: '', currency: '', timeZone: '', languages: '' }),
    );
  },
  async listIntegrationStatuses(): Promise<IntegrationStatus[]> {
    return read(
      () => [
        { id: 'IN-01', name: 'نظام إدارة القنوات', status: 'متصل', lastSync: 'قبل 4 دقائق' },
        { id: 'IN-02', name: 'نظام الدفع الإلكتروني', status: 'متصل', lastSync: 'قبل 12 دقيقة' },
        { id: 'IN-03', name: 'منصة الفوترة الإلكترونية', status: 'يحتاج مراجعة', lastSync: 'قبل ساعة' },
      ],
      () => [],
    );
  },
};
