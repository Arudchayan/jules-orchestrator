const { performance } = require('perf_hooks');

const size = 10000;
const targetId = `id-${size - 1}`;
const data = Array.from({ length: size }).map((_, i) => ({ id: `id-${i}`, value: i }));
const dataMap = new Map(data.map(item => [item.id, item]));

function measure(name, fn) {
  const start = performance.now();
  for(let i=0; i<10000; i++) {
    fn();
  }
  const end = performance.now();
  console.log(`${name}: ${end - start} ms`);
}

measure('Array.prototype.find', () => {
  data.find(item => item.id === targetId);
});

measure('Map.get', () => {
  dataMap.get(targetId);
});

measure('for...of early return', () => {
  for (const item of data) {
    if (item.id === targetId) {
      break;
    }
  }
});
