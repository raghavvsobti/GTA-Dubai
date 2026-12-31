import { test, expect } from 'vitest';
import { Cruise, personalDrive, takeover } from '../src/game/driveAssist';
import { BIKES } from '../src/core/bike';
import { Vehicle } from '../src/core/vehicle';
import { KeySteer } from '../src/core/keySteer';
import type { World } from '../src/core/world';
const idle = { steer:0, throttle:0, brake:0, handbrake:false };
test('cruise retains steering, permits overtaking and cancels on braking',()=>{
 const c=new Cruise();
 expect(c.engage(3,idle)).toBe(false);
 expect(c.engage(25,idle)).toBe(true);
 expect(c.kmh).toBe(90);
 const pass=c.step(26,{...idle,steer:.2,throttle:.8},1/60);
 expect(pass.steer).toBe(.2);
 expect(pass.throttle).toBe(.8);
 expect(c.step(28,idle,1/60).brake).toBeGreaterThan(0);
 c.step(25,{...idle,brake:.5},1/60);
 expect(c.kmh).toBe(0);
 expect(takeover(idle,true)).toBe(true);
 expect(takeover({...idle,throttle:.8},false)).toBe(true);
 expect(personalDrive('assessment')).toBe(false);
});
test('two-wheel steering holds the direction of a short input at speed',()=>{
 for(const bike of BIKES) for(const speed of [60,100,140,180,220]){
  const car=new Vehicle(bike.spec,{terrain:()=>0,surface:()=>({z:0,edge:null,paved:true})} as unknown as World);
  const k=new KeySteer();
  car.place(0,0,0,0); car.vx=speed/3.6;
  for(let i=0;i<360;i++) car.step(1/120,{...idle,steer:k.step(i<36?1:0,car.speed,1/120,car.lock,car.spec.wheelbase)},0);
  expect(car.y,bike.id).toBeLessThan(0);
 }
});
