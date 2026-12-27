// Resume only an interrupted read after progress; never retry integrity failures.
// The consumer still verifies the entire signed payload before exposing it.
const monotonic=()=>performance.now();
const DEFAULT_IDLE_MS=120000,MIN_ADAPTIVE_IDLE_MS=60000,ADAPTIVE_MIN_BYTES=1048576,WINDOW=8;
// Conservative recovery after a healthy transfer. Keep the full startup
// allowance for slow hosts and each new range; never count consumer time.
export function adaptiveReadIdleMs(progressBytes,recentWaits){
 if(progressBytes<ADAPTIVE_MIN_BYTES||recentWaits.length<4)return DEFAULT_IDLE_MS;
 const peak=Math.max(...recentWaits.slice(-WINDOW));
 if(!Number.isFinite(peak)||peak<0)return DEFAULT_IDLE_MS;
 return Math.min(DEFAULT_IDLE_MS,Math.max(MIN_ADAPTIVE_IDLE_MS,Math.ceil(10000+4*peak)));
}
class IdleDeadline extends Error {}
export class DownloadCancellationUnconfirmed extends Error {
 constructor(){super('Download cancellation unconfirmed');this.name='DownloadCancellationUnconfirmed';}
}
export function isDownloadCancellationUnconfirmed(error){
 for(let depth=0;error&&depth<4;depth++,error=error.cause)if(error instanceof DownloadCancellationUnconfirmed)return true;
 return false;
}
function deadline(operation,ms){
 let timer;
 return Promise.race([Promise.resolve(operation),new Promise((_,reject)=>{
  timer=setTimeout(()=>reject(new IdleDeadline('Transfer idle timeout')),ms);
 })]).finally(()=>clearTimeout(timer));
}
async function retryDelay(delay,ms,signal){
 if(!signal)return delay(ms);
 signal.throwIfAborted();let abort;
 try{
  await Promise.race([Promise.resolve().then(()=>{signal.throwIfAborted();return delay(ms);}),new Promise((_,reject)=>{abort=()=>reject(signal.reason);signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();})]);
 }finally{signal.removeEventListener('abort',abort);}
}
// One scheduled timer per active range, rather than one per delivered chunk.
// No shared Promise.race with accumulating handlers on a long-running stream.
export function readWatchdog(){
 let timer=null,pending=null,timerUntil=Infinity;
 function schedule(until){timerUntil=until;timer=setTimeout(tick,Math.max(1,Math.ceil(until-monotonic())));}
 function tick(){
  timer=null;timerUntil=Infinity;
  if(!pending)return;
  const remaining=pending.until-monotonic();
  if(remaining>0){schedule(pending.until);return;}
  const p=pending;pending=null;p.reject(new IdleDeadline('Transfer idle timeout'));
 }
 return {
  read(reader,until){
   if(pending)throw Error('Concurrent transfer read');
   return new Promise((resolve,reject)=>{
    const p={until,reject};pending=p;
    // A reduced adaptive budget must not wait for an older, longer timer.
    if(timer===null||until<timerUntil){if(timer!==null)clearTimeout(timer);schedule(until);}
    function finish(fn,value){if(pending!==p)return;pending=null;fn(value);}
    // Consume a late failure even if the deadline has already expired.
    try{Promise.resolve(reader.read()).then(value=>finish(resolve,value),error=>finish(reject,error));}
    catch(error){finish(reject,error);}
   });
  },
  abort(){if(pending){const p=pending;pending=null;p.reject(new DOMException('Download cancelled','AbortError'));}},
  close(){if(timer!==null)clearTimeout(timer);timer=null;timerUntil=Infinity;pending=null;}
 };
}
export async function* resumeStream(open,{bytes,maxRetries=1,onRetry=()=>{},delay=ms=>new Promise(r=>setTimeout(r,ms)),idleTimeoutMs,cancelTimeoutMs=10000,signal}={}){
 const adaptive=idleTimeoutMs===undefined&&maxRetries>0;if(idleTimeoutMs===undefined)idleTimeoutMs=DEFAULT_IDLE_MS;
 if(!Number.isSafeInteger(bytes)||bytes<1||!Number.isInteger(maxRetries)||maxRetries<0||maxRetries>2||!Number.isSafeInteger(idleTimeoutMs)||idleTimeoutMs<1||idleTimeoutMs>600000||!Number.isSafeInteger(cancelTimeoutMs)||cancelTimeoutMs<1||cancelTimeoutMs>60000)throw Error('Invalid download retry policy');
 let offset=0,retries=0;
 while(offset<bytes){
  signal?.throwIfAborted();
  const before=offset;
  // Initial/range connection errors propagate, rather than blindly retrying authorization.
  const reader=(await open(offset)).getReader();
  let interrupted=false,stalled=false,readError,lastProgress=monotonic(),budget=idleTimeoutMs;const recentWaits=[];
  const watchdog=readWatchdog();
  const abort=()=>watchdog.abort();
  signal?.addEventListener('abort',abort,{once:true});
  try{
   while(true){
    signal?.throwIfAborted();
    let result;
    const remaining=Math.ceil(budget-(monotonic()-lastProgress));
    if(remaining<=0){interrupted=true;stalled=true;break;}
    try{result=await watchdog.read(reader,lastProgress+budget);}
    catch(e){signal?.throwIfAborted();interrupted=true;stalled=e instanceof IdleDeadline;readError=e;break;}
    signal?.throwIfAborted();
    if(result.done){interrupted=offset!==bytes;break;}
    const chunk=result.value;
    if(!(chunk instanceof Uint8Array)||offset+chunk.byteLength>bytes)throw Error('Unexpected transfer length');
    if(!chunk.byteLength)continue;
    offset+=chunk.byteLength;
    if(adaptive){recentWaits.push(Math.max(0,monotonic()-lastProgress));if(recentWaits.length>WINDOW)recentWaits.shift();budget=adaptiveReadIdleMs(offset-before,recentWaits);}
    yield chunk;
    // Time spent writing or hashing at the consumer is not network idle time.
    lastProgress=monotonic();
   }
  }finally{
   signal?.removeEventListener('abort',abort);
   watchdog.close();
   let cancellationUncertain=false;
   try{await deadline(reader.cancel(),cancelTimeoutMs);}
   // WHATWG errored streams reject cancel with the identical stored read
   // error. A different rejection (including early consumer return) does
   // not confirm cancellation and must never admit a second range.
   catch(e){cancellationUncertain=stalled||signal?.aborted===true||readError===undefined||e!==readError;}
   finally{reader.releaseLock();}
   // Never open a second range if cancellation of the stalled request is uncertain.
   if(cancellationUncertain)throw new DownloadCancellationUnconfirmed();
  }
  signal?.throwIfAborted();
  if(!interrupted)return;
  if(offset===bytes||offset===before||retries>=maxRetries)throw Error(stalled?'Download idle timeout':'Download interrupted');
  retries++;
  try{onRetry({offset,bytes,retry:retries});}catch{}
  await retryDelay(delay,500*retries,signal);
 }
}
