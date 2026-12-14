"use strict";
const PACK=(()=>{
const K=["style","color","size","sleeve"], S=[["orders",[...K,"units"]],["stickers",[...K,"width","height","unit","barcode"]],["hangTags",[...K,"width","height","unit","barcode"]]];
function parse(t){
 t=t.replace(/^\uFEFF/,"");const a=[];let f="",r=[],i=1,start=1,q=false,endQ=false;
 function field(){r.push(f);f="";endQ=false}
 function row(){field();if(r.some(x=>x!==""))a.push({row:start,values:r});r=[];start=i+1}
 for(let x=0;x<t.length;x++){const c=t[x];if(q){if(c==='"'){if(t[x+1]==='"'){f+=c;x++}else{q=false;endQ=true}}else{f+=c;if(c==="\n"||c==="\r"&&t[x+1]!=="\n")i++}continue}
 if(c===","){field();continue}if(c==="\n"||c==="\r"){row();i++;if(c==="\r"&&t[x+1]==="\n")x++;continue}
 if(endQ)throw new Error("Line "+i+": unexpected text after a quoted field.");
 if(c==='"'){if(f!=="")throw new Error("Line "+i+": unexpected quote.");q=true}else f+=c
 }
 if(q)throw new Error("Line "+start+": unclosed quoted field.");if(f!==""||r.length||endQ)row();return a
}
function barcodeValid(x){if(!/^(?:[0-9]{8}|[0-9]{12,14})$/.test(x))return false;let sum=0;for(let i=x.length-2,m=3;i>=0;i--,m=4-m)sum+=Number(x[i])*m;return (10-sum%10)%10===Number(x.at(-1))}
function measure(x,u){if(!/^\d{1,6}(?:\.\d{1,4})?$/.test(x))return null;const [n,p=""]=x.split(".");const size=Number(n)*10000+Number(p.padEnd(4,"0"));const scale={mm:10,cm:100,in:254};return Object.hasOwn(scale,u)&&size>0?size*scale[u]:null}
function check(input){
 const issues=[], db={}, blocked=[];const issue=(code,message,key,refs)=>issues.push({code,message,key,refs});const id=v=>JSON.stringify(K.map(k=>v[k]));const allKeys=new Set();
 for(const [kind,fields] of S){
 const src=input[kind],name=src?.name||kind+".csv";const ref=n=>({file:name,row:n});
 let rows;
 try{rows=parse(src?.text||"");if(!rows.length)throw new Error("No CSV header.");
 const hdr=rows.shift();if(new Set(hdr.values).size!==hdr.values.length||fields.some(f=>!hdr.values.includes(f)))throw new Error("Expected unique headers including: "+fields.join(", ")+".");
 const map=new Map();db[kind]=map;
 for(const {row,values} of rows){if(values.length!==hdr.values.length){issue("ROW FORMAT","Column count does not match the header; repair this row.",null,[ref(row)]);continue}
 const v=Object.fromEntries(hdr.values.map((h,j)=>[h,values[j]]));
 if(K.some(k=>!v[k]||v[k]!==v[k].trim()||/[\r\n]/.test(v[k]))){issue("VARIANT FORMAT","Enter all four variant fields without surrounding whitespace; values are case-sensitive.",null,[ref(row)]);continue}
 const key=id(v);allKeys.add(key);const a=map.get(key)||[];
 a.push({v,ref:ref(row)});map.set(key,a)}
 if(kind==="orders"&&!map.size){blocked.push(kind);issue("NO ORDER VARIANTS","Add at least one valid order variant before relying on this report.",null,[ref(1)])}
 }catch(e){blocked.push(kind);issue("FILE FORMAT",e.message,null,[ref(null)]);db[kind]=new Map()}
 }
 const orders=db.orders, known=new Map(), barcode=new Map();let orderUnits=0;
 for(const [key,rows] of orders){let sum=0,ok=true;for(const row of rows){const n=Number(row.v.units);if(!/^[1-9]\d{0,8}$/.test(row.v.units)||!Number.isSafeInteger(n)){ok=false;issue("ORDER QUANTITY","Enter a whole, positive number of units.",key,[row.ref])}else sum+=n}if(ok){known.set(key,sum);orderUnits+=sum}}
 for(const [key,rows] of orders){for(const kind of ["stickers","hangTags"]){if(!blocked.includes(kind)&&!db[kind].has(key))issue("MISSING VARIANT","Add the exact variant to "+(input[kind]?.name||kind+".csv")+". No case, whitespace or size conversion is applied.",key,rows.map(x=>x.ref))}}
 for(const kind of ["stickers","hangTags"]){for(const [key,rows] of db[kind]){
 if(!blocked.includes("orders")&&!orders.has(key))issue("NOT ORDERED","Confirm this specification belongs to the order; there is no exact match.",key,rows.map(x=>x.ref));
 if(rows.length>1)issue("DUPLICATE SPEC","Keep one approved "+(kind==="stickers"?"barcode sticker":"hang tag")+" specification for this variant; ambiguous rows are not matched.",key,rows.map(x=>x.ref));
 for(const row of rows){const {v,ref}=row;
 row.w=measure(v.width,v.unit);row.h=measure(v.height,v.unit);
 if(row.w===null||row.h===null)issue("DIMENSION FORMAT","Enter positive numeric dimensions with an explicit mm, cm or in unit. Values were not changed.",key,[ref]);
 if(!barcodeValid(v.barcode))issue("BARCODE FORMAT","Use a valid GTIN-8, GTIN-12, GTIN-13 or GTIN-14 with check digit. Read the cell as text to preserve zeros.",key,[ref]);
 if(!/^(?:[0-9]{8}|[0-9]{12,14})$/.test(v.barcode))continue;
 const gtin=v.barcode.padStart(14,"0"), a=barcode.get(gtin)||[];a.push({key,ref});barcode.set(gtin,a);}
 }}
 for(const matches of barcode.values()){const keys=[...new Set(matches.map(x=>x.key))];if(keys.length>1)for(const key of keys)issue("BARCODE REUSED","This GTIN is assigned to multiple variants. Confirm the correct unique code.",key,matches.map(x=>x.ref))}
 for(const key of allKeys){const a=db.stickers.get(key),b=db.hangTags.get(key);if(a?.length!==1||b?.length!==1)continue;const [l]=a,[t]=b;
 if(l.w!==null&&l.h!==null&&t.w!==null&&t.h!==null&&(l.w>t.w||l.h>t.h)){const fmt=r=>r.v.width+" × "+r.v.height+" "+r.v.unit;issue("STICKER DOES NOT FIT","Barcode sticker: "+fmt(l)+". Hang tag: "+fmt(t)+". Width must fit width and height must fit height; rotation is not assumed. Confirm approved dimensions without changing either source.",key,[l.ref,t.ref])}
 if(barcodeValid(l.v.barcode)&&barcodeValid(t.v.barcode)&&l.v.barcode.padStart(14,"0")!==t.v.barcode.padStart(14,"0"))issue("BARCODE CONFLICT","Barcode sticker and hang tag have different GTINs. Confirm the intended assignment.",key,[l.ref,t.ref]);
 }
 const affected=new Set(issues.map(x=>x.key).filter(x=>x!==null&&known.has(x)));const unquantified=issues.some(x=>x.key===null||orders.has(x.key)&&!known.has(x.key));
 return {issues:issues.map(x=>({...x,variant:x.key===null?null:JSON.parse(x.key),units:known.get(x.key)??null})),orderUnits,affectedUnits:[...affected].reduce((n,k)=>n+known.get(k),0),variants:orders.size,blocked,unquantified};
}
function example(){
 const k=K.join(",");const barcode1="200000000004",barcode2="200000000011";
 return {orders:{name:"example-orders.csv",text:k+",units\nPIXEL-41,Copper,S,Long,120\nPIXEL-41,Copper,M,Long,35\nPIXEL-41,Fog,L,Short,20\n"},
 stickers:{name:"example-barcode-stickers.csv",text:k+",width,height,unit,barcode\nPIXEL-41,Copper,S,Long,3,4,cm,"+barcode1+"\nPIXEL-41,Copper,M,Long,30,40,mm,"+barcode1+"\nPIXEL-41,Fog,L,Short,30,40,mm,"+barcode2+"\n"},
 hangTags:{name:"example-hang-tags.csv",text:k+",width,height,unit,barcode\nPIXEL-41,Copper,S,Long,29,45,mm,"+barcode1+"\nPIXEL-41,Copper,M,Long,30,40,mm,0000\n"}}
}
return {check,parse,example,barcodeValid,S};
})();
if(typeof module!=="undefined")module.exports=PACK;
