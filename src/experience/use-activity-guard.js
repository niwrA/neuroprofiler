import {inject,onBeforeUnmount} from 'vue';
export const activityGuardKey=Symbol('participant-activity-guard');
export function useActivityGuard(read){
 const registry=inject(activityGuardKey,null);
 if(!registry)return;
 const unregister=registry.register(read);
 onBeforeUnmount(unregister);
}
