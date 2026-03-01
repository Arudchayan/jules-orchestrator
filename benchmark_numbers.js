const { performance } = require('perf_hooks');

const numbers = Array.from({ length: 10000 }, (_, i) => i * 1234.56);

const start1 = performance.now();
for (const num of numbers) {
  num.toLocaleString();
}
const end1 = performance.now();
console.log(`toLocaleString: ${end1 - start1} ms`);

const start2 = performance.now();
const formatter = new Intl.NumberFormat();
for (const num of numbers) {
  formatter.format(num);
}
const end2 = performance.now();
console.log(`Intl.NumberFormat: ${end2 - start2} ms`);
