import { performance } from "perf_hooks";

type AnalyticsObservation = {
  observedAt?: Date | string | null;
  updateTime?: Date | string | null;
  createTime?: Date | string | null;
  _observedAtStr?: string | null; // Cached
  _observedAtMs?: number | null; // Cached
};

function timestampForObservation(observation: AnalyticsObservation): number {
  if (observation._observedAtMs !== undefined) return observation._observedAtMs ?? Number.NaN;
  const value = observation.observedAt ?? observation.updateTime ?? observation.createTime;
  if (value instanceof Date) {
    observation._observedAtMs = value.getTime();
    return observation._observedAtMs;
  }
  if (typeof value === "string" && value.trim()) {
    observation._observedAtStr = value;
    observation._observedAtMs = Date.parse(value);
    return observation._observedAtMs;
  }
  observation._observedAtMs = Number.NaN;
  return Number.NaN;
}

const N = 50000;
const data: AnalyticsObservation[] = Array.from({ length: N }, (_, i) => ({
  observedAt: new Date(Date.now() - Math.random() * 10000000000).toISOString()
}));

const data1 = [...data].map(x => ({...x}));
const data2 = [...data].map(x => ({...x}));
const data3 = [...data].map(x => ({...x}));

const t0 = performance.now();
data1.sort((a, b) => timestampForObservation(a) - timestampForObservation(b));
const t1 = performance.now();

const t2 = performance.now();
data2.sort((a, b) => {
  const aVal = a.observedAt ?? a.updateTime ?? a.createTime
  const bVal = b.observedAt ?? b.updateTime ?? b.createTime
  if (typeof aVal === "string" && typeof bVal === "string") {
    return aVal < bVal ? -1 : aVal > bVal ? 1 : 0
  }
  return timestampForObservation(a) - timestampForObservation(b)
});
const t3 = performance.now();

console.log(`Original Date.parse sort (cached via object mutation? No, it mutates but sort does $O(N \log N)$): ${t1 - t0}ms`);
console.log(`Lexicographical sort (no cache): ${t3 - t2}ms`);
