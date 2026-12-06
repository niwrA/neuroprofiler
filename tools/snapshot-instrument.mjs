import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
const sourcePath=resolve('src/data.js');
const source=readFileSync(sourcePath,'utf8');
const mod=await import(pathToFileURL(sourcePath).href);
const sourceSha256=createHash('sha256').update(source).digest('hex');
const itemSets=Object.fromEntries(['questions','contextQuestionStats','contextQuestionEnds','contextResponseOptions','contextScenes','stats'].map(key=>{
  if(mod[key]===undefined)throw Error('Missing live instrument field: '+key);
  return [key,mod[key]];
}));
const output={status:'unreviewed_source_snapshot',purpose:'Exact source version for expert item-content review; not a validated instrument',sourcePath:'src/data.js',sourceSha256,capturedAt:new Date().toISOString(),itemSets};
const target=resolve('neuroprofiler-instrument-source-snapshot.json');
writeFileSync(target,JSON.stringify(output,null,2)+'\n');
console.log('Wrote '+target+'; source SHA-256: '+sourceSha256);
