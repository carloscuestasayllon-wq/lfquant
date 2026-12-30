'use strict';
const $=id=>document.getElementById(id);let zoom=1,zoomImageId=null,panMode=false,panDrag=null;
let includeDrafts=false,showBackgrounds=true,showSaved=true;const roiHistory=new Map();
let lang='en',images=[],activeImage=null,activeSample=null,mode='T',drag=null,serial=0; const L=(es,en)=>lang==='es'?es:(typeof LFQ_TRANSLATIONS!=='undefined'&&LFQ_TRANSLATIONS[en]?.[lang])||en;const LT=(es,en,...args)=>L(es,en).replace(/\{(\d+)\}/g,(_,n)=>String(args[+n]??''));const colors={strip:'#6889b7',T:'#d79b10',C:'#245aa0',BT:'#607fac',BC:'#607fac'};const settings=()=>({channel:$('channel').value,stat:$('stat').value,threshold:Math.max(0,Number($('threshold').value)||0)});const img=()=>images.find(i=>i.id===activeImage);const sample=()=>img()?.samples.find(s=>s.id===activeSample);const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const fmt=n=>n==null||!Number.isFinite(n)?'—':n!==0&&Math.abs(n)<0.001?n.toExponential(2):n.toLocaleString(({es:'es-ES',en:'en-US',pt:'pt-PT',it:'it-IT',fr:'fr-FR',zh:'zh-CN'}[lang]||'en-US'),{maximumFractionDigits:Math.abs(n)>=10000?1:3});
function tell(es,en,warn=false){$('message').textContent=L(es,en);$('message').className='message'+(warn?' warn':'')}
function newSample(i){let s={id:++serial,name:L('Muestra ','Sample ')+(i.samples.length+1),conc:'',unit:'',note:'',flow:'up',rois:{},saved:false,blank:false};i.samples.push(s);return s}
function makeImage(canvas,name,demo=false){let ctx=canvas.getContext('2d',{willReadFrequently:true});let i={id:++serial,name,demo,canvas,w:canvas.width,h:canvas.height,data:ctx.getImageData(0,0,canvas.width,canvas.height).data,samples:[],thumb:''};let t=document.createElement('canvas');let k=Math.min(1,80/Math.max(i.w,i.h));t.width=Math.max(1,Math.round(i.w*k));t.height=Math.max(1,Math.round(i.h*k));t.getContext('2d').drawImage(canvas,0,0,t.width,t.height);i.thumb=t.toDataURL('image/png');return i}
async function loadFiles(files){let errors=[]; for(const file of files){try{let url=URL.createObjectURL(file),im=new Image();try{await new Promise((ok,no)=>{im.onload=ok;im.onerror=no;im.src=url});if(im.naturalWidth*im.naturalHeight>25000000)throw Error('Large image');let c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;c.getContext('2d',{willReadFrequently:true}).drawImage(im,0,0);let i=makeImage(c,file.name);images.push(i);let s=newSample(i);activeImage=i.id;activeSample=s.id;}finally{URL.revokeObjectURL(url)}}catch(e){errors.push(file.name)}}mode='T';refresh();if(errors.length)tell(LT('No se pudieron leer: {0}. Prueba PNG/JPG/WebP de hasta 25 MP.','Could not read: {0}. Try PNG/JPG/WebP up to 25 MP.',errors.join(', ')),LT('No se pudieron leer: {0}. Prueba PNG/JPG/WebP de hasta 25 MP.','Could not read: {0}. Try PNG/JPG/WebP up to 25 MP.',errors.join(', ')),true);else tell('Marca las regiones de T y C, o selecciona el área de tira y pulsa Sugerir.','Mark T and C regions, or select strip area and click Suggest.')}
function demo(){let c=document.createElement('canvas');c.width=1000;c.height=565;let x=c.getContext('2d');x.fillStyle='#414c54';x.fillRect(0,0,1000,565);const demoConcentrations=[0,1,3,10,30,100];let seed=43;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};for(let k=0;k<6;k++){let a=48+k*159,w=111,f=demoConcentrations[k]**1.2/(10**1.2+demoConcentrations[k]**1.2);x.fillStyle='#e8e8dd';x.fillRect(a,27,w,480);x.fillStyle='#efeee6';x.fillRect(a+2,29,w-4,478);for(let n=0;n<2500;n++){x.fillStyle=`rgba(103,99,84,${rnd()*.045})`;x.fillRect(a+2+rnd()*(w-4),29+rnd()*478,1,1)}x.fillStyle='#d9e7da';x.fillRect(a+2,414,w-4,91);x.fillStyle='rgba(146,25,55,'+(0.76-f*.60)+')';x.fillRect(a+9,152,w-18,12);if(k>0){x.fillStyle='rgba(153,20,62,'+(f*.83)+')';x.fillRect(a+9,285,w-18,12)}x.fillStyle='#d7e5e8';x.fillRect(a+2,29,w-4,74);x.fillStyle='#fff';x.font='20px sans-serif';x.textAlign='center';x.fillText('S'+(k+1),a+w/2,542)}let i=makeImage(c,'Synthetic demo — not experimental',true);images.push(i);for(let k=0;k<6;k++){let s=newSample(i),a=48+k*159;s.name='Demo series';s.conc=String(demoConcentrations[k]);s.unit='a.u.';s.note='Synthetic strip '+(k+1);s.rois={strip:{x:a+4,y:112,w:103,h:278},T:{x:a+9,y:282,w:93,h:18},C:{x:a+9,y:149,w:93,h:18}};s.saved=true}activeImage=i.id;activeSample=i.samples[0].id;mode='T';refresh();tell('Ejemplo sintético con seis tiras, no son datos experimentales.','Synthetic example with six strips, not experimental data.')}
function rectIn(r,i){return !!r&&r.w>0&&r.h>0&&r.x>=0&&r.y>=0&&r.x+r.w<=i.w&&r.y+r.h<=i.h}function overlap(a,b){return !!a&&!!b&&a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y}
function pixel(i,p,ch){let d=i.data;return 255-(ch==='r'?d[p]:ch==='g'?d[p+1]:ch==='b'?d[p+2]:Math.round(.299*d[p]+.587*d[p+1]+.114*d[p+2]))}
function stats(i,r,ch){if(!rectIn(r,i))return null;let n=0,sum=0,sq=0,clip=0;for(let y=r.y;y<r.y+r.h;y++){let p=(y*i.w+r.x)*4;for(let x=0;x<r.w;x++,p+=4){let a=pixel(i,p,ch);sum+=a;sq+=a*a;n++;if(a===0||a===255)clip++}}let mean=sum/n;return{n,sum,mean,sd:Math.sqrt(Math.max(0,sq/n-mean*mean)),clip:clip/n}}
function backgrounds(i,s,key){let r=s.rois[key],manual=s.rois['B'+key];if(manual){if(rectIn(manual,i)&&!overlap(manual,s.rois.T)&&!overlap(manual,s.rois.C))return[manual];return[];}if(!r)return[];let vertical=s.flow==='up'||s.flow==='down',gap=Math.max(1,Math.round((vertical?r.h:r.w)*.25));let rr=vertical?[{...r,y:r.y-r.h-gap},{...r,y:r.y+r.h+gap}]:[{...r,x:r.x-r.w-gap},{...r,x:r.x+r.w+gap}];return rr.filter(a=>rectIn(a,i)&&!overlap(a,s.rois.T)&&!overlap(a,s.rois.C)&&(!s.rois.strip||(a.x>=s.rois.strip.x&&a.y>=s.rois.strip.y&&a.x+a.w<=s.rois.strip.x+s.rois.strip.w&&a.y+a.h<=s.rois.strip.y+s.rois.strip.h)))}
function line(i,s,key,conf){let r=s.rois[key];if(!r||!rectIn(r,i))return null;let b=backgrounds(i,s,key);if(!b.length)return null;let raw=stats(i,r,conf.channel);let bs=b.map(a=>stats(i,a,conf.channel));let n=bs.reduce((v,a)=>v+a.n,0),bg=bs.reduce((v,a)=>v+a.sum,0)/n;let mean=raw.mean-bg;return{roi:r,bgs:b,bg,raw:raw.mean,mean,integrated:mean*raw.n,n:raw.n,clip:raw.clip,signal:conf.stat==='mean'?mean:mean*raw.n}}
function measure(i,s){let conf=settings();let T=line(i,s,'T',conf),C=line(i,s,'C',conf),f=[];if(overlap(s.rois.T,s.rois.C))f.push('overlap');if(!T||!C)f.push('missing');if(T&&C&&T.n!==C.n&&conf.stat==='integrated')f.push('area');if(T?.clip>.02||C?.clip>.02)f.push('clip');if(T&&T.mean<0||C&&C.mean<0)f.push('negative');if(T&&C&&C.mean<=conf.threshold)f.push('lowC');if(T&&backgrounds(i,s,'T').length===1&&!s.rois.BT||C&&backgrounds(i,s,'C').length===1&&!s.rois.BC)f.push('onebg');if([...(T?.bgs??[]),...(C?.bgs??[])].some(r=>i.samples?.some(a=>a.id!==s.id&&['T','C'].some(k=>overlap(r,a.rois[k])))))f.push('bgother');let bad=f.includes('overlap');return{T,C,sum:!bad&&T&&C?T.signal+C.signal:null,ratio:!bad&&T&&C&&C.mean>conf.threshold?T.signal/C.signal:null,flags:f,complete:!!(T&&C&&!bad)}}
const flagText={bgother:['El fondo se solapa con una banda de otra tira; revisa las regiones.','A background overlaps a band from another strip; review the regions.'],blankreview:['Uno o más blancos tienen avisos QC; revisa el blanco.','One or more blank strips have QC warnings; review the blank.'],blankn:['Solo hay un blanco válido para este grupo.','Only one valid blank is available for this group.'],missingblank:['Falta un blanco guardado válido del mismo grupo/unidad.','A valid saved blank from the same group/unit is missing.'],overlap:['Las ROI T y C se solapan.','T and C ROIs overlap.'],missing:['Falta T, C o un fondo válido.','T, C or valid background missing.'],area:['Áreas T/C distintas; revisa comparabilidad de integrales.','Different ROI areas; check comparability of integrated signals.'],clip:['Píxeles en extremos de escala; revisar saturación.','Pixels at grayscale extremes; review clipping.'],negative:['Señal negativa tras restar fondo (se conserva).','Negative background-corrected signal (retained).'],lowC:['C no supera el umbral; T/C no calculado.','C below threshold; T/C not calculated.'],onebg:['Solo un fondo lateral válido.','Only one valid adjacent background.']};function flags(m){return m.flags.map(f=>L(...flagText[f])).join(' ')}
function removeImage(id){const i=images.find(a=>a.id===id);if(!i)return;if(i.samples.some(s=>s.saved)&&!confirm(L('¿Eliminar esta imagen y sus tiras guardadas?','Remove the selected image and its saved strips?')))return;for(const s of i.samples)roiHistory.delete(s.id);images=images.filter(a=>a.id!==id);batchRecords.delete(id);if(activeImage===id){if(images.length){selectImage(images[0]);return}activeImage=activeSample=null}refresh()}
function selectImage(i){moveMode=false;placeRequest=null;activeImage=i.id;if(!i.samples.length)newSample(i);activeSample=i.samples[0].id;mode=nextMode(i.samples[0]);refresh();tell('Selecciona o añade una tira.','Select or add a strip.')}
function nextMode(s){return !s.rois.T?'T':!s.rois.C?'C':'T'}
function selectSample(s){placeRequest=null;activeSample=s.id;mode=nextMode(s);panMode=false;drag=null;refresh()}
function renderLists(){ $('imgcount').textContent=images.length; $('image-list').innerHTML=images.map(i=>`<div class="image-entry"><button class="image-row ${i.id===activeImage?'active':''}" data-i="${i.id}"><img alt="" src="${i.thumb}"><span class="name" title="${esc(i.name)}">${esc(i.name)}<small style="display:block">${i.samples.length} ${L('tira(s)','strip(s)')}${i.demo?' · demo':''}</small></span></button><button class="remove-image secondary compact" data-remove-image="${i.id}" title="${esc(L('Eliminar imagen','Remove image'))}" aria-label="${esc(L('Eliminar imagen','Remove image'))}">×</button></div>`).join('');document.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>selectImage(images.find(i=>i.id===+b.dataset.i)));document.querySelectorAll('[data-remove-image]').forEach(b=>b.onclick=()=>removeImage(+b.dataset.removeImage));let i=img();$('sample-list').innerHTML=(i?.samples??[]).map((s,k)=>`<button class="sample-row ${s.id===activeSample?'active':''} ${s.saved?'saved':''}" data-s="${s.id}"><span class="num">${k+1}</span><span class="name">${esc(s.name)}${s.conc!==''?' · '+esc(s.conc):''}</span><span class="state">${s.saved?L('✓ Guardada','✓ Saved'):s.rois.T&&s.rois.C?L('Sin guardar','Draft'):L('Borrador','Draft')}</span></button>`).join('');document.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>selectSample(i.samples.find(s=>s.id===+b.dataset.s)));let s=sample();$('sample-form').style.display=s?'flex':'none';$('add-sample').disabled=!i;$('remove-sample').disabled=!s;$('clear').disabled=!images.length;$('reset-roi').disabled=!s||s.saved;$('annotated').disabled=!i?.samples.some(a=>a.saved);$('suggest').disabled=!s?.rois.strip||s.saved;$('flow').disabled=!s||s.saved;if(s){$('sample-name').value=s.name;$('sample-conc').value=s.conc;$('sample-unit').value=s.unit;$('sample-note').value=s.note;$('sample-blank').checked=!!s.blank;$('flow').value=s.flow}document.querySelectorAll('.mode').forEach(b=>{b.classList.toggle('active',b.dataset.mode===mode);b.disabled=!s||s.saved});$('draw-help').textContent=s?.saved?L('Tira guardada y bloqueada. Pulsa Editar tira para cambiar regiones.','Saved strip locked. Click Edit strip to change regions.'):s?LT('Dibuja un rectángulo: {0}.','Draw a rectangle: {0}.',L(...({strip:['área de tira','strip area'],T:['línea T','T line'],C:['línea C','C line'],BT:['fondo de T','T background'],BC:['fondo de C','C background']}[mode]))):L('Carga una imagen para empezar.','Upload an image to start.');updateWorkflow(i,s)}
function stroke(ctx,r,k,scale,label,dashed=false,opacity=1){
  if(!r)return;ctx.save();ctx.globalAlpha=opacity;ctx.lineWidth=1.6*scale;ctx.strokeStyle=colors[k]||'#fff';
  if(dashed)ctx.setLineDash([5*scale,4*scale]);ctx.strokeRect(r.x,r.y,r.w,r.h);ctx.setLineDash([]);
  if(label){
    ctx.font=`bold ${Math.max(9,10*scale)}px sans-serif`;const bw=ctx.measureText(label).width;
    let x=r.x+r.w+3*scale,y=r.y+r.h/2+3*scale;
    if(x+bw>ctx.canvas.width-2*scale){x=Math.max(2*scale,r.x-bw-3*scale)}
    y=Math.min(ctx.canvas.height-3*scale,Math.max(10*scale,y));
    ctx.lineWidth=2.2*scale;ctx.strokeStyle='#fff';ctx.strokeText(label,x,y);ctx.fillStyle=k==='T'?'#765300':'#172538';ctx.fillText(label,x,y);
  }ctx.restore()
}
function drawRegions(ctx,i,selected,final=false){
  const sc=Math.max(1,Math.max(i.w,i.h)/700);
  for(let n=0;n<i.samples.length;n++){
    const a=i.samples[n],active=a.id===selected?.id;
    if(final&&!a.saved)continue;
    if(!final&&!active&&a.saved&&!showSaved)continue;
    const opacity=final||active?1:a.saved ? .56 : .78;
    // Do not show the optional strip outline in the final annotated image.
    if(!final&&active&&a.rois.strip)stroke(ctx,a.rois.strip,'strip',sc,'',true,.6);
    // Background polylines are shown only after both lines are set. Manual editing is explicit.
    const two=!!(a.rois.T&&a.rois.C);
    if(final||active&&two&&showBackgrounds){
      for(const k of ['T','C']){
        const bg=backgrounds(i,a,k);bg.forEach(r=>stroke(ctx,r,'B'+k,sc,final?'B'+k+(n+1):'',true,final?.83:.72))
      }
    }else if(active&&(mode==='BT'||mode==='BC')&&a.rois[mode]){
      stroke(ctx,a.rois[mode],mode,sc,'',true,.8)
    }
    for(const k of ['T','C']){
      const label=final?k+(n+1):(!active||a.saved?k+(n+1):'');
      if(!(!final&&drag?.moveId===a.id&&drag.key===k))stroke(ctx,a.rois[k],k,sc,label,false,opacity)
    }
  }
  if(!final&&drag?.r)stroke(ctx,drag.r,drag.key??mode,sc,'',false,1)
}
function draw(){let i=img(),s=sample(),v=$('view');$('empty').hidden=!!i;v.hidden=!i;$('canvas-wrap').hidden=!i;if(!i){syncZoom();$('image-info').textContent=L('Selecciona una imagen','Select an image');return}if(v.width!==i.w||v.height!==i.h){v.width=i.w;v.height=i.h}syncZoom();$('canvas-stage').classList.toggle('locked',!!s?.saved&&!moveMode);let ctx=v.getContext('2d');ctx.clearRect(0,0,i.w,i.h);ctx.drawImage(i.canvas,0,0);drawRegions(ctx,i,s);$('image-info').textContent=`${i.name} · ${i.w} × ${i.h} px${i.demo?' · '+L('SIMULADA','SYNTHETIC'):''}`}
function renderValues(){let i=img(),s=sample(),m=s?measure(i,s):null;$('current-label').textContent=s?s.name+' · '+(s.conc===''?'—':s.conc+' '+s.unit):'—';$('metric-t').textContent=fmt(m?.T?.signal);$('metric-c').textContent=fmt(m?.C?.signal);$('metric-sum').textContent=fmt(m?.sum);$('metric-ratio').textContent=fmt(m?.ratio);$('qc').className='qc'+(m?.complete?m.flags.length?' warn':' ok':'');$('qc').textContent=!m?L('Sin muestra seleccionada','No sample selected'):m.flags.length?flags(m):L('ROI y fondos calculados. Verifica calidad visual y corrida experimental.','ROIs and background calculated. Confirm visual quality and experimental run.');$('pixel-details').innerHTML=m?['T','C'].map(k=>{let a=m[k];return a?`<strong>${k}</strong>: ${a.n} px · ${L('media invertida','inverted mean')} ${fmt(a.raw)} · ${L('fondo','background')} ${fmt(a.bg)} · ${L('media neta','net mean')} ${fmt(a.mean)}<br>`:`${k}: —<br>`}).join(''):'—'}
function allRows(){return resultRows()}
function renderResults(){let rows=allRows();updateBlankUI(rows);$('results-body').innerHTML=rows.length?rows.map(({i,s,m})=>`<tr data-row="${s.id}" title="${esc(flags(m))}"><td><strong>${esc(s.name)}</strong>${s.blank?' <span class="blank-tag">'+esc(L('Blanco','Blank'))+'</span>':''}<small style="display:block">${esc(i.name)}${s.note?' · '+esc(s.note):''}</small></td><td class="concentration-cell">${s.conc!==''?(esc(s.conc)+' '+esc(s.unit)).trim():'—'}</td><td class="numcell">${fmt(m.T?.signal)}</td><td class="numcell">${fmt(m.C?.signal)}</td><td class="numcell">${fmt(m.sum)}</td><td class="numcell">${fmt(m.ratio)}</td><td><span class="badge-status ${m.complete?(m.flags.length?'warn':'ok'):''}">${s.saved?(m.flags.length?L('Guardada · Revisar','Saved · Review'):L('Guardada','Saved')):L('Borrador','Draft')}</span></td></tr>`).join(''):`<tr><td colspan="7" style="color:#607586;cursor:default">${L('Guarda una tira para mostrar sus resultados.','Save a strip to display its results.')}</td></tr>`;document.querySelectorAll('[data-row]').forEach(tr=>tr.onclick=()=>{let a=rows.find(x=>x.s.id===+tr.dataset.row);activeImage=a.i.id;activeSample=a.s.id;refresh()});['csv','xlsx'].forEach(x=>$(x).disabled=!rows.length);$('audit').disabled=!images.length;renderChart(rows);renderPrism(rows)}
function calcAgg(nums){let n=nums.length;if(!n)return{n:0,mean:null,sd:null,cv:null};let mean=nums.reduce((a,b)=>a+b,0)/n,sd=n>1?Math.sqrt(nums.reduce((a,b)=>a+(b-mean)**2,0)/(n-1)):null;return{n,mean,sd,cv:sd!=null&&mean>0?100*sd/mean:null}}
const metricValue=(m,k)=>k==='T'||k==='C'?m[k]?.signal:m[k];function groups(rows){let g=new Map();for(let {i,s,m} of rows){let key=JSON.stringify([s.name,s.conc,s.unit,!!i.demo]);if(!g.has(key))g.set(key,{name:s.name,conc:s.conc,unit:s.unit,synthetic:!!i.demo,values:{T:[],C:[],sum:[],ratio:[]}});for(let k of ['T','C','sum','ratio']){let v=metricValue(m,k);if(m.complete&&v!=null&&Number.isFinite(v))g.get(key).values[k].push(v)}}return [...g.values()].map(g=>({...g,stats:Object.fromEntries(Object.entries(g.values).map(([k,v])=>[k,calcAgg(v)]))}))}
function renderChart(rows,target=null){let v=target||$('chart'),ctx=v.getContext('2d'),metric=$('chartmetric').value;ctx.clearRect(0,0,v.width,v.height);ctx.fillStyle='#fff';ctx.fillRect(0,0,v.width,v.height);let g=groups(rows).filter(a=>a.stats[metric].mean!=null),W=v.width,H=v.height,m={l:86,r:30,t:26,b:70};ctx.font='14px sans-serif';ctx.fillStyle='#607586';if(!target){$('chart-svg').disabled=!g.length;$('chart-png').disabled=!g.length;}if(!g.length){ctx.textAlign='center';ctx.fillText(L('Marca T y C para ver la gráfica.','Mark T and C to display the chart.'),W/2,H/2);$('chartdesc').textContent='';return}let numeric=g.every(a=>a.conc!==''&&Number.isFinite(+a.conc))&&new Set(g.map(a=>a.unit)).size===1;let xs=g.map((a,j)=>numeric?+a.conc:j);let x0=Math.min(...xs),x1=Math.max(...xs);if(x0===x1){x0-=.5;x1+=.5}let lows=g.map(a=>a.stats[metric].mean-(a.stats[metric].sd??0)),highs=g.map(a=>a.stats[metric].mean+(a.stats[metric].sd??0)),lo=Math.min(0,...lows),hi=Math.max(0,...highs);if(lo===hi)hi=lo+1;let pad=(hi-lo)*.08;hi+=pad;if(lo<0)lo-=pad;let X=x=>m.l+(x-x0)/(x1-x0)*(W-m.l-m.r),Y=y=>H-m.b-(y-lo)/(hi-lo)*(H-m.t-m.b);ctx.textAlign='right';ctx.strokeStyle='#dce7ea';ctx.fillStyle='#607586';for(let j=0;j<=4;j++){let y=lo+(hi-lo)*j/4;ctx.beginPath();ctx.moveTo(m.l,Y(y));ctx.lineTo(W-m.r,Y(y));ctx.stroke();ctx.fillText(fmt(y),m.l-9,Y(y)+4)}ctx.strokeStyle='#7b95a1';ctx.beginPath();ctx.moveTo(m.l,m.t);ctx.lineTo(m.l,H-m.b);ctx.lineTo(W-m.r,H-m.b);ctx.stroke();let points=g.map((a,j)=>({x:X(xs[j]),y:Y(a.stats[metric].mean),a}));if(numeric&&new Set(g.map(a=>JSON.stringify([a.name,a.synthetic]))).size===1){let sorted=points.slice().sort((a,b)=>a.x-b.x);ctx.strokeStyle='#e2bd5e';ctx.lineWidth=2;ctx.beginPath();sorted.forEach((p,j)=>j?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke()}ctx.strokeStyle='#a67508';ctx.fillStyle='#a67508';for(let p of points){let st=p.a.stats[metric];if(st.sd!=null){let ya=Y(st.mean+st.sd),yb=Y(st.mean-st.sd);ctx.beginPath();ctx.moveTo(p.x,ya);ctx.lineTo(p.x,yb);ctx.moveTo(p.x-5,ya);ctx.lineTo(p.x+5,ya);ctx.moveTo(p.x-5,yb);ctx.lineTo(p.x+5,yb);ctx.stroke()}ctx.beginPath();ctx.arc(p.x,p.y,5,0,Math.PI*2);ctx.fill();ctx.fillStyle='#465f6d';ctx.font='12px sans-serif';ctx.textAlign='center';let label=numeric?p.a.conc:p.a.name;ctx.fillText(label.length>15?label.slice(0,13)+'…':label,p.x,H-m.b+18);ctx.fillStyle='#a67508'}ctx.font='14px sans-serif';ctx.textAlign='center';ctx.fillStyle='#465f6d';ctx.fillText(numeric?L('Concentración nominal','Nominal concentration')+(g[0].unit?' ('+g[0].unit+')':''):L('Grupo de muestra','Sample group'),W/2,H-15);ctx.textAlign='left';ctx.fillText(metricName(metric),10,16);$('chartdesc').textContent=L('Gráfica descriptiva; no se ha ajustado una curva de calibración.','Descriptive plot; no calibration model has been fitted.')}
function refresh(){renderLists();draw();renderValues();renderResults()}
$('upload').onchange=e=>{loadFiles([...e.target.files]);e.target.value=''};$('drop').ondragover=e=>{e.preventDefault();$('drop').classList.add('drag')};$('drop').ondragleave=()=>$('drop').classList.remove('drag');$('drop').ondrop=e=>{e.preventDefault();$('drop').classList.remove('drag');loadFiles([...e.dataTransfer.files])};$('clear').onclick=()=>{if(images.some(i=>i.samples.some(s=>s.saved))&&!confirm(L('¿Eliminar todas las imágenes y anotaciones de esta sesión?','Remove all images and annotations from this session?')))return;images=[];roiHistory.clear();batchRecords.clear();moveMode=false;placeRequest=null;activeImage=activeSample=null;refresh();tell('Imágenes eliminadas.','Images removed.')};$('add-sample').onclick=()=>{let i=img();if(i)selectSample(newSample(i))};$('remove-sample').onclick=()=>{let i=img();if(!i)return;const s=sample();if(s?.saved&&!confirm(L('¿Eliminar esta tira guardada?','Remove this saved strip?')))return;roiHistory.delete(activeSample);i.samples=i.samples.filter(s=>s.id!==activeSample);if(!i.samples.length)newSample(i);selectSample(i.samples[0])};$('sample-blank').onchange=e=>{const s=sample();if(s){s.blank=e.target.checked;renderResults()}};for(let [id,key] of [['sample-name','name'],['sample-conc','conc'],['sample-unit','unit'],['sample-note','note']])$(id).oninput=e=>{let s=sample();if(!s)return;s[key]=e.target.value;renderResults();renderValues();if(key==='name'){let btn=document.querySelector('[data-s="'+s.id+'"] .name');if(btn)btn.textContent=s.name;draw()}};$('flow').onchange=e=>{let s=sample();if(s&&!s.saved){rememberROI(s);s.flow=e.target.value;refresh()}};for(let id of ['channel','stat','threshold'])$(id).onchange=refresh;$('chartmetric').onchange=()=>renderChart(allRows());document.querySelectorAll('.mode').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;panMode=false;moveMode=false;placeRequest=null;syncZoom();renderLists();updateBatchUI(img(),sample())});$('reset-roi').onclick=()=>{let s=sample();if(s&&!s.saved){rememberROI(s);s.rois={};mode='T';refresh()}};
function fitScale(i,stage){return Math.min(Math.max(1,stage.clientWidth-2)/i.w,Math.max(1,stage.clientHeight-2)/i.h)}
function syncZoom(){
  const i=img(),stage=$('canvas-stage'),canvas=$('view');
  if(i?.id!==zoomImageId){zoom=1;zoomImageId=i?.id??null;stage.scrollLeft=0;stage.scrollTop=0;panMode=false}
  const enabled=!!i;
  for(const key of ['zoom-in','zoom-out','zoom-fit','zoom-range','pan'])$(key).disabled=!enabled;
  $('zoom-out').disabled=!enabled||zoom<=1;$('zoom-in').disabled=!enabled||zoom>=8;
  $('zoom-value').textContent=Math.round(zoom*100)+'%';$('zoom-range').value=Math.round(zoom*100);
  $('pan').setAttribute?.('aria-pressed',String(panMode));stage.classList?.toggle('pan-mode',panMode);stage.classList?.toggle('move-mode',moveMode&&!panMode&&!placeRequest);stage.classList?.toggle('place-mode',!!placeRequest);
  if(!i)return;
  const scale=fitScale(i,stage)*zoom;
  canvas.style.width=Math.max(1,i.w*scale)+'px';canvas.style.height=Math.max(1,i.h*scale)+'px';
  stage.classList?.toggle('zoomed',scale>1.5);
}
function setZoom(next,event=null){
  const i=img();if(!i)return;const stage=$('canvas-stage'),canvas=$('view'),before=canvas.getBoundingClientRect(),box=stage.getBoundingClientRect();
  const px=event?.clientX??(box.left+stage.clientWidth/2),py=event?.clientY??(box.top+stage.clientHeight/2);
  const x=Math.min(1,Math.max(0,(px-before.left)/before.width)),y=Math.min(1,Math.max(0,(py-before.top)/before.height));
  zoom=Math.max(1,Math.min(8,next));syncZoom();
  if(zoom===1){stage.scrollLeft=0;stage.scrollTop=0;return;}
  const after=canvas.getBoundingClientRect();
  stage.scrollLeft+=after.left+x*after.width-px;stage.scrollTop+=after.top+y*after.height-py;
}
document.querySelectorAll('.mode').forEach(b=>b.addEventListener('click',()=>{panMode=false;syncZoom()}));
$('zoom-in').onclick=()=>setZoom(zoom+0.5);$('zoom-out').onclick=()=>setZoom(zoom-0.5);$('zoom-fit').onclick=()=>setZoom(1);
$('zoom-range').oninput=e=>setZoom(Number(e.target.value)/100);
$('pan').onclick=()=>{panMode=!panMode;syncZoom();if(panMode){placeRequest=null;moveMode=false;updateBatchUI(img(),sample())}if(panMode)tell('Arrastra la imagen para desplazarte. Pulsa Desplazar de nuevo o selecciona una ROI para dibujar.','Drag to pan. Click Pan again or choose an ROI mode to draw.');else tell('Ya puedes seleccionar regiones.','You can select regions again.')};
$('canvas-stage').onwheel=e=>{if(!img()||!e.ctrlKey)return;e.preventDefault();setZoom(zoom+(e.deltaY<0?.25:-.25),e)};
if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>syncZoom()).observe($('canvas-stage'));
function position(e){let v=$('view'),b=v.getBoundingClientRect();return{x:Math.max(0,Math.min(v.width,Math.round((e.clientX-b.left)/b.width*v.width))),y:Math.max(0,Math.min(v.height,Math.round((e.clientY-b.top)/b.height*v.height)))}};function mkrect(a,b){return{x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(a.x-b.x),h:Math.abs(a.y-b.y)}};let v=$('view');
v.onpointerdown=e=>{
 if(!sample())return;e.preventDefault();v.setPointerCapture(e.pointerId);
 if(panMode){const st=$('canvas-stage');panDrag={x:e.clientX,y:e.clientY,left:st.scrollLeft,top:st.scrollTop};return}
 const p=position(e);if(placeRequest){finishBatch(p);return}
 if(moveMode){const hit=pickROI(img(),p);if(!hit)return;activeSample=hit.s.id;drag={start:p,key:hit.k,source:hit.r,moveId:hit.s.id,r:hit.r};draw();return;}
 if(sample().saved)return;
 const s=sample(),other=mode==='T'?'C':mode==='C'?'T':null,locked=lockSize&&other?(s.rois[other]||s.rois[mode]||null):null;
 drag={start:p,r:null,locked};
};
function pointerRegion(d,p,i){
 if(d.moveId){const src=d.source,dx=Math.max(-src.x,Math.min(i.w-src.x-src.w,p.x-d.start.x)),dy=Math.max(-src.y,Math.min(i.h-src.y-src.h,p.y-d.start.y));return shiftRect(src,dx,dy)}
 return d.locked?centeredRect(d.locked,p):mkrect(d.start,p);
}
v.onpointermove=e=>{if(panDrag){const st=$('canvas-stage');st.scrollLeft=panDrag.left-(e.clientX-panDrag.x);st.scrollTop=panDrag.top-(e.clientY-panDrag.y);return}if(!drag)return;drag.r=pointerRegion(drag,position(e),img());draw()};
v.onpointerup=e=>{
 if(panDrag){panDrag=null;return}if(!drag)return;const d=drag,i=img(),r=pointerRegion(d,position(e),i);drag=null;
 let s=sample();if(!s||s.saved||r.w<2||r.h<2){draw();return}
 if(d.moveId){if(!moveRegion(i,s,d.key,r)){refresh();tell('No se puede mover esta región a esa posición.','This region cannot be moved to that position.',true);return}mode=d.key;refresh();tell('ROI desplazada sin cambiar su tamaño.','ROI moved without resizing.');return}
 if(!rectIn(r,i)){draw();tell('La región queda fuera de la imagen.','The region is outside the image.',true);return}
 rememberROI(s);const k=mode;s.rois[k]=r;if(k==='T'&&!s.rois.C)mode='C';else if(k==='C'&&!s.rois.T)mode='T';refresh();tell('Región marcada. Cuando T y C estén listas, guarda la tira.','Region marked. When T and C are ready, save the strip.');
};
v.onpointercancel=()=>{drag=null;panDrag=null;draw()};

$('suggest').onclick=()=>{let i=img(),s=sample(),r=s?.rois.strip;if(!i||!r||s.saved)return;let vertical=['up','down'].includes(s.flow),len=vertical?r.h:r.w,across=vertical?r.w:r.h,ch=settings().channel;if(len<24||across<4){tell('Área demasiado pequeña.','Area is too small.',true);return}let inset=Math.round(across*.07),width=Math.max(2,across-2*inset),p=[];for(let j=0;j<len;j++){let q=vertical?{x:r.x+inset,y:r.y+j,w:width,h:1}:{x:r.x+j,y:r.y+inset,w:1,h:width};p.push(stats(i,q,ch).mean)}let radius=Math.max(3,Math.round(len*.075)),baseline=p.map((_,j)=>{let a=p.slice(Math.max(0,j-radius),Math.min(len,j+radius+1)).slice().sort((x,y)=>x-y);return a[Math.floor(a.length*.30)]});let score=p.map((x,j)=>x-baseline[j]),peaks=[];for(let j=Math.ceil(len*.05);j<len*.95;j++)if(score[j]>=2&&score[j]>=(score[j-1]??-Infinity)&&score[j]>=(score[j+1]??-Infinity))peaks.push(j);peaks.sort((a,b)=>score[b]-score[a]);let a=peaks[0],b=peaks.find(k=>Math.abs(k-a)>len*.13);if(a==null||b==null){tell('No se detectan dos bandas definidas. Marca T y C en sus posiciones esperadas.','Two distinct bands not detected. Mark expected T and C positions manually.',true);return}let ascending=s.flow==='down'||s.flow==='right';let order=[a,b].sort((a,b)=>ascending?a-b:b-a);function region(j){let half=Math.max(2,Math.round(len*.027)),start=Math.max(0,j-half),size=Math.min(len-start,2*half+1);return vertical?{x:r.x+inset,y:r.y+start,w:width,h:size}:{x:r.x+start,y:r.y+inset,w:size,h:width}}rememberROI(s);s.rois.T=region(order[0]);s.rois.C=region(order[1]);delete s.rois.BT;delete s.rois.BC;refresh();tell('Sugerencias guardadas. Verifica las posiciones y corrige si es necesario.','Suggestions saved. Verify positions and correct if needed.')};
function download(data,name,type){let blob=data instanceof Blob?data:new Blob([data],{type});let url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
const rawHeaders=['image','synthetic','sample','concentration','unit','replicate_note','T','C','T_plus_C','T_div_C','T_px','C_px','T_raw_mean_inverted','C_raw_mean_inverted','T_background','C_background','T_net_mean','C_net_mean','T_ROI','C_ROI','T_background_ROIs','C_background_ROIs','QC_flags','ROI_status','is_blank','blank_n','blank_T_mean','blank_C_mean','blank_T_plus_C_mean','T_minus_blank','C_minus_blank','T_plus_C_minus_blank','blank_QC_review_n'];
function rawData(){return[rawHeaders,...allRows().map(({i,s,m,raw})=>{let b=m.blankBaseline,d=m.delta;return[i.name,i.demo?'yes':'no',s.name,s.conc===''?'':Number(s.conc),s.unit,s.note,raw.T?.signal,raw.C?.signal,raw.sum,raw.ratio,raw.T?.n,raw.C?.n,raw.T?.raw,raw.C?.raw,raw.T?.bg,raw.C?.bg,raw.T?.mean,raw.C?.mean,JSON.stringify(s.rois.T??null),JSON.stringify(s.rois.C??null),JSON.stringify(raw.T?.bgs??[]),JSON.stringify(raw.C?.bgs??[]),m.flags.join(';'),s.saved?'saved':'draft',s.blank?'yes':'no',b?.n,b?.T,b?.C,b?.sum,d.T,d.C,d.sum,b?.review]})]}
function summaryData(){let hdr=['sample','concentration','unit','synthetic'];for(let k of [blankCorrection?'T_minus_blank':'T',blankCorrection?'C_minus_blank':'C',blankCorrection?'T_plus_C_minus_blank':'T_plus_C','T_div_C'])hdr.push(k+'_n',k+'_mean',k+'_SD',k+'_CV_percent');return[hdr,...groups(allRows()).map(g=>[g.name,g.conc===''?'':Number(g.conc),g.unit,g.synthetic?'yes':'no',...['T','C','sum','ratio'].flatMap(k=>{let st=g.stats[k];return[st.n,st.mean,st.sd,st.cv]})])]}
function methodData(){let c=settings();return[['Parameter','Value'],['LFQuant','0.1.6 research tool; not validated'],['Channel',c.channel],['Metric',c.stat],['C minimum corrected mean',c.threshold],['Formula','inverted 8-bit intensity; local background mean subtraction; integrated = N × corrected mean'],['Blank correction',blankCorrection?'Enabled for results, summaries and Prism exports':'Disabled for results, summaries and Prism exports'],['Blank method','Subtract mean of explicit saved valid blanks in same name/unit/synthetic class from T,C,T+C; T/C remains unchanged; missing baseline yields missing values. Raw and delta values both retained.'],['QC','Flags require user review; blank identity marked by user; flow control not inferred'],['ROI filter',includeDrafts?'Saved and draft strips':'Saved strips only'],['Date',new Date().toISOString()]]}
function csvSafe(t){if(t==null)return'';let s=String(t);if(typeof t==='string'&&/^[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}$('csv').onclick=()=>download('\ufeff'+rawData().map(r=>r.map(csvSafe).join(',')).join('\r\n'),'LFQuant_results.csv','text/csv;charset=utf-8');$('audit').onclick=()=>download(JSON.stringify({version:'0.1.6',settings:settings(),includeDrafts,blankCorrection,blankBaselines:[...baselineMap(rawRows()).entries()],images:images.map(i=>({name:i.name,synthetic:i.demo,width:i.w,height:i.h,samples:i.samples.map(s=>({...s,measurement:measure(i,s)}))})),limitations:'Not validated. Check background, region positions, flow and calibration.'},null,2),'LFQuant_audit.json','application/json');$('annotated').onclick=()=>{const i=img();if(!i||!i.samples.some(s=>s.saved))return;const c=document.createElement('canvas');c.width=i.w;c.height=i.h;const ctx=c.getContext('2d');ctx.drawImage(i.canvas,0,0);drawRegions(ctx,i,null,true);c.toBlob(blob=>blob&&download(blob,'LFQuant_annotated_'+i.name.replace(/\.[^.]+$/,'')+'.png','image/png'));tell('Imagen final exportada: solo tiras guardadas, con T, C y fondos.','Final annotated image exported: saved strips only, with T, C and backgrounds.')};
// Minimal standards-compatible, uncompressed XLSX. All values are literal cells.
const enc=new TextEncoder();const xml=s=>String(s??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]));function letters(n){let out='';for(n++;n;n=Math.floor((n-1)/26))out=String.fromCharCode(65+(n-1)%26)+out;return out}function sheet(rows){return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+rows.map((r,j)=>'<row r="'+(j+1)+'">'+r.map((v,k)=>v==null?'':typeof v==='number'&&Number.isFinite(v)?`<c r="${letters(k)}${j+1}"><v>${v}</v></c>`:`<c r="${letters(k)}${j+1}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`).join('')+'</row>').join('')+'</sheetData></worksheet>'}
function crc32(buf){let c=0xffffffff;for(let b of buf){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return(c^0xffffffff)>>>0}function zip(files){let parts=[],central=[],offset=0,size=0;for(let [name,content] of Object.entries(files)){let n=enc.encode(name),b=enc.encode(content),crc=crc32(b),h=new Uint8Array(30+n.length),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint32(14,crc,true);v.setUint32(18,b.length,true);v.setUint32(22,b.length,true);v.setUint16(26,n.length,true);h.set(n,30);parts.push(h,b);let ch=new Uint8Array(46+n.length),cv=new DataView(ch.buffer);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint32(16,crc,true);cv.setUint32(20,b.length,true);cv.setUint32(24,b.length,true);cv.setUint16(28,n.length,true);cv.setUint32(42,offset,true);ch.set(n,46);central.push(ch);offset+=h.length+b.length;size+=ch.length}let end=new Uint8Array(22),ev=new DataView(end.buffer);ev.setUint32(0,0x06054b50,true);ev.setUint16(8,central.length,true);ev.setUint16(10,central.length,true);ev.setUint32(12,size,true);ev.setUint32(16,offset,true);return new Blob([...parts,...central,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})}
function buildWorkbook(){let tables=[rawData(),summaryData(),methodData()],names=['Measurements','Summary','Method'];let files={'[Content_Types].xml':'<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+names.map((n,j)=>`<Override PartName="/xl/worksheets/sheet${j+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')+'</Types>','_rels/.rels':'<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>','xl/workbook.xml':'<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+names.map((n,j)=>`<sheet name="${n}" sheetId="${j+1}" r:id="rId${j+1}"/>`).join('')+'</sheets></workbook>','xl/_rels/workbook.xml.rels':'<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+names.map((n,j)=>`<Relationship Id="rId${j+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${j+1}.xml"/>`).join('')+'</Relationships>'};tables.forEach((r,j)=>files[`xl/worksheets/sheet${j+1}.xml`]=sheet(r));return zip(files)}$('xlsx').onclick=()=>download(buildWorkbook(),'LFQuant_results.xlsx');
const promptText='Perform quantitative lateral-flow image analysis using original pixel data and executable code, not visual estimates. Identify each strip and mark T and C ROIs at known positions, including absent lines. Use rounded 8-bit grayscale (0.299R + 0.587G + 0.114B), or a prevalidated fixed channel. Invert values (255 − pixel value). Measure local background adjacent to each line or from a manually verified background ROI. Record the corrected mean and integrated signal N × (ROI mean − background mean), preserving negative values. Calculate T, C, T+C and T/C per strip; do not calculate T/C when C corrected mean is at or below a predefined threshold. Flag clipping, missing regions, overlap and differing ROI areas. Save the original image, annotated ROIs, settings, numerical results, and group means, sample SD and CV. Do not infer concentration without a separate validated calibration. Confirm line and background positions visually; no clinical interpretation.';$('prompt').onclick=async()=>{try{await navigator.clipboard.writeText(promptText);tell('Prompt copiado.','Prompt copied.')}catch{download(promptText,'LFQuant_prompt.txt','text/plain')}};
// Prism import files and exploratory 4PL fit. No Prism code or API is used.
let prismSets=[];
function prismGroups(rows){
  const sets=new Map();
  for(const row of rows){
    const {i,s,m}=row;
    const key=seriesKey(i,s);
    if(!sets.has(key))sets.set(key,{key,name:s.name.trim()||'Unnamed',unit:s.unit.trim(),synthetic:!!i.demo,rows:[]});
    sets.get(key).rows.push(row);
  }
  return [...sets.values()];
}
function prismData(set,metric){
  const levels=new Map();let excluded=0,flagged=0;
  if(!set)return {levels:[],excluded,flagged,n:0,points:[]};
  for(const {s,m} of set.rows){
    const x=Number(s.conc),v=metricValue(m,metric);
    if(String(s.conc).trim()===''||!Number.isFinite(x)||x<0||!m.complete||!Number.isFinite(v)){excluded++;continue}
    if(m.flags.length)flagged++;
    if(!levels.has(x))levels.set(x,[]);
    levels.get(x).push(v);
  }
  const sorted=[...levels].sort((a,b)=>a[0]-b[0]).map(([x,y])=>({x,y}));
  const points=sorted.flatMap(r=>r.y.map(y=>({x:r.x,y})));
  return {levels:sorted,excluded,flagged,n:points.length,points};
}
const metricName=k=>blankCorrection?(k==='sum'?'Δ(T+C)':k==='ratio'?'T/C':'Δ'+k):(k==='sum'?'T+C':k==='ratio'?'T/C':k);
function prismCurrent(){return prismSets.find(s=>s.key===$('prism-series').value)}
function updatePrism(){
  const set=prismCurrent(),d=prismData(set,$('prism-metric').value);
  for(const id of ['prism-column','prism-xy','prism-bars'])$(id).disabled=!d.n;
  $('prism-fit').disabled=d.levels.length<5||d.levels.filter(g=>g.x>0).length<4||d.n<5;
  $('prism-fit-box').hidden=true;prismPreview=null;$('prism-svg').disabled=$('prism-png').disabled=true;
  $('prism-info').textContent=!set?L('Carga una imagen y asigna concentraciones. Usa el mismo nombre para una serie.','Upload an image and assign concentrations. Use the same name for all samples in a series.'):
    LT('{0} réplicas válidas para exportar · {1} concentraciones · {2} excluidas · {3} con avisos QC (revisar antes del ajuste). 4PL requiere ≥5 niveles, ≥4 positivos.','{0} exportable observations · {1} concentrations · {2} excluded · {3} with QC warnings (review before fitting). 4PL requires ≥5 levels, ≥4 positive.',d.n,d.levels.length,d.excluded,d.flagged)+(set.synthetic?L(' SOLO DEMOSTRACIÓN SINTÉTICA.',' SYNTHETIC DEMO ONLY.'):'');
}
function renderPrism(rows){
  let old=$('prism-series').value;prismSets=prismGroups(rows);
  $('prism-series').innerHTML=prismSets.length?prismSets.map(s=>'<option value="'+esc(s.key)+'">'+esc(s.name)+(s.unit?' · '+esc(s.unit):'')+(s.synthetic?' · '+L('Simulada','Synthetic'):'')+'</option>').join(''):'<option value="">'+L('Sin series','No series')+'</option>';
  if(prismSets.some(s=>s.key===old))$('prism-series').value=old;
  else if(prismSets.length)$('prism-series').value=prismSets[0].key;
  $('prism-series').disabled=!prismSets.length;
  updatePrism();
}
function prismTables(d,unit=''){
  const group=d.levels,n=Math.max(0,...group.map(r=>r.y.length));
  const xy=[['Concentration'+(unit?' ('+unit+')':''),...Array.from({length:n},(_,i)=>'Replicate '+(i+1))],...group.map(r=>[r.x,...Array.from({length:n},(_,i)=>r.y[i]??'')])];
  const column=[group.map(r=>r.x+(unit?' '+unit:'')),...Array.from({length:n},(_,i)=>group.map(r=>r.y[i]??''))];
  return {xy,column};
}
function serializeTSV(rows){return rows.map(r=>r.map(v=>typeof v==='number'?String(v):String(v??'').replace(/[\t\r\n]/g,' ').replace(/^[=+\-@]/,"'$&")).join('\t')).join('\r\n')+'\r\n'}
function prismExport(type){
  let set=prismCurrent(),metric=$('prism-metric').value,d=prismData(set,metric);if(!d.n)return;
  let tag=set.name.replace(/[^\p{L}\p{N}_-]/gu,'_').slice(0,60)||'series';
  download(serializeTSV(prismTables(d,set.unit)[type]),'LFQuant_'+tag+'_'+(blankCorrection&&metric!=='ratio'?'delta_':'')+metric+'_'+type+(set.synthetic?'_SYNTHETIC':'')+'.txt','text/plain;charset=utf-8');
}
$('prism-series').onchange=updatePrism;$('prism-metric').onchange=updatePrism;$('prism-column').onclick=()=>prismExport('column');$('prism-xy').onclick=()=>prismExport('xy');
// Unweighted least squares across individual observations: y = a + (b-a)*logistic(h*(ln(x)-ln(EC50))).
// At fixed EC50 and Hill, both asymptotes are estimated by linear least squares.
function logistic(z){if(z>=0)return 1/(1+Math.exp(-z));let t=Math.exp(z);return t/(1+t)}
function fourPL(points){
  const good=points.filter(p=>Number.isFinite(p.x)&&p.x>=0&&Number.isFinite(p.y)),xs=[...new Set(good.map(p=>p.x))].sort((a,b)=>a-b),positive=xs.filter(x=>x>0);
  if(xs.length<5||positive.length<4||good.length<5)return null;
  let yMin=Math.min(...good.map(p=>p.y)),yMax=Math.max(...good.map(p=>p.y)),range=yMax-yMin;
  if(!(range>0))return null;
  let logs=positive.map(Math.log),lmin=logs[0],lmax=logs[logs.length-1],span=Math.max(1,lmax-lmin),lo=lmin-span*2,hi=lmax+span*2,hlo=Math.log(.05),hhi=Math.log(30);
  const a=good.map(p=>({x:p.x===0?-Infinity:Math.log(p.x),y:(p.y-yMin)/range})),n=a.length,mean=a.reduce((s,p)=>s+p.y,0)/n,sst=a.reduce((s,p)=>s+(p.y-mean)**2,0);
  const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
  function candidate(logEC,logHill){
    logEC=clamp(logEC,lo,hi);logHill=clamp(logHill,hlo,hhi);
    const hill=Math.exp(logHill);let st=0,stt=0,sty=0;const t=a.map(p=>logistic(hill*(p.x-logEC)));
    for(let i=0;i<n;i++){st+=t[i];stt+=t[i]**2;sty+=t[i]*a[i].y}
    let den=stt-st*st/n;if(den<1e-12)return null;
    let slope=(sty-st*mean)/den,base=mean-slope*st/n,sse=0;
    for(let i=0;i<n;i++)sse+=(a[i].y-base-slope*t[i])**2;
    return {logEC,logHill,hill,base,slope,sse};
  }
  let best=null;function take(c){if(c&&(!best||c.sse<best.sse)){best=c;return true}return false}
  for(let i=0;i<=36;i++)for(let j=0;j<=30;j++)take(candidate(lo+(hi-lo)*i/36,hlo+(hhi-hlo)*j/30));
  if(!best)return null;
  let dx=(hi-lo)/36,dh=(hhi-hlo)/30;
  for(let k=0;k<200&&Math.max(dx,dh)>1e-7;k++){
    let center={...best},better=false;
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)if(i||j)better=take(candidate(center.logEC+i*dx,center.logHill+j*dh))||better;
    if(!better){dx*=.5;dh*=.5}
  }
  let zero=yMin+range*best.base,high=yMin+range*(best.base+best.slope),ec50=Math.exp(best.logEC);
  const predict=x=>zero+(high-zero)*(x===0?0:logistic(best.hill*(Math.log(x)-best.logEC)));
  return {zero,high,ec50,hill:high>=zero?best.hill:-best.hill,r2:1-best.sse/sst,rmse:Math.sqrt(best.sse/(n-4))*range,sse:best.sse*range**2,n,xMin:positive[0],xMax:positive[positive.length-1],predict,warning:ec50<positive[0]||ec50>positive[positive.length-1]||Math.abs(best.logHill-hlo)<.01||Math.abs(best.logHill-hhi)<.01||Math.abs(best.logEC-lo)<.01||Math.abs(best.logEC-hi)<.01};
}
function drawPrismBars(d,metric,unit,target=null){
  const c=target||$('prism-plot'),ctx=c.getContext('2d'),W=c.width,H=c.height,m={l:86,r:28,t:32,b:58};
  ctx.clearRect(0,0,W,H);ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);
  let group=d.levels.map(g=>({...g,stat:calcAgg(g.y)})),ys=d.points.map(p=>p.y);
  let yl=Math.min(0,...ys,...group.map(g=>g.stat.mean-(g.stat.sd??0))),yh=Math.max(0,...ys,...group.map(g=>g.stat.mean+(g.stat.sd??0))),pad=(yh-yl||1)*.12;yl-=pad;yh+=pad;
  const step=(W-m.l-m.r)/group.length,X=i=>m.l+step*(i+.5),Y=y=>H-m.b-(y-yl)/(yh-yl)*(H-m.t-m.b);
  ctx.strokeStyle='#d9e7fa';ctx.fillStyle='#35537c';ctx.font='13px sans-serif';ctx.textAlign='right';
  for(let i=0;i<=4;i++){let y=yl+(yh-yl)*i/4;ctx.beginPath();ctx.moveTo(m.l,Y(y));ctx.lineTo(W-m.r,Y(y));ctx.stroke();ctx.fillText(fmt(y),m.l-9,Y(y)+4)}
  ctx.strokeStyle='#172538';ctx.beginPath();ctx.moveTo(m.l,m.t);ctx.lineTo(m.l,H-m.b);ctx.lineTo(W-m.r,H-m.b);ctx.stroke();ctx.beginPath();ctx.moveTo(m.l,Y(0));ctx.lineTo(W-m.r,Y(0));ctx.stroke();
  const barW=Math.min(56,step*.55);
  group.forEach((g,i)=>{const x=X(i),mean=g.stat.mean,sd=g.stat.sd,top=Math.min(Y(mean),Y(0));
    ctx.fillStyle='#e8bc45';ctx.strokeStyle='#245aa0';ctx.fillRect(x-barW/2,top,barW,Math.abs(Y(mean)-Y(0)));ctx.strokeRect(x-barW/2,top,barW,Math.abs(Y(mean)-Y(0)));
    if(sd!=null){const a=Y(mean+sd),b=Y(mean-sd);ctx.beginPath();ctx.moveTo(x,a);ctx.lineTo(x,b);ctx.moveTo(x-6,a);ctx.lineTo(x+6,a);ctx.moveTo(x-6,b);ctx.lineTo(x+6,b);ctx.stroke()}
    g.y.forEach((v,j)=>{const xj=x+(g.y.length===1?0:((j%7)-3)*Math.min(3,barW/8));ctx.fillStyle='#245aa0';ctx.beginPath();ctx.arc(xj,Y(v),3,0,Math.PI*2);ctx.fill()});
    ctx.fillStyle='#172538';ctx.font='12px sans-serif';ctx.textAlign='center';ctx.fillText(fmt(g.x),x,H-m.b+18);
  });
  ctx.font='14px sans-serif';ctx.textAlign='center';ctx.fillText(L('Concentración nominal','Nominal concentration')+(unit?' · '+unit:''),W/2,H-12);ctx.textAlign='left';ctx.fillText(metricName(metric),10,18);
}
$('prism-bars').onclick=()=>{const set=prismCurrent(),k=$('prism-metric').value,d=prismData(set,k);if(!d.n)return;prismPreview='bars';$('prism-svg').disabled=$('prism-png').disabled=false;$('prism-fit-box').hidden=false;$('prism-plot').hidden=false;$('prism-plot').setAttribute('aria-label',L('Vista previa de columnas','Column plot preview'));$('prism-fit-text').textContent=L('Medias ± DE muestral, con observaciones individuales. Sin DE cuando n=1. ','Means ± sample SD with individual observations. No SD for n=1. ')+(set.synthetic?L('Solo demostración sintética.','Synthetic demo only.'):'');drawPrismBars(d,k,set.unit)};
function drawPrismFit(d,fit,metric,unit,target=null){
  const c=target||$('prism-plot'),ctx=c.getContext('2d'),W=c.width,H=c.height,m={l:86,r:28,t:32,b:58};
  ctx.clearRect(0,0,W,H);ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);
  let min=Math.log10(fit.xMin),max=Math.log10(fit.xMax),hasZero=d.levels.some(g=>g.x===0),start=hasZero?min-1:min;
  const X=x=>m.l+((x===0?start:Math.log10(x))-start)/(max-start)*(W-m.l-m.r);
  const ys=d.points.map(p=>p.y).concat([fit.predict(fit.xMin),fit.predict(fit.xMax)]);let yl=Math.min(...ys),yh=Math.max(...ys),pad=(yh-yl||1)*.12;yl-=pad;yh+=pad;
  const Y=y=>H-m.b-(y-yl)/(yh-yl)*(H-m.t-m.b);
  ctx.strokeStyle='#d9e7fa';ctx.fillStyle='#35537c';ctx.font='13px sans-serif';ctx.textAlign='right';
  for(let i=0;i<=4;i++){let y=yl+(yh-yl)*i/4;ctx.beginPath();ctx.moveTo(m.l,Y(y));ctx.lineTo(W-m.r,Y(y));ctx.stroke();ctx.fillText(fmt(y),m.l-9,Y(y)+4)}
  ctx.strokeStyle='#172538';ctx.beginPath();ctx.moveTo(m.l,m.t);ctx.lineTo(m.l,H-m.b);ctx.lineTo(W-m.r,H-m.b);ctx.stroke();
  ctx.strokeStyle='#245aa0';ctx.lineWidth=2.8;ctx.beginPath();for(let j=0;j<=160;j++){let x=10**(min+(max-min)*j/160);j?ctx.lineTo(X(x),Y(fit.predict(x))):ctx.moveTo(X(x),Y(fit.predict(x)))}ctx.stroke();ctx.lineWidth=1;
  for(const p of d.points){ctx.fillStyle='#e8bc45';ctx.strokeStyle='#172538';ctx.beginPath();ctx.arc(X(p.x),Y(p.y),4,0,Math.PI*2);ctx.fill();ctx.stroke()}
  ctx.fillStyle='#172538';ctx.textAlign='center';ctx.font='12px sans-serif';for(const g of d.levels)ctx.fillText(fmt(g.x),X(g.x),H-m.b+18);
  ctx.font='14px sans-serif';ctx.fillText(L('Concentración (escala log; 0 separado)','Concentration (log scale; zero shown separately)')+(unit?' · '+unit:''),W/2,H-12);ctx.textAlign='left';ctx.fillText(metricName(metric),10,18);
}
$('prism-fit').onclick=()=>{
  const set=prismCurrent(),metric=$('prism-metric').value,d=prismData(set,metric),fit=fourPL(d.points);
  $('prism-fit-box').hidden=false;
  if(!fit){prismPreview=null;$('prism-svg').disabled=$('prism-png').disabled=true;$('prism-fit-text').textContent=L('No se pudo ajustar una curva 4PL informativa.','An informative 4PL fit could not be calculated.');$('prism-plot').hidden=true;return}
  prismPreview='fit';$('prism-svg').disabled=$('prism-png').disabled=false;$('prism-plot').hidden=false;$('prism-plot').setAttribute('aria-label',L('Vista previa del ajuste 4PL','4PL fit preview'));
  $('prism-fit-text').textContent=L('4PL exploratorio · ','Exploratory 4PL · ')+metricName(metric)+' · '+L('Respuesta a x=0','Response at x=0')+' = '+fmt(fit.zero)+' · '+L('Asíntota a alta concentración','High-concentration asymptote')+' = '+fmt(fit.high)+' · EC50 = '+fmt(fit.ec50)+(set.unit?' '+set.unit:'')+' · Hill = '+fmt(fit.hill)+' · R² = '+fit.r2.toFixed(5)+' · RMSE = '+fmt(fit.rmse)+' · n = '+fit.n+'. '+(fit.warning?L('Revisar: EC50 fuera del rango positivo o parámetros próximos al límite. ','Review: EC50 outside positive range or parameters near search limits. '):'')+L('Ajuste no ponderado, ilustrativo. No validado frente a Prism. No demuestra validez del modelo; revisa residuos, saturación y efecto hook.','Unweighted illustrative fit. Not validated against Prism. Does not establish model validity; review residuals, saturation, and hook effects.');
  drawPrismFit(d,fit,metric,set.unit);
};

// Explicit per-strip ROI confirmation, undo and session persistence.
function rememberROI(s){
  const h=roiHistory.get(s.id)||[];
  h.push({rois:JSON.parse(JSON.stringify(s.rois)),flow:s.flow,mode});
  if(h.length>50)h.shift();roiHistory.set(s.id,h);
}
function restoreROI(s){
  const h=roiHistory.get(s.id);if(!s||s.saved||!h?.length)return false;
  const previous=h.pop();s.rois=previous.rois;s.flow=previous.flow;mode=previous.mode;return true;
}
function savedCount(i){return (i?.samples??[]).filter(s=>s.saved).length}
function saveCheck(i,s){
  if(!i||!s||!s.rois.T||!s.rois.C)return 'lines';
  if(!measure(i,s).complete)return 'geometry';
  if(i.samples.some(a=>a.id!==s.id&&a.saved&&['T','C'].some(k=>['T','C'].some(j=>overlap(s.rois[k],a.rois[j])))))return 'duplicate';
  return '';
}
function setStripSaved(i,s){if(saveCheck(i,s))return false;s.saved=true;return true}
function updateWorkflow(i,s){
  const n=savedCount(i),all=images.reduce((x,a)=>x+savedCount(a),0),selected=s?i.samples.indexOf(s)+1:0;
  $('save-strip').disabled=!s;$('save-next').disabled=!s;$('undo-roi').disabled=!s||s.saved||!(roiHistory.get(s?.id)?.length);
  $('save-strip').textContent=s?.saved?L('Editar tira','Edit strip'):L('Guardar tira','Save strip');
  $('save-next').textContent=s?.saved?L('Siguiente tira','Next strip'):L('Guardar y siguiente','Save & next');
  $('show-backgrounds').disabled=!s;$('show-backgrounds').checked=showBackgrounds;$('show-saved').disabled=!i;$('show-saved').checked=showSaved;
  $('save-session').disabled=!images.length;$('analyze-saved').disabled=!all;
  $('saved-count').textContent=i?LT('{0} guardadas en esta imagen · {1} en total','{0} saved in this image · {1} total',n,all):L('Ninguna tira guardada','No strips saved');
  const msg=s?.saved?LT('Tira {0} ✓ Guardada y bloqueada','Strip {0} ✓ Saved and locked',selected):s?LT('Tira {0} · Marca T y C','Strip {0} · Mark T and C',selected):L('Carga una imagen para empezar','Upload an image to begin');
  updateBatchUI(i,s);const ch=(k,ready)=>'<span class="step-chip '+(ready?'done':'')+'">'+(ready?'✓ ':'○ ')+k+'</span>';
  $('strip-progress').innerHTML='<div>'+esc(msg)+'</div>'+(s?'<div class="step-row">'+ch('T',!!s.rois.T)+ch('C',!!s.rois.C)+ch(L('Guardar','Save'),!!s.saved)+'</div>':'');
}
function newNext(i,previous){
  const n=i.samples.indexOf(previous);
  if(i.samples[n+1]&&!i.samples[n+1].saved){selectSample(i.samples[n+1]);return}
  const s=newSample(i);if(!/^(Sample|Muestra|Amostra|Campione|Échantillon|样本) \d+$/.test(previous.name))s.name=previous.name;
  s.unit=previous.unit;s.flow=previous.flow;selectSample(s);
}
function saveAction(next=false){
  const i=img(),s=sample();if(!i||!s)return;
  if(s.saved){
    if(next){newNext(i,s);tell('Marca las líneas de la siguiente tira.','Mark the lines of the next strip.');return}
    rememberROI(s);s.saved=false;mode=nextMode(s);refresh();tell('Modo edición. Guarda la tira de nuevo al terminar.','Edit mode. Save the strip again when finished.');return
  }
  const problem=saveCheck(i,s);
  if(problem){
    if(problem==='lines')tell('Marca primero ambas líneas: T y C, incluso si una es invisible.','Mark both T and C first, including absent lines.',true);
    else if(problem==='duplicate')tell('Esta selección se solapa con una tira ya guardada. Comprueba que estás en una tira nueva.','These regions overlap a saved strip. Make sure you are on a new strip.',true);
    else{showBackgrounds=true;updateWorkflow(i,s);draw();tell('Revisa el solapamiento entre T y C o marca un fondo válido manualmente.','Review T/C overlap or draw a valid background manually.',true)}
    return;
  }
  setStripSaved(i,s);
  if(next){newNext(i,s);tell('Tira guardada. Marca T y C de la siguiente tira.','Strip saved. Mark T and C on the next strip.')}
  else{refresh();tell('Tira guardada. Puedes exportar todas las tiras guardadas o continuar con la siguiente.','Strip saved. Continue with the next strip or export all saved strips.')}
}
function undoAction(){const s=sample();if(!s||!restoreROI(s))return;refresh();tell('Última selección deshecha.','Last selection undone.')}
$('save-strip').onclick=()=>saveAction(false);$('save-next').onclick=()=>saveAction(true);$('undo-roi').onclick=undoAction;
$('show-backgrounds').onchange=e=>{showBackgrounds=e.target.checked;draw()};
$('show-saved').onchange=e=>{showSaved=e.target.checked;draw()};
$('include-drafts').onchange=e=>{includeDrafts=e.target.checked;renderResults()};
$('analyze-saved').onclick=()=>{includeDrafts=false;$('include-drafts').checked=false;renderResults();$('results-panel').scrollIntoView({behavior:'smooth',block:'start'});tell('Resultados y exportación: solo tiras guardadas.','Results and exports: saved strips only.')};
document.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)&&sample()&&!sample().saved&&roiHistory.get(sample().id)?.length){e.preventDefault();undoAction()}};
function snapshotSession(){
  return {format:'LFQuant session',version:'0.1.6',settings:{...settings(),blankCorrection},images:images.map(i=>({name:i.name,synthetic:i.demo,width:i.w,height:i.h,png:i.canvas.toDataURL('image/png'),samples:i.samples.map(s=>({name:s.name,conc:s.conc,unit:s.unit,note:s.note,flow:s.flow,rois:s.rois,saved:!!s.saved,blank:!!s.blank}))}))};
}
$('save-session').onclick=()=>{if(!images.length)return;try{download(JSON.stringify(snapshotSession()),'LFQuant_session.json','application/json');tell('Sesión descargada, con imágenes y regiones.','Session downloaded with images and regions.')}catch(e){tell('No se pudo guardar la sesión. Prueba con menos imágenes.','Could not save the session. Try fewer images.',true)}};
$('open-session').onclick=()=>$('session-file').click();
function validatedSample(rec,i){
  if(!rec||typeof rec!=='object')throw Error('Invalid sample');
  const s={id:++serial,name:String(rec.name??'Sample').slice(0,200),conc:String(rec.conc??''),unit:String(rec.unit??'').slice(0,100),note:String(rec.note??'').slice(0,500),flow:['up','down','right','left'].includes(rec.flow)?rec.flow:'up',rois:{},saved:false,blank:!!rec.blank};
  for(const k of ['strip','T','C','BT','BC'])if(rec.rois?.[k]){
    const r=rec.rois[k];if(!['x','y','w','h'].every(a=>Number.isSafeInteger(r[a]))||!rectIn(r,i))throw Error('Invalid region');
    s.rois[k]={x:r.x,y:r.y,w:r.w,h:r.h};
  }
  s.saved=!!rec.saved&&!!s.rois.T&&!!s.rois.C&&!overlap(s.rois.T,s.rois.C)&&backgrounds(i,s,'T').length>0&&backgrounds(i,s,'C').length>0;return s;
}
async function loadSessionFile(file){
  if(!file)return;
  try{
    if(file.size>250*1024*1024)throw Error('Large session');
    const data=JSON.parse(await file.text());
    if(data.format!=='LFQuant session'||!Array.isArray(data.images)||!data.images.length)throw Error('Invalid session');
    if(images.length&&!confirm(L('¿Reemplazar la sesión actual? Guarda primero si quieres conservarla.','Replace the current session? Save it first if you want to keep it.')))return;
    const fresh=[];let total=0;
    for(const rec of data.images){
      if(typeof rec.png!=='string'||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(rec.png)||!Array.isArray(rec.samples))throw Error('Invalid image');
      if(!Number.isSafeInteger(rec.width)||!Number.isSafeInteger(rec.height)||rec.width<=0||rec.height<=0||rec.width*rec.height>25000000)throw Error('Image size');
      total+=rec.width*rec.height;if(total>100000000)throw Error('Session size');
      const im=new Image();await new Promise((ok,bad)=>{im.onload=ok;im.onerror=bad;im.src=rec.png});
      if(im.naturalWidth!==rec.width||im.naturalHeight!==rec.height)throw Error('Image mismatch');
      const c=document.createElement('canvas');c.width=rec.width;c.height=rec.height;c.getContext('2d',{willReadFrequently:true}).drawImage(im,0,0);
      const i=makeImage(c,String(rec.name??'Image').slice(0,200),!!rec.synthetic);
      i.samples=rec.samples.map(r=>validatedSample(r,i));if(!i.samples.length)newSample(i);fresh.push(i)
    }
    const cfg=data.settings??{};if(['gray','r','g','b'].includes(cfg.channel))$('channel').value=cfg.channel;if(['integrated','mean'].includes(cfg.stat))$('stat').value=cfg.stat;if(Number.isFinite(cfg.threshold)&&cfg.threshold>=0)$('threshold').value=cfg.threshold;
    images=fresh;roiHistory.clear();batchRecords.clear();blankCorrection=!!cfg.blankCorrection;includeDrafts=false;$('include-drafts').checked=false;selectImage(images[0]);tell('Sesión restaurada. Las tiras guardadas siguen bloqueadas.','Session restored. Saved strips remain locked.');
  }catch(e){tell('No se pudo abrir la sesión. Comprueba que es un archivo LFQuant válido y no demasiado grande.','Could not open session. Check that it is a valid LFQuant file and not too large.',true)}
}
$('session-file').onchange=e=>{const f=e.target.files[0];e.target.value='';loadSessionFile(f)};

// Fixed-size ROI placement and reusable geometry. Batch candidates are validated atomically.
let moveMode=false,lockSize=false,placeRequest=null,batchRecords=new Map();
function centeredRect(r,p){return {x:Math.round(p.x-r.w/2),y:Math.round(p.y-r.h/2),w:r.w,h:r.h}}
function shiftRect(r,dx,dy){return {x:r.x+dx,y:r.y+dy,w:r.w,h:r.h}}
function roiPairOverlap(a,b){return ['T','C'].some(k=>['T','C'].some(j=>overlap(a[k],b[j])))}
function translatedROIs(rois,dx,dy){return Object.fromEntries(Object.entries(rois).map(([k,r])=>[k,shiftRect(r,dx,dy)]))}
function batchGeometry(i,ref,count,last){
  if(!ref?.rois.T||!ref?.rois.C||!Number.isInteger(count)||count<2||count>60)return null;
  const start={x:ref.rois.T.x+ref.rois.T.w/2,y:ref.rois.T.y+ref.rois.T.h/2};
  let out=[{rois:structuredClone(ref.rois),flow:ref.flow}];
  for(let k=1;k<count;k++){let dx=Math.round((last.x-start.x)*k/(count-1)),dy=Math.round((last.y-start.y)*k/(count-1));out.push({rois:translatedROIs(ref.rois,dx,dy),flow:ref.flow})}
  if(!validateGeometry(i,out))return null;
  if(i.samples.some(s=>s.id!==ref.id&&roiPairOverlap(s.rois,ref.rois)))return null;
  if(out.slice(1).some(a=>i.samples.some(s=>s.id!==ref.id&&roiPairOverlap(a.rois,s.rois))))return null;
  return out;
}
function validateGeometry(i,list){
  if(!list.length||list.length>60)return false;
  return list.every((a,k)=>a.rois.T&&a.rois.C&&Object.values(a.rois).every(r=>rectIn(r,i)&&['x','y','w','h'].every(t=>Number.isSafeInteger(r[t])))&&!overlap(a.rois.T,a.rois.C)&&!list.slice(0,k).some(b=>roiPairOverlap(a.rois,b.rois)));
}
function freshFromGeometry(i,ref,item){
  let s=newSample(i);if(!/^(Sample|Muestra|Amostra|Campione|Échantillon|样本) \d+$/.test(ref.name))s.name=ref.name;
  s.unit=ref.unit;s.flow=item.flow;s.rois=structuredClone(item.rois);return s;
}
function finishBatch(p){
  const i=img(),ref=sample(),req=placeRequest;placeRequest=null;
  if(!req||req.i!==i?.id||req.s!==ref?.id||ref.saved){refresh();return}
  const out=batchGeometry(i,ref,req.count,p);
  if(!out){refresh();tell('Las regiones propuestas se solapan o salen de la imagen. Revisa el número de tiras y la posición final.','Proposed regions overlap or extend outside the image. Check strip count and the last position.',true);return}
  const children=out.slice(1).map(a=>freshFromGeometry(i,ref,a));
  batchRecords.set(i.id,{ref:ref.id,ids:children.map(s=>s.id)});
  moveMode=true;panMode=false;refresh();
  tell('ROI colocadas. Arrastra los recuadros para ajustar sus posiciones; luego guarda todas las tiras.','ROIs placed. Drag the rectangles to adjust positions; then save all strips.');
}
function canUndoBatch(i){let rec=batchRecords.get(i?.id);return !!rec&&rec.ids.some(id=>i.samples.some(s=>s.id===id))&&!i.samples.some(s=>rec.ids.includes(s.id)&&s.saved)}
function undoBatch(){
  let i=img(),rec=batchRecords.get(i?.id);if(!canUndoBatch(i))return;
  if(!confirm(L('¿Eliminar los borradores creados por la última selección múltiple?','Remove the draft strips created by the last batch placement?')))return;
  i.samples=i.samples.filter(s=>!rec.ids.includes(s.id));for(let id of rec.ids)roiHistory.delete(id);batchRecords.delete(i.id);
  if(rec.ids.includes(activeSample))activeSample=i.samples.find(s=>s.id===rec.ref)?.id??i.samples[0]?.id;
  refresh();
}
function updateBatchUI(i,s){
  if(placeRequest&&(!i||placeRequest.i!==i.id||placeRequest.s!==s?.id))placeRequest=null;
  $('move-rois').disabled=!i||!i.samples.some(a=>!a.saved&&Object.values(a.rois).length);
  $('move-rois').setAttribute?.('aria-pressed',String(moveMode));$('lock-size').disabled=!s||s.saved;$('lock-size').checked=lockSize;
  $('batch-place').disabled=!s||s.saved||!s.rois.T||!s.rois.C||!!placeRequest;
  $('batch-cancel').hidden=!placeRequest;$('template-save').disabled=!i||!i.samples.some(a=>a.rois.T&&a.rois.C);$('template-open').disabled=!i;
  $('save-all').disabled=!i||!i.samples.some(a=>!a.saved&&Object.keys(a.rois).length);
  $('batch-undo').disabled=!canUndoBatch(i);
  $('canvas-stage').classList?.toggle('place-mode',!!placeRequest);
  $('canvas-stage').classList?.toggle('move-mode',moveMode&&!panMode&&!placeRequest);
}
function pickROI(i,p){
  const a=[sample(),...i.samples.filter(s=>s.id!==activeSample)].filter(Boolean);
  for(const s of a)if(!s.saved)for(const k of ['T','C','BT','BC','strip']){const r=s.rois[k];if(r&&p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h)return {s,k,r:{...r}}}
  return null;
}
function moveRegion(i,s,k,r){
  const old=s.rois[k];if(!old||!rectIn(r,i))return false;
  const next={...s.rois,[k]:r};
  if((k==='T'||k==='C')&&next['B'+k]){const b=shiftRect(next['B'+k],r.x-old.x,r.y-old.y);if(!rectIn(b,i))return false;next['B'+k]=b;}
  if(next.T&&next.C&&overlap(next.T,next.C))return false;
  rememberROI(s);s.rois=next;return true;
}
function canSaveAll(i,pending){
  if(!pending.length)return false;
  if(pending.some(s=>saveCheck(i,s)))return false;
  return !pending.some((s,k)=>pending.slice(0,k).some(t=>roiPairOverlap(s.rois,t.rois)));
}
function saveAll(){
  const i=img();if(!i)return;const pending=i.samples.filter(s=>!s.saved&&Object.keys(s.rois).length);
  if(!canSaveAll(i,pending)){tell('No se guardó ninguna tira nueva. Revisa las regiones incompletas, fondos y solapamientos.','No new strips saved. Review incomplete regions, backgrounds and overlaps.',true);return}
  pending.forEach(s=>s.saved=true);moveMode=false;refresh();
  tell('Todas las tiras marcadas se han guardado.','All marked strips have been saved.');
}
function saveTemplate(){
  const i=img();if(!i)return;
  const list=i.samples.filter(s=>s.rois.T&&s.rois.C).map(s=>({flow:s.flow,rois:s.rois}));
  if(!validateGeometry(i,list)){tell('Revisa las ROI antes de guardar una plantilla.','Review the ROIs before saving a template.',true);return}
  download(JSON.stringify({format:'LFQuant ROI template',version:'0.1.6',width:i.w,height:i.h,strips:list},null,2),'LFQuant_ROI_template.json','application/json');
  tell('Plantilla de regiones descargada.','ROI template downloaded.');
}
function sanitizeTemplate(data,i){
  if(data?.format!=='LFQuant ROI template'||data.width!==i.w||data.height!==i.h||!Array.isArray(data.strips)||data.strips.length>60)return null;
  const list=data.strips.map(a=>({flow:['up','down','right','left'].includes(a.flow)?a.flow:'up',rois:Object.fromEntries(['strip','T','C','BT','BC'].filter(k=>a.rois?.[k]).map(k=>[k,Object.fromEntries(['x','y','w','h'].map(t=>[t,a.rois[k][t]]))]))}));
  return validateGeometry(i,list)?list:null;
}
async function loadTemplate(file){
  const i=img();if(!file||!i)return;
  if(i.samples.some(s=>s.saved||Object.keys(s.rois).length)){tell('Carga la plantilla en una imagen sin regiones marcadas.','Load the template into an image with no marked regions.',true);return}
  try{
    if(file.size>1024*1024)throw Error('Large template');
    const list=sanitizeTemplate(JSON.parse(await file.text()),i);
    if(!list||img()?.id!==i.id||i.samples.some(s=>s.saved||Object.keys(s.rois).length))throw Error('Invalid template');
    const ref=sample();ref.rois=list[0].rois;ref.flow=list[0].flow;const children=list.slice(1).map(a=>freshFromGeometry(i,ref,a));
    batchRecords.set(i.id,{ref:ref.id,ids:children.map(s=>s.id)});moveMode=true;refresh();tell('Plantilla aplicada. Revisa y ajusta todas las regiones.','Template applied. Review and adjust all regions.');
  }catch{tell('Plantilla no válida o dimensiones distintas de la imagen.','Invalid template or image dimensions do not match.',true)}
}
$('batch-place').onclick=()=>{const i=img(),s=sample(),count=Number($('batch-count').value);if(!i||!s||s.saved||!s.rois.T||!s.rois.C||!Number.isInteger(count)||count<2||count>60){tell('Marca ambas líneas y pon entre 2 y 60 tiras.','Mark both lines and enter between 2 and 60 strips.',true);return}placeRequest={i:i.id,s:s.id,count};panMode=false;moveMode=false;updateBatchUI(i,s);tell('Haz clic en el centro de T en la última tira.','Click the center of T on the last strip.');};
$('batch-cancel').onclick=()=>{placeRequest=null;refresh()};
$('move-rois').onclick=()=>{moveMode=!moveMode;panMode=false;placeRequest=null;updateBatchUI(img(),sample());tell(moveMode?'Arrastra cualquier ROI no guardada para moverla sin cambiar el tamaño.':'Selecciona una herramienta para dibujar.',moveMode?'Drag any unsaved ROI to move it without resizing.':'Select a region tool to draw.')};
$('lock-size').onchange=e=>{lockSize=e.target.checked;if(lockSize)tell('Marca el centro de las líneas para reutilizar el tamaño de la primera región.','Mark line centers to reuse the size of the first region.');};
$('save-all').onclick=saveAll;$('batch-undo').onclick=undoBatch;$('template-save').onclick=saveTemplate;$('template-open').onclick=()=>$('template-file').click();$('template-file').onchange=e=>{const f=e.target.files[0];e.target.value='';loadTemplate(f)};

// Blank correction is opt-in. Baselines use explicitly marked saved blanks from the same
// group, concentration unit and synthetic/experimental class. T/C always remains raw.
let blankCorrection=false;
function seriesKey(i,s){return JSON.stringify([s.name.trim()||'Unnamed',s.unit.trim(),!!i.demo])}
function baselineMap(rows){
 const buckets=new Map();
 for(const a of rows){const {i,s,m}=a;if(!s.saved||!s.blank||!m.complete||![m.T?.signal,m.C?.signal,m.sum].every(Number.isFinite))continue;
  const k=seriesKey(i,s);if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(a)}
 return new Map([...buckets].map(([key,v])=>[key,{n:v.length,T:calcAgg(v.map(a=>a.m.T.signal)).mean,C:calcAgg(v.map(a=>a.m.C.signal)).mean,sum:calcAgg(v.map(a=>a.m.sum)).mean,review:v.filter(a=>a.m.flags.length).length,source:v.map(a=>({image:a.i.name,sample:a.s.name,note:a.s.note,concentration:a.s.conc,roi:{T:a.s.rois.T,C:a.s.rois.C}}))}]));
}
function correctedRow(a,baselines,enabled){
 const {i,s,m}=a,b=baselines.get(seriesKey(i,s))??null;
 const delta={T:b&&m.complete&&Number.isFinite(m.T?.signal)?m.T.signal-b.T:null,C:b&&m.complete&&Number.isFinite(m.C?.signal)?m.C.signal-b.C:null,sum:b&&m.complete&&Number.isFinite(m.sum)?m.sum-b.sum:null};
 const transformed=enabled?{...m,T:m.T?{...m.T,signal:delta.T}:null,C:m.C?{...m.C,signal:delta.C}:null,sum:delta.sum,flags:b?[...m.flags,...(b.review?['blankreview']:[]),...(b.n===1?['blankn']:[])]:[...m.flags,'missingblank']}:m;
 return {...a,raw:m,m:{...transformed,blankBaseline:b,delta}};
}
function rawRows(){return images.flatMap(i=>i.samples.map(s=>({i,s,m:measure(i,s)})))}
function resultRows(includeUnconfirmed=includeDrafts){
 const raw=rawRows(),base=baselineMap(raw);
 return raw.filter(a=>a.s.saved||includeUnconfirmed).map(a=>correctedRow(a,base,blankCorrection))
}
function updateBlankUI(rows){
 $('head-T').textContent=blankCorrection?'ΔT':'T';$('head-C').textContent=blankCorrection?'ΔC':'C';$('head-sum').textContent=blankCorrection?'Δ(T+C)':'T+C';
 $('blank-correction').checked=blankCorrection;
 $('blank-info').textContent=blankCorrection?L('Δ = señal − media de blancos guardados del mismo grupo/unidad. Sin blanco: —. T/C no cambia.','Δ = signal − mean of saved blanks in the same group/unit. No blank: —. T/C unchanged.'):L('Marca las muestras de blanco para activar la corrección.','Mark blank samples to enable correction.');
 for(const o of $('prism-metric').options??[])o.textContent=metricName(o.value);
 for(const o of $('chartmetric').options??[])o.textContent=metricName(o.value);
}
$('blank-correction').onchange=e=>{blankCorrection=e.target.checked;renderResults()};

// SVG recorder for the same drawing commands as the on-screen plots. No embedded bitmap.
let prismPreview=null;
function vectorTarget(width,height){
 const elements=[];let path='';
 const a=v=>xml(v),n=v=>Number.isFinite(v)?Math.round(v*10000)/10000:0;
 const ctx={fillStyle:'#000',strokeStyle:'#000',font:'14px sans-serif',textAlign:'left',lineWidth:1,
  clearRect(){elements.length=0;path=''},fillRect(x,y,w,h){elements.push(`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${a(this.fillStyle)}"/>`)},
  strokeRect(x,y,w,h){elements.push(`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="none" stroke="${a(this.strokeStyle)}" stroke-width="${n(this.lineWidth)}"/>`)},
  beginPath(){path=''},moveTo(x,y){path+=`M${n(x)},${n(y)} `},lineTo(x,y){path+=`L${n(x)},${n(y)} `},
  arc(x,y,r,start,end){if(end-start>=Math.PI*2-1e-6)path+=`M${n(x+r)},${n(y)} A${n(r)},${n(r)} 0 1 0 ${n(x-r)},${n(y)} A${n(r)},${n(r)} 0 1 0 ${n(x+r)},${n(y)} Z `;else{const sx=x+r*Math.cos(start),sy=y+r*Math.sin(start),ex=x+r*Math.cos(end),ey=y+r*Math.sin(end);path+=`M${n(sx)},${n(sy)} A${n(r)},${n(r)} 0 ${end-start>Math.PI?1:0} 1 ${n(ex)},${n(ey)} `}},
  stroke(){if(path)elements.push(`<path d="${a(path)}" fill="none" stroke="${a(this.strokeStyle)}" stroke-width="${n(this.lineWidth)}"/>`)},
  fill(){if(path)elements.push(`<path d="${a(path)}" fill="${a(this.fillStyle)}"/>`)},
  fillText(t,x,y){const fs=this.font.match(/(\d+(?:\.\d+)?)px/)?.[1]??'14',anchor=this.textAlign==='center'?'middle':this.textAlign==='right'?'end':'start';elements.push(`<text x="${n(x)}" y="${n(y)}" font-family="Arial, Helvetica, sans-serif" font-size="${fs}" text-anchor="${anchor}" fill="${a(this.fillStyle)}">${a(t)}</text>`)}
 };
 return {width,height,getContext:()=>ctx,svg(title,description=''){return `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><title>${a(title)}</title><desc>${a(description)}</desc>${elements.join('')}</svg>`}};
}
function graphArtifact(which){
 let t,description,title;
 if(which==='chart'){
  const rows=allRows(),metric=$('chartmetric').value;if(!groups(rows).some(g=>g.stats[metric]?.mean!=null))return null;
  t=vectorTarget($('chart').width,$('chart').height);
  renderChart(rows,t);title='LFQuant descriptive analytical response · '+metricName(metric);
  description='Grouped means and sample SD where replicates exist. '+(blankCorrection?'Blank correction enabled for T, C, and T+C. T/C remains unchanged.':'Local background correction only.');
 }else{
  const set=prismCurrent(),k=$('prism-metric').value,d=prismData(set,k);
  if(!prismPreview||!set||!d.n)return null;t=vectorTarget($('prism-plot').width,$('prism-plot').height);
  if(prismPreview==='bars'){drawPrismBars(d,k,set.unit,t);title='LFQuant column plot · '+metricName(k);description='Individual observations, group mean and sample SD; no SD for n=1.'}
  else {let fit=fourPL(d.points);if(!fit)return null;drawPrismFit(d,fit,k,set.unit,t);title='LFQuant exploratory 4PL · '+metricName(k);description='Unweighted fit to individual observations; not validated against Prism. EC50='+fit.ec50+'; Hill='+fit.hill+'; R2='+fit.r2+'; RMSE='+fit.rmse+'; n='+fit.n;}
  description+=(set.synthetic?' Synthetic example only.':'')+(blankCorrection?' Blank correction enabled for T,C,T+C; T/C unchanged.':' Local background correction only.');
 }
 return {svg:t.svg(title,description),width:t.width,height:t.height,stem:'LFQuant_'+which+(which==='prism'?'_'+prismPreview:'')+'_'+(blankCorrection&&(which==='prism'?$('prism-metric').value:$('chartmetric').value)!=='ratio'?'delta_':'')+metricName(which==='prism'?$('prism-metric').value:$('chartmetric').value).replace(/[^A-Za-z0-9_+-]/g,'_')};
}
function exportGraph(which,type){
 const g=graphArtifact(which);if(!g)return;
 if(type==='svg'){download(g.svg,g.stem+'.svg','image/svg+xml;charset=utf-8');return}
 const url=URL.createObjectURL(new Blob([g.svg],{type:'image/svg+xml;charset=utf-8'})),im=new Image();
 im.onload=()=>{try{const c=document.createElement('canvas');c.width=g.width*3;c.height=g.height*3;c.getContext('2d').drawImage(im,0,0,c.width,c.height);c.toBlob(blob=>{if(blob)download(blob,g.stem+'.png','image/png')},'image/png')}finally{URL.revokeObjectURL(url)}};
 im.onerror=()=>{URL.revokeObjectURL(url);tell('No se pudo exportar la gráfica PNG. Usa SVG.','Could not export the PNG plot. Use SVG.',true)};im.src=url;
}
for(const which of ['chart','prism'])for(const type of ['svg','png'])$(which+'-'+type).onclick=()=>exportGraph(which,type);

const guide=$('guide');
$('instructions').onclick=()=>guide.showModal();
$('guide-close').onclick=$('guide-done').onclick=()=>guide.close();
function applyLanguage(){document.documentElement.lang=lang;$('language').value=lang;document.querySelectorAll('[data-es][data-en]').forEach(el=>el.textContent=L(el.dataset.es,el.dataset.en));document.querySelectorAll('[data-i18n-en]').forEach(el=>{const t=L(el.dataset.i18nEs,el.dataset.i18nEn);for(const attr of ['aria-label','title','alt'])if(el.hasAttribute(attr))el.setAttribute(attr,t)});refresh()}
$('language').onchange=e=>{if(['en','es','pt','it','fr','zh'].includes(e.target.value)){lang=e.target.value;applyLanguage()}};
applyLanguage();
