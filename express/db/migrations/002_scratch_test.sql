-- TABEL SEMENTARA untuk uji coba query. Akan dihapus lewat migrasi 003.
CREATE TABLE IF NOT EXISTS scratch_test (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    label TEXT NOT NULL,
    note TEXT,
    qty INTEGER NOT NULL DEFAULT 1 CHECK (qty > 0),
    service_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_scratch_test_label ON scratch_test (label);