import {describe,it,expect} from 'vitest';
import {casts,bringForward,winningVoice} from './crew-choice';
import {ARTISTS} from './config';
import {SIGNATURES} from './signatures';

describe('Cabinet performers',()=>{
  it('uses two disjoint groups of six with the current character rigs',()=>{
    expect(casts.flat().sort()).toEqual(ARTISTS.map(a=>a.id).sort());
    for(const id of casts.flat())expect(SIGNATURES[id]).toBeTruthy();
  });
  it('can feature any landed Legend once without changing the resting cast',()=>{
    for(const six of casts)for(const id of casts.flat()){
      const {cast,index}=bringForward(six,id);
      expect(cast[index]).toBe(id);
      expect(new Set(cast).size).toBe(6);
      if(six.some(v=>v===id))expect(cast).toEqual(six);
    }
  });
  it('picks real wins only, preferring sweeps and then higher XP',()=>{
    const wins=[{type:'bonus',xp:700},{type:'line',symbol:'k-rino',xp:100},{type:'vertical',symbol:'mr-cap',xp:300}];
    expect(winningVoice([])).toBeUndefined();
    expect(winningVoice(wins.slice(0,1))).toBeUndefined();
    expect(winningVoice(wins)).toBe('mr-cap');
    expect(winningVoice([...wins,{type:'sweep',symbol:'cl-che',xp:90}])).toBe('cl-che');
  });
});
