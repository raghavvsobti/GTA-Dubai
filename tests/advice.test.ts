import { test, expect } from 'vitest';
import { Monitor, type MonitorInput } from '../src/core/rules';
import { CF } from '../src/core/types';

test('inferred limits give advice and never hide a later real assessment', () => {
  const m = new Monitor({tiles:new Map()} as never, {} as never,
    {agents:[],peds:[],events:[],lightFor:()=>null} as never);
  const edge = {cf:CF.SPEED as number,cls:5,speed:40,flags:0,len:900,lf:1,lb:0,lw:3.5,trimA:0,trimB:0};
  const i = {dt:.1,car:{vx:25,ax:0,ay:0,steer:0,offWheels:0,contacts:[],spec:{length:4}},
    pos:{edge,dir:1,s:50,lat:0,lane:0,lanes:1,dh:0},belt:true,ind:'off',onRoute:null,brake:0,road:'Test'} as unknown as MonitorInput;
  const run = () => Array.from({length:80},()=>m.update(i)).flat().find(f=>f.det==='speeding');
  expect(run()?.estimated).toBe(true);
  expect(m.skills().speed).toBeNull();
  expect(m.incidents).toHaveLength(0);
  edge.cf = 0;
  expect(run()?.estimated).toBe(false);
  expect(m.skills().speed).toBeLessThan(100);
});
