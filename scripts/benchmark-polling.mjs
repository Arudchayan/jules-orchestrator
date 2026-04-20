const timeoutMs = 60 * 60 * 1000;
const startTime = Date.now();
const simulatedApprovalTimeMs = 5 * 60 * 1000; // 5 minutes

let queriesFixed = 0;
let currentTimeFixed = 0;
while (currentTimeFixed < simulatedApprovalTimeMs && currentTimeFixed < timeoutMs) {
    queriesFixed++;
    currentTimeFixed += 5000;
}
console.log(`Fixed 5s polling: ${queriesFixed} queries in 5 minutes`);

let queriesBackoff = 0;
let currentTimeBackoff = 0;
let currentDelay = 5000;
const MAX_DELAY = 60000; // 60s max
while (currentTimeBackoff < simulatedApprovalTimeMs && currentTimeBackoff < timeoutMs) {
    queriesBackoff++;
    currentTimeBackoff += currentDelay;
    currentDelay = Math.min(currentDelay * 1.5, MAX_DELAY);
}
console.log(`Exponential backoff polling: ${queriesBackoff} queries in 5 minutes`);
