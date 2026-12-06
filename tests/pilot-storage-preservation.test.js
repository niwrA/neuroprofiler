import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalWorkspace} from '../src/adapters/local-workspace.js';
import {createLocalProfileRepository} from '../src/adapters/local-profile-repository.js';

test('inquiry and exploration can append independently without rewriting existing raw records',()=>{
 const bytes=new Map();
 const storage={getItem:k=>bytes.get(k)??null,setItem:(k,v)=>bytes.set(k,v),removeItem:k=>bytes.delete(k)};
 const repository=createLocalProfileRepository(storage);
 let nextId=0;
 const create=()=>createLocalWorkspace({repository,initialName:'A',newProfileId:()=> 'p'+(++nextId),clock:()=> '2026-12-06T09:00:00.000Z'});
 create();
 const source=repository.read();
 const oldInquiry=[{id:'future-inquiry',version:'future-1',metadata:{preserve:true}},null];
 const oldExploration=[null,{id:'future-exploration',version:'future-1',metadata:{preserve:true}}];
 Object.assign(source.profiles[0],{inquiryRecords:oldInquiry,explorationRecords:oldExploration});
 repository.write(source);
 const w=create();
 const originalScores=w.snapshot().scores;
 let session=w.execute('inquiry.start',{contextId:'self'});
 while(session.phase==='core')session=w.execute('inquiry.answer',{sessionId:session.id,itemId:session.item.id,responseId:'varies'});
 w.execute('inquiry.select',{sessionId:session.id,topicIds:[]});
 const inquiry=w.execute('inquiry.finish',{sessionId:session.id,consent:true});
 const exploration=w.execute('exploration.record',{contextId:'self',topicId:'starting',appraisal:'mixed',goal:'none',contrast:null,consent:true});
 const reloaded=create();
 const raw=reloaded.execute('export.raw',{confirmed:true});
 assert.deepEqual(raw.inquiryRecords.slice(0,-1),oldInquiry);
 assert.deepEqual(raw.explorationRecords.slice(0,-1),oldExploration);
 assert.equal(raw.inquiryRecords.at(-1).id,inquiry.id);
 assert.equal(raw.explorationRecords.at(-1).id,exploration.id);
 assert.deepEqual(reloaded.snapshot().scores,originalScores);
 assert.deepEqual(reloaded.execute('inquiry.history').records.map(r=>r.id),[inquiry.id]);
 assert.deepEqual(reloaded.execute('exploration.history').records.map(r=>r.id),[exploration.id]);
 for(const [operation,id] of [['inquiry.delete',inquiry.id],['exploration.delete',exploration.id]]){
  assert.throws(()=>reloaded.execute(operation,{id,confirmed:true}),/excluded or duplicate/);
 }
 assert.deepEqual(reloaded.execute('export.raw',{confirmed:true}),raw);
});
