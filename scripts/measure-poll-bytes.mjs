#!/usr/bin/env node

const DEFAULT_SESSION_COUNT = 500;
const DEFAULT_DETAIL_BYTES = 24_000;
const DEFAULT_SNAPSHOT_CARD_BYTES = 1_400;
const DEFAULT_ACTIVE_DETAIL_SHARE = 0.18;

function numberFromEnv(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

const sessionCount = numberFromEnv("POLL_BYTES_SESSION_COUNT", DEFAULT_SESSION_COUNT);
const detailBytes = numberFromEnv("POLL_BYTES_DETAIL_BYTES", DEFAULT_DETAIL_BYTES);
const snapshotCardBytes = numberFromEnv("POLL_BYTES_SNAPSHOT_CARD_BYTES", DEFAULT_SNAPSHOT_CARD_BYTES);
const activeDetailShare = Math.min(
  1,
  numberFromEnv("POLL_BYTES_ACTIVE_DETAIL_SHARE", DEFAULT_ACTIVE_DETAIL_SHARE),
);

const before = {
  description: "Live catalog/detail polling every interval for all visible sessions.",
  bytesPerInterval: sessionCount * detailBytes,
};

const after = {
  description:
    "Snapshot inbox cards plus visibility/terminal-gated detail polling for active sessions only.",
  bytesPerInterval:
    sessionCount * snapshotCardBytes + Math.ceil(sessionCount * activeDetailShare) * detailBytes,
};

const savings = before.bytesPerInterval > 0
  ? 1 - after.bytesPerInterval / before.bytesPerInterval
  : 0;

console.log(JSON.stringify({
  methodology:
    "Architecture estimate: compare pre-M2 live polling bytes against M2 snapshot cards plus active visible detail polling. Override inputs with POLL_BYTES_* env vars when live traces are available.",
  inputs: {
    sessionCount,
    detailBytes,
    snapshotCardBytes,
    activeDetailShare,
  },
  before,
  after,
  savingsPercent: Math.round(savings * 1000) / 10,
  targetPercent: 40,
}, null, 2));
