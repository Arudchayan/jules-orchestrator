with open("src/app/api/search/route.ts", "r") as f:
    content = f.read()

content = content.replace(
    '''  const integrationResults = allowedTypes.has("integration")
    ? await prisma.integration.findMany({
        where: {
          userId: user.id,
          OR: query
            ? [
                { name: { contains: query } },
                { type: { contains: query } },
              ]
            : undefined,
        },
        orderBy: { updatedAt: "desc" },
        take: MAX_RESULTS_PER_TYPE,
      })
    : []''',
    '''  const integrationResults = allowedTypes.has("integration")
    ? await prisma.integration.findMany({
        where: {
          userId: user.id,
          OR: query
            ? [
                { name: { contains: query } },
                { type: { contains: query } },
              ]
            : undefined,
        },
        orderBy: { updatedAt: "desc" },
        take: MAX_RESULTS_PER_TYPE,
      })
    : []

  const incidentResults = allowedTypes.has("incident")
    ? await prisma.incident.findMany({
        where: {
          OR: query
            ? [
                { title: { contains: query } },
                { description: { contains: query } },
              ]
            : undefined,
        },
        orderBy: { updatedAt: "desc" },
        take: MAX_RESULTS_PER_TYPE,
      })
    : []'''
)

content = content.replace(
    '''      _searchIndex: (
        item.name + " " + `${item.type} integration` + " " + (user.name || user.email || "") + " " + item.type
      ).toLowerCase()
    })),
  ]''',
    '''      _searchIndex: (
        item.name + " " + `${item.type} integration` + " " + (user.name || user.email || "") + " " + item.type
      ).toLowerCase()
    })),
    ...incidentResults.map((item) => ({
      id: item.id,
      type: "incident" as const,
      title: item.title,
      summary: item.description || "No description provided",
      status: item.status,
      updatedAt: item.updatedAt.toISOString(),
      owner: user.name || user.email,
      tags: [item.severity],
      _updatedAtMs: item.updatedAt.getTime(),
      _searchIndex: (
        item.title + " " + (item.description || "No description provided") + " " + item.status + " " + item.severity
      ).toLowerCase()
    })),
  ]'''
)

with open("src/app/api/search/route.ts", "w") as f:
    f.write(content)
