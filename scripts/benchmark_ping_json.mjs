import { performance } from 'perf_hooks';

const COUNT = 100000;

// Current approach
const startCurrent = performance.now();
for (let i = 0; i < COUNT; i++) {
  JSON.stringify({
    ok: true,
    timestamp: new Date().toISOString(),
  });
}
const endCurrent = performance.now();

// Optimized approach 1: String concat
const startOpt1 = performance.now();
for (let i = 0; i < COUNT; i++) {
  '{"ok":true,"timestamp":"' + new Date().toISOString() + '"}';
}
const endOpt1 = performance.now();

// Optimized approach 2: String concat + Date.now() instead of toISOString
const startOpt2 = performance.now();
for (let i = 0; i < COUNT; i++) {
  '{"ok":true,"timestamp":' + Date.now() + '}';
}
const endOpt2 = performance.now();


console.log(`Current (new Date().toISOString() + JSON.stringify) x ${COUNT}: ${(endCurrent - startCurrent).toFixed(2)}ms`);
console.log(`Opt 1 (String concat + new Date().toISOString()) x ${COUNT}: ${(endOpt1 - startOpt1).toFixed(2)}ms`);
console.log(`Opt 2 (String concat + Date.now()) x ${COUNT}: ${(endOpt2 - startOpt2).toFixed(2)}ms`);
