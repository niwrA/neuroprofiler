import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const load=p=>JSON.parse(readFileSync(new URL('../.capability-studio/'+p,import.meta.url),'utf8'));
test('portable project board keeps its lineage and existing journey references',()=>{
 const board=load('work-board.json'),manifest=load('manifest.json'),model=load('workspace.json');
 assert.equal(board.kind,'delivery-work');assert.equal(board.schemaVersion,2);
 assert.equal(board.lineage.workspaceId,manifest.workspaceId);assert.equal(board.lineage.path,'.capability-studio/workspace.json');
 assert.equal(new Set(board.cards.map(c=>c.id)).size,board.cards.length);
 const ids=new Set(model.journeys.map(j=>j.id));
 for(const c of board.cards){
  assert.ok(c.title.length&&c.description.length&&c.history.length);
  assert.ok(['todo','in-progress','blocked','done'].includes(c.status));
  assert.ok(['high','normal','low'].includes(c.priority));
  for(const l of c.links){assert.equal(l.kind,'journey');assert.ok(ids.has(l.id),l.id)}
 }
});
