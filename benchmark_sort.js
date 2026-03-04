import { performance } from 'perf_hooks';

const activities = Array.from({ length: 10000 }, (_, i) => ({
  createTime: new Date(Date.now() - Math.random() * 10000000000).toISOString()
}));

const start1 = performance.now();
const sorted1 = [...activities].sort((a, b) => new Date(a.createTime).getTime() - new Date(b.createTime).getTime());
const end1 = performance.now();
console.log(`new Date().getTime() sort: ${end1 - start1} ms`);

const start2 = performance.now();
const sorted2 = [...activities].sort((a, b) => a.createTime > b.createTime ? 1 : a.createTime < b.createTime ? -1 : 0);
const end2 = performance.now();
console.log(`string comparison sort: ${end2 - start2} ms`);

const isCorrect = sorted1.every((item, i) => item.createTime === sorted2[i].createTime);
console.log(`Results match: ${isCorrect}`);
