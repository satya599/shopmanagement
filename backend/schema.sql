-- PostgreSQL schema for the jewellery shop management application.
-- This file defines storage only; the current frontend still uses browser storage.

CREATE TABLE customers (
    id          text PRIMARY KEY,
    name        text NOT NULL CHECK (length(trim(name)) > 0),
    phone       text NOT NULL CHECK (length(trim(phone)) > 0),
    address     text NOT NULL DEFAULT '',
    photo_data  text,
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE products (
    id              text PRIMARY KEY,
    name            text NOT NULL CHECK (length(trim(name)) > 0),
    purity          text NOT NULL CHECK (purity IN ('24K', '22K', '18K', 'Silver')),
    gross_weight_g  numeric(12, 3) NOT NULL CHECK (gross_weight_g >= 0),
    net_weight_g    numeric(12, 3) NOT NULL CHECK (net_weight_g >= 0 AND net_weight_g <= gross_weight_g),
    unit_cost_npr   numeric(14, 2) NOT NULL DEFAULT 0 CHECK (unit_cost_npr >= 0),
    quantity        integer NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    photo_data      text,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE transactions (
    id                  text PRIMARY KEY,
    kind                text NOT NULL CHECK (kind IN ('Sale', 'Purchase', 'Expense')),
    party_name          text NOT NULL CHECK (length(trim(party_name)) > 0),
    customer_id         text REFERENCES customers(id) ON DELETE SET NULL,
    product_id          text REFERENCES products(id) ON DELETE SET NULL,
    transaction_date    date NOT NULL,
    due_date            date,
    due_time            time,
    total_npr           numeric(14, 2) NOT NULL CHECK (total_npr >= 0),
    cost_npr            numeric(14, 2) NOT NULL DEFAULT 0 CHECK (cost_npr >= 0),
    quantity            integer CHECK (quantity IS NULL OR quantity > 0),
    rate_per_gram_npr   numeric(14, 2) CHECK (rate_per_gram_npr IS NULL OR rate_per_gram_npr >= 0),
    making_per_gram_npr numeric(14, 2) CHECK (making_per_gram_npr IS NULL OR making_per_gram_npr >= 0),
    tax_npr             numeric(14, 2) NOT NULL DEFAULT 0 CHECK (tax_npr >= 0),
    discount_npr        numeric(14, 2) NOT NULL DEFAULT 0 CHECK (discount_npr >= 0),
    other_charges_npr   numeric(14, 2) NOT NULL DEFAULT 0 CHECK (other_charges_npr >= 0),
    -- Product details are snapshotted so old invoices remain accurate after stock edits.
    product_name        text,
    product_purity      text CHECK (product_purity IS NULL OR product_purity IN ('24K', '22K', '18K', 'Silver')),
    product_gross_g     numeric(12, 3) CHECK (product_gross_g IS NULL OR product_gross_g >= 0),
    product_net_g       numeric(12, 3) CHECK (product_net_g IS NULL OR product_net_g >= 0),
    product_photo_data  text,
    created_at          timestamptz NOT NULL DEFAULT now(),
    CHECK (product_net_g IS NULL OR product_gross_g IS NULL OR product_net_g <= product_gross_g)
);

CREATE INDEX transactions_customer_date_idx ON transactions (customer_id, transaction_date DESC);
CREATE INDEX transactions_kind_date_idx ON transactions (kind, transaction_date DESC);
CREATE INDEX transactions_due_date_idx ON transactions (due_date) WHERE due_date IS NOT NULL;

CREATE TABLE payments (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    transaction_id  text NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
    payment_date    date NOT NULL,
    amount_npr      numeric(14, 2) NOT NULL CHECK (amount_npr > 0),
    created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX payments_transaction_date_idx ON payments (transaction_id, payment_date);

CREATE TABLE reminder_events (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    transaction_id  text NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
    event_text      text NOT NULL,
    created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX reminder_events_transaction_idx ON reminder_events (transaction_id, created_at DESC);

CREATE TABLE metal_rate_sets (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    effective_date  date NOT NULL,
    effective_time  time NOT NULL,
    created_at      timestamptz NOT NULL DEFAULT now(),
    UNIQUE (effective_date, effective_time)
);

CREATE TABLE metal_rates (
    rate_set_id     bigint NOT NULL REFERENCES metal_rate_sets(id) ON DELETE CASCADE,
    purity          text NOT NULL CHECK (purity IN ('24K', '22K', '18K', 'Silver')),
    rate_per_gram_npr numeric(14, 2) NOT NULL CHECK (rate_per_gram_npr > 0),
    PRIMARY KEY (rate_set_id, purity)
);

CREATE TABLE workspace_settings (
    id          smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    language    text NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'hi')),
    reminders   boolean NOT NULL DEFAULT true,
    updated_at  timestamptz NOT NULL DEFAULT now()
);

INSERT INTO workspace_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
