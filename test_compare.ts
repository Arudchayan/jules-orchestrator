import { performance } from "perf_hooks";

type AnalyticsObservation = {
  observedAt?: Date | string | null;
  updateTime?: Date | string | null;
  createTime?: Date | string | null;
};

function timestampForObservation(observation: AnalyticsObservation): number {
  const value = observation.observedAt ?? observation.updateTime ?? observation.createTime
  if (value instanceof Date) return value.getTime()
  if (typeof value === "string" && value.trim()) return Date.parse(value)
  return Number.NaN
}

function compareObservations(a: AnalyticsObservation, b: AnalyticsObservation): number {
  const aVal = a.observedAt ?? a.updateTime ?? a.createTime
  const bVal = b.observedAt ?? b.updateTime ?? b.createTime

  if (typeof aVal === "string" && typeof bVal === "string") {
    return aVal < bVal ? -1 : aVal > bVal ? 1 : 0
  }

  return timestampForObservation(a) - timestampForObservation(b)
}

const N = 50000;
const data: AnalyticsObservation[] = Array.from({ length: N }, (_, i) => ({
  observedAt: new Date(Date.now() - Math.random() * 10000000000).toISOString()
}));

const data1 = [...data];
const data2 = [...data];

const t0 = performance.now();
data1.sort((a, b) => timestampForObservation(a) - timestampForObservation(b));
const t1 = performance.now();

const t2 = performance.now();
data2.sort(compareObservations);
const t3 = performance.now();

console.log(`Original Date.parse sort: ${t1 - t0}ms`);
console.log(`Lexicographical sort: ${t3 - t2}ms`);
