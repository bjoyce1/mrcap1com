import { describe,expect,it } from 'vitest';
import {axles,easeRate,fleet,laneCenters,rateFor,road,wrap} from './freeway-path';
describe('Houston freeway projection',()=>{
  for(const [w,h] of [[360,235],[844,174],[1366,246],[1920,340],[2560,370]]){
    it('holds both contacts and keeps opposite streams separated at '+w,()=>{
      for(const near of [true,false]){
        const r=road(w,h,near);
        expect(r.project(0).x).toBeLessThan(-5*r.unit);
        expect(r.project(r.length).x).toBeGreaterThan(w+5*r.unit);
        for(let i=0;i<=10;i++){
          const x=i*.1*w;
          const d=r.atPixel(x);
          expect(r.project(d).x).toBeCloseTo(x,5);
          for(const row of [0,1]){
            const p=axles(r,d,row,3.36);
            expect(Math.abs(p.angle)).toBeLessThan(.34);
            for(const side of [-1,1]){
              const q=r.project(d+1.68*side,laneCenters[row]);
              expect(p.x+Math.cos(p.angle)*1.68*p.sx*side).toBeCloseTo(q.x,5);
              expect(p.y+Math.sin(p.angle)*1.68*p.sx*side).toBeCloseTo(q.y,5);
            }
          }
        }
        for(const n of near?[2,3]:[0,1]){
          const cars=fleet(r,n);
          let gap=Infinity,slow=Infinity,fast=0;
          for(let i=0;i<720;i++){
            const t=i/6;
            cars.forEach((a,j)=>{
              const b=cars[(j+1)%cars.length];
              gap=Math.min(gap,wrap(b.at(t)-a.at(t),r.length));
              const v=wrap((a.at(t+1/60)-a.at(t))*a.direction,r.length)*60;
              slow=Math.min(slow,v);fast=Math.max(fast,v);
            });
          }
          expect(gap).toBeGreaterThan(15);
          expect(slow).toBeGreaterThan(17);
          expect(fast).toBeLessThan(25);
        }
      }
    });
  }
  it('eases into a hit and back, independent of frame rate',()=>{
    const target=rateFor('celebrating',3);
    expect(target).toBeLessThan(1.11);
    for(const hz of [24,30,60,90,120]){
      let speed=1;
      for(let i=0;i<hz;i++)speed=easeRate(speed,target,1/hz);
      expect(speed).toBeCloseTo(easeRate(1,target,1),8);
      expect(easeRate(speed,1,1)).toBeLessThan(speed);
    }
  });
});
