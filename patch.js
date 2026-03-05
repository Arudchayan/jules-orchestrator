/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('fs');

function replaceInFile(filepath, searchValue, replaceValue) {
  let content = fs.readFileSync(filepath, 'utf8');
  content = content.replace(searchValue, replaceValue);
  fs.writeFileSync(filepath, content);
}

// Update src/app/sessions/page.tsx
replaceInFile(
  'src/app/sessions/page.tsx',
  `  const filteredSessions = useMemo(() => {
    // Optimization: Lift toLowerCase out of the filter loop
    // Benchmark: Avoids O(N) string allocations and normalizations, significantly improving search performance on large lists.
    const searchLower = search.toLowerCase()
    return sessions.filter((session) => {
      const matchesFilter =
        filter === "all" ||
        (filter === "active" && ACTIVE_STATES.has(session.state)) ||
        session.state === filter

      const matchesSearch =
        !searchLower ||
        session.title?.toLowerCase().includes(searchLower) ||
        session.prompt?.toLowerCase().includes(searchLower) ||
        getRepoLabel(session).toLowerCase().includes(searchLower)

      return matchesFilter && matchesSearch
    })
  }, [sessions, filter, search, getRepoLabel])`,
  `  const searchableSessions = useMemo(() => {
    return sessions.map((session) => ({
      ...session,
      _searchIndex: (
        (session.title || "") +
        " " +
        (session.prompt || "") +
        " " +
        getRepoLabel(session)
      ).toLowerCase(),
      _createTimeMs: new Date(session.createTime).getTime()
    }))
  }, [sessions, getRepoLabel])

  const filteredSessions = useMemo(() => {
    // Optimization: Lift toLowerCase out of the filter loop
    // Benchmark: Avoids O(N) string allocations and normalizations, significantly improving search performance on large lists.
    const searchLower = search.toLowerCase()
    return searchableSessions.filter((session) => {
      const matchesFilter =
        filter === "all" ||
        (filter === "active" && ACTIVE_STATES.has(session.state)) ||
        session.state === filter

      const matchesSearch = !searchLower || session._searchIndex.includes(searchLower)

      return matchesFilter && matchesSearch
    })
  }, [searchableSessions, filter, search])`
);

let sessionContent = fs.readFileSync('src/app/sessions/page.tsx', 'utf8');
sessionContent = sessionContent.replace(/new Date\(session\.createTime\)/g, 'session._createTimeMs');
fs.writeFileSync('src/app/sessions/page.tsx', sessionContent);

console.log("Patched sessions");
