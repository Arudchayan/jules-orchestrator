import { describe, bench } from 'vitest';

const size = 10000;
const targetId = `id-${size - 1}`;
const data = Array.from({ length: size }).map((_, i) => ({ id: `id-${i}`, value: i }));
const dataMap = new Map(data.map(item => [item.id, item]));

describe('Array.find vs Map.get', () => {
  bench('Array.prototype.find', () => {
    data.find(item => item.id === targetId);
  });

  bench('Map.get', () => {
    dataMap.get(targetId);
  });

  bench('for...of early return', () => {
    for (const item of data) {
      if (item.id === targetId) {
        break;
      }
    }
  });
});
