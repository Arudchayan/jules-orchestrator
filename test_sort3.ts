import { performance } from "perf_hooks";

type Session = {
  id: string;
  createTime: string;
  state: string;
}

const N = 10000;
const sessions: Session[] = Array.from({ length: N }, (_, i) => ({
  id: i.toString(),
  createTime: new Date(Date.now() - Math.random() * 10000000000).toISOString(),
  state: "QUEUED"
}));

const data1 = [...sessions];
const data2 = [...sessions];

const getSessionPresentation = (state: string) => ({ priority: 1, filter: "running" });

const t0 = performance.now();
data1.sort((a, b) => {
  const priorityDelta =
    getSessionPresentation(a.state).priority - getSessionPresentation(b.state).priority
  if (priorityDelta !== 0) return priorityDelta
  return a.createTime < b.createTime ? 1 : a.createTime > b.createTime ? -1 : 0
});
const t1 = performance.now();

const t2 = performance.now();
data2.sort((a, b) => {
  const priorityDelta =
    getSessionPresentation(a.state).priority - getSessionPresentation(b.state).priority
  if (priorityDelta !== 0) return priorityDelta
  return Date.parse(b.createTime) - Date.parse(a.createTime)
});
const t3 = performance.now();

console.log(`Lexicographical sort: ${t1 - t0}ms`);
console.log(`Date.parse sort: ${t3 - t2}ms`);
