-- CreateTable
CREATE TABLE "JulesSessionSnapshot" (
    "id" TEXT NOT NULL,
    "julesSessionId" TEXT NOT NULL,
    "title" TEXT,
    "state" TEXT NOT NULL,
    "prompt" TEXT,
    "source" TEXT,
    "url" TEXT,
    "hasPr" BOOLEAN NOT NULL DEFAULT false,
    "failReasonRaw" TEXT,
    "lastAgentQuestion" TEXT,
    "minutesWaiting" INTEGER,
    "createTime" TIMESTAMP(3),
    "updateTime" TIMESTAMP(3),
    "rawJson" TEXT,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT,

    CONSTRAINT "JulesSessionSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SessionStateTransition" (
    "id" TEXT NOT NULL,
    "julesSessionId" TEXT NOT NULL,
    "fromState" TEXT,
    "toState" TEXT NOT NULL,
    "observedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SessionStateTransition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OperatorEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "type" TEXT NOT NULL,
    "sessionId" TEXT,
    "payload" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OperatorEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IngestCursor" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "cursor" TEXT,
    "lastSuccessAt" TIMESTAMP(3),
    "lastError" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IngestCursor_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "JulesSessionSnapshot_julesSessionId_key" ON "JulesSessionSnapshot"("julesSessionId");

-- CreateIndex
CREATE INDEX "JulesSessionSnapshot_state_updateTime_idx" ON "JulesSessionSnapshot"("state", "updateTime");

-- CreateIndex
CREATE INDEX "JulesSessionSnapshot_userId_state_idx" ON "JulesSessionSnapshot"("userId", "state");

-- CreateIndex
CREATE INDEX "SessionStateTransition_julesSessionId_observedAt_idx" ON "SessionStateTransition"("julesSessionId", "observedAt");

-- CreateIndex
CREATE INDEX "OperatorEvent_type_createdAt_idx" ON "OperatorEvent"("type", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "IngestCursor_key_key" ON "IngestCursor"("key");
