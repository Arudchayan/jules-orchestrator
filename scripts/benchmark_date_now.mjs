import { performance } from 'perf_hooks';

const COUNT = 100000;

const startNewDate = performance.now();
for (let i = 0; i < COUNT; i++) {
  new Date().toISOString();
}
const endNewDate = performance.now();

const startStringAlloc = performance.now();
for (let i = 0; i < COUNT; i++) {
  String(Date.now());
}
const endStringAlloc = performance.now();

console.log(`new Date().toISOString() x ${COUNT}: ${(endNewDate - startNewDate).toFixed(2)}ms`);
console.log(`String(Date.now()) x ${COUNT}: ${(endStringAlloc - startStringAlloc).toFixed(2)}ms`);
