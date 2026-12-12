const roles=['طالب – الصف الرابع','طالب – الصف الخامس','طالب – الصف السادس','الهيئة التعليمية','الهيئة الإدارية','ولي أمر','محب للوطن'];
const phrases={'دعاء':['اللهم احفظ جنودنا المرابطين.','اللهم أدم على وطننا الأمن والأمان.','اللهم رد أبطالنا إلى أهلهم سالمين.','اللهم احفظ وطننا وجنودنا وأدم علينا الأمن والأمان.'],'شكر':['شكرًا لكم يا أبطال الوطن.','نقدر جهودكم وتضحياتكم.','لكم منا كل الشكر والتقدير.'],'وفاء':['نفخر بوطننا وأبطاله.','من قلوبنا لكم كل الوفاء.','وطننا عزيز وأمنه نعمة.']};
const json=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const countSQL=`SELECT COUNT(*) total, COALESCE(SUM(kind='دعاء'),0) prayers, COALESCE(SUM(kind='شكر'),0) thanks, COALESCE(SUM(kind='وفاء'),0) loyalty FROM contributions WHERE approved=1`;
const messagesSQL=`SELECT grade,kind,message FROM contributions WHERE approved=1 ORDER BY seq DESC LIMIT 20 OFFSET ?`;
async function state(db,page=0){const [a,b]=await db.batch([db.prepare(countSQL),db.prepare(messagesSQL).bind(page*20)]);return {stats:a.results[0],messages:b.results};}
export default {async fetch(req,env){const url=new URL(req.url);try{
 if(url.pathname==='/api/state'&&req.method==='GET'){const page=Number(url.searchParams.get('page')||0);if(!Number.isSafeInteger(page)||page<0||page>1000000)return json({error:'صفحة غير صالحة'},400);return json(await state(env.DB,page));}
 if(url.pathname==='/api/participate'&&req.method==='POST'){
 if(req.headers.get('Origin')!==url.origin)return json({error:'مصدر غير مسموح'},403);
 if(!req.headers.get('Content-Type')?.includes('application/json'))return json({error:'طلب غير صالح'},415);
 const raw=await req.text();if(raw.length>2048)return json({error:'الرسالة طويلة'},413);let e;try{e=JSON.parse(raw)}catch{return json({error:'طلب غير صالح'},400)}
 if(!e||!roles.includes(e.grade)||!Object.hasOwn(phrases,e.kind)||typeof e.id!=='string'||!/^[0-9a-f-]{36}$/i.test(e.id)||typeof e.message!=='string'||!e.message.trim()||e.message.length>180)return json({error:'تحقق من بيانات المشاركة'},400);
 const message=e.message.trim();const approved=Number(phrases[e.kind].includes(message));
 const [before,insert,after,msg]=await env.DB.batch([env.DB.prepare(countSQL),env.DB.prepare('INSERT INTO contributions(id,grade,kind,message,approved) VALUES(?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(e.id,e.grade,e.kind,message,approved),env.DB.prepare(countSQL),env.DB.prepare(messagesSQL).bind(0)]);
 const row=await env.DB.prepare('SELECT approved,grade,kind,message FROM contributions WHERE id=?').bind(e.id).first();if(row.grade!==e.grade||row.kind!==e.kind||row.message!==message)return json({error:'معرف مشاركة مستخدم'},409);
 return json({stats:after.results[0],messages:msg.results,pending:!row.approved,completedNow:!!insert.meta.changes&&approved===1&&Math.floor(after.results[0].total/120)>Math.floor(before.results[0].total/120)});
 }return json({error:'غير موجود'},404);
 }catch(e){return json({error:'تعذر تنفيذ الطلب، حاول مجددًا'},503)}}};
