-- O6: generated tsvector column for similar-failure search on failReasonRaw.
ALTER TABLE "JulesSessionSnapshot"
ADD COLUMN "failReasonSearch" tsvector
GENERATED ALWAYS AS (to_tsvector('english', coalesce("failReasonRaw", ''))) STORED;

CREATE INDEX "JulesSessionSnapshot_failReasonSearch_idx"
ON "JulesSessionSnapshot"
USING GIN ("failReasonSearch");
