const client_id='Iv23liynZdqZABQYyb0g', repo='/repos/chaeng123/about', owner=71381080;
const fail=(status,error)=>{throw Object.assign(new Error(error),{status})};
const pathOK=/^_posts\/\d{4}-\d\d-\d\d-[a-z0-9][a-z0-9_-]{0,90}\.md$/;
async function oauth(endpoint,params){
 const r=await fetch('https://github.com/login/'+endpoint,{method:'POST',headers:{Accept:'application/json'},body:new URLSearchParams({client_id,...params}),redirect:'error'});
 if(!r.ok)fail(502,'GitHub 인증 요청 실패. 잠시 후 다시 시도하세요.');
 return r.json()
}
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 const send=data=>res.status(200).json(data);
 const cookie=(k,v,age)=>res.setHeader('Set-Cookie','__Host-'+k+'='+encodeURIComponent(v)+'; Path=/; Max-Age='+age+'; Secure; HttpOnly; SameSite=Strict');
 try{
  if(req.method!=='POST'||req.headers.origin!=='https://'+req.headers.host||req.headers['x-writing-desk']!=='1'||!req.headers['content-type']?.startsWith('application/json'))fail(403,'허용되지 않은 요청입니다.');
  const {action,path,sha,files=[],text}=req.body;
  const get=k=>decodeURIComponent(req.cookies?.['__Host-'+k]||'');
  let token=get('writer');
  if(action==='logout'){cookie('writer','',0);return send({ok:true})}
  if(action==='start'){
   const d=await oauth('device/code',{});
   if(!d.device_code)fail(429,'GitHub 로그인 요청을 잠시 후 다시 시도하세요.');
   cookie('pending',d.device_code,d.expires_in);
   return send({code:d.user_code,interval:d.interval||5,expires:d.expires_in});
  }
  if(action==='poll'){
   if(!get('pending'))fail(401,'로그인을 다시 시작하세요.');
   const d=await oauth('oauth/access_token',{grant_type:'urn:ietf:params:oauth:grant-type:device_code',device_code:get('pending')});
   if(['authorization_pending','slow_down'].includes(d.error))return send({pending:true,slow:d.error==='slow_down'});
   if(!d.access_token)fail(401,'승인이 취소되었거나 만료되었습니다.');
   token=d.access_token;
  }
  if(!token)fail(401,'GitHub 로그인이 필요합니다.');
  async function gh(url,method='GET',data){
   const r=await fetch('https://api.github.com'+url,{method,headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json','User-Agent':'Chaeng123-Writing-Desk'},body:data?JSON.stringify(data):undefined,redirect:'error'});
   if(!r.ok)fail(r.status,r.status===401?'다시 로그인하세요.':r.status===403?'GitHub 저장소 권한을 확인하세요.':r.status===404?'글 또는 저장소를 찾을 수 없습니다.':[409,422].includes(r.status)?'저장소가 변경되었거나 파일 이름이 겹칩니다. 내 글에서 확인하세요.':'GitHub 요청 실패 ('+r.status+')');
   return r.json()
  }
  if((await gh('/user')).id!==owner)fail(403,'사이트 소유자만 이용할 수 있습니다.');
  if(action==='poll'||action==='session'){
   const info=await gh(repo);
   if(!info.permissions?.push)fail(403,'about 저장소 쓰기 권한이 없습니다.');
   if(action==='poll')cookie('writer',token,4*3600);
   return send({owner:true})
  }
  if(action==='list'){
   const ls=await gh(repo+'/contents/_posts?ref=main');
   return send({posts:ls.filter(x=>pathOK.test(x.path)).map(x=>x.path).sort().reverse()})
  }
  const photo=async data=>{
   if(typeof data!=='string'||!data.startsWith('/9j/'))fail(400,'첨부 사진을 확인하세요.');
   return (await gh(repo+'/git/blobs','POST',{content:data,encoding:'base64'})).sha
  };
  if(action==='photo')return send({blob:await photo(req.body.data)}); // 사진은 한 장씩 먼저 받고, save에서 글과 함께 커밋한다
  if(typeof path!=='string'||!pathOK.test(path))fail(400,'글 파일 이름을 확인하세요.');
  if(action==='read'){
   const f=await gh(repo+'/contents/'+path+'?ref=main');
   if(f.encoding!=='base64')fail(400,'파일이 너무 큽니다.');
   return send({sha:f.sha,text:Buffer.from(f.content,'base64').toString('utf8')})
  }
  if(action==='delete'&&/^[a-f0-9]{40}$/.test(sha)){
   await gh(repo+'/contents/'+path,'DELETE',{branch:'main',sha,message:'Remove '+path});return send({ok:true})
  }
  if(action!=='save'||typeof text!=='string'||Buffer.byteLength(text)>400000||!text.startsWith('---\n')||!Array.isArray(files)||files.length>50)fail(400,'제목, 본문 길이와 첨부 파일 수를 확인하세요.');
  const head=await gh(repo+'/git/ref/heads/main'), parent=head.object.sha;
  const latest=await gh(repo+'/git/commits/'+parent);
  const tree=await gh(repo+'/git/trees/'+latest.tree.sha+'?recursive=1');
  if(tree.truncated)fail(409,'전체 파일 목록을 확인할 수 없습니다.');
  const current=tree.tree.find(x=>x.path===path);
  if((current?.sha||'')!==(sha||''))fail(409,'같은 주소의 글이 있거나 원문이 바뀌었습니다. 내 글에서 새로 열어 주세요.');
  const changes=[{path,mode:'100644',type:'blob',content:text}];
  for(const file of files){
   if(!/^[a-f0-9-]{36}\.jpg$/.test(file.name)||!text.includes('/about/assets/writing/'+file.name))fail(400,'첨부 사진을 확인하세요.');
   const dest='assets/writing/'+file.name;
   if(tree.tree.some(x=>x.path===dest))fail(409,'사진 이름이 중복됩니다.');
   changes.push({path:dest,mode:'100644',type:'blob',sha:/^[a-f0-9]{40}$/.test(file.blob)?file.blob:await photo(file.data)})
  }
  const next=await gh(repo+'/git/trees','POST',{base_tree:latest.tree.sha,tree:changes});
  const commit=await gh(repo+'/git/commits','POST',{tree:next.sha,parents:[parent],message:(current?'Edit ':'Publish ')+path});
  const saved=await gh(repo+'/contents/'+path+'?ref='+commit.sha);
  await gh(repo+'/git/refs/heads/main','PATCH',{sha:commit.sha,force:false});
  return send({sha:saved.sha,commit:commit.sha,at:commit.committer?.date});
 }catch(e){res.status(e.status||500).json({error:e.status?e.message:'요청을 완료하지 못했습니다. 내 글에서 반영 여부를 확인하세요.'})}
}
