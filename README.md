# JO Space — نظام الموارد البشرية والرواتب

نظام متكامل لإدارة الموارد البشرية والرواتب مبني على:
- **واجهة أمامية**: `frontend/index.html` + `frontend/css/app.css` + `frontend/js/api-sync.js` (مخدومة عبر **Nginx**)
- **خادم API**: `server.js` (Node.js 20 + Express + Helmet + Rate Limit + JWT `httpOnly` Cookies + Bcrypt + RBAC)
- **قاعدة بيانات**: **PostgreSQL 16** (`init.sql` + مزامنة تلقائية للجداول العلائقية وحالة النظام `app_state`)
- **تشغيل حاويات**: `Dockerfile` + `docker-compose.yml`

## التشغيل

```powershell
# التأكد من وجود ملف .env مهيأ بقيم آمنة (نسخة من .env.example)
docker compose up -d --build
```

افتح النظام على: `http://localhost:8080`

## المزامنة مع PostgreSQL

- عند تسجيل الدخول (أو استعادة الجلسة)، يجلب `frontend/js/api-sync.js` الحالة الكاملة من `GET /api/state`.
- إذا كانت قاعدة البيانات فارغة في أول تشغيل، يتم ترحيل البيانات الأولية تلقائياً مرة واحدة للمستخدم ذي صلاحية الكتابة.
- كل عملية حفظ (`saveState()`) تُخزّن محلياً كـ cache وتُزامَن تلقائياً (debounced) مع `PUT /api/state` داخل Transaction في PostgreSQL، مع فرض صلاحيات كل دور (`hr_manager`, `hr_specialist`, `accountant`, `executive`, `it_admin`) على الخادم.
- ملف الموظف يحفظ رقم الضمان وحالته وتاريخ التسجيل، ويعرض كشف الضمان في صفحة مستقلة مع الراتب الأساسي وتاريخ التسجيل. يجب إدخال رقم الضمان وتاريخ التسجيل معاً، ولا يُسمح بتاريخ يسبق بداية التوظيف.
- ملف الموظف يدعم تعيين أحد فروع الشركة، ويظهر الفرع في الملف وقائمة الموظفين وتصدير CSV. الموظفون الحاليون دون فرع يبقون «غير محدد» إلى حين تعيينهم.
- يمكن قبول الاستقالة الفورية ونقل الموظف للتسوية بتاريخ آخر دوام فعلي، أو قبولها بإنذار شهر مع إبقاء الموظف نشطاً حتى تاريخ نهاية الإنذار. تُسجّل الحالتان في سجل التدقيق، وتُجرى التسوية من لوحة السابقين.
- أرشيف الموظف السابق يجمع بياناته المحفوظة وسجل الإجازات والدوام والتسويات، مع الطباعة وتصدير CSV. لا تُحفظ قسائم الرواتب الشهرية التاريخية؛ يعرض الأرشيف الراتب المسجل والتسويات المتوفرة فقط.
- ساعات العمل اليومية محفوظة لكل موظف، وتُستخدم في احتساب الإضافي؛ إعدادات الرواتب والضمان وسياسة السلف النشطة موجودة في لوحة «الإعدادات». تُعرض التواريخ بصيغة يوم/شهر/سنة من اليسار إلى اليمين، مع استمرار حفظها بصيغة ISO في قاعدة البيانات.
- الشارة في الشريط العلوي (`#db-sync-badge`) تعرض حالة المزامنة وتسمح بالمزامنة الفورية عند الضغط عليها.

## نقاط النهاية الرئيسية (API)

- `GET /api/health`
- `POST /api/auth/login` | `GET /api/auth/me` | `POST /api/auth/logout` | `POST /api/auth/password`
- `GET /api/users` (`user_mgmt`)
- `GET /api/state` | `PUT /api/state` (مزامنة موحدة محمية بالصلاحيات)
- `GET/POST /api/employees` | `DELETE /api/employees/:id`
- `GET/POST /api/attendance`
- `GET/POST /api/leaves` | `DELETE /api/leaves/:id`
- `GET/POST /api/loans` | `DELETE /api/loans/:id`
- `GET/POST /api/payroll-runs`
- `GET/POST /api/workstations` | `DELETE /api/workstations/:id`
- `GET /api/audit`

## النسخ الاحتياطي

شغّل:
```powershell
.\backups\backup-hr.bat
```
يحفظ نسخة SQL مؤرخة في `backups/` باستخدام PowerShell (بدون `wmic`).

## ملاحظات أمان وتشغيل

- تم تفعيل `trust proxy` في Express مع `X-Forwarded-For` في Nginx ليعمل تحديد المحاولات (`rateLimit`) بشكل صحيح لكل مستخدم.
- كلمة المرور الجديدة يجب أن تكون 8 أحرف/أرقام على الأقل.
- يوصى بتفعيل HTTPS عبر شهادة داخلية أو Reverse Proxy خارجي وتعيين `COOKIE_SECURE=true` في `.env` عند النشر على الشبكة.
- لإدارة الإصدارات مستقبلاً، ثبّت `Git` ثم نفّذ `git init` (ملف `.gitignore` جاهز ويستثني `.env` والنسخ الاحتياطية).
