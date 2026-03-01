const { performance } = require('perf_hooks');

const dates = Array.from({ length: 10000 }, (_, i) => new Date(Date.now() - i * 1000000));

const start1 = performance.now();
for (const date of dates) {
  date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
const end1 = performance.now();
console.log(`toLocaleDateString: ${end1 - start1} ms`);

const start2 = performance.now();
const formatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
for (const date of dates) {
  formatter.format(date);
}
const end2 = performance.now();
console.log(`Intl.DateTimeFormat: ${end2 - start2} ms`);
