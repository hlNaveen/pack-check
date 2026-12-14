"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const html=fs.readFileSync("public/index.html","utf8");
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
function demo(){
 const els=new Map();
 function elem(){return {hidden:false,textContent:"",handlers:{},files:[],children:[],value:"",append(n){this.children.push(n)},replaceChildren(){this.children=[]},addEventListener(kind,cb){this.handlers[kind]=cb},focus(){this.focused=true}}}
 const get=id=>{if(!els.has(id))els.set(id,elem());return els.get(id)};
 get("report").hidden=true;
 vm.runInNewContext(script,{document:{getElementById:get,createElement:elem}});
 return get;
}
test("from HTML buttons: initial guard, load example, review, clear",()=>{
 const get=demo();
 get("run").handlers.click();assert.match(get("status").textContent,/Select all three/);
 get("example").handlers.click();assert.equal(get("report").hidden,false);
 assert.equal(get("variant-count").textContent,3);assert.equal(get("impacted").textContent,"175");assert.equal(get("finding-count").textContent,5);
 assert.equal(get("results").focused,true);
 assert.ok(get("findings").children.some(a=>a.children.some(n=>n.textContent.includes("example-hang-tags.csv · row 2"))));
 get("clear").handlers.click();assert.equal(get("report").hidden,true);assert.deepEqual(get("findings").children,[]);
});
test("from HTML file listeners: local file reads activate valid report",async()=>{
 const get=demo();
 await Promise.all(["orders","stickers","hangTags"].map(async kind=>{
 const name=({orders:"example-orders.csv",stickers:"example-barcode-stickers.csv",hangTags:"example-hang-tags.csv"})[kind],body=fs.readFileSync("examples/"+name,"utf8");
 const f={name,size:body.length,text:async()=>body};get(kind).files=[f];
 await get(kind).handlers.change({target:get(kind)});
 assert.equal(get(kind+"-name").textContent,name);
 }));
 get("run").handlers.click();assert.equal(get("impacted").textContent,"175");
 assert.equal(get("finding-count").textContent,5);
});
