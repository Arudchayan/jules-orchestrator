import { performance } from 'perf_hooks';

const dates = Array.from({ length: 100000 }, (_, i) => new Date(Date.now() - i * 1000000).toISOString());

const start1 = performance.now();
for (const date of dates) {
  new Date(date).getTime();
}
const end1 = performance.now();
console.log(`new Date(date).getTime(): ${end1 - start1} ms`);

const start2 = performance.now();
for (const date of dates) {
  Date.parse(date);
}
const end2 = performance.now();
console.log(`Date.parse(date): ${end2 - start2} ms`);
