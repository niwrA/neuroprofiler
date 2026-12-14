import test from 'node:test';
import assert from 'node:assert/strict';
import {PROFILE_SECTIONS,MEASUREMENT_SECTIONS,BIOLOGY_SECTIONS,measurementEntry} from '../src/experience/section-navigation.js';
test('each section group has stable unique presentation identifiers',()=>{for(const group of [PROFILE_SECTIONS,MEASUREMENT_SECTIONS,BIOLOGY_SECTIONS])assert.equal(new Set(group.map(x=>x.id)).size,group.length)});
test('empty schedule invites setup; existing and guided programmes open the schedule',()=>{assert.equal(measurementEntry(false),'plan');assert.equal(measurementEntry(true),'schedule');assert.equal(measurementEntry(false,true),'schedule')});
