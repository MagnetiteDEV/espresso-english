# Changelog — Espresso English

## 0.5.0 — Offline shell, native TTS, backup, quiz/review fixes

- True offline PWA: Vite precache plugin injects hashed assets + content version into `sw.js`; shell cache-first, content JSON stale-while-revalidate in a separate data cache that survives app updates; no `skipWaiting`, so an open tab keeps its version until reload. Service Worker is not registered inside the native app.
- Capacitor deps installed (`@capacitor/core`, `@capacitor/app`, `@capacitor-community/text-to-speech`, CLI/Android dev deps). Native TTS adapter speaks en-US via the Android system voice (honestly labeled; male profile unavailable on native). Web speech now falls back to any other en-US device voice when the selected profile has no recognized voice — settings copy states this; Preview is no longer disabled. Android back button goes back in history / home / exits at root (native only).
- Quizzes: options shuffled per attempt; typed-answer normalization handles curly apostrophes and comma spacing; gap-fill vocabulary questions show the Persian meaning as a hint.
- Review bug fixed: attempts record `correctIds` (optional field, no Dexie migration), so a mistake answered correctly later leaves Review and the dashboard count. Review level files preload in parallel.
- Vocabulary page: level/unit filters persist for the session (also grammar/writing filters), deferred search with a prebuilt index, memoized cards, unit dropdown instead of chips, `content-visibility` for off-screen cards.
- Backup panel on the audio settings route: export/import all local progress as JSON text (validated; tables absent from the backup are never wiped) for moving between PWA and APK.
- Route changes scroll to top and reset the error boundary.

## 0.3.4

- Center-aligned all app buttons: standalone buttons, quiz options, voice options and speak buttons, in addition to filter chips.

## 0.3.3

- Center-aligned all filter chip rows (levels, categories, units, task types, quiz setup) on every screen.

## 0.3.2 — English UI, frosted-glass dock, UX refinement

- Interface is now English (en-US) and LTR everywhere: navigation (Home / Vocabulary / Grammar / Quizzes / Writing), headings, buttons, filters, placeholders, loading/empty/error states, counts and dates (en-US formatting), aria labels, audio settings, and speech/content error messages. `index.html` and the web app manifest declare `lang="en"` / `dir="ltr"` with an English description.
- Educational Persian content is preserved unchanged (meaningFa, exampleFa, ruleFa, titleFa, categoryFa, ieltsNoteFa, typeFa, descriptionFa, unitTitleFa, writing phrase meaningFa, quiz explanationFa) and rendered as `lang="fa" dir="rtl"` translation blocks inside the LTR interface. Content JSON, IDs, Dexie schema, and stored progress are untouched.
- Bottom navigation is a dark frosted-glass dock: five equal columns, translucent charcoal with backdrop blur/saturate (with `-webkit-` prefix), subtle border/highlight/shadow, pill radius, safe-area support, purple active state, and an opaque fallback for browsers without backdrop-filter and for `prefers-reduced-transparency`. Shell bottom padding keeps content clear of the dock.
- Reusable `.feature-card` / `.card-actions` alignment: actions pin to the card bottom in equal-width grids (vocabulary cards use two columns on mobile, four when wide; single CTAs span the full width). Responsive fixes for 320–1024px (no horizontal overflow, wrapping chips, `minmax(0, 1fr)` grids), touch targets >= 44px, visible focus, reduced-motion support, and a darker filled-accent token so white text on purple keeps >= 4.5:1 contrast.
- Audio behavior unchanged: known en-US voice registry only, no gender guessing, no silent fallback, rate 0.70–1.30 step 0.05 default 1.00, persisted preferences, Preview/Stop, stop on route change. Only the copy is now English.
- Service Worker: data-JSON detection fixed to a pathname segment match (`/(?:^|\/)data\/[^/]+\.json$/i`, works under the `/espresso-english/` base) so stale-while-revalidate actually applies to content JSON; cache bumped to `espresso-english-v6`. IndexedDB is never cleared; failed responses are not cached over good ones.

## 0.3.1 — فونتیک آمریکایی (en-US)

- همه فونتیک‌ها از بریتانیایی به IPA آمریکایی تبدیل شدند: ۴٬۴۶۷ واژه، فیلد فونتیک ۱٬۱۶۰ سؤال آزمون واژگان و فونتیک داخل توضیح‌های همان سؤال‌ها. تبدیل داخل مسیر Import است (`scripts/phonetics.py` + `scripts/import-content.py`)، پس Import دوباره هم خروجی آمریکایی می‌دهد؛ نقطه هجا و تکیه حفظ شده و عبارت‌های چندواژه‌ای/خط‌تیره‌ای توکن‌به‌توکن تبدیل می‌شوند.
- قواعد: /əʊ/→/oʊ/، ‏/ɒ/→/ɑ/ با استثناهای CLOTH و پیش از r ‏(sorry ‏`/ˈsɔ.ri/`، long ‏`/lɔŋ/`، ولی tomorrow ‏`/təˈmɑ.roʊ/`)، رتیک‌بودن با هم‌ترازی املایی (teacher/father با r، sofa/idea بدون r)، ‏(r)→r، ‏/ɜː/→/ɝ/، ‏/ɪə/→/ɪr/، ‏/eə/→/ɛr/، ‏/ʊə/→/ʊr/، ‏/aɪə/ و /aʊə/ با املای r به /aɪər/ و /aʊər/ ‏(fire/hour) و بدون آن ثابت (scientist)، ‏/ɑː/→/ɑ/ ولی مجموعه BATH با /æ/ و فهرست صریح استثنا (dance/ask/class/path/bath/laugh/staff/chance/advance/example/plant/answer و مشتقات موجود در بانک)، ‏/ɔː/→/ɔ/ با بازگرداندن r املایی (morning ‏`/ˈmɔr.nɪŋ/`، your ‏`/jɔr/`؛ نه در tall/small/daughter)، حذف yod بعد از t/d/n/s/z/l ‏(student/new/duty/suit/tune) و حفظ آن بعد از k/ɡ/f/v/h/m/p/b ‏(cute/music/few/view/huge). علامت کشش حذف شده (iː→i، uː→u) و واکه DRESS با /ɛ/ نوشته می‌شود (chair ‏`/tʃɛr/`).
- اعتبارسنجی CMU Pronouncing Dictionary با `scripts/check_phonetics_cmu.py` (فقط Oracle بررسی، نه وابستگی اجرا): ۵٬۴۵۴ توکن پوشیده، ۵٬۲۶۲ تطابق دقیق سگمنتی (۹۶٫۵٪)، ۱۹۲ مغایرت عمدتاً گونه‌ای/نگارشی (صورت ضعیف of/from/as، ‏/aɪər/ در برابر /aɪr/، نوسان /ɪ/ و /ə/ بی‌تکیه، cot–caught مثل sorry/raw). هیچ الگوی بریتانیایی (/əʊ/، /ɒ/، /ɑː/، /ɔː/، /ɜː/، ‏(r)، /eə/) در داده تولیدشده باقی نمانده است.
- تست واحد مبدل `scripts/test_phonetics.py` (۹ تست) اضافه شد؛ کش Service Worker به `espresso-english-v4` رفت تا داده جدید جایگزین شود. `phoneticNote` در manifest به آمریکایی به‌روز شد.

## 0.3.0 — Import بانک محتوای IELTS

- پنج فایل اکسل کاربر با `scripts/import-content.py` (اعتبارسنجی تعداد/شناسه/پاسخ، توقف صریح در مغایرت) به JSON تفکیک‌شده در `public/data/` تبدیل شد (مجموعاً حدود ۲٫۸ مگابایت؛ اکسل‌ها داخل پروژه کپی نشدند): ۴٬۴۶۷ واژه (A1 تا C2 + مسیر موضوعی «واژگان IELTS» با ۳۵۱ واژه و بدون سطح CEFR ساختگی)، ۱۴۰ کارت گرامر، ۱٬۱۶۰ سؤال آزمون واژگان، ۴۲۰ سؤال آزمون گرامر و ۱۰۵ تسک Writing با ۱۴ نوع، ۹۶ عبارت و ۵ معیار Band.
- Fixture بانک شروع حذف شد؛ لایه داده ناهمزمان `src/data/bank.ts` فایل‌ها را Lazy و با کش حافظه می‌خواند. پیشرفت/پیش‌نویس/تاریخچه Dexie سر جایش است؛ شناسه‌های Fixture قدیمی با محتوای جدید تطابق ندارند و بی‌اثر می‌مانند.
- UI: انتخاب سطح و یونیت و سقف رندر با «نمایش بیشتر» در واژگان، فیلتر سطح/دسته گرامر، انتخاب سطح و تعداد سؤال (۱۰/۲۰) و نمونه تصادفی در هر دو آزمون، فیلتر Task/Type و ساختار/عبارت کلیدی در Writing، مجموع‌های واقعی بانک در داشبورد.
- سؤال‌های تصحیح خطای گرامر (۱۰۰ سؤال بدون گزینه) با پاسخ تایپی و مقایسه نرمال‌شده (حروف بزرگ/کوچک، فاصله اضافه و نقطه پایانی نادیده گرفته می‌شود)؛ گزینه ساختگی ساخته نشد.
- Service Worker نسخه `espresso-english-v3`: Precache فایل‌های کوچک محتوا و کش Stale-While-Revalidate فایل‌های سطحی هنگام بازدید؛ سطح دیده‌نشده برای آفلاین به یک بار بارگذاری آنلاین نیاز دارد.
- فونتیک‌ها عین منبع و بریتانیایی‌اند؛ پروفایل صوتی همچنان en-US است و فونتیک آمریکایی برچسب نخورده.
- تست‌ها: ۲۴ تست در ۳ فایل (اعتبارسنجی بانک تولیدشده، نرمال‌سازی پاسخ تایپی، صدا، Repository و Migration). Typecheck و Build موفق؛ `dist` حدود ۳٫۳ مگابایت شامل داده‌ها.

## 0.2.0 — پچ پیش از بانک محتوا (Feature و صدا)

**بانک محتوای اصلی Import نشد**؛ محتوای فعلی همان Fixture بانک شروع ۲۴ واژه / ۸ گرامر / ۱۰ سؤال / ۶ تسک است.

### Audit قبل از پچ

| بخش | وضعیت | ریسک |
|---|---|---|
| Vocabulary Cards | Partial — فهرست/فیلتر/TTS، بدون مسیر جزئیات | — |
| Grammar Cards | Partial — بدون مسیر جزئیات | پخش همه مثال‌ها با یک دکمه |
| Vocabulary Quiz | Partial — ادغام در `/quizzes` | تاریخچه مشترک |
| Grammar Quiz | Partial — ادغام در `/quizzes` | تاریخچه مشترک |
| Writing Tasks | Partial — بدون مسیر جزئیات | — |
| Audio | Missing — بدون پروفایل/تنظیمات، اولین صدای `en` با سرعت ثابت | جنسیت/لهجه نامشخص |
| Database | v1 — `attempts` ادغام‌شده، بدون `userPreferences` | مخلوط‌شدن تاریخچه‌ها |

### تغییرات

- پنج Feature مستقل با مسیر و تاریخچه جدا: `vocabulary-cards`، `grammar-cards`، `vocabulary-quiz`، `grammar-quiz`، `writing-tasks` (+ داشبورد با پنج ورودی نام‌دار، مرور، تنظیمات صدا). مسیرهای جزئیات کارت/تسک اضافه و مسیرهای قدیمی Redirect شدند. موتور مشترک آزمون در `src/shared/assessment-engine`؛ بدون Import داخلی بین Featureها.
- دیتابیس Schema v2: جداسازی `vocabularyQuizAttempts` / `grammarQuizAttempts` با Migration تست‌شده از v1، افزودن `userPreferences`، حفظ پیش‌نویس‌ها و وضعیت کارت‌ها. جدول محتوای جعلی ساخته نشد؛ به مرحله Import موکول شد.
- سیستم صوتی Provider-agnostic: قرارداد در `core/audio`، Adapter وب در `platform/web`. دو پروفایل آمریکایی زن/مرد فقط با رجیستری صداهای شناخته‌شده دقیق en-US فعال می‌شوند؛ بدون حدس جنسیت از نام، بدون جایگزینی بی‌صدا. سرعت 0.70–1.30 (گام 0.05، پیش‌فرض 1.00) با اسلایدر، Preview/Stop و ذخیره پایدار در Dexie. دکمه پخش جدا برای واژه، مثال واژگان و هر جمله گرامر.
- تست‌ها: ۱۸ تست در ۳ فایل (رجیستری صدا، clamp/اعتبارسنجی، ذخیره تنظیمات، جداسازی تاریخچه، Migration ‏v1→v2، نمره‌دهی هر دو آزمون). Typecheck و Build موفق.
- کش Service Worker به `espresso-english-v2` به‌روز شد.

### محدودیت باقی‌مانده

- صدای واقعی روی PWA/APK دستگاه تست نشده (APK هنوز ساخته نشده)؛ تضمین یکسانی صدای مرد/زن روی همه دستگاه‌ها فقط با Backend TTS و Voice ID ثابت ممکن است.

## 0.1.0 — MVP

- چهار ستون اولیه با بانک شروع A1/A2، Dexie، PWA پایه و UI زغالی/پاستلی.
