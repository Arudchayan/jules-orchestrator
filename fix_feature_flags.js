const fs = require('fs');
let content = fs.readFileSync('src/lib/feature-flags.ts', 'utf8');

content = content.replace(
  /"skills",\n  "webhooks",/g,
  '"skills",\n  "agents",\n  "webhooks",'
);

content = content.replace(
  /{ prefix: "\/skills", feature: "skills" },/g,
  '{ prefix: "/skills", feature: "skills" },\n  { prefix: "/agents", feature: "agents" },'
);

fs.writeFileSync('src/lib/feature-flags.ts', content);
