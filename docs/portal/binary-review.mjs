import {requiredStorage,storagePlan} from './publisher.mjs';
import {binaryDeltaLimit} from './binary-delta.mjs';

// Admission remains separate from the final publish-time capacity and signature checks.
export function binaryReviewPlan({fileBytes,publicMode,card,estimate,quota,checked}){
 const normal=requiredStorage(fileBytes,publicMode,card);
 const eligible=!!(publicMode&&fileBytes<=binaryDeltaLimit&&estimate?.mode==='delta'&&estimate.fullBytes===fileBytes
  &&Number.isSafeInteger(estimate.transferBytes)&&estimate.transferBytes>=88&&estimate.transferBytes<fileBytes
  &&estimate.savedBytes===fileBytes-estimate.transferBytes);
 const maximum=eligible?requiredStorage(fileBytes,true,card,true)+storagePlan(estimate.transferBytes).logicalBytes:normal;
 const available=eligible&&quota>=BigInt(maximum);
 const selected=available&&!!checked;
 const required=selected?maximum:normal;
 return {eligible,available,selected,normal,extra:maximum-normal,required,left:quota-BigInt(required)};
}
