-- Database schema for Masakan Kartika catering order-recording MVP
-- Reference dialect: PostgreSQL 14+
-- Scope: chat-to-structured-order, manual correction, order list/search, monthly recap.
-- The original chat is intentionally NOT persisted by this schema.

CREATE TABLE catering_orders (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_label VARCHAR(160),
    source_channel VARCHAR(20),
    delivery_address TEXT NOT NULL,
    total_amount BIGINT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_orders_source_channel CHECK (
        source_channel IS NULL
        OR source_channel IN (
            'whatsapp',
            'tiktok',
            'langsung',
            'lainnya'
        )
    ),
    CONSTRAINT chk_orders_delivery_address CHECK (
        length(btrim(delivery_address)) > 0
    ),
    CONSTRAINT chk_orders_total_amount CHECK (
        total_amount IS NULL
        OR total_amount >= 0
    )
);

COMMENT ON TABLE catering_orders IS 'Satu catatan untuk satu pemesanan/acara. Satu pesanan dapat memiliki beberapa jadwal makan.';

COMMENT ON COLUMN catering_orders.event_label IS 'Nama/keterangan acara yang tidak memuat nama atau kontak pribadi pelanggan; opsional.';

COMMENT ON COLUMN catering_orders.delivery_address IS 'Alamat/lokasi acara. Gunakan alamat anonim atau data dummy pada dataset demonstrasi.';

COMMENT ON COLUMN catering_orders.total_amount IS 'Nominal total pesanan dalam rupiah (integer); NULL berarti belum disebutkan/tidak diketahui.';

COMMENT ON COLUMN catering_orders.source_channel IS 'Kanal asal pesanan jika diketahui: whatsapp, tiktok, langsung, atau lainnya.';

CREATE TABLE order_services (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES catering_orders (id) ON DELETE CASCADE,
    service_date DATE NOT NULL,
    meal_period VARCHAR(10) NOT NULL,
    ready_time TIME,
    portion_count INTEGER NOT NULL,
    serving_style VARCHAR(20),
    package_name VARCHAR(120),
    unit_price BIGINT,
    service_amount BIGINT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_services_meal_period CHECK (
        meal_period IN ('pagi', 'siang', 'malam')
    ),
    CONSTRAINT chk_services_portion_count CHECK (portion_count > 0),
    CONSTRAINT chk_services_serving_style CHECK (
        serving_style IS NULL
        OR serving_style IN (
            'prasmanan',
            'nasi_kotak',
            'lainnya'
        )
    ),
    CONSTRAINT chk_services_unit_price CHECK (
        unit_price IS NULL
        OR unit_price >= 0
    ),
    CONSTRAINT chk_services_service_amount CHECK (
        service_amount IS NULL
        OR service_amount >= 0
    )
);

COMMENT ON TABLE order_services IS 'Satu baris untuk satu tanggal dan satu jadwal makan (pagi/siang/malam) dalam sebuah pesanan.';

COMMENT ON COLUMN order_services.portion_count IS 'Jumlah porsi untuk jadwal makan ini, bukan jumlah seluruh pesanan.';

COMMENT ON COLUMN order_services.ready_time IS 'Jam makanan harus siap, jika tertulis pada chat (misalnya 18:00). Berbeda dari kategori meal_period.';

COMMENT ON COLUMN order_services.serving_style IS 'Jenis penyajian bila diketahui: prasmanan atau nasi_kotak.';

COMMENT ON COLUMN order_services.package_name IS 'Nama paket bila ada (misalnya Paket A/D/E); boleh NULL untuk menu custom.';

COMMENT ON COLUMN order_services.unit_price IS 'Harga per porsi dalam rupiah jika dinyatakan secara eksplisit.';

COMMENT ON COLUMN order_services.service_amount IS 'Nominal total khusus jadwal makan ini jika dinyatakan secara eksplisit; jangan isi dengan perkiraan.';

CREATE TABLE order_menu_items (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    service_id BIGINT NOT NULL REFERENCES order_services (id) ON DELETE CASCADE,
    item_name VARCHAR(180) NOT NULL,
    quantity NUMERIC(10, 2),
    quantity_unit VARCHAR(24),
    sort_order SMALLINT NOT NULL DEFAULT 1,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_menu_item_name CHECK (length(btrim(item_name)) > 0),
    CONSTRAINT chk_menu_item_quantity CHECK (
        quantity IS NULL
        OR quantity > 0
    ),
    CONSTRAINT chk_menu_item_sort_order CHECK (sort_order > 0)
);

COMMENT ON TABLE order_menu_items IS 'Daftar komponen menu pada satu jadwal makan. Item disimpan sebagai teks agar mendukung paket dan menu custom.';

COMMENT ON COLUMN order_menu_items.quantity IS 'Jumlah item hanya diisi jika berbeda atau disebutkan tersendiri, misalnya Es Dawet 40 porsi. NULL berarti mengikuti porsi jadwal/tidak disebutkan.';

COMMENT ON COLUMN order_menu_items.quantity_unit IS 'Satuan sebagaimana dinormalisasi, misalnya porsi, pax, box, atau kg.';

-- Indexes for the list and search screens in the MVP.
CREATE INDEX idx_order_services_date_period ON order_services (service_date, meal_period);

CREATE INDEX idx_order_services_order_date ON order_services (order_id, service_date);

CREATE INDEX idx_order_menu_items_service_sort ON order_menu_items (service_id, sort_order);

CREATE INDEX idx_order_menu_items_name ON order_menu_items (item_name);

CREATE INDEX idx_catering_orders_delivery_address ON catering_orders (lower(delivery_address));

CREATE INDEX idx_catering_orders_event_label ON catering_orders (event_label);

CREATE INDEX idx_catering_orders_created_at ON catering_orders (created_at DESC);