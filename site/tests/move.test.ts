import { describe, expect, it } from 'vitest';
import { decodeMove, encodeMove } from '../src/lib/move';

const valid = new Set(['ntu0488c', 'ncku08375', 'nthu6487f']);
describe('move link', () => {
  it('round-trips the list, its ticks and its 考區', () => {
    const h = encodeMove(['ntu0488c', 'ncku08375'], ['ntu|registration', 'other|x'], { ncku08375: '台北', nthu6487f: '新竹' }, ['ntu|registration', 'ntu0488c|we']);
    expect(decodeMove('#' + h, valid)).toEqual({ l: ['ntu0488c', 'ncku08375'], d: ['ntu|registration'], z: { ncku08375: '台北' } });
  });
  it('is URL-safe', () => {
    expect(encodeMove(['ntu0488c'], [], { ntu0488c: '台北' }, [])).toMatch(/^move=[A-Za-z0-9_-]+$/);
  });
  it('drops unknown programs and rejects broken or empty links', () => {
    const h = encodeMove(['zzz12345', 'ntu0488c'], [], {}, []);
    expect(decodeMove(h, valid)!.l).toEqual(['ntu0488c']);
    expect(decodeMove('#move=!!!', valid)).toBeNull();
    expect(decodeMove('#move=e30', valid)).toBeNull();
    expect(decodeMove('#share-ntu0488c', valid)).toBeNull();
  });
});
