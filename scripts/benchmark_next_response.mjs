import { NextResponse } from "next/server";
import { performance } from 'perf_hooks';

const COUNT = 100000;

const startCurrent = performance.now();
for (let i = 0; i < COUNT; i++) {
  NextResponse.json({
    ok: true,
    timestamp: new Date().toISOString(),
  });
}
const endCurrent = performance.now();

const startOpt1 = performance.now();
for (let i = 0; i < COUNT; i++) {
  new Response('{"ok":true,"timestamp":"' + new Date().toISOString() + '"}', {
    headers: { 'content-type': 'application/json' },
  });
}
const endOpt1 = performance.now();

const startOpt2 = performance.now();
for (let i = 0; i < COUNT; i++) {
  new Response('{"ok":true,"timestamp":' + Date.now() + '}', {
    headers: { 'content-type': 'application/json' },
  });
}
const endOpt2 = performance.now();


console.log(`Current (NextResponse.json) x ${COUNT}: ${(endCurrent - startCurrent).toFixed(2)}ms`);
console.log(`Opt 1 (new Response + string concat) x ${COUNT}: ${(endOpt1 - startOpt1).toFixed(2)}ms`);
console.log(`Opt 2 (new Response + Date.now()) x ${COUNT}: ${(endOpt2 - startOpt2).toFixed(2)}ms`);
