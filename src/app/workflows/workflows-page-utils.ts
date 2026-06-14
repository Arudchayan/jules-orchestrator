export { getApiErrorMessage } from "@/lib/api-client"

export const workflowsTimeFormatter = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
})
