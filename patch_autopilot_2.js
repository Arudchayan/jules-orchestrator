const fs = require('fs');
let content = fs.readFileSync('src/lib/autopilot-engine.ts', 'utf-8');

// Fix 1: session.state === "FAILED" -> session?.state === "FAILED" (line 40)
content = content.replace(/\} else if \(session\.state === "FAILED"\) \{/g, '} else if (session?.state === "FAILED") {');

// Fix 2: implicit any parameters (line 93)
// filter(a => a.agentMessaged) -> filter((a: any) => a.agentMessaged)
content = content.replace(/\.filter\(a => a\.agentMessaged\)/g, '.filter((a: any) => a.agentMessaged)');

// Fix 3: sort((a, b) => ...) -> sort((a: any, b: any) => ...)
content = content.replace(/\.sort\(\(a, b\) => \(b\.createTime > a\.createTime \? 1 : b\.createTime < a\.createTime \? -1 : 0\)\)/g, '.sort((a: any, b: any) => (b.createTime > a.createTime ? 1 : b.createTime < a.createTime ? -1 : 0))');

fs.writeFileSync('src/lib/autopilot-engine.ts', content);
