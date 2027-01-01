'use strict';
const $=id=>document.getElementById(id),fields=['title','body','lang','day','slug','ref'],body=$('body'),panel=$('panel'),modal=$('modal'),mobile=matchMedia('(max-width:760px)');
const base='https://chaeng123.github.io',today=()=>new Date(Date.now()+32400000).toISOString().slice(0,10),uuid=()=>crypto.randomUUID();
const dir='/about/assets/writing/',column=700,most=50,sizes=[[280,'작게',56],[420,'중간',76],[560,'크게',90],[0,'꽉 차게']]; // column: 사이트 본문 폭(px), most: 한 글의 사진 수(api/desk.js와 같게), sizes: 폭(px)·이름·휴대폰 폭(%, style.css와 같게)
let doc,owner=false,timer,generation=0,busy=false,picked='';
function el(tag,txt='',cls=''){const n=document.createElement(tag);n.textContent=txt;n.className=cls;return n}
function say(s,err=false){$('state').textContent=s;$('state').className=err?'error':''}
function show(title){$('caption').textContent=title;panel.replaceChildren();if(!modal.open)modal.showModal();generation++;return generation}
function msg(t){panel.append(el('p',t))}
function link(label,url){const a=el('a',label,'primary action');a.href=url;a.target='_blank';a.rel='noopener noreferrer';panel.append(a)}
function button(label,fn,cls=''){const b=el('button',label,cls);b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){report(e)}finally{b.disabled=false}};return b}
function report(e){if(modal.open)panel.append(el('p',e.message,'warn'));else say(e.message,true)}
async function api(action,params={}){
 const r=await fetch('/api/desk',{method:'POST',headers:{'Content-Type':'application/json','X-Writing-Desk':'1'},body:JSON.stringify({action,...params})});
 const data=await r.json().catch(()=>({error:'서버 연결을 확인하세요.'}));
 if(r.status===401)setOwner(false);
 if(!r.ok||data.error)throw Error(data.error||'요청을 처리할 수 없습니다.');
 return data
}
function setOwner(v){owner=v;$('account').textContent=v?'로그아웃':'로그인'}
function login(){
 const id=show('GitHub로 로그인');
 msg('chaeng123 계정만 발행할 수 있습니다. 이 화면에서 직접 요청한 코드만 GitHub에 입력하세요.');
 panel.append(button('인증 코드 받기',async()=>{
  const data=await api('start');if(id!==generation||!modal.open)return;
  panel.replaceChildren();msg('아래 코드를 복사한 뒤 GitHub에서 Chaeng123 Writing Desk를 승인해 주세요. 완료하면 이 창으로 돌아오세요.');
  panel.append(el('h2',data.code),button('코드 복사',async()=>{await navigator.clipboard.writeText(data.code);msg('복사했습니다.')}));link('GitHub에서 승인 ↗','https://github.com/login/device');
  const end=Date.now()+data.expires*1000;let wait=Math.max(5,data.interval);
  while(modal.open&&generation===id){
   await new Promise(done=>setTimeout(done,wait*1000+350));if(!modal.open||generation!==id)return;
   if(Date.now()>=end)throw Error('코드가 만료되었습니다. 다시 로그인하세요.');
   const result=await api('poll');if(result.slow)wait+=5;
   if(result.owner){setOwner(true);if(generation===id)modal.close();say('chaeng123 로그인 완료');return}
  }
 },'primary'))
}
$('account').onclick=async()=>{if(!owner)return login();try{await api('logout');setOwner(false);say('로그아웃했습니다. 기기 초안은 유지됩니다.')}catch(e){report(e)}};
$('close').onclick=()=>modal.close();modal.onclose=()=>generation++;
const openDB=(name,store,keyPath)=>new Promise((resolve,reject)=>{const r=indexedDB.open(name,1);r.onupgradeneeded=()=>r.result.createObjectStore(store,{keyPath});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(Error('브라우저 저장 공간을 확인하세요.'))});
// 사진은 글과 따로 저장한다. 글자를 고칠 때마다 사진까지 다시 쓰지 않기 위해서다.
const db={notes:openDB('chlee-writing','notes','id'),photos:openDB('chlee-photos','photos','key')},saved=new WeakMap();
async function local(method,value,store='notes'){
 const d=await db[store];
 return new Promise((resolve,reject)=>{const tx=d.transaction(store,'readwrite'),r=tx.objectStore(store)[method](value);tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(Error('저장 공간이 부족합니다. 파일로 저장하세요.'))})
}
const photosOf=id=>IDBKeyRange.bound(id+'/',id+'0');
async function discard(id){await local('delete',id);await local('delete',photosOf(id),'photos')}
async function unpack(d){ // 예전 초안은 사진이 글 안에 들어 있다. 다음에 저장할 때 따로 옮겨진다.
 const album=new Map((await local('getAll',photosOf(d.id),'photos')).map(p=>[p.key,p])),files=[];
 for(const f of d.files||[]){
  const p=f.data?f:album.get(d.id+'/'+f.name);if(!p)continue;
  const file={...f,data:p.data};if(p.src)file.src=p.src;if(!f.data)saved.set(file,file.data);files.push(file)
 }
 return {...d,files}
}
function capture(){fields.forEach(k=>doc[k]=$(k).value);return doc}
async function save(){
 clearTimeout(timer);timer=null;capture();if(!doc.title&&!doc.body&&!doc.path&&!doc.files.length&&!doc.touched)return;
 const d=doc;d.touched=Date.now();
 for(const f of d.files){const data=f.data;if(saved.get(f)===data)continue;await local('put',{key:d.id+'/'+f.name,data,src:f.src},'photos');saved.set(f,data)}
 await local('put',{...d,files:d.files.map(({data,src,...f})=>f)});if(doc===d)say('기기에 저장됨')
}
function view(v){if(mobile.matches&&v==='both')v='edit';$('page').className=v;document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===v));if(v!=='edit')preview()}
function openDoc(d={}){
 clearTimeout(timer);forget(doc?.files||[]);picked='';doc={id:uuid(),lang:'ko',day:today(),files:[],extra:[],...d};fields.forEach(k=>$(k).value=doc[k]||'');
 $('day').disabled=$('slug').disabled=!!doc.path;$('settings').hidden=true;modal.close();view(mobile.matches?'edit':'both');render();say(doc.path?'게시된 글 수정':doc.touched?'초안 불러옴':'새 글')
}
// 본문 속 사진: ![사진](주소){: width="420"} — 사이트를 만드는 kramdown이 읽는 크기 표기. 바로 다음 줄의 *글*은 사진 아래 가운데에 놓이는 설명(style.css)
const PHOTO=/!\[([^\]\n]*)\]\((\/about\/assets\/[\w./-]+)\)(?:\{:([^}\n]*)\})?(?:\n\*([^*\n]+)\*(?=[ \t]*(?:\n|$)))?/g;
const markup=(m,attr,cap)=>'!['+m[1]+']('+m[2]+')'+(attr&&'{: '+attr+'}')+(cap?'\n*'+cap+'*':'');
const fileOf=url=>doc.files.find(f=>dir+f.name===url),used=()=>doc.files.filter(f=>body.value.includes(dir+f.name));
const widthOf=attr=>{const m=attr.match(/\bwidth="?([\d.]+)(%?)/);return m?m[2]?m[1]*column/100:+m[1]:0};
const faces=new WeakMap(),fresh=new Map(); // fresh: 방금 발행한 사진은 배포가 끝날 때까지 이 브라우저의 사본을 보여준다
function face(f){
 let u=faces.get(f);
 if(u?.data!==f.data){forget([f]);u={data:f.data,url:URL.createObjectURL(new Blob([Uint8Array.from(atob(f.data),c=>c.charCodeAt(0))],{type:'image/jpeg'}))};faces.set(f,u)}
 return u.url
}
function forget(files){for(const f of files)if(faces.has(f)){URL.revokeObjectURL(faces.get(f).url);faces.delete(f)}}
function source(url){const f=fileOf(url);return f?face(f):fresh.get(url)||(/^\/about\/assets\/[\w./-]+$/.test(url)?base+url:'')}
let shots=new Map(),before=new Map(); // 다시 그릴 때 같은 <img>를 써서 깜빡이거나 화면이 튀지 않게 한다
function photo(url,src,alt,w){
 const box=el('span','','shot'),pic=el('button','','pic');let img=before.get(src);before.delete(src);
 if(!img){img=el('img');img.src=src;img.onerror=()=>shots.delete(src)}
 shots.set(src,img);img.alt=alt;pic.title='크기·설명·자르기';pic.append(img);pic.onclick=()=>pick(picked===url?'':url);
 if(w){const phone=mobile.matches&&sizes.find(s=>s[0]===w)?.[2];pic.style.width=phone?phone+'%':mobile.matches?w+'px':w/column*100+'%'}
 if(url===picked){box.classList.add('on');box.append(photoBar(url,w))}
 box.dataset.url=url;box.append(pic);return box
}
function photoBar(url,w){
 const bar=el('span','','photobar'),group=el('span','','switch');
 for(const [px,label] of sizes){const b=button(label,()=>resize(url,px));b.setAttribute('aria-pressed',px===w);group.append(b)}
 bar.append(group,button('설명',()=>caption(url)),button('자르기·회전',()=>crop(url)),button('빼기',()=>drop(url),'warn'));return bar
}
function settle(whole){const on=document.querySelector('.shot.on'),r=on?.getBoundingClientRect();if(r&&(r.top<0||whole&&r.bottom>innerHeight))on.scrollIntoView()}
function pick(url,jump){
 picked=url;if(jump&&$('page').className==='edit')view('preview');else preview();
 const loaded=i=>i.complete||new Promise(done=>['load','error'].forEach(t=>i.addEventListener(t,done,{once:true})));
 if(url&&jump)Promise.all([...shots.values()].map(loaded)).then(()=>settle(true))
}
function rewrite(url,fn){
 for(const m of [...body.value.matchAll(PHOTO)].filter(m=>m[2]===url).reverse())body.setRangeText(fn(m),m.index,m.index+m[0].length,'preserve');
 changed()
}
function resize(url,px){
 rewrite(url,m=>{const rest=(m[3]||'').replace(/(^|\s)width="?[\d.]+%?"?/,'').trim(),attr=[px&&'width="'+px+'"',rest].filter(Boolean).join(' ');return markup(m,attr,m[4])});
 settle();document.querySelector('.photobar [aria-pressed=true]')?.focus({preventScroll:true})
}
function caption(url){
 show('사진 설명');
 const label=el('label','사진 아래 가운데에 작은 글씨로 들어갑니다.'),input=el('input');input.maxLength=200;input.placeholder='비워 두면 설명을 넣지 않습니다';
 input.value=[...body.value.matchAll(PHOTO)].find(m=>m[2]===url)?.[4]||'';label.append(input);
 const done=()=>{const text=input.value.trim().replaceAll('*','∗');modal.close();rewrite(url,m=>markup(m,(m[3]||'').trim(),text))};
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229)done()}; // 한글을 조합하는 중의 Enter는 무시
 panel.append(label,button('취소',()=>modal.close()),button('넣기',done,'primary'));input.focus()
}
function drop(url){
 if(!confirm('이 사진을 글에서 뺄까요?'))return;
 const f=fileOf(url);if(f){doc.files=doc.files.filter(x=>x!==f);forget([f]);local('delete',doc.id+'/'+f.name,'photos').catch(report)}
 picked='';rewrite(url,()=>'')
}
function jpeg(c){let q=.85,data;do{data=c.toDataURL('image/jpeg',q).split(',')[1];q-=.1}while(data.length>3800000&&q>.2);return data} // 한 장이 Vercel 요청 한도(4.5MB)를 넘지 않게
async function crop(url){
 const f=fileOf(url),from=f?f.from:url,id=show('사진 자르기·회전'),img=new Image();msg('사진을 불러오는 중…');
 if(from){img.crossOrigin='anonymous';img.src=base+from}else img.src='data:image/jpeg;base64,'+(f.src||f.data);
 const ok=await img.decode().then(()=>true,()=>false);if(id!==generation||!modal.open)return;
 panel.replaceChildren();if(!ok)return msg('사진을 불러오지 못했습니다. 방금 발행했다면 배포가 끝난 뒤 다시 시도하세요.');
 let {turn=0,box={x:0,y:0,w:1,h:1}}=f?.edit||{},ratio=0; // box: 돌린 사진에서 남길 부분(0~1)
 const W=img.naturalWidth,H=img.naturalHeight,stage=el('div','','crop'),frame=el('div','','frame'),group=el('span','','switch'),c=el('canvas'),ctx=c.getContext('2d');
 const clamp=(v,a,b)=>Math.min(Math.max(v,a),b),least=.15,slope=()=>ratio*c.height/c.width;
 const place=()=>{for(const [k,v] of [['left',box.x],['top',box.y],['width',box.w],['height',box.h]])frame.style[k]=v*100+'%'};
 const draw=()=>{c.width=turn%2?H:W;c.height=turn%2?W:H;ctx.translate(c.width/2,c.height/2);ctx.rotate(turn*Math.PI/2);ctx.drawImage(img,-W/2,-H/2);stage.style.setProperty('--r',c.width/c.height)};
 const shape=r=>{
  ratio=r;for(const b of group.children)b.setAttribute('aria-pressed',+b.dataset.r===r);
  if(r){const k=slope(),w=Math.min(1,k),h=w/k;box={x:clamp(box.x+(box.w-w)/2,0,1-w),y:clamp(box.y+(box.h-h)/2,0,1-h),w,h}}
  place()
 };
 const move=(a,corner,dx,dy)=>{
  if(!corner)return {...a,x:clamp(a.x+dx,0,1-a.w),y:clamp(a.y+dy,0,1-a.h)};
  const L=corner.includes('w'),T=corner.includes('n'),X=L?a.x+a.w:a.x,Y=T?a.y+a.h:a.y,mw=L?X:1-X,mh=T?Y:1-Y; // X,Y: 움직이지 않는 맞은편 모서리
  let w=clamp(a.w+(L?-dx:dx),least,mw),h=clamp(a.h+(T?-dy:dy),least,mh);
  if(ratio){const k=slope();w=clamp(Math.max(w,h*k),least*Math.max(1,k),Math.min(mw,mh*k));h=w/k}
  return {x:L?X-w:X,y:T?Y-h:Y,w,h}
 };
 for(const h of ['nw','ne','sw','se']){const i=el('i');i.dataset.h=h;frame.append(i)}
 frame.tabIndex=0;frame.setAttribute('role','group');frame.setAttribute('aria-label','남길 부분. 방향키로 옮기고 Shift+방향키로 크기를 바꿉니다.');
 frame.onpointerdown=e=>{
  e.preventDefault();frame.focus({preventScroll:true});frame.setPointerCapture(e.pointerId);
  const a=box,corner=e.target.dataset.h,r=stage.getBoundingClientRect();
  frame.onpointermove=m=>{box=move(a,corner,(m.clientX-e.clientX)/r.width,(m.clientY-e.clientY)/r.height);place()}
 };
 frame.onpointerup=frame.onpointercancel=()=>frame.onpointermove=null;
 frame.onkeydown=e=>{const d={ArrowLeft:[-.01,0],ArrowRight:[.01,0],ArrowUp:[0,-.01],ArrowDown:[0,.01]}[e.key];if(d){e.preventDefault();box=move(box,e.shiftKey&&'se',...d);place()}};
 for(const [r,label] of [[0,'자유'],[1,'1:1'],[4/3,'4:3'],[3/4,'3:4'],[16/9,'16:9']]){const b=button(label,()=>shape(r));b.dataset.r=r;group.append(b)}
 const tools=el('div','','croptools'),end=el('div','','croptools');stage.append(c,frame);
 tools.append(group,button('↻ 회전',()=>{turn=(turn+1)%4;box={x:1-box.y-box.h,y:box.x,w:box.h,h:box.w};draw();shape(0)}));
 end.append(button('처음 상태로',()=>{turn=0;box={x:0,y:0,w:1,h:1};draw();shape(0)}),el('span','','grow'),button('취소',()=>modal.close()),button('적용',()=>{
  const whole=!turn&&box.w>.999&&box.h>.999;
  if(whole&&from){if(f){doc.files=doc.files.filter(x=>x!==f);picked=from;rewrite(url,m=>m[0].replace(url,from))}return modal.close()}
  let data=f?.src||f?.data;
  if(!whole){const out=el('canvas');out.width=Math.round(box.w*c.width);out.height=Math.round(box.h*c.height);out.getContext('2d').drawImage(c,-Math.round(box.x*c.width),-Math.round(box.y*c.height));data=jpeg(out)}
  const edit=whole?undefined:{turn,box};
  if(f){if(!from)f.src??=f.data;Object.assign(f,{data,edit});modal.close();return changed()}
  if(used().length>=most)throw Error('사진은 한 글에 '+most+'장까지 넣을 수 있습니다.');
  const name=uuid()+'.jpg';doc.files.push({name,data,from,edit});picked=dir+name;modal.close();rewrite(url,m=>m[0].replace(url,picked))
 },'primary'));
 panel.append(stage,tools);msg(from?'새로 자른 사진으로 바뀌지만, 이미 공개한 원본은 GitHub에 남습니다.':'잘라낸 부분은 이 브라우저에만 남고 발행되지 않습니다.');panel.lastChild.className=from?'warn':'hint';panel.append(end);
 draw();shape(0)
}
function inline(node,str){
 for(const part of str.split(/(!?\[[^\]\n]*\]\([^)\n]+\)(?:\{:[^}\n]*\})?|\*\*[^*\n]+\*\*|\*[^*\n]+\*|\x60[^\x60\n]+\x60)/g)){
  if(!part)continue;
  const m=part.match(/^(!?)\[([^\]]*)\]\(([^)]+)\)(?:\{:([^}]*)\})?$/);
  if(m&&m[1]){const src=source(m[3]);node.append(src?photo(m[3],src,m[2],widthOf(m[4]||'')):el('small','사진 · '+m[2]))}
  else if(m&&/^https?:\/\//i.test(m[3])){const a=el('a',m[2]);a.href=m[3];a.rel='noopener noreferrer';a.target='_blank';node.append(a)}
  else if(part.startsWith('**')&&part.endsWith('**'))node.append(el('strong',part.slice(2,-2)));
  else if(part.startsWith('*')&&part.endsWith('*'))node.append(el('em',part.slice(1,-1)));
  else if(part.startsWith(String.fromCharCode(96))&&part.endsWith(String.fromCharCode(96)))node.append(el('code',part.slice(1,-1)));
  else node.append(part)
 }
}
function preview(){
 $('dateLine').textContent=$('day').value.replaceAll('-','.')+'  /  '+$('lang').value.toUpperCase();$('heading').textContent=$('title').value||'제목 미리보기';
 const root=$('render');root.replaceChildren();before=shots;shots=new Map();let pre,ul,shot,para;
 for(const line of body.value.split('\n')){
  const above=shot,open=para;shot=para=null;
  if(/^\x60{3}/.test(line)){if(pre)pre=null;else{pre=el('pre');root.append(pre)}continue}
  if(pre){pre.append(line+'\n');continue}
  if(above&&/^\*[^*]+\*[ \t]*$/.test(line)){const cap=el('em','','cap'),url=above.dataset.url;inline(cap,line.trim().slice(1,-1));cap.title='설명 고치기';cap.onclick=e=>{if(!e.target.closest('a'))caption(url)};above.append(cap);para=open;continue}
  const m=line.match(/^(#{1,4}|>|[-*])\s+(.*)/);if(m&&['-','*'].includes(m[1])){if(!ul){ul=el('ul');root.append(ul)}const li=el('li');inline(li,m[2]);ul.append(li);continue}
  ul=null;if(!line.trim())continue;
  const block=!m&&open||el(!m?'p':m[1]==='>'?'blockquote':'h'+m[1].length);if(block===open)block.append(el('br'));else root.append(block);
  inline(block,m?m[2]:line);if(!m)para=block;if(block.lastChild?.className?.startsWith('shot'))shot=block.lastChild
 }
}
let strip='';
function render(){
 capture();$('count').textContent=body.value.length.toLocaleString()+'자';
 const urls=[...new Set([...body.value.matchAll(PHOTO)].map(m=>m[2]))].filter(source),key=urls.map(source).join();
 if(key!==strip){
  strip=key;$('images').replaceChildren(...urls.map(url=>{const b=button('',()=>pick(url,true)),img=el('img');b.title='크기·설명·자르기';img.src=source(url);img.alt='첨부 사진';b.append(img);return b}));
  if(urls.length)$('images').append(el('small','사진 '+urls.length+'장 · 누르면 크기를 바꾸거나 설명을 달고 자를 수 있습니다.'))
 }
 if($('page').className!=='edit')preview()
}
function changed(){render();say('저장 중…');clearTimeout(timer);timer=setTimeout(()=>save().catch(report),500)}
fields.forEach(k=>$(k).oninput=changed);
$('save').onclick=()=>save().catch(report);$('options').onclick=()=>$('settings').hidden=!$('settings').hidden;
$('fresh').onclick=async()=>{try{await save();openDoc();$('title').focus()}catch(e){report(e)}};
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>view(b.dataset.view));
mobile.onchange=()=>view(mobile.matches?'edit':'both');
document.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();save().catch(report)}else if(e.key==='Escape'&&picked&&!modal.open)pick('')};
$('preview').onclick=e=>{if(picked&&!e.target.closest('.shot'))pick('')};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&doc&&timer)save().catch(report)});
function insert(s){body.setRangeText(s,body.selectionStart,body.selectionEnd,'end');body.focus();changed()}
document.querySelectorAll('[data-md]').forEach(b=>b.onclick=()=>{
 const text=body.value.slice(body.selectionStart,body.selectionEnd),k=b.dataset.md,q=String.fromCharCode(96),v=text||'내용';
 if(k==='link'){const url=prompt('링크 주소','https://');if(url&&/^https?:\/\/[^\s)]+$/i.test(url))insert('['+(text||'링크')+']('+url+')');return}
 const line=body.selectionStart&&body.value[body.selectionStart-1]!=='\n'?'\n\n':'';
 insert({heading:line+'## '+(text||'소제목')+'\n\n',quote:line+'> '+v+'\n\n',list:line+'- '+v+'\n',bold:'**'+v+'**',italic:'*'+v+'*',code:q+v+q}[k])
});
async function attach(files){
 const id=doc.id;let n=0,missed=0;
 for(const f of files){
  if(used().length>=most)throw Error('사진은 한 글에 '+most+'장까지 넣을 수 있습니다.');
  if(files.length>1)say('사진 넣는 중 '+ ++n+' / '+files.length);
  const bmp=/^image\/(png|jpeg|webp)$/.test(f.type)&&f.size<=18000000&&await createImageBitmap(f).catch(()=>null);
  if(!bmp){missed++;continue}
  const c=document.createElement('canvas'),scale=Math.min(1,1600/Math.max(bmp.width,bmp.height));c.width=Math.round(bmp.width*scale);c.height=Math.round(bmp.height*scale);
  const ctx=c.getContext('2d');ctx.imageSmoothingQuality='high';ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bmp,0,0,c.width,c.height);bmp.close();
  if(id!==doc.id)return;
  const name=uuid()+'.jpg',head=body.value.slice(0,body.selectionStart),gap=!head||head.endsWith('\n\n')?'':head.endsWith('\n')?'\n':'\n\n';
  doc.files.push({name,data:jpeg(c)});insert(gap+'![사진]('+dir+name+')'+(c.height>c.width?'{: width="420"}':'')+'\n\n') // 세로 사진은 화면을 다 채우지 않게 중간 크기로 시작
 }
 if(missed)throw Error(missed+'장은 넣지 못했습니다. 18MB 이하의 JPG, PNG, WebP를 선택하세요.')
}
$('photo').onclick=()=>$('files').click();$('files').onchange=e=>{attach([...e.target.files]).catch(report);e.target.value=''};
body.ondragover=e=>e.preventDefault();body.ondrop=e=>{if(e.dataTransfer.files.length){e.preventDefault();attach([...e.dataTransfer.files]).catch(report)}};
body.onpaste=e=>{if(e.clipboardData.files.length){e.preventDefault();attach([...e.clipboardData.files]).catch(report)}};
function payload(){
 capture();const title=doc.title.trim(),slug=doc.slug.trim()||'note-'+doc.id.slice(0,10);
 if(!title||!doc.body.trim())throw Error('제목과 본문을 입력하세요.');
 if(!doc.day||doc.day>today())throw Error('작성일은 오늘 또는 이전 날짜로 설정하세요.');
 if(!/^[a-z0-9][a-z0-9_-]{0,75}$/.test(slug)||doc.ref&&!/^[a-zA-Z0-9_-]+$/.test(doc.ref))throw Error('글 설정에서 주소와 번역 이름을 확인하세요. 영문 소문자, 숫자, -와 _만 쓸 수 있습니다.');
 if(/[<>]|\{[{%]/.test(title)||/\{[{%]|<\/?(?:script|iframe|object|embed|style|form|meta|link)\b/i.test(doc.body))throw Error('HTML 실행 태그나 Liquid 명령은 사용할 수 없습니다.');
 const path=doc.path||'_posts/'+doc.day+'-'+slug+'.md';
 const text=['---','title: '+JSON.stringify(title),'lang: '+doc.lang,...(doc.ref?['ref: '+JSON.stringify(doc.ref)]:[]),...doc.extra,'---','',doc.body.trimEnd(),''].join('\n');
 return {text,path,files:used(),sha:doc.sha||''}
}
function parse(path,d){
 const m=d.text.replaceAll('\r\n','\n').match(/^---\n([\s\S]*?)\n---\n+([\s\S]*)$/);if(!m)throw Error('이 글은 GitHub에서 직접 편집해 주세요.');
 const item={id:uuid(),path,sha:d.sha,body:m[2],extra:[],day:path.slice(7,17),slug:path.slice(18,-3)};
 for(const line of m[1].split('\n')){
  const field=line.match(/^(title|lang|ref):\s*(.*)$/);if(!field){item.extra.push(line);continue}
  const val=field[2];item[field[1]]=val.startsWith('"')?JSON.parse(val):val.replace(/^'|'$/g,'')
 }
 return item
}
$('export').onclick=()=>{
 try{const d=payload();let text=d.text;for(const f of d.files)text=text.replaceAll(dir+f.name,'data:image/jpeg;base64,'+f.data);
 const a=el('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/markdown'}));a.download=d.path.slice(7);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }catch(e){report(e)}
};
const sent=new WeakMap();
async function upload(files,line){ // 사진을 한 장씩 보낸다. 중간에 끊기면 다시 발행할 때 남은 사진만 보낸다.
 const out=[];
 for(const f of files){
  if(!modal.open)break;
  line.textContent='사진 올리는 중 '+(out.length+1)+' / '+files.length;
  if(sent.get(f)?.data!==f.data)sent.set(f,{data:f.data,blob:(await api('photo',{data:f.data})).blob});
  out.push({name:f.name,blob:sent.get(f).blob})
 }
 return out
}
async function arrive(path,commit,at){ // 사이트는 만들 때마다 style.css 뒤에 그 시각(초)을 붙인다(_layouts/default.html). 이번 커밋보다 늦은 시각이 보이면 새 글이 올라간 것이다.
 const id=show('GitHub에 저장했습니다'),url=base+'/about/posts/'+path.slice(7,17).replaceAll('-','/')+'/'+path.slice(18,-3)+'/',line=el('p','사이트에 반영하는 중입니다. 보통 1분쯤 걸리고, 이 창은 닫아도 됩니다.');
 line.setAttribute('role','status');panel.append(line);link('배포 확인','https://github.com/chaeng123/about/commit/'+commit);
 const latest=()=>url+'?v='+Date.now(); // 브라우저가 최대 10분 동안 보여주는 예전 화면을 건너뛴다
 let live=false;const since=Date.parse(at)||Date.now();
 for(let i=0;i<36&&!live;i++){
  await new Promise(done=>setTimeout(done,5000));
  live=await fetch(latest(),{cache:'no-store'}).then(async r=>r.ok&&(await r.text()).match(/style\.css\?v=(\d+)/)?.[1]*1000>since,()=>false)
 }
 if(id!==generation||!modal.open){if(live)say('발행한 글이 사이트에 반영됐습니다.');return}
 line.textContent=live?'사이트에 반영됐습니다.':'아직 반영을 확인하지 못했습니다. 잠시 뒤 글 보기를 눌러 주세요.';
 link('글 보기 ↗',latest());const a=panel.lastChild;a.onclick=()=>{a.href=latest()}
}
$('publish').onclick=async()=>{
 if(!owner)return login();
 try{
  const d=payload();await save();
  show(doc.path?'수정한 글 공개':'새 글 공개');
  msg(doc.title);msg(d.path+' · 사진 '+d.files.length+'장 추가');
  msg('본문과 사진은 GitHub에 공개되며 삭제한 뒤에도 커밋 기록에 남습니다. 환자 정보와 내부 자료가 없는지 확인하세요.');
  const line=el('p'),cancel=button('취소',()=>modal.close());line.setAttribute('role','status');
  panel.append(line,cancel,button('공개 발행',async()=>{
   busy=true;$('close').disabled=true;
   try{
    const files=await upload(d.files,line);if(!modal.open)return say('발행을 취소했습니다.');
    cancel.disabled=true;line.textContent='글 올리는 중…';
    const r=await api('save',{...d,files});for(const f of d.files)fresh.set(dir+f.name,face(f));doc.path=d.path;doc.sha=r.sha;doc.slug=d.path.slice(18,-3);$('slug').value=doc.slug;$('slug').disabled=$('day').disabled=true;doc.files=[];picked='';render();
    await discard(doc.id);doc.touched=0;say('GitHub 저장 완료');
    arrive(d.path,r.commit,r.at)
   }catch(e){line.textContent='';throw e}finally{busy=false;cancel.disabled=$('close').disabled=false}
  },'primary'))
 }catch(e){report(e)}
};
modal.oncancel=e=>{if(busy)e.preventDefault()};
$('library').onclick=async()=>{
 try{
  if(timer)await save();
  const g=show('내 글');msg('이 브라우저에 저장된 초안');
  const ls=await local('getAll');if(g!==generation)return;
  if(!ls.length)msg('저장된 초안이 없습니다.');
  for(const d of ls.sort((a,b)=>b.touched-a.touched)){
   const row=el('div','','entry');row.append(button(d.title||'제목 없음',async()=>openDoc(await unpack(d))),el('small',d.day),button('삭제',async()=>{if(confirm('이 기기의 초안을 삭제할까요?')){await discard(d.id);row.remove();if(doc.id===d.id)openDoc()}},'warn'));panel.append(row)
  }
  if(!owner){panel.append(button('GitHub 로그인 후 게시글 관리',login,'primary'));return}
  msg('GitHub 게시글');
  const data=await api('list');if(g!==generation)return;
  for(const path of data.posts){
   const row=el('div','','entry');row.append(button(path.slice(7,-3),async()=>{const r=await api('read',{path});if(g===generation)openDoc(parse(path,r))}),button('삭제',async()=>{
    const r=await api('read',{path});if(!confirm('공개 글을 삭제할까요? 사진과 이전 커밋은 남습니다.\n'+path))return;
    await api('delete',{path,sha:r.sha});row.remove();if(doc.path===path)openDoc();say('삭제 반영 중')
   },'warn'));panel.append(row)
  }
 }catch(e){report(e)}
};
openDoc();
api('session').then(d=>setOwner(d.owner)).catch(()=>setOwner(false));
