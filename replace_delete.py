import sys

def run():
    with open("src/app/integrations/page.tsx", "r") as f:
        content = f.read()

    search = """  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/integrations/${id}`, { method: "DELETE" })
      if (!response.ok) throw new Error(await getApiErrorMessage(response, "Failed to delete integration"))
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] })
      toast.success("Integration removed")
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Failed to delete integration")
    },
  })"""

    replace = """  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/integrations/${id}`, { method: "DELETE" })
      if (!response.ok) throw new Error(await getApiErrorMessage(response, "Failed to delete integration"))
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["integrations"] })
      const previousIntegrations = queryClient.getQueryData<{ integrations: Integration[] }>(["integrations"])
      
      queryClient.setQueryData<{ integrations: Integration[] }>(["integrations"], (old) => {
        if (!old) return old
        return {
          ...old,
          integrations: old.integrations.filter(i => i.id !== id)
        }
      })
      
      return { previousIntegrations }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] })
      toast.success("Integration removed")
    },
    onError: (error, _variables, context) => {
      if (context?.previousIntegrations !== undefined) {
        queryClient.setQueryData(["integrations"], context.previousIntegrations)
      } else {
        queryClient.invalidateQueries({ queryKey: ["integrations"] })
      }
      toast.error(error instanceof Error ? error.message : "Failed to delete integration")
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] })
    }
  })"""

    content = content.replace(search, replace)
    
    # Also update the other ones to handle undefined previous data and add onSettled
    # createMutation
    content = content.replace("""    onError: (error, _variables, context) => {
      if (context?.previousIntegrations) {
        queryClient.setQueryData(["integrations"], context.previousIntegrations)
      }
      toast.error(error instanceof Error ? error.message : "Failed to create integration")
    },
    onSuccess: () => {""", """    onError: (error, _variables, context) => {
      if (context?.previousIntegrations !== undefined) {
        queryClient.setQueryData(["integrations"], context.previousIntegrations)
      } else {
        queryClient.invalidateQueries({ queryKey: ["integrations"] })
      }
      toast.error(error instanceof Error ? error.message : "Failed to create integration")
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] })
    },
    onSuccess: () => {""")
    
    # toggleMutation
    content = content.replace("""    onError: (error, _variables, context) => {
      if (context?.previousIntegrations) {
        queryClient.setQueryData(["integrations"], context.previousIntegrations)
      }
      toast.error(error instanceof Error ? error.message : "Failed to update integration")
    },
  })""", """    onError: (error, _variables, context) => {
      if (context?.previousIntegrations !== undefined) {
        queryClient.setQueryData(["integrations"], context.previousIntegrations)
      } else {
        queryClient.invalidateQueries({ queryKey: ["integrations"] })
      }
      toast.error(error instanceof Error ? error.message : "Failed to update integration")
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] })
    }
  })""")

    with open("src/app/integrations/page.tsx", "w") as f:
        f.write(content)

run()
