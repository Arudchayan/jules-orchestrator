import { performance } from "perf_hooks";

function benchmark() {
  const data = Array.from({ length: 50000 }, (_, i) => ({
    observedAt: new Date(Date.now() - Math.random() * 10000000000).toISOString(),
    updateTime: null,
    createTime: null
  }));

  // Old way
  const data1 = [...data].map(x => ({...x}));
  let oldTime = 0;

  function oldTimestamp(obs: any) {
    const value = obs.observedAt ?? obs.updateTime ?? obs.createTime;
    if (value instanceof Date) return value.getTime();
    if (typeof value === "string" && value.trim()) return Date.parse(value);
    return Number.NaN;
  }

  const start1 = performance.now();
  data1.sort((a, b) => oldTimestamp(a) - oldTimestamp(b));
  oldTime = performance.now() - start1;

  // New way
  const data2 = [...data].map(x => ({...x}));
  let newTime = 0;
  const start2 = performance.now();
  data2.sort((a, b) => {
    const aVal = a.observedAt ?? a.updateTime ?? a.createTime;
    const bVal = b.observedAt ?? b.updateTime ?? b.createTime;
    if (typeof aVal === "string" && typeof bVal === "string") {
      return aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
    }
    return oldTimestamp(a) - oldTimestamp(b);
  });
  newTime = performance.now() - start2;

  return { oldTime, newTime };
}

const res = benchmark();
console.log(`Old parsing: ${res.oldTime.toFixed(2)}ms, New string comparison: ${res.newTime.toFixed(2)}ms`);
