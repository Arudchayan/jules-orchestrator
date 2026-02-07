export type PresenceStatus = "active" | "idle"

export type PresenceMember = {
  id: string
  name: string
  status: PresenceStatus
}

const PRESENCE_POOL: Array<Omit<PresenceMember, "status">> = [
  { id: "ac", name: "Avery Chen" },
  { id: "bk", name: "Blake Kim" },
  { id: "cs", name: "Casey Singh" },
  { id: "dj", name: "Dakota Jones" },
  { id: "em", name: "Elliot Martinez" },
  { id: "fl", name: "Finley Liu" },
  { id: "gp", name: "Grey Parker" },
  { id: "hm", name: "Harper Morgan" },
  { id: "ij", name: "Indigo James" },
]

const COLOR_CLASSES = [
  "bg-sky-500/20 text-sky-100",
  "bg-emerald-500/20 text-emerald-100",
  "bg-violet-500/20 text-violet-100",
  "bg-amber-500/20 text-amber-100",
  "bg-pink-500/20 text-pink-100",
  "bg-indigo-500/20 text-indigo-100",
  "bg-rose-500/20 text-rose-100",
  "bg-teal-500/20 text-teal-100",
  "bg-lime-500/20 text-lime-950",
]

const hashString = (value: string) => {
  let hash = 0
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) % 1000000007
  }
  return Math.abs(hash)
}

export const getPresenceMembers = (seed: string, max = 4): PresenceMember[] => {
  const hash = hashString(seed)
  const count = Math.max(1, Math.min(max, (hash % max) + 1))
  const start = hash % PRESENCE_POOL.length
  const members: PresenceMember[] = []

  for (let i = 0; i < count; i += 1) {
    const member = PRESENCE_POOL[(start + i) % PRESENCE_POOL.length]
    members.push({ ...member, status: i < 2 ? "active" : "idle" })
  }

  return members
}

export const getPresenceColor = (seed: string) => {
  const hash = hashString(seed)
  return COLOR_CLASSES[hash % COLOR_CLASSES.length]
}

export const getPresenceInitials = (name: string) =>
  name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()
