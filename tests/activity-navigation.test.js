import test from 'node:test';
import assert from 'node:assert/strict';
import {createActivityRegistry,activityNavigationMessage} from '../src/experience/activity-navigation.js';
test('activity guards read current state, not stale snapshots, and unregister independently',()=>{
 const r=createActivityRegistry();let active=null,dirty=null;
 const off=r.register(()=>active),off2=r.register(()=>dirty);
 assert.equal(r.current(),null);active={kind:'task',label:'recall'};assert.equal(r.current(),active);
 dirty={kind:'draft',label:'check-in'};off();assert.equal(r.current(),dirty);dirty=null;assert.equal(r.current(),null);off2();
});
test('navigation guidance is explicit and never describes a discarded attempt as a low score',()=>{
 assert.equal(activityNavigationMessage(null),'');
 assert.match(activityNavigationMessage({kind:'task'}),/Finish or discard/);
 assert.equal(activityNavigationMessage({kind:'draft',label:'check-in'}),'Save or cancel your unfinished check-in before leaving.');
});
