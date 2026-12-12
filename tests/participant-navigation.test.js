import test from 'node:test';
import assert from 'node:assert/strict';
import {NAV_ITEMS,DISCOVERY_GROUPS,PROFILE_PAGES,discoveryItem,todayInvitation} from '../src/experience/participant-navigation.js';
test('each implemented screen has exactly one participant destination and discovery choices are unique',()=>{
 const screens=NAV_ITEMS.flatMap(n=>n.screens);
 assert.equal(new Set(screens).size,screens.length);
 assert.deepEqual(NAV_ITEMS.map(n=>n.label),['Today','Discover','Observe','My profile','Over time']);
 for(const group of DISCOVERY_GROUPS)for(const item of group.items)assert.equal(discoveryItem(item.id),item);
 for(const p of PROFILE_PAGES)assert.ok(NAV_ITEMS.find(n=>n.label==='My profile').screens.includes(p.id));
 assert.equal(discoveryItem('map'),null);
});
test('optional invitation depends on coverage, not ability or missing answers; due takes precedence',()=>{
 const empty={inquiryCount:0,recallCount:0,responseCount:0,patternCount:0,learningCount:0};
 assert.equal(todayInvitation(empty).action,'profile.assess');
 const inquiry={...empty,inquiryCount:1};
 assert.equal(todayInvitation(inquiry).action,'discover');
 assert.equal(todayInvitation({...inquiry,learningCount:1}).action,'understand.model');
 assert.equal(todayInvitation(inquiry,[{status:'active',counts:{due:1}}]).action,'research.longitudinal');
 assert.equal(todayInvitation(inquiry,[{status:'paused',counts:{due:1}}]).action,'discover');
});
