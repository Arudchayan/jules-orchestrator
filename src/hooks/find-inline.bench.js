const { performance } = require('perf_hooks');

const count = 10000;
let totalMapTime = 0;
let totalFindTime = 0;

const arr = Array.from({ length: 100 }, (_, i) => ({ id: `id-${i}`, val: i }));
const target = `id-99`;

// Find
const startFind = performance.now();
for (let i = 0; i < count; i++) {
  const result = arr.find(a => a.id === target);
}
const endFind = performance.now();
totalFindTime = endFind - startFind;

// Map
const startMap = performance.now();
const map = new Map(arr.map(a => [a.id, a]));
for (let i = 0; i < count; i++) {
  const result = map.get(target);
}
const endMap = performance.now();
totalMapTime = endMap - startMap;

console.log(`Find: ${totalFindTime.toFixed(4)}ms`);
console.log(`Map: ${totalMapTime.toFixed(4)}ms`);
