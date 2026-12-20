import { readFile,writeFile } from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const data=JSON.parse(await readFile(new URL('app/lib/legal-content.json',root),'utf8'));
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
for(const key of ['privacy','terms','delete-account']){
 const policy=data[key];
 const doc='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+escape(policy.title)+' · Beyond Leveling</title><style>body{margin:0;background:#030a13;color:#e3f7ff;font:16px/1.65 system-ui,sans-serif}main{max-width:740px;margin:auto;padding:30px 20px 60px}h1{color:#8fefff;font-size:30px}h2{font-size:19px;color:#8fefff}a{color:#8fefff}section{border-bottom:1px solid #264153;padding:8px 0}</style></head><body><main><p>BEYOND LEVELING</p><h1>'+escape(policy.title)+'</h1>'+policy.sections.map(s=>'<section><h2>'+escape(s.heading)+'</h2><p>'+escape(s.text)+'</p></section>').join('')+'<p><a href="mailto:'+escape(data.contact)+'">'+escape(data.contact)+'</a></p><p><a href="/">Return to Beyond Leveling</a></p></main></body></html>';
 await writeFile(new URL('public/'+key+'.html',root),doc);
}
