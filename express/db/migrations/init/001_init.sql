-- TABEL DUMMY untuk menguji migrasi awal. Akan dihapus lewat migrasi 003.
CREATE TABLE IF NOT EXISTS dummy_init (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO
    dummy_init (name)
VALUES ('hello')
ON CONFLICT (name) DO NOTHING;