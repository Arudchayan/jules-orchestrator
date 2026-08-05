import { performance } from "perf_hooks";

const N = 10000;
const activities = Array.from({ length: N }, (_, i) => ({
  createTime: new Date(Date.now() - Math.random() * 10000000000).toISOString()
}));

const data1 = [...activities];
const data2 = [...activities];

const t0 = performance.now();
data1.sort((a, b) =>
  a.createTime > b.createTime ? 1 : a.createTime < b.createTime ? -1 : 0
);
const t1 = performance.now();

const t2 = performance.now();
data2.sort((a, b) => {
    return Date.parse(a.createTime) - Date.parse(b.createTime)
});
const t3 = performance.now();

console.log(`Lexicographical sort: ${t1 - t0}ms`);
console.log(`Date.parse sort: ${t3 - t2}ms`);
