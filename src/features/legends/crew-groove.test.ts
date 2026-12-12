import {describe,it,expect} from 'vitest';
import {groovePose,answerDelay,gridFor} from './crew-groove';
import {casts} from './crew-choice';
describe('Music and crew reactions',()=>{
 it('uses the source track phase including starts partway through a track',()=>{
   expect(gridFor('Cap International')).toEqual([88,.145]);
   expect(gridFor('The Coalition')).toEqual([87.5,.060]);
   expect(gridFor("Something You're Not")[0]).toBe(81);
   expect(gridFor('Lips N Hips')[0]).toBe(76);
   expect(gridFor('an unknown song')[0]).toBeGreaterThan(0);
 });
 it('directs five different answers toward each lead, then releases the shoulders',()=>{
   for(const cast of casts)for(let lead=0;lead<6;lead++)cast.forEach((id,i)=>{
     if(i===lead)return;
     const beat=5.64;
     const at=answerDelay(Math.abs(lead-i))+285;
     const p=groovePose(id,i,beat,.75,lead,at);
     expect(Math.sign(p.angle)).toBe(Math.sign(lead-i));
     expect(Math.sign(p.x)).toBe(Math.sign(lead-i));
     expect(groovePose(id,i,beat,.75,lead,2200)).toEqual(groovePose(id,i,beat,.75,-1,-1));
   });
 });
 it('keeps each portrait inside a small range at full energy',()=>{
   for(const cast of casts)for(let lead=-1;lead<6;lead++)cast.forEach((id,i)=>{
     let x=0,y=0,r=0;
     for(let t=0;t<=2250;t+=25){
       const pose=groovePose(id,i,15.17+t/680,1,lead,t);
       x=Math.max(x,Math.abs(pose.x));y=Math.max(y,Math.abs(pose.y));r=Math.max(r,Math.abs(pose.angle));
     }
     expect(x).toBeLessThan(8.5);expect(y).toBeLessThan(6);expect(r).toBeLessThan(13);
   })
 });
});
