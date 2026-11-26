-- Opaque bearer sessions. Only SHA-256 token digests are persisted.
CREATE TABLE auth_sessions (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL,
    token_hash VARCHAR(64) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_auth_sessions_user
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT uq_auth_sessions_token_hash UNIQUE (token_hash),
    CONSTRAINT chk_auth_sessions_token_hash
        CHECK (token_hash ~ '^[a-f0-9]{64}$'),
    CONSTRAINT chk_auth_sessions_expiry
        CHECK (expires_at > created_at)
);

CREATE INDEX idx_auth_sessions_user_active
    ON auth_sessions (user_id, expires_at DESC)
    WHERE revoked_at IS NULL;

CREATE INDEX idx_auth_sessions_active_expiry
    ON auth_sessions (expires_at)
    WHERE revoked_at IS NULL;

COMMENT ON TABLE auth_sessions IS 'Opaque bearer sessions; only a SHA-256 digest of each access token is stored.';
COMMENT ON COLUMN auth_sessions.token_hash IS 'SHA-256 hex digest of a random bearer token. The raw token is only returned once.';
COMMENT ON COLUMN auth_sessions.revoked_at IS 'Non-NULL means the session was explicitly logged out or revoked.';
