import { performance } from "perf_hooks";

type AnalyticsObservation = {
  observedAt?: string;
  updateTime?: string;
  createTime?: string;
};

function timestampForObservation(observation: AnalyticsObservation): number {
  const value = observation.observedAt ?? observation.updateTime ?? observation.createTime;
  if (typeof value === "string" && value.trim()) return Date.parse(value);
  return Number.NaN;
}

const N = 10000;
const data: AnalyticsObservation[] = Array.from({ length: N }, (_, i) => ({
  observedAt: new Date(Date.now() - Math.random() * 10000000000).toISOString()
}));

const data1 = [...data];
const data2 = [...data];

const t0 = performance.now();
data1.sort((a, b) => timestampForObservation(a) - timestampForObservation(b));
const t1 = performance.now();

const t2 = performance.now();
data2.sort((a, b) => {
  const aVal = a.observedAt ?? a.updateTime ?? a.createTime;
  const bVal = b.observedAt ?? b.updateTime ?? b.createTime;
  if (typeof aVal === "string" && typeof bVal === "string") {
      return aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
  }
  return timestampForObservation(a) - timestampForObservation(b);
});
const t3 = performance.now();

console.log(`Date.parse sort: ${t1 - t0}ms`);
console.log(`Lexicographical sort: ${t3 - t2}ms`);
