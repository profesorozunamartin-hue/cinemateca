'use strict';
const latin=new TextDecoder('windows-1252'),unicode=new TextDecoder('utf-16le');
function check(ok){if(!ok)throw Error('Formato no compatible')}
function word(bytes){
 const view=b=>new DataView(b.buffer,b.byteOffset,b.length);
 const h=view(bytes),block=2**h.getUint16(30,true),max=Math.floor(bytes.length/block)-1;
 check(block===512||block===4096);
 const sector=n=>{check(n>=0&&n<max);return bytes.subarray((n+1)*block,(n+2)*block)};
 const fat=[];
 function add(id){
  if(id<0)return;
  const s=view(sector(id));check(fat.length<max+block);
  for(let j=0;j<block;j+=4)fat.push(s.getInt32(j,true))
 }
 for(let j=76;j<512;j+=4)add(h.getInt32(j,true));
 let next=h.getInt32(68,true);
 for(let n=0;next>=0&&n<h.getUint32(72,true);n++){
  const s=view(sector(next));for(let j=0;j<block-4;j+=4)add(s.getInt32(j,true));next=s.getInt32(block-4,true)
 }
 function chain(id,size,table=fat,unit=block,get=sector){
  check(size<=bytes.length);
  const out=new Uint8Array(size),seen=new Set();let pos=0;
  while(id>=0&&pos<size){
   check(!seen.has(id));seen.add(id);
   const part=get(id).subarray(0,size-pos);check(part.length);out.set(part,pos);pos+=part.length;id=table[id]
  }
  return out.subarray(0,pos)
 }
 const dir=chain(h.getInt32(48,true),bytes.length),d=view(dir),entries=new Map();
 for(let i=0;i+128<=dir.length;i+=128){
  const len=d.getUint16(i+64,true);
  if(len>=2&&len<=64)entries.set(unicode.decode(dir.subarray(i,i+len-2)),[d.getInt32(i+116,true),d.getUint32(i+120,true)])
 }
 function stream(name){
  const [id,size]=entries.get(name);
  if(size>=4096)return chain(id,size);
  const mini=chain(...entries.get('Root Entry')),a=view(chain(h.getInt32(60,true),block*h.getUint32(64,true)));
  const ids=Array.from({length:a.byteLength/4},(_,i)=>a.getInt32(i*4,true));
  return chain(id,size,ids,64,i=>mini.subarray(i*64,i*64+64))
 }
 const doc=stream('WordDocument'),v=view(doc),flags=v.getUint16(10,true);
 check(!(flags&0x100)&&v.getUint16(0,true)===0xa5ec);
 const table=stream(flags&512?'1Table':'0Table'),t=view(table);
 const count=v.getUint32(76,true);check(count>0&&count<=bytes.length);
 let k=v.getUint32(418,true);
 while(table[k]===1)k+=3+t.getUint16(k+1,true);
 check(table[k]===2);
 const n=(t.getUint32(k+1,true)-4)/12; k+=5;
 check(Number.isInteger(n)&&n>0&&k+12*n+4<=table.length);
 const parts=[];
 for(let i=0;i<n;i++){
  const cp=t.getUint32(k+i*4,true);if(cp>=count)break;
  const len=Math.min(count,t.getUint32(k+4+i*4,true))-cp;
  const code=t.getUint32(k+4*(n+1)+8*i+2,true),compressed=!!(code&0x40000000);
  const from=(code&0x3fffffff)/(compressed?2:1),end=from+len*(compressed?1:2);
  check(len>=0&&end<=doc.length);
  parts.push((compressed?latin:unicode).decode(doc.subarray(from,end)))
 }
 return parts.join('').replace(/\x13[^\x14\x15]*[\x14\x15]/g,'').replace(/[\r\v\f]/g,'\n').replace(/\x07/g,' ')
}
function rtf(bytes){
 const s=latin.decode(bytes),stack=[],out=[];
 const skip=new Set('fonttbl colortbl stylesheet info pict object objdata header footer headerl headerr footerl footerr generator filetbl listtable listoverridetable fldinst nonshppict shppict datastore xmlnstbl themedata colorschememapping'.split(' '));
 const special={par:'\n',line:'\n',page:'\n',tab:' ',cell:' ',row:'\n',emdash:'—',endash:'–',ldblquote:'“',rdblquote:'”',lquote:'‘',rquote:'’',bullet:'•'};
 const ctrl=/([a-z]+)(-?\d+)? ?/iy,chars=latin.decode(Uint8Array.from({length:256},(_,i)=>i));
 let hide=false,uc=1,ignore=0;
 function emit(x){if(ignore>0)ignore--;else if(!hide)out.push(x)}
 for(let i=0;i<s.length;){
  const c=s[i++];
  if(c==='{'){check(stack.length<1024);stack.push([hide,uc]);continue}
  if(c==='}'){[hide,uc]=stack.pop()||[false,1];ignore=0;continue}
  if(c==='\r'||c==='\n')continue;
  if(c!=='\\'){emit(c);continue}
  if(s[i]==='*'){hide=true;i++;continue}
  if(s[i]==="'"){emit(chars[parseInt(s.slice(i+1,i+3),16)]);i+=3;continue}
  ctrl.lastIndex=i;const m=ctrl.exec(s);
  if(!m){const x=s[i++];if('\\{}'.includes(x))emit(x);else if(x==='~')emit(' ');continue}
  i=ctrl.lastIndex;const key=m[1],value=Number(m[2]);
  if(skip.has(key))hide=true;
  if(key==='bin'){check(value>=0);i+=value}
  if(hide)continue;
  if(key==='uc')uc=Math.max(0,Math.min(16,value));
  if(key==='u'){out.push(String.fromCharCode(value&65535));ignore=uc}
  if(Object.hasOwn(special,key))emit(special[key])
 }
 return out.join('')
}
self.onmessage=({data})=>{
 try{
  const b=new Uint8Array(data),head=latin.decode(b.subarray(0,12));
  let text;
  if(head.startsWith('{\\rtf'))text=rtf(b);
  else if(b[0]===208&&b[1]===207)text=word(b);
  else throw Error();
  text=text.replace(/[\x00-\x08\x0e-\x1f]/g,'').trim();
  check(text.length>0);postMessage({text})
 }catch{postMessage({error:true})}
};
