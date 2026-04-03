const fs = require('fs');
let content = fs.readFileSync('src/lib/autopilot-engine.ts', 'utf-8');

// The error is Type error: 'session' is possibly 'undefined'.
// Line 33: if (session.state === "COMPLETED") {
// Line 88: if (session.state === "COMPLETED") {

// Fix line 33 (and 88 if necessary)
// If getSession can return undefined, we should check it.

// Let's replace:
// if (session.state === "COMPLETED") {
// with
// if (session?.state === "COMPLETED") {

content = content.replace(/if \(session\.state === "COMPLETED"\) \{/g, 'if (session?.state === "COMPLETED") {');

fs.writeFileSync('src/lib/autopilot-engine.ts', content);
