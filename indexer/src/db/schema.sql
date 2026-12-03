CREATE TABLE IF NOT EXISTS sync_cursor (
  id TEXT PRIMARY KEY,
  last_ledger BIGINT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS governors (
  contract_id TEXT PRIMARY KEY,
  registry_id TEXT NOT NULL,
  signers JSONB NOT NULL,
  threshold INTEGER NOT NULL,
  min_timelock_secs BIGINT NOT NULL,
  guardian TEXT NOT NULL,
  paused BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS fleets (
  governor TEXT NOT NULL,
  tag TEXT NOT NULL,
  current_wasm_hash TEXT NOT NULL,
  factory TEXT,
  label TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (governor, tag)
);

CREATE TABLE IF NOT EXISTS fleet_instances (
  governor TEXT NOT NULL,
  tag TEXT NOT NULL,
  instance_address TEXT NOT NULL,
  registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (governor, tag, instance_address)
);

CREATE TABLE IF NOT EXISTS proposals (
  governor TEXT NOT NULL,
  proposal_id BIGINT NOT NULL,
  tag TEXT NOT NULL,
  proposer TEXT NOT NULL,
  new_wasm_hash TEXT NOT NULL,
  approvals JSONB NOT NULL,
  timelock_secs BIGINT NOT NULL,
  eta BIGINT NOT NULL,
  status TEXT NOT NULL,
  metadata_uri TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  veto_reason TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (governor, proposal_id)
);

CREATE TABLE IF NOT EXISTS events (
  id BIGSERIAL PRIMARY KEY,
  ledger BIGINT NOT NULL,
  tx_hash TEXT NOT NULL,
  contract_id TEXT NOT NULL,
  topic TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_proposals_status ON proposals (status);
CREATE INDEX IF NOT EXISTS idx_proposals_governor_tag ON proposals (governor, tag);
CREATE INDEX IF NOT EXISTS idx_events_ledger ON events (ledger);
CREATE INDEX IF NOT EXISTS idx_events_contract_id ON events (contract_id);
