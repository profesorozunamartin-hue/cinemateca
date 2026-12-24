function connectionError(status){
 if(status===401||status===403)return 'Google rechazó el acceso (HTTP '+status+'). Revisá que la implementación permita acceso a Cualquier persona.';
 if(status===404)return 'Google no encontró la aplicación web (HTTP 404). Revisá la URL /exec.';
 if(status===405)return 'Google rechazó el método de conexión (HTTP 405).';
 return 'Apps Script respondió HTTP '+status+'.';
}
export async function upstream(endpoint,body,signal){
 let url=endpoint;
 // Apps Script executes the POST and redirects its ContentService result to a temporary GET URL.
 let r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(body),redirect:'manual',signal});
 for(let i=0;i<4&&[301,302,303,307,308].includes(r.status);i++){
  const location=r.headers.get('Location');if(!location)throw Error('Google devolvió una redirección sin destino.');
  url=new URL(location,url);
  if(url.protocol!=='https:'||url.username||url.password)throw Error('Redirección de Google no válida.');
  if(url.hostname==='accounts.google.com')throw Error('Google solicita iniciar sesión. La aplicación web debe permitir acceso a Cualquier persona.');
  if(url.hostname!=='script.googleusercontent.com')throw Error('Google devolvió una redirección inesperada: '+url.hostname+'.');
  if(r.status===307||r.status===308)throw Error('Google devolvió una redirección POST no admitida (HTTP '+r.status+').');
  // Never send the credential-bearing POST body to a redirect target.
  r=await fetch(url,{method:'GET',headers:{Accept:'application/json'},redirect:'manual',signal});
 }
 if(!r.ok)throw Error(connectionError(r.status));
 const raw=await r.text();let j;
 try{j=JSON.parse(raw)}catch{throw Error('Google no devolvió JSON. Revisá el acceso público y la versión de la aplicación web.')}
 if(!j||typeof j.ok!=='boolean')throw Error('La aplicación web no devolvió una respuesta válida. Revisá la versión de CineMATE Cuentas.');
 if(j.ok===false&&j.error==='No autorizado')throw Error('Las claves PROXY_SECRET y CINEMATE_ACCOUNTS_SECRET no coinciden.');
 return j;
}

export async function directory(env,key){
 const url=new URL(env.CINEMATE_ACCOUNTS_URL);
 if(url.origin!=='https://script.google.com'||!/^\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(url.pathname))throw Error('Configuración de cuentas pendiente.');
 const res=await upstream(url,{action:'adminList',key,secret:env.CINEMATE_ACCOUNTS_SECRET,client:'subscription-panel'});
 if(!res.ok||!Array.isArray(res.users))throw Error('No se pudo verificar el directorio de usuarios.');
 return res.users.map(({id,name,username,email,state})=>({id,name,username:String(username).toLowerCase(),email:String(email).toLowerCase(),state}));
}

// Only compact profile reads and sign-ins use the private coordinator.
// Keep the original path until both the script and the binding are ready.
export async function accountUpstream(env,endpoint,body,request){
 const {action,client}=body;
 if(!/CineMATE-TV\//.test(request.headers.get('User-Agent')||'')||
    !env.TV_ACCOUNTS||env.CM_TV_BATCH!=='1'||
    !(action==='salt'||action==='login'||(action==='me'&&body.profileOnly===true)))
  return upstream(endpoint,body);
 const item={action,client};
 if(action==='me')item.session=body.session;
 else item.login=String(body.login||'').slice(0,254);
 if(action==='login'){
  item.fresh=body.fresh;
  item.proof=typeof body.proof==='string'&&body.proof.length===64?body.proof:'';
 }
 const binding=env.TV_ACCOUNTS;
 const service=binding.get(binding.idFromName('tv-v1'));
 const response=await service.fetch('https://private.invalid/check',{method:'POST',body:JSON.stringify(item)});
 if(!response.ok)throw Object.assign(Error('Servicio ocupado. Volvé a intentar.'),{status:503});
 return response.json();
}
