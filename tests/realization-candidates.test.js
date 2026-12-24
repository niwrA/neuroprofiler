import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => JSON.parse(readFileSync(new URL('../'+path,import.meta.url),'utf8'));
const root = '.capability-studio/realization/';
const workspace = read('.capability-studio/workspace.json');
const manifest = read('.capability-studio/manifest.json');
const standards = ['standard-capability-and-evidence.json','standard-browser.json','standard-portable-consumer.json'].map(name=>read(root+name));
const targets = ['browser.json','portable-consumer.json'].map(name=>read(root+name));
const topology = read(root+'topology.json');
const ref = r=>r.id+'@'+r.version;
const unique = (rows,get=x=>x.id)=>{const a=rows.map(get);assert.equal(new Set(a).size,a.length);return new Set(a);};

test('separate realization candidates resolve exact application scope and selected standard versions',()=>{
 const library=new Map(standards.map(s=>[ref(s.identity),s]));
 assert.equal(library.size,3);
 for(const s of standards){assert.equal(s.kind,'standard');assert.equal(s.schemaVersion,1);const ids=unique(s.requirements);for(const r of s.requirements){assert.ok(r.expectation && r.verification);for(const p of r.prerequisites??[])assert.ok(ids.has(p));}}
 for(const t of targets){
  assert.equal(t.kind,'realization');assert.equal(t.schemaVersion,1);
  assert.deepEqual(t.specification,{workspaceId:manifest.workspaceId,repository:'niwrA/neuroprofiler',path:'.capability-studio/workspace.json',commit:'497865d7275928659cb08483c35d8952ba062709'});
  const app=workspace.applications.find(a=>a.id===t.applicationId);assert.ok(app);
  assert.deepEqual(t.journeyIds,app.journeys);
  assert.equal(new Set(t.journeyIds).size,t.journeyIds.length);
  const keys=unique(t.standards,x=>ref(x.standard));
  for(const s of keys){assert.ok(library.has(s));}
  assert.deepEqual(t.exceptions,[]);
 }
 assert.equal(targets[0].applicationId,'neuroprofiler');
 assert.equal(targets[1].applicationId,'portable-consumer');
 assert.deepEqual(targets[1].journeyIds,['consume-portable']);
 assert.deepEqual(targets[1].standards.map(x=>x.standard.id),['np.portable-consumer']);
});

test('topology resolves typed components, usage and scoped allocations without consumer deployment or invented repository',()=>{
 const repos=unique(topology.repositories),components=unique(topology.components),environments=unique(topology.environments);
 const realizations=unique(topology.realizations,x=>ref(x.identity));
 assert.equal(topology.workspaceId,manifest.workspaceId);
 assert.deepEqual(topology.realizations,targets.map(({identity,applicationId,name})=>({identity,applicationId,name})));
 assert.deepEqual(topology.repositories.map(r=>r.locator),['niwrA/neuroprofiler']);
 for(const c of topology.components){for(const id of unique(c.repositoryIds,x=>x))assert.ok(repos.has(id));}
 const uses=unique(topology.uses,u=>ref(u.realization)+':'+u.componentId);
 for(const u of topology.uses){assert.ok(realizations.has(ref(u.realization)));assert.ok(components.has(u.componentId));}
 unique(topology.relationships);
 for(const r of topology.relationships){assert.ok(components.has(r.from)&&components.has(r.to));assert.notEqual(r.kind,'contains');}
 unique(topology.allocations,a=>ref(a.realization)+':'+a.capabilityId+':'+a.componentId);
 for(const a of topology.allocations){
  const t=targets.find(t=>ref(t.identity)===ref(a.realization));assert.ok(t);
  assert.ok(uses.has(ref(a.realization)+':'+a.componentId));
  assert.ok(workspace.capabilities.some(c=>c.id===a.capabilityId));
  assert.ok(workspace.journeys.filter(j=>t.journeyIds.includes(j.id)).some(j=>j.steps.some(s=>s.capability===a.capabilityId)));
 }
 unique(topology.placements);
 for(const p of topology.placements){
  assert.ok(environments.has(p.environmentId));const c=topology.components.find(c=>c.id===p.componentId);assert.ok(c);
  assert.equal(p.kind,{'deployable':'deployed','managed-resource':'provisioned','external-service':'external-binding'}[c.kind]);
  unique(p.settings,x=>x.key);
  assert.ok(p.settings.some(s=>s.key==='basis'));
  for(const s of p.settings)assert.doesNotMatch(s.key,/password|secret|access.?token|connection.?string|sas.?token|api.?key|private.?key/i);
 }
 const ext=targets[1];
 const extuses=topology.uses.filter(u=>ref(u.realization)===ref(ext.identity)).map(u=>u.componentId);
 assert.deepEqual(extuses,['np.portable-format','np.external-consumer']);
 assert.deepEqual(topology.components.find(c=>c.id==='np.external-consumer').repositoryIds,[]);
 assert.ok(!topology.placements.some(p=>extuses.includes(p.componentId)));
 assert.ok(topology.placements.filter(p=>p.componentId==='np.azure-swa').every(p=>p.settings.some(s=>s.key==='apiLocation'&&s.value==='none')));
});
