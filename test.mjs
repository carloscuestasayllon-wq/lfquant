import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const els=new Map();const doc={getElementById(id){if(!els.has(id))els.set(id,{value:({channel:'gray',stat:'integrated',threshold:'1'}[id]??'')});return els.get(id)},querySelectorAll(){return[]}};
let source=fs.readFileSync(new URL('./app.js',import.meta.url),'utf8').replace(/applyLanguage\(\);\s*$/,'');let c=vm.createContext({document:doc,TextEncoder,Blob,console,structuredClone});vm.runInContext(fs.readFileSync(new URL('./translations.js',import.meta.url),'utf8'),c);vm.runInContext(source,c);
vm.runInContext(`let d=new Uint8ClampedArray(10*12*4);for(let y=0;y<12;y++)for(let x=0;x<10;x++){let v=y===3?150:y===8?200:250;let p=(y*10+x)*4;d.set([v,v,v,255],p)}let sample0={id:1,saved:true,name:'Test',conc:'10',unit:'a.u.',note:'R1',flow:'down',rois:{T:{x:1,y:3,w:8,h:1},C:{x:1,y:8,w:8,h:1},BT:{x:1,y:1,w:8,h:1},BC:{x:1,y:10,w:8,h:1}}};let image0={name:'Reference',demo:true,w:10,h:12,data:d,samples:[sample0]};images=[image0]`,c);
let m=vm.runInContext('measure(image0,sample0)',c);assert.equal(m.T.signal,800);assert.equal(m.C.signal,400);assert.equal(m.sum,1200);assert.equal(m.ratio,2);console.log('Known-pixel calculation: T=800, C=400, T+C=1200, T/C=2');
let blob=vm.runInContext('buildWorkbook()',c);fs.writeFileSync('/tmp/lfquant-test.xlsx',Buffer.from(await blob.arrayBuffer()));console.log('XLSX bytes',blob.size);
const fitted=vm.runInContext(`fourPL([0,0.3,1,3,10,30,100,300].flatMap(x=>[1,2].map(()=>({x,y:5+95*(x===0?0:1/(1+(10/x)**1.4))}))))`,c);
assert.ok(Math.abs(fitted.zero-5)<1e-3);
assert.ok(Math.abs(fitted.high-100)<1e-3);
assert.ok(Math.abs(fitted.ec50-10)<1e-3);
assert.ok(Math.abs(fitted.hill-1.4)<1e-3);
assert.ok(fitted.r2>0.999999);
const decreasing=vm.runInContext(`fourPL([0,1,3,10,30,100].map(x=>({x,y:100-80*(x===0?0:1/(1+(10/x)**1.2))})))`,c);
assert.ok(Math.abs(decreasing.ec50-10)<1e-3&&Math.abs(decreasing.hill+1.2)<1e-3);
const tab=vm.runInContext(`prismTables({levels:[{x:0,y:[11,12]},{x:1,y:[20]}]},'ng/mL')`,c);
assert.equal(JSON.stringify(tab.xy),JSON.stringify([['Concentration (ng/mL)','Replicate 1','Replicate 2'],[0,11,12],[1,20,'']]));
assert.equal(JSON.stringify(tab.column),JSON.stringify([['0 ng/mL','1 ng/mL'],[11,20],[12,'']]));
console.log('4PL increasing and decreasing exact synthetic curves; Prism XY and Column table layout verified');
const savedWorkflow=vm.runInContext(`(()=>{let s=sample0;s.saved=false;mode='C';rememberROI(s);s.rois.C={x:1,y:7,w:8,h:1};const restored=restoreROI(s);const back=s.rois.C.y;const before=allRows().length;const saved=setStripSaved(image0,s);const after=allRows().length;const s2={...s,id:2,saved:false,rois:JSON.parse(JSON.stringify(s.rois))};image0.samples.push(s2);return{restored,back,before,saved,after,duplicate:saveCheck(image0,s2)}})()`,c);
assert.equal(JSON.stringify(savedWorkflow),JSON.stringify({restored:true,back:8,before:0,saved:true,after:1,duplicate:'duplicate'}));
console.log('ROI undo, explicit save, saved-only analysis and duplicate selection protection verified');

for(const language of ['pt','it','fr','zh']){
  const values=vm.runInContext(`lang=${JSON.stringify(language)};({label:L('Instrucciones','Instructions'), count:LT('{0} en esta imagen · {1} total','{0} saved in this image · {1} total',2,5)})`,c);
  if(language!=='fr')assert.notEqual(values.label,'Instructions');
  assert.ok(values.count.includes('2')&&values.count.includes('5')&&!values.count.includes('{'));
}
console.log('Language dictionary and dynamic translated counts verified');

const geometry=vm.runInContext(`(()=>{
const r={id:40,flow:'up',rois:{T:{x:10,y:30,w:16,h:5},C:{x:10,y:10,w:16,h:5},BT:{x:10,y:39,w:16,h:5}},saved:false};
const i={w:140,h:60,samples:[r]};
const b=batchGeometry(i,r,5,{x:118,y:35.5});
return {n:b.length,T:b.map(a=>a.rois.T),C:b.map(a=>a.rois.C),short:batchGeometry(i,r,5,{x:23,y:32.5}),outside:batchGeometry(i,r,5,{x:140,y:32.5}),valid:!!sanitizeTemplate({format:'LFQuant ROI template',width:i.w,height:i.h,strips:b},i),invalid:!!sanitizeTemplate({format:'LFQuant ROI template',width:20,height:i.h,strips:b},i),moved:moveRegion(i,r,'T',{x:12,y:31,w:16,h:5}),BT:r.rois.BT,centered:centeredRect(r.rois.T,{x:40,y:40})};
})()`,c);
assert.equal(geometry.n,5);assert.equal(geometry.T[4].x,110);assert.equal(geometry.T[4].y,33);assert.ok(geometry.T.every(t=>t.w===16&&t.h===5));assert.ok(geometry.C.every(t=>t.w===16&&t.h===5));assert.equal(geometry.short,null);assert.equal(geometry.outside,null);assert.ok(geometry.valid&&!geometry.invalid&&geometry.moved);assert.equal(geometry.BT.x,12);assert.equal(geometry.BT.y,40);assert.equal(geometry.centered.w,16);
console.log('Batch placement, non-overlap, fixed sizes, template dimensions, linked manual background movement verified');
const blank=vm.runInContext(`(()=>{
 const a={i:{name:'A',demo:false},s:{saved:true,blank:true,name:'DNA',unit:'nM',note:'B1',conc:'0',rois:{}},m:{T:{signal:5},C:{signal:10},sum:15,ratio:.5,complete:true,flags:[]}};
 const b={...a,s:{...a.s,note:'B2'},m:{...a.m,T:{signal:7},C:{signal:14},sum:21}};
 const t={...a,s:{...a.s,blank:false},m:{...a.m,T:{signal:26},C:{signal:32},sum:58,ratio:26/32}};
 const base=baselineMap([a,b,t]);const corr=correctedRow(t,base,true),raw=correctedRow(t,base,false),diff=correctedRow({...t,i:{demo:true}},base,true);
 return {T:corr.m.T.signal,C:corr.m.C.signal,sum:corr.m.sum,ratio:corr.m.ratio,n:corr.m.blankBaseline.n,raw:raw.m.T.signal,retained:corr.raw.T.signal,noBlank:diff.m.sum,noBlankRatio:diff.m.ratio};
})()`,c);
assert.equal(blank.T,20);assert.equal(blank.C,20);assert.equal(blank.sum,40);assert.equal(blank.ratio,26/32);assert.equal(blank.n,2);assert.equal(blank.raw,26);assert.equal(blank.retained,26);assert.equal(blank.noBlank,null);assert.equal(blank.noBlankRatio,26/32);
console.log('Blank correction, preserved raw and T/C values, synthetic separation and missing baseline verified');
const svg=vm.runInContext(`(()=>{lang='en';const t=vectorTarget(1000,340);let d={levels:[{x:0,y:[11,12]},{x:1,y:[20,22]}],points:[{x:0,y:11},{x:0,y:12},{x:1,y:20},{x:1,y:22}]};drawPrismBars(d,'T','nM',t);return t.svg('Test','Mean and SD')})()`,c);
assert.ok(svg.includes('<svg')&&svg.includes('<rect')&&svg.includes('<path')&&svg.includes('<text')&&!svg.includes('<image'));
fs.writeFileSync('/tmp/lfquant-test-plot.svg',svg);
console.log('Vector graph contains editable paths, rectangles and text (no bitmap)');

const atomic=vm.runInContext(`(()=>{const a={...sample0,id:101,saved:false},b={...sample0,id:102,saved:false};const i={...image0,samples:[a,b]};return {one:canSaveAll(i,[a]),two:canSaveAll(i,[a,b]),savedBefore:a.saved||b.saved}})()`,c);
assert.equal(atomic.one,true);assert.equal(atomic.two,false);assert.equal(atomic.savedBefore,false);console.log('Atomic save validation prevents overlapping draft strips');
