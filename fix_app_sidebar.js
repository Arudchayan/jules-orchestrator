const fs = require('fs');
let content = fs.readFileSync('src/components/app-sidebar.tsx', 'utf8');

// We need to add Agents to the Navigation. It fits well under Configuration or Operations.
// Let's add it to Configuration

content = content.replace(
  /{ title: "Models", url: "\/models", feature: "models" },/g,
  '{ title: "Models", url: "/models", feature: "models" },\n      { title: "Agent Groups", url: "/agents", feature: "agents" },'
);

fs.writeFileSync('src/components/app-sidebar.tsx', content);
