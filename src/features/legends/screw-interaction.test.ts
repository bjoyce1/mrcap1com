import {describe,it,expect} from 'vitest';
import {angularDelta,dragAngle} from './screw-interaction';
describe('DJ Screw pointer geometry',()=>{
  it('tracks both ways immediately across the angle seam',()=>{expect(angularDelta(179,-179)).toBe(2);expect(angularDelta(-179,179)).toBe(-2);expect(angularDelta(50,20)).toBe(-30);});
  it('uses the actual platter center',()=>{expect(dragAngle(200,100,100,100)).toBe(0);expect(dragAngle(100,200,100,100)).toBe(90);});
});