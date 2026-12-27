// Experimental diagnostic profiles. Redundancy is never changed.
export const UPLOAD_PROFILES=['default','one-slab','two-slabs','three-slabs'];
export function uploadProfile(profile='default',{deviceMemory}={}){
 if(!UPLOAD_PROFILES.includes(profile))throw Error('Unknown upload profile');
 const count={'one-slab':1,'two-slabs':2,'three-slabs':3}[profile];
 if(count>1&&Number.isFinite(deviceMemory)&&deviceMemory<4)throw Error('Multi-slab experiment requires at least 4 GiB reported device memory');
 return {name:profile,options:count?{maxBufferedSlabs:count}:{},estimatedEncodedBufferMiB:count?count*120:null};
}
