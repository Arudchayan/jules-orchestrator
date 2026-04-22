const { performance } = require('perf_hooks');

// Simulating multiple components subscribing to a single interval vs multiple intervals
const componentsCount = 1000;

// Local intervals
const startLocal = performance.now();
const localTimers = [];
for (let i = 0; i < componentsCount; i++) {
    localTimers.push(setInterval(() => {}, 1000));
}
localTimers.forEach(t => clearInterval(t));
const endLocal = performance.now();

// Global interval
const startGlobal = performance.now();
const callbacks = [];
for (let i = 0; i < componentsCount; i++) {
    callbacks.push(() => {});
}
const globalTimer = setInterval(() => {
    callbacks.forEach(cb => cb());
}, 1000);
clearInterval(globalTimer);
const endGlobal = performance.now();

console.log(`Local Intervals Setup: ${(endLocal - startLocal).toFixed(4)}ms`);
console.log(`Global Interval Setup: ${(endGlobal - startGlobal).toFixed(4)}ms`);
