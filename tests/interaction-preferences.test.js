import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultInteractionPreferences,normalizeInteractionPreferences,validateInteractionPreferences} from '../src/application/interaction-preferences.js';
import {newLocalProfile,hydrateProfileView} from '../src/application/profile-lifecycle.js';
import {createWorkspaceCapabilities} from '../src/application/workspace-capabilities.js';
import {legacyReadModel} from '../src/domain/legacy-profile-projection.js';
const now='2026-12-06T09:00:00.000Z';
test('explicit interaction preferences default safely and are independent of scores',()=>{
 const p=newLocalProfile({id:'p',name:'P',now});p.scores.focus=100;
 assert.deepEqual(hydrateProfileView(p).interactionPreferences,defaultInteractionPreferences());
 assert.equal(normalizeInteractionPreferences({version:1,textSize:'bad'}).textSize,'standard');
 assert.throws(()=>validateInteractionPreferences({...defaultInteractionPreferences(),textSize:'bad'}));
});
test('preference changes persist separately without touching instruments or observations',()=>{
 let p=newLocalProfile({id:'p',name:'P',now});const writes=[];
 const api=createWorkspaceCapabilities({readActive:()=>({profileId:p.id,assessmentProfile:p,availableContexts:[{id:'self'}],moments:[]}),persistMoments:()=>{},commitProfilePatch:(id,patch)=>{assert.equal(id,p.id);writes.push(patch);p={...p,...patch}},clock:()=>now});
 const instrument=api.execute('assessment.describe',{contextId:'self'});
 const preferences={...defaultInteractionPreferences(),textSize:'larger',charts:'text'};
 api.execute('profile.save-interaction',{preferences,consent:true});
 assert.deepEqual(writes,[{interactionPreferences:preferences}]);
 assert.deepEqual(api.execute('assessment.describe',{contextId:'self'}),instrument);
 assert.throws(()=>api.execute('profile.save-interaction',{preferences,consent:false}));
});
test('illustrative defaults cannot appear as measured differences',()=>{
 const p=hydrateProfileView(newLocalProfile({id:'p',name:'P',now}));
 assert.deepEqual(legacyReadModel(p,'work').measuredDifferences,[]);
});
