'use strict';
const $=id=>document.getElementById(id),fields=['title','body','lang','day','slug','ref'],body=$('body'),panel=$('panel'),modal=$('modal'),mobile=matchMedia('(max-width:760px)');
const base='https://chaeng123.github.io',today=()=>new Date(Date.now()+32400000).toISOString().slice(0,10),uuid=()=>crypto.randomUUID();
let doc,owner=false,timer,generation=0,busy=false;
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
const db=new Promise((resolve,reject)=>{const r=indexedDB.open('chlee-writing',1);r.onupgradeneeded=()=>r.result.createObjectStore('notes',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(Error('브라우저 저장 공간을 확인하세요.'))});
async function local(method,value){
 const d=await db;
 return new Promise((resolve,reject)=>{const tx=d.transaction('notes','readwrite'),s=tx.objectStore('notes'),r=method==='getAll'?s.getAll():s[method](value);tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(Error('저장 공간이 부족합니다. 파일로 저장하세요.'))})
}
function capture(){fields.forEach(k=>doc[k]=$(k).value);return doc}
async function save(){
 clearTimeout(timer);timer=null;capture();if(!doc.title&&!doc.body&&!doc.path&&!doc.files.length&&!doc.touched)return;
 doc.touched=Date.now();const id=doc.id;await local('put',structuredClone(doc));if(doc.id===id)say('기기에 저장됨')
}
function view(v){if(mobile.matches&&v==='both')v='edit';$('page').className=v;document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===v));if(v!=='edit')preview()}
function openDoc(d={}){
 clearTimeout(timer);doc={id:uuid(),lang:'ko',day:today(),files:[],extra:[],...d};fields.forEach(k=>$(k).value=doc[k]||'');
 $('day').disabled=$('slug').disabled=!!doc.path;$('settings').hidden=true;modal.close();view(mobile.matches?'edit':'both');render();say(doc.path?'게시된 글 수정':doc.touched?'초안 불러옴':'새 글')
}
function inline(node,str){
 for(const part of str.split(/(!?\[[^\]\n]*\]\([^)\n]+\)|\*\*[^*\n]+\*\*|\*[^*\n]+\*|\x60[^\x60\n]+\x60)/g)){
  if(!part)continue;
  const m=part.match(/^(!?)\[([^\]]*)\]\(([^)]+)\)$/);
  if(m&&m[1]){
   const f=doc.files.find(x=>m[3]==='/about/assets/writing/'+x.name);
   if(f||/^\/about\/assets\/[\w./-]+$/.test(m[3])){const img=el('img');img.alt=m[2];img.src=f?'data:image/jpeg;base64,'+f.data:base+m[3];node.append(img)}else node.append(el('small','사진 · '+m[2]))
  }else if(m&&/^https?:\/\//i.test(m[3])){const a=el('a',m[2]);a.href=m[3];a.rel='noopener noreferrer';a.target='_blank';node.append(a)}
  else if(part.startsWith('**')&&part.endsWith('**'))node.append(el('strong',part.slice(2,-2)));
  else if(part.startsWith('*')&&part.endsWith('*'))node.append(el('em',part.slice(1,-1)));
  else if(part.startsWith(String.fromCharCode(96))&&part.endsWith(String.fromCharCode(96)))node.append(el('code',part.slice(1,-1)));
  else node.append(part)
 }
}
function preview(){
 $('dateLine').textContent=$('day').value.replaceAll('-','.')+'  /  '+$('lang').value.toUpperCase();$('heading').textContent=$('title').value||'제목 미리보기';
 const root=$('render');root.replaceChildren();let pre,ul;
 for(const line of body.value.split('\n')){
  if(/^\x60{3}/.test(line)){if(pre)pre=null;else{pre=el('pre');root.append(pre)}continue}
  if(pre){pre.append(line+'\n');continue}
  const m=line.match(/^(#{1,4}|>|[-*])\s+(.*)/);if(m&&['-','*'].includes(m[1])){if(!ul){ul=el('ul');root.append(ul)}const li=el('li');inline(li,m[2]);ul.append(li);continue}
  ul=null;if(!line.trim())continue;
  const block=el(!m?'p':m[1]==='>'?'blockquote':'h'+m[1].length);inline(block,m?m[2]:line);root.append(block)
 }
}
function render(){
 capture();$('count').textContent=body.value.length.toLocaleString()+'자';$('images').replaceChildren();
 for(const f of doc.files){const url='/about/assets/writing/'+f.name;if(!doc.body.includes(url))continue;
 const b=button('',()=>{body.value=body.value.replaceAll('![사진]('+url+')','');doc.files=doc.files.filter(x=>x!==f);changed()});b.title='사진 제거';const img=el('img');img.src='data:image/jpeg;base64,'+f.data;img.alt='첨부 사진';b.append(img,' ×');$('images').append(b)}
 if($('page').className!=='edit')preview()
}
function changed(){render();say('저장 중…');clearTimeout(timer);timer=setTimeout(()=>save().catch(report),500)}
fields.forEach(k=>$(k).oninput=changed);
$('save').onclick=()=>save().catch(report);$('options').onclick=()=>$('settings').hidden=!$('settings').hidden;
$('fresh').onclick=async()=>{try{await save();openDoc();$('title').focus()}catch(e){report(e)}};
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>view(b.dataset.view));
mobile.onchange=()=>view(mobile.matches?'edit':'both');
document.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();save().catch(report)}};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&doc&&timer)save().catch(report)});
function insert(s){body.setRangeText(s,body.selectionStart,body.selectionEnd,'end');body.focus();changed()}
document.querySelectorAll('[data-md]').forEach(b=>b.onclick=()=>{
 const text=body.value.slice(body.selectionStart,body.selectionEnd),k=b.dataset.md,q=String.fromCharCode(96),v=text||'내용';
 if(k==='link'){const url=prompt('링크 주소','https://');if(url&&/^https?:\/\/[^\s)]+$/i.test(url))insert('['+(text||'링크')+']('+url+')');return}
 const line=body.selectionStart&&body.value[body.selectionStart-1]!=='\n'?'\n\n':'';
 insert({heading:line+'## '+(text||'소제목')+'\n\n',quote:line+'> '+v+'\n\n',list:line+'- '+v+'\n',bold:'**'+v+'**',italic:'*'+v+'*',code:q+v+q}[k])
});
async function attach(files){
 const id=doc.id;
 for(const f of files){
  if(!/^image\/(png|jpeg|webp)$/.test(f.type)||f.size>18000000)throw Error('18MB 이하의 JPG, PNG, WebP를 선택하세요.');
  const bmp=await createImageBitmap(f),c=document.createElement('canvas'),scale=Math.min(1,1600/Math.max(bmp.width,bmp.height));c.width=Math.round(bmp.width*scale);c.height=Math.round(bmp.height*scale);
  const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bmp,0,0,c.width,c.height);bmp.close();
  if(id!==doc.id)return;
  const name=uuid()+'.jpg',data=c.toDataURL('image/jpeg',.85).split(',')[1];
  if(doc.files.length>=12||doc.files.reduce((n,x)=>n+x.data.length,data.length)>3500000)throw Error('사진 용량 한도를 넘었습니다. 사진 수를 줄여 주세요.');
  doc.files.push({name,data});insert('\n\n![사진](/about/assets/writing/'+name+')\n\n')
 }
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
 return {text,path,files:doc.files.filter(f=>doc.body.includes('/about/assets/writing/'+f.name)),sha:doc.sha||''}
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
 try{const d=payload();let text=d.text;for(const f of d.files)text=text.replaceAll('/about/assets/writing/'+f.name,'data:image/jpeg;base64,'+f.data);
 const a=el('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/markdown'}));a.download=d.path.slice(7);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }catch(e){report(e)}
};
$('publish').onclick=async()=>{
 if(!owner)return login();
 try{
  const d=payload();await save();
  show(doc.path?'수정한 글 공개':'새 글 공개');
  msg(doc.title);msg(d.path+' · 사진 '+d.files.length+'장 추가');
  msg('본문과 사진은 GitHub에 공개되며 삭제한 뒤에도 커밋 기록에 남습니다. 환자 정보와 내부 자료가 없는지 확인하세요.');
  panel.append(button('취소',()=>modal.close()),button('공개 발행',async()=>{
   busy=true;$('close').disabled=true;
   try{
    const r=await api('save',d);doc.path=d.path;doc.sha=r.sha;doc.slug=d.path.slice(18,-3);$('slug').value=doc.slug;$('slug').disabled=$('day').disabled=true;doc.files=[];render();
    await local('delete',doc.id);doc.touched=0;say('GitHub 저장 완료');
    show('GitHub에 저장했습니다');msg('배포가 끝나면 글 목록에 표시됩니다.');link('배포 확인','https://github.com/chaeng123/about/commit/'+r.commit);link('글 목록 ↗',base+'/about/'+(doc.lang==='en'?'en/':'')+'posts/')
   }finally{busy=false;$('close').disabled=false}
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
   const row=el('div','','entry');row.append(button(d.title||'제목 없음',()=>openDoc(d)),el('small',d.day),button('삭제',async()=>{if(confirm('이 기기의 초안을 삭제할까요?')){await local('delete',d.id);row.remove();if(doc.id===d.id)openDoc()}},'warn'));panel.append(row)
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
