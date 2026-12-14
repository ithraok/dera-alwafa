const roles=['طالب – الصف الرابع','طالب – الصف الخامس','طالب – الصف السادس','الهيئة التعليمية','الهيئة الإدارية','ولي أمر','محب للوطن'];
const phrases={'دعاء':['اللهم احفظ جنودنا المرابطين.','اللهم أدم على وطننا الأمن والأمان.','اللهم رد أبطالنا إلى أهلهم سالمين.','اللهم احفظ وطننا وجنودنا وأدم علينا الأمن والأمان.'],'شكر':['شكرًا لكم يا أبطال الوطن.','نقدر جهودكم وتضحياتكم.','لكم منا كل الشكر والتقدير.'],'وفاء':['نفخر بوطننا وأبطاله.','من قلوبنا لكم كل الوفاء.','وطننا عزيز وأمنه نعمة.']};
export const RELEASE='dera-performance-20261214-v1';
const STATS='SELECT total,prayers,thanks,loyalty,revision,updated_at FROM public_stats WHERE id=1';
const MESSAGES='SELECT seq,grade,kind,message FROM contributions WHERE approved=1 AND seq<? ORDER BY seq DESC LIMIT 20';
const json=(value,status=200,extra={})=>Response.json(value,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Dera-Release':RELEASE,...extra}});
export function validStats(s){return s&&['total','prayers','thanks','loyalty','revision'].every(k=>Number.isSafeInteger(s[k])&&s[k]>=0)&&s.total===s.prayers+s.thanks+s.loyalty;}
function pack(row,messages){if(!validStats(row))throw Error('INVALID_STATS');return {stats:row,messages,nextCursor:messages.length===20?messages.at(-1).seq:null,asOf:new Date().toISOString(),stale:false};}
function diagnostic(error,req,id){const message=String(error?.message||'');const code=/limit|quota/i.test(message)?'D1_LIMIT':/no such table|no such column/i.test(message)?'SCHEMA_UNAVAILABLE':/INVALID_STATS/.test(message)?'STATS_INTEGRITY':'DATABASE_UNAVAILABLE';console.error(JSON.stringify({event:'dera-api-error',release:RELEASE,requestId:id,path:new URL(req.url).pathname,code}));}
const flights=new Map();
async function getState(env,cursor){const [a,b]=await env.DB.batch([env.DB.prepare(STATS),env.DB.prepare(MESSAGES).bind(cursor)]);return pack(a.results[0],b.results);}
async function cachedState(req,env,ctx,cursor){const cache=env.STATE_CACHE??globalThis.caches?.default,key=new Request(new URL('/api/state?cursor='+cursor,new URL(req.url).origin)),staleKey=new Request(key.url+'&saved=1');
 if(cache){const hit=await cache.match(key);if(hit)return json(await hit.json(),200,{'X-State-Cache':'HIT'});}
 const flightKey=key.url;
 try{let flight=flights.get(flightKey);if(!flight){flight=getState(env,cursor);if(flights.size<100){flights.set(flightKey,flight);flight.finally(()=>{if(flights.get(flightKey)===flight)flights.delete(flightKey)}).catch(()=>{});}}const result=await flight;
 if(cache){const save=Promise.all([cache.put(key,Response.json(result,{headers:{'Cache-Control':'public,max-age=30'}})),cache.put(staleKey,Response.json(result,{headers:{'Cache-Control':'public,max-age=86400'}}))]).catch(()=>{});if(ctx?.waitUntil)ctx.waitUntil(save);else await save;}
 return json(result,200,{'X-State-Cache':'MISS'});
 }catch(error){const id=crypto.randomUUID();diagnostic(error,req,id);if(cache){const previous=await cache.match(staleKey).catch(()=>null);if(previous){const result=await previous.json();if(validStats(result.stats))return json({...result,stale:true,requestId:id},200,{'X-State-Cache':'STALE','Retry-After':'60'});}}return json({error:'تعذر تحديث الإحصاءات مؤقتًا؛ ستبقى آخر إحصائية صحيحة ظاهرة.',requestId:id,retryable:true},503,{'Retry-After':'60'});}}
async function boundedBody(req){const reader=req.body?.getReader();if(!reader)return null;let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2048){await reader.cancel();return undefined;}chunks.push(value);}const raw=new Uint8Array(size);let offset=0;for(const chunk of chunks){raw.set(chunk,offset);offset+=chunk.length;}try{return JSON.parse(new TextDecoder().decode(raw));}catch{return null;}}
export default {async fetch(req,env,ctx){const url=new URL(req.url);try{
 if(url.pathname==='/api/state'&&req.method==='GET'){
 const cursor=Number(url.searchParams.get('cursor')||Number.MAX_SAFE_INTEGER),page=Number(url.searchParams.get('page')||0);
 if(!Number.isSafeInteger(cursor)||cursor<1||!Number.isSafeInteger(page)||page<0||page>1000000)return json({error:'صفحة غير صالحة'},400);
 if(page>0&&!url.searchParams.has('cursor'))return json({error:'يرجى تحديث الصفحة لاستخدام التنقل المحسن بالرسائل'},400);
 return await cachedState(req,env,ctx,cursor);
 }
 if(url.pathname==='/api/participate'&&req.method==='POST'){
 if(req.headers.get('Origin')!==url.origin)return json({error:'مصدر غير مسموح'},403);
 if(!req.headers.get('Content-Type')?.includes('application/json'))return json({error:'طلب غير صالح'},415);
 const e=await boundedBody(req);if(e===undefined)return json({error:'الرسالة طويلة'},413);
 if(!e||!roles.includes(e.grade)||!Object.hasOwn(phrases,e.kind)||typeof e.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(e.id)||typeof e.message!=='string'||!e.message.trim()||e.message.length>180)return json({error:'تحقق من بيانات المشاركة'},400);
 const message=e.message.trim(),approved=Number(phrases[e.kind].includes(message));
 const [insert,record,aggregate,messages]=await env.DB.batch([
 env.DB.prepare('INSERT INTO contributions(id,grade,kind,message,approved) VALUES(?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(e.id,e.grade,e.kind,message,approved),
 env.DB.prepare('SELECT c.approved,c.grade,c.kind,c.message,r.completed_shield FROM contributions c LEFT JOIN contribution_receipts r ON r.id=c.id WHERE c.id=?').bind(e.id),
 env.DB.prepare(STATS),env.DB.prepare(MESSAGES).bind(Number.MAX_SAFE_INTEGER)]);
 const row=record.results[0];if(!row||row.grade!==e.grade||row.kind!==e.kind||row.message!==message)return json({error:'معرف مشاركة مستخدم',retryable:false},409);
 const result=pack(aggregate.results[0],messages.results);return json({...result,pending:!row.approved,acceptedId:e.id,duplicate:!insert.meta.changes,completedNow:!!insert.meta.changes&&!!row.completed_shield,completedShield:row.completed_shield||null});
 }
 return json({error:'غير موجود'},404);
 }catch(error){const id=crypto.randomUUID();diagnostic(error,req,id);return json({error:'تعذر تنفيذ الطلب مؤقتًا؛ ستعاد المحاولة دون تكرار احتساب المشاركة.',requestId:id,retryable:true},503,{'Retry-After':'60'});}}};
