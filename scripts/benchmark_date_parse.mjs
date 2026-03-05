import { performance } from 'perf_hooks';

const COUNT = 100000;
const ISO_DATE = "2024-11-18T08:20:00Z";

const startNewDate = performance.now();
for (let i = 0; i < COUNT; i++) {
  new Date(ISO_DATE).getTime();
}
const endNewDate = performance.now();

const startDateParse = performance.now();
for (let i = 0; i < COUNT; i++) {
  Date.parse(ISO_DATE);
}
const endDateParse = performance.now();

console.log(`new Date(str).getTime() x ${COUNT}: ${(endNewDate - startNewDate).toFixed(2)}ms`);
console.log(`Date.parse(str) x ${COUNT}: ${(endDateParse - startDateParse).toFixed(2)}ms`);
