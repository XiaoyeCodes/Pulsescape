import {it,expect} from 'vitest'
import {beatAt,offlineGrid,tappedTempo} from '../../src/audio/analysis/grid'
import {demos,synthesize} from '../../src/audio/sources/synth'
for(const [i,demo]of demos.entries())it('measures the '+demo.style+' demo without reading its tempo tag',()=>{const pcm=synthesize(i,12000);const result=offlineGrid(pcm,12000);expect(Math.abs(result.bpm-demo.bpm)).toBeLessThanOrEqual(2);expect(result.beats.length).toBeGreaterThan(12);if(i===2)expect(result.confidence).toBeLessThan(.55);else expect(result.confidence).toBeGreaterThan(.5)})
it('handles silence, offset before the first beat and tap outliers',()=>{expect(offlineGrid(new Float32Array(12000),12000).bpm).toBe(0);expect(beatAt(0,120,0,50).beatPhase).toBeCloseTo(.9);expect(tappedTempo([0,.5,1,1.5,5])).toBe(120);expect(tappedTempo([1])).toBe(0)})

