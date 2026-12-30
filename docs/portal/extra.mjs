export async function extraData(client,obj){
 const raw=obj.metadata?.();
 if(!raw?.length)return;
 const {extra}=JSON.parse(new TextDecoder().decode(raw));
 if(extra===undefined)return raw;
 if(!/^[a-f0-9]{64}$/.test(extra)||extra===obj.id())throw Error('Invalid attachment');
 const part=await client.object(extra);
 try{
  const size=Number(part.size());
  if(part.id()!==extra||!Number.isSafeInteger(size)||size<=0||size>16384)throw Error('Invalid attachment');
  const bytes=new Uint8Array(size);
  let n=0;
  for await(const b of client.download(part,{maxBufferedChunks:1})){
   if(!b.length||n+b.length>size)throw Error('Bad attachment length');
   bytes.set(b,n);n+=b.length;
  }
  if(n!==size)throw Error('Incomplete attachment');
  return bytes;
 }finally{part.free?.()}
}
