-- patch_022: contract sent / contract signed tick boxes on jobs
-- Additive and safe to re-run.

ALTER TABLE jobs ADD COLUMN IF NOT EXISTS contract_sent   BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS contract_signed BOOLEAN NOT NULL DEFAULT FALSE;

-- Check: both columns should be listed
SELECT column_name FROM information_schema.columns
WHERE table_name = 'jobs' AND column_name IN ('contract_sent', 'contract_signed');
