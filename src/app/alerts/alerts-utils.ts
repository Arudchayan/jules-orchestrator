export function toggleChannel(channels: string[], channel: string): string[] {
  if (channels.includes(channel)) {
    return channels.filter((item) => item !== channel)
  }
  return [...channels, channel]
}
