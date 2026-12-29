const $=id=>document.getElementById(id), say=s=>$('msg').textContent=s
const bytes=k=>Uint8Array.from(atob(assets[k]),c=>c.charCodeAt(0))
const js=k=>URL.createObjectURL(new Blob([bytes(k)],{type:'text/javascript'}))
const COLORS=['#1d6b5c','#c0602a','#4a5bb5','#a23a74','#6b7d1f','#2c7ea0','#8a5a2b','#5e3fa0']
let pdfjs,lib
const sources=[]   // {name,color,data,view,doc}
let pages=[]       // {id,src,idx,rot,sel}
let undoStack=[],uid=0,busy=false,dragId=null

function workerOK(){return new Promise(res=>{
 let w;const done=v=>{try{w?.terminate()}catch{};res(v)}
 const blob=s=>URL.createObjectURL(new Blob([s],{type:'text/javascript'}))
 try{w=new Worker(blob('await import("'+blob('export const ok=1')+'");postMessage(1)'),{type:'module'})}catch{return done(false)}
 w.onmessage=()=>done(true);w.onerror=()=>done(false);setTimeout(()=>done(false),2000)
})}
class LocalData{async fetch({filename}){if(!assets[filename])throw Error('缺少解碼資料 '+filename);return bytes(filename)}}

try{
 pdfjs=await import(js('pdf'));pdfjs.GlobalWorkerOptions.workerSrc=js('pw')
 lib=await import(js('lib'))
 // Safari 直接開本機檔時不允許背景工作執行緒，改在主畫面處理（較慢但結果相同）
 if(!await workerOK())globalThis.pdfjsWorker=await import(js('pw'))
 say('已就緒。請放入 PDF。整個過程都在這台裝置上進行，可以先把網路關掉。')
}catch(e){console.error(e);say('工具無法啟動。請改用新版的 Chrome、Edge 或 Safari 開啟這個檔案。')}

// ---------- 加入檔案 ----------
async function addFiles(list){
 const fs=[...list].filter(f=>/\.pdf$/i.test(f.name)||f.type==='application/pdf')
 if(!fs.length){say('沒有找到 PDF 檔。請選副檔名是 .pdf 的檔案。');return}
 await run(async()=>{
  let ok=0,bad=[]
  for(const f of fs){
   say('正在讀取「'+f.name+'」…')
   const data=new Uint8Array(await f.arrayBuffer())
   let doc,view
   try{doc=await lib.PDFDocument.load(data,{updateMetadata:false})}
   catch(e){console.error(e);bad.push(f.name+(/encrypt/i.test(e.message)?'（有密碼保護）':'（檔案可能損壞）'));continue}
   try{view=await pdfjs.getDocument({data:data.slice(),useWorkerFetch:false,BinaryDataFactory:LocalData,isEvalSupported:false,enableXfa:false}).promise}
   catch(e){console.error(e);bad.push(f.name+(e.name==='PasswordException'?'（有密碼保護）':'（無法顯示）'));continue}
   const s=sources.length
   sources.push({name:f.name,color:COLORS[s%COLORS.length],data,view,doc})
   const n=doc.getPageCount()
   for(let i=0;i<n;i++){
    const pg=doc.getPage(i),{width,height}=pg.getSize(),b=(pg.getRotation().angle||0)%180
    pages.push({id:++uid,src:s,idx:i,rot:0,sel:false,w:b?height:width,h:b?width:height})
   }
   ok++
  }
  render()
  const total=pages.length
  say((ok?'已放入 '+ok+' 份，目前共 '+total+' 頁。':'')+(bad.length?' 這些沒辦法處理：'+bad.join('、'):''))
 })
}
$('file').addEventListener('change',e=>{addFiles(e.target.files);e.target.value=''})
const drop=$('drop')
for(const t of ['dragenter','dragover'])drop.addEventListener(t,e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();drop.classList.add('on')}})
for(const t of ['dragleave','drop'])drop.addEventListener(t,()=>drop.classList.remove('on'))
drop.addEventListener('drop',e=>{if(e.dataTransfer.files.length){e.preventDefault();addFiles(e.dataTransfer.files)}})
window.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault()})
window.addEventListener('drop',e=>{if(e.dataTransfer.files.length){e.preventDefault();addFiles(e.dataTransfer.files)}})

// ---------- 畫面 ----------
const thumbCache=new Map() // key src-idx -> canvas
const io=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){io.unobserve(e.target);paintThumb(e.target)}},{rootMargin:'400px'})
let queue=Promise.resolve()
function paintThumb(box){
 const p=pages.find(x=>x.id==box.dataset.id);if(!p)return
 const key=p.src+'-'+p.idx
 if(thumbCache.has(key)){place(box,thumbCache.get(key).cloneNode?copyCanvas(thumbCache.get(key)):null,p);return}
 queue=queue.then(async()=>{
  try{
   const page=await sources[p.src].view.getPage(p.idx+1)
   const v1=page.getViewport({scale:1}),scale=Math.min(2,(380/Math.max(v1.width,v1.height)))
   const vp=page.getViewport({scale}),c=document.createElement('canvas')
   c.width=Math.ceil(vp.width);c.height=Math.ceil(vp.height)
   await page.render({canvasContext:c.getContext('2d'),viewport:vp}).promise
   thumbCache.set(key,c)
   for(const b of document.querySelectorAll('.thumb[data-key="'+key+'"]'))place(b,copyCanvas(c),pages.find(x=>x.id==b.dataset.id))
  }catch(e){console.error(e);box.innerHTML='<span class="wait">這頁預覽失敗，但仍可處理</span>'}
 })
}
function copyCanvas(c){const d=document.createElement('canvas');d.width=c.width;d.height=c.height;d.getContext('2d').drawImage(c,0,0);return d}
function place(box,c,p){if(!box||!c||!p)return;box.innerHTML='';box.appendChild(c);turn(box,p)}
function turn(box,p){
 const c=box.querySelector('canvas');if(!c)return
 const r=((p.rot%360)+360)%360, side=r%180!==0
 c.style.transform='rotate('+r+'deg)'+(side?' scale('+Math.min(1,box.clientHeight/c.clientWidth||1,box.clientWidth/c.clientHeight||1)+')':'')
}

function render(){
 const g=$('grid')
 $('files').innerHTML=sources.map((s,i)=>pages.some(p=>p.src===i)?'<li style="background:'+s.color+'">'+esc(s.name)+'</li>':'').join('')
 if(!pages.length){g.innerHTML='<div class="empty">放入 PDF 之後，每一頁會排在這裡。</div>';refresh();return}
 // 重用既有卡片，避免縮圖重畫
 const old=new Map([...g.querySelectorAll('.pg')].map(el=>[el.dataset.id,el]))
 g.querySelector('.empty')?.remove()
 pages.forEach((p,i)=>{
  let el=old.get(String(p.id))
  if(!el){el=card(p);old.set(String(p.id),el)}
  el.querySelector('.no').textContent=(i+1)
  el.querySelector('.info').innerHTML=describe(p)
  el.classList.toggle('sel',p.sel);el.querySelector('input').checked=p.sel
  el.querySelector('[data-a=left]').disabled=i===0
  el.querySelector('[data-a=right]').disabled=i===pages.length-1
  g.appendChild(el)
  const box=el.querySelector('.thumb');turn(box,p)
 })
 for(const [id,el] of old)if(!pages.some(p=>String(p.id)===id))el.remove()
 refresh()
}
function card(p){
 const s=sources[p.src],el=document.createElement('div')
 el.className='pg';el.dataset.id=p.id;el.draggable=true
 el.innerHTML='<div class="thumb" data-id="'+p.id+'" data-key="'+p.src+'-'+p.idx+'"><span class="wait">預覽產生中…</span></div>'+
 '<div class="meta"><label><input type="checkbox"><span class="no"></span><span class="tag" style="background:'+s.color+'"></span><span class="name" title="'+esc(s.name)+' 第 '+(p.idx+1)+' 頁">'+esc(s.name.replace(/\.pdf$/i,''))+' 第'+(p.idx+1)+'頁</span></label></div>'+
 '<div class="info"></div>'+
 '<div class="tools"><button data-a="left" title="往前移">◀</button><button data-a="rl" title="向左轉">↺</button><button data-a="rr" title="向右轉">↻</button><button data-a="del" class="del" title="刪除這頁">✕</button><button data-a="right" title="往後移">▶</button></div>'
 el.querySelector('input').addEventListener('change',e=>{p.sel=e.target.checked;el.classList.toggle('sel',p.sel);refresh()})
 el.querySelector('.tools').addEventListener('click',e=>{
  const a=e.target.closest('button')?.dataset.a;if(!a||busy)return
  const i=pages.indexOf(p)
  if(a==='left'&&i>0){[pages[i-1],pages[i]]=[pages[i],pages[i-1]]}
  if(a==='right'&&i<pages.length-1){[pages[i+1],pages[i]]=[pages[i],pages[i+1]]}
  if(a==='rl')p.rot-=90
  if(a==='rr')p.rot+=90
  if(a==='del'){remove([p]);return}
  render()
 })
 el.querySelector('.thumb').addEventListener('click',()=>{p.sel=!p.sel;render()})
 el.addEventListener('dragstart',e=>{dragId=p.id;el.classList.add('drag');e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(p.id))})
 el.addEventListener('dragend',()=>{dragId=null;el.classList.remove('drag');document.querySelectorAll('.over').forEach(x=>x.classList.remove('over'))})
 el.addEventListener('dragover',e=>{if(dragId!==null&&dragId!==p.id){e.preventDefault();el.classList.add('over')}})
 el.addEventListener('dragleave',()=>el.classList.remove('over'))
 el.addEventListener('drop',e=>{
  if(dragId===null)return;e.preventDefault();e.stopPropagation();el.classList.remove('over')
  const moving=pages.find(x=>x.id===dragId);if(!moving||moving===p)return
  // 拖的是已勾選的頁 → 勾選的整群一起搬
  const group=moving.sel?pages.filter(x=>x.sel):[moving]
  if(group.includes(p))return
  const rest=pages.filter(x=>!group.includes(x));let to=rest.indexOf(p)
  const r=el.getBoundingClientRect();if(e.clientX>r.left+r.width/2)to++
  rest.splice(to,0,...group);pages=rest;render()
  if(group.length>1)say('已把勾選的 '+group.length+' 頁一起搬過去。')
 })
 io.observe(el.querySelector('.thumb'))
 return el
}
const PAPER=[['A3',842,1191],['A4',595,842],['A5',420,595],['B4',729,1032],['B5',516,729],['Letter',612,792],['Legal',612,1008]]
function describe(p){
 const r=((p.rot%360)+360)%360,side=r%180!==0,w=side?p.h:p.w,h=side?p.w:p.h
 const lo=Math.min(w,h),hi=Math.max(w,h)
 const hit=PAPER.find(([,a,b])=>Math.abs(lo-a)/a<.03&&Math.abs(hi-b)/b<.03)
 const size=hit?hit[0]:(w/72*2.54).toFixed(1)+'×'+(h/72*2.54).toFixed(1)+' 公分'
 const dir=Math.abs(w-h)<2?'方形':(w>h?'橫式':'直式')
 return size+' '+dir+(r?'　<b class="turned">已轉 '+r+'°</b>':'　原方向')
}
function esc(s){return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function refresh(){
 const n=pages.length,k=pages.filter(p=>p.sel).length
 $('count').textContent=n?'共 '+n+' 頁，已勾選 '+k+' 頁':'還沒有頁面'
 for(const id of ['rl','rr','r180','r0','del','savesel','mfirst','mup','mdown','mlast','mto','mpos'])$(id).disabled=busy||!k
 for(const id of ['all','none','clear','saveall','split'])$(id).disabled=busy||!n
 $('undo').disabled=busy||!undoStack.length
 $('file').disabled=busy;$('nbox').hidden=$('mode').value!=='n'
}
function remove(list){
 if(!list.length)return
 undoStack.push(pages.slice())
 pages=pages.filter(p=>!list.includes(p))
 render();say('已刪除 '+list.length+' 頁。按「復原刪除」可以救回來。')
}
const selected=()=>pages.filter(p=>p.sel)
// ---------- 勾選的頁整群移動 ----------
function step(dir){
 const k=selected().length;if(!k)return
 if(dir<0){for(let i=1;i<pages.length;i++)if(pages[i].sel&&!pages[i-1].sel)[pages[i-1],pages[i]]=[pages[i],pages[i-1]]}
 else{for(let i=pages.length-2;i>=0;i--)if(pages[i].sel&&!pages[i+1].sel)[pages[i+1],pages[i]]=[pages[i],pages[i+1]]}
 render();say('勾選的 '+k+' 頁已'+(dir<0?'往前':'往後')+'移一格。')
}
function moveTo(where){
 const group=selected();if(!group.length)return
 const rest=pages.filter(p=>!p.sel);let i
 if(where==='start')i=0
 else if(where==='end')i=rest.length
 else{
  const n=parseInt(where);if(!(n>=1&&n<=pages.length+1)){say('請填 1 到 '+(pages.length+1)+' 之間的頁碼。');return}
  // 放到「目前第 n 頁」前面；若那頁本身也被勾，往後找第一個沒勾的頁
  i=rest.length
  for(let j=n-1;j<pages.length;j++)if(!pages[j].sel){i=rest.indexOf(pages[j]);break}
 }
 rest.splice(i,0,...group);pages=rest;render()
 const at=pages.indexOf(group[0])+1
 say('已把勾選的 '+group.length+' 頁移到第 '+at+'～'+(at+group.length-1)+' 頁（照原本的先後順序排在一起）。')
 document.querySelector('.pg[data-id="'+group[0].id+'"]')?.scrollIntoView({block:'center',behavior:'smooth'})
}
$('mfirst').onclick=()=>moveTo('start')
$('mlast').onclick=()=>moveTo('end')
$('mup').onclick=()=>step(-1)
$('mdown').onclick=()=>step(1)
$('mto').onclick=()=>moveTo($('mpos').value)
$('all').onclick=()=>{pages.forEach(p=>p.sel=true);render()}
$('none').onclick=()=>{pages.forEach(p=>p.sel=false);render()}
$('rl').onclick=()=>{selected().forEach(p=>p.rot-=90);render()}
$('rr').onclick=()=>{selected().forEach(p=>p.rot+=90);render()}
$('r180').onclick=()=>{selected().forEach(p=>p.rot+=180);render()}
$('r0').onclick=()=>{selected().forEach(p=>p.rot=0);render()}
$('del').onclick=()=>remove(selected())
$('undo').onclick=()=>{if(undoStack.length){pages=undoStack.pop();render();say('已復原。')}}
$('clear').onclick=()=>{undoStack.push(pages.slice());pages=[];render();say('已清空。按「復原刪除」可以救回來；要放新檔直接選檔即可。')}
$('mode').onchange=refresh

// ---------- 輸出 ----------
async function build(list){
 const out=await lib.PDFDocument.create()
 const bySrc=new Map()
 for(const p of list){if(!bySrc.has(p.src))bySrc.set(p.src,[]);bySrc.get(p.src).push(p.idx)}
 const copied=new Map()
 for(const [s,idxs] of bySrc){
  const uniq=[...new Set(idxs)],got=await out.copyPages(sources[s].doc,uniq)
  uniq.forEach((ix,k)=>copied.set(s+'-'+ix,{page:got[k],used:false}))
 }
 for(const p of list){
  const c=copied.get(p.src+'-'+p.idx)
  let pg=c.page
  if(c.used){[pg]=await out.copyPages(sources[p.src].doc,[p.idx])} // 同一頁放兩次時另外複製
  c.used=true
  const base=pg.getRotation().angle||0
  pg.setRotation(lib.degrees((((base+p.rot)%360)+360)%360))
  out.addPage(pg)
 }
 out.setProducer('PDF 小幫手');out.setCreator('PDF 小幫手')
 return out.save()
}
function baseName(){return ($('outname').value.trim()||'整理好的文件').replace(/\.pdf$/i,'').replace(/[\\/:*?"<>|]/g,'_')}
function download(data,name,type){
 const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a')
 a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(url),60000)
}
async function run(fn){
 if(busy)return;busy=true;refresh()
 try{await fn()}catch(e){console.error(e);say('處理時出了問題，沒有產生新檔。可以重新整理頁面再試一次；原檔沒有被改動。')}
 finally{busy=false;refresh()}
}
$('saveall').onclick=()=>run(async()=>{say('正在合併 '+pages.length+' 頁…');download(await build(pages),baseName()+'.pdf','application/pdf');say('完成！已下載「'+baseName()+'.pdf」，共 '+pages.length+' 頁。')})
$('savesel').onclick=()=>run(async()=>{const l=selected();say('正在產生 '+l.length+' 頁…');download(await build(l),baseName()+'.pdf','application/pdf');say('完成！已下載「'+baseName()+'.pdf」，共 '+l.length+' 頁（只含勾選的頁）。')})
$('split').onclick=()=>run(async()=>{
 const mode=$('mode').value,groups=[]
 if(mode==='1')pages.forEach(p=>groups.push([p]))
 if(mode==='n'){const n=Math.max(1,parseInt($('n').value)||1);for(let i=0;i<pages.length;i+=n)groups.push(pages.slice(i,i+n))}
 if(mode==='src'){const m=new Map();for(const p of pages){if(!m.has(p.src))m.set(p.src,[]);m.get(p.src).push(p)}groups.push(...m.values())}
 const b=baseName(),w=String(groups.length).length,files=[],used=new Set()
 for(let i=0;i<groups.length;i++){
  say('正在拆分：第 '+(i+1)+' / '+groups.length+' 份…')
  let name=mode==='src'?sources[groups[i][0].src].name.replace(/\.pdf$/i,''):b+'_'+String(i+1).padStart(w,'0')
  while(used.has(name))name+='_2';used.add(name)
  files.push({name:name+'.pdf',data:await build(groups[i])})
 }
 download(zip(files),b+'_拆分.zip','application/zip')
 say('完成！已下載「'+b+'_拆分.zip」，裡面有 '+files.length+' 個 PDF。打開壓縮檔就能看到。')
})

// ---------- 簡易壓縮檔（不壓縮，只打包） ----------
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})()
function crc32(d){let c=0xFFFFFFFF;for(let i=0;i<d.length;i++)c=CRC[(c^d[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
function zip(files){
 const enc=new TextEncoder(),parts=[],central=[];let off=0
 const now=new Date(),dt=((now.getHours()<<11)|(now.getMinutes()<<5)|(now.getSeconds()>>1)),dd=(((now.getFullYear()-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate())
 for(const f of files){
  const nm=enc.encode(f.name),crc=crc32(f.data),sz=f.data.length
  const h=new DataView(new ArrayBuffer(30))
  h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,0,true);h.setUint16(10,dt,true);h.setUint16(12,dd,true)
  h.setUint32(14,crc,true);h.setUint32(18,sz,true);h.setUint32(22,sz,true);h.setUint16(26,nm.length,true);h.setUint16(28,0,true)
  parts.push(new Uint8Array(h.buffer),nm,f.data)
  const c=new DataView(new ArrayBuffer(46))
  c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(10,0,true);c.setUint16(12,dt,true);c.setUint16(14,dd,true)
  c.setUint32(16,crc,true);c.setUint32(20,sz,true);c.setUint32(24,sz,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true)
  central.push(new Uint8Array(c.buffer),nm)
  off+=30+nm.length+sz
 }
 const csize=central.reduce((a,b)=>a+b.length,0),e=new DataView(new ArrayBuffer(22))
 e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,csize,true);e.setUint32(16,off,true)
 return new Blob([...parts,...central,new Uint8Array(e.buffer)])
}
refresh()
