sed -i 's/const startTime = Date.now();/const startTime = Date.now();\n  let currentDelay = 5000;/g' src/lib/workflow-engine/step-handlers.ts
sed -i 's/await delayTimer(5000, undefined, { signal: options.signal });/await delayTimer(currentDelay, undefined, { signal: options.signal });/g' src/lib/workflow-engine/step-handlers.ts
sed -i '/throw error;/!b;n;c\    }\n    currentDelay = Math.min(currentDelay * 1.5, 60000);' src/lib/workflow-engine/step-handlers.ts
