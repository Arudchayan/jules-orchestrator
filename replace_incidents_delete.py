import sys

def run():
    with open("src/app/incidents/page.tsx", "r") as f:
        content = f.read()

    # createIncidentMutation
    content = content.replace("""    onError: (_error, _variables, context) => {
      if (context?.previousIncidents) {
        queryClient.setQueryData(["incidents"], context.previousIncidents)
      }
    },""", """    onError: (_error, _variables, context) => {
      if (context?.previousIncidents !== undefined) {
        queryClient.setQueryData(["incidents"], context.previousIncidents)
      } else {
        queryClient.invalidateQueries({ queryKey: ["incidents"] })
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["incidents"] })
    },""")

    # createEventMutation
    content = content.replace("""    onError: (_error, _variables, context) => {
      if (context?.previousEvents && selectedIncidentId) {
        queryClient.setQueryData(
          ["incident-events", selectedIncidentId],
          context.previousEvents
        )
      }
    },""", """    onError: (_error, _variables, context) => {
      if (context?.previousEvents !== undefined && selectedIncidentId) {
        queryClient.setQueryData(
          ["incident-events", selectedIncidentId],
          context.previousEvents
        )
      } else if (selectedIncidentId) {
        queryClient.invalidateQueries({ queryKey: ["incident-events", selectedIncidentId] })
      }
    },
    onSettled: () => {
      if (selectedIncidentId) {
        queryClient.invalidateQueries({ queryKey: ["incident-events", selectedIncidentId] })
      }
    },""")

    with open("src/app/incidents/page.tsx", "w") as f:
        f.write(content)

run()
