# درع الوفاء
ضع المشروع على D:\Projects\dera-alwafa. يلزم Node.js وCloudflare account.
1. npx wrangler login
2. npx wrangler d1 create dera-alwafa
3. ضع database_id الناتج في wrangler.toml بدل REPLACE_WITH_D1_ID.
4. npx wrangler d1 execute dera-alwafa --remote --file=schema.sql
5. npx wrangler deploy
رابط workers.dev الناتج هو رابط المشاركة. GitHub لحفظ المصدر وليس شرطًا لتشغيل الموقع. أنشئ مستودعًا مستقلًا ولا ترفع بيانات المشاركين أو رموز الدخول.
الرسائل الجاهزة تُنشر مباشرة، والخاصة تنتظر اعتماد المشرف في D1 Console:
SELECT seq,grade,kind,message FROM contributions WHERE approved=0 ORDER BY seq;
UPDATE contributions SET approved=1 WHERE seq=123 AND approved=0;
استبدل 123 برقم الرسالة بعد مراجعتها. لا تعتمد بيانات شخصية أو معلومات عن مواقع الجنود.
قبل النشر العام اختبر جهازين، وإعادة إرسال الطلب نفسه، والحد 120، وفشل الاتصال. فعّل حماية إساءة الاستخدام (Cloudflare rate limiting أو Turnstile) قبل النشر المفتوح؛ لا توجد حماية قوية من المشاركات الآلية حاليًا. لا توجد بيانات تجريبية مضمنة.
