import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
export const schema=fs.readFileSync(new URL('../schema.sql',import.meta.url),'utf8');
export const migration=fs.readFileSync(new URL('../migrations/0001_public_stats.sql',import.meta.url),'utf8');
export class TestDB{
 constructor(){this.sqlite=new DatabaseSync(':memory:');this.sqlite.exec(schema);this.calls=0;this.fail=false;this.log=[];this.tail=Promise.resolve();}
 migrate(){this.sqlite.exec('BEGIN;'+migration+'COMMIT;')}
 prepare(sql){const that=this;return {sql,params:[],bind(...params){this.params=params;return this},async first(){const r=await that.batch([this]);return r[0].results[0]||null}}}
 batch(statements){const run=()=>{this.calls++;if(this.fail)throw Error('private database failure with secret data');this.sqlite.exec('BEGIN');try{const values=statements.map(s=>{this.log.push(s.sql);const statement=this.sqlite.prepare(s.sql),write=!/^SELECT|^EXPLAIN/i.test(s.sql);if(write){const r=statement.run(...s.params);return {success:true,results:[],meta:{changes:Number(r.changes)}}}return {success:true,results:statement.all(...s.params),meta:{changes:0}}});this.sqlite.exec('COMMIT');return values}catch(error){this.sqlite.exec('ROLLBACK');throw error}};const promise=this.tail.then(run);this.tail=promise.catch(()=>{});return promise}
 seed(n,pending=0){const put=this.sqlite.prepare('INSERT INTO contributions(id,grade,kind,message,approved) VALUES(?,?,?,?,?)');for(let i=0;i<n+pending;i++)put.run(crypto.randomUUID(),'محب للوطن','دعاء','نص مصطنع',Number(i<n));}
 stats(){return this.sqlite.prepare('SELECT * FROM public_stats WHERE id=1').get()}
}
export class TestCache{constructor(){this.map=new Map();this.clock=0}async match(k){const r=this.map.get(k.url);return r&&r.until>this.clock?r.value.clone():undefined}async put(k,r){this.map.set(k.url,{value:r.clone(),until:this.clock+Number(r.headers.get('Cache-Control').match(/max-age=(\d+)/)[1])*1000})}}
export const entry=(id=crypto.randomUUID())=>({id,grade:'محب للوطن',kind:'دعاء',message:'اللهم احفظ جنودنا المرابطين.'});
export const request=(data,path='/api/participate',headers={})=>new Request('https://dera.synthetic.test'+path,{method:data?'POST':'GET',headers:{Origin:'https://dera.synthetic.test','Content-Type':'application/json',...headers},...data?{body:JSON.stringify(data)}:{}});
