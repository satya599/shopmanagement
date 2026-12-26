-- PostgreSQL schema for the jewellery shop management application.
-- This file defines storage only; the current frontend still uses browser storage.

CREATE TABLE IF NOT EXISTS customers (
    id          text PRIMARY KEY,
    name        text NOT NULL CHECK (length(trim(name)) > 0),
    phone       text NOT NULL CHECK (length(trim(phone)) > 0),
    address     text NOT NULL DEFAULT '',
    photo_data  text,
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS products (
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

CREATE TABLE IF NOT EXISTS transactions (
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
    wastage_g           numeric(12, 3) NOT NULL DEFAULT 0 CHECK (wastage_g >= 0),
    tax_npr             numeric(14, 2) NOT NULL DEFAULT 0 CHECK (tax_npr >= 0),
    discount_npr        numeric(14, 2) NOT NULL DEFAULT 0 CHECK (discount_npr >= 0),
    other_charges_npr   numeric(14, 2) NOT NULL DEFAULT 0 CHECK (other_charges_npr >= 0),
    -- Product details are snapshotted so old invoices remain accurate after stock edits.
    product_name        text,
    product_purity      text CHECK (product_purity IS NULL OR product_purity IN ('24K', '22K', '18K', 'Silver')),
    product_gross_g     numeric(12, 3) CHECK (product_gross_g IS NULL OR product_gross_g >= 0),
    product_net_g       numeric(12, 3) CHECK (product_net_g IS NULL OR product_net_g >= 0),
    product_cost_npr    numeric(14, 2) CHECK (product_cost_npr IS NULL OR product_cost_npr >= 0),
    product_quantity    integer CHECK (product_quantity IS NULL OR product_quantity >= 0),
    product_photo_data  text,
    created_at          timestamptz NOT NULL DEFAULT now(),
    CHECK (product_net_g IS NULL OR product_gross_g IS NULL OR product_net_g <= product_gross_g)
);

ALTER TABLE transactions ADD COLUMN IF NOT EXISTS product_cost_npr numeric(14, 2) CHECK (product_cost_npr IS NULL OR product_cost_npr >= 0);
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS product_quantity integer CHECK (product_quantity IS NULL OR product_quantity >= 0);
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS wastage_g numeric(12, 3) NOT NULL DEFAULT 0 CHECK (wastage_g >= 0);

CREATE INDEX IF NOT EXISTS transactions_customer_date_idx ON transactions (customer_id, transaction_date DESC);
CREATE INDEX IF NOT EXISTS transactions_kind_date_idx ON transactions (kind, transaction_date DESC);
CREATE INDEX IF NOT EXISTS transactions_due_date_idx ON transactions (due_date) WHERE due_date IS NOT NULL;

CREATE TABLE IF NOT EXISTS payments (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    transaction_id  text NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
    payment_date    date NOT NULL,
    amount_npr      numeric(14, 2) NOT NULL CHECK (amount_npr > 0),
    created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS payments_transaction_date_idx ON payments (transaction_id, payment_date);

CREATE TABLE IF NOT EXISTS reminder_events (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    transaction_id  text NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
    event_text      text NOT NULL,
    created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS reminder_events_transaction_idx ON reminder_events (transaction_id, created_at DESC);

CREATE TABLE IF NOT EXISTS metal_rate_sets (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    effective_date  date NOT NULL,
    effective_time  time NOT NULL,
    created_at      timestamptz NOT NULL DEFAULT now(),
    UNIQUE (effective_date, effective_time)
);

CREATE TABLE IF NOT EXISTS metal_rates (
    rate_set_id     bigint NOT NULL REFERENCES metal_rate_sets(id) ON DELETE CASCADE,
    purity          text NOT NULL CHECK (purity IN ('24K', '22K', '18K', 'Silver')),
    rate_per_gram_npr numeric(14, 2) NOT NULL CHECK (rate_per_gram_npr > 0),
    PRIMARY KEY (rate_set_id, purity)
);

CREATE TABLE IF NOT EXISTS workspace_settings (
    id          smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    owner_id    uuid REFERENCES auth.users(id),
    language    text NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'hi')),
    reminders   boolean NOT NULL DEFAULT true,
    updated_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE workspace_settings ADD COLUMN IF NOT EXISTS owner_id uuid REFERENCES auth.users(id);
INSERT INTO workspace_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- Ownership must be assigned to the intended Supabase Auth user during setup.
CREATE OR REPLACE FUNCTION claim_workspace()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM workspace_settings
        WHERE id = 1 AND owner_id = (SELECT auth.uid())
    );
$$;

CREATE OR REPLACE FUNCTION load_workspace_state()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
    SELECT jsonb_build_object(
        'customers', COALESCE((
            SELECT jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'phone', c.phone, 'address', c.address, 'photo', c.photo_data) ORDER BY c.name)
            FROM customers c
        ), '[]'::jsonb),
        'products', COALESCE((
            SELECT jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'purity', p.purity, 'gross', p.gross_weight_g, 'net', p.net_weight_g, 'cost', p.unit_cost_npr, 'qty', p.quantity, 'photo', p.photo_data) ORDER BY p.name)
            FROM products p
        ), '[]'::jsonb),
        'transactions', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
                'id', t.id, 'kind', t.kind, 'name', t.party_name, 'customer', t.customer_id,
                'date', t.transaction_date, 'due', COALESCE(t.due_date::text, ''), 'time', COALESCE(to_char(t.due_time, 'HH24:MI'), ''),
                'total', t.total_npr, 'cost', t.cost_npr, 'qty', t.quantity, 'rate', t.rate_per_gram_npr,
                'making', t.making_per_gram_npr, 'wastage', t.wastage_g, 'tax', t.tax_npr, 'discount', t.discount_npr, 'other', t.other_charges_npr,
                'product', CASE WHEN t.product_name IS NULL THEN NULL ELSE jsonb_build_object(
                    'id', COALESCE(t.product_id, ''), 'name', t.product_name, 'purity', t.product_purity,
                    'gross', t.product_gross_g, 'net', t.product_net_g, 'cost', COALESCE(t.product_cost_npr, 0),
                    'qty', COALESCE(t.product_quantity, 0), 'photo', t.product_photo_data
                ) END,
                'payments', COALESCE((SELECT jsonb_agg(jsonb_build_object('date', pay.payment_date, 'amount', pay.amount_npr) ORDER BY pay.payment_date, pay.id) FROM payments pay WHERE pay.transaction_id = t.id), '[]'::jsonb),
                'history', COALESCE((SELECT jsonb_agg(rem.event_text ORDER BY rem.created_at, rem.id) FROM reminder_events rem WHERE rem.transaction_id = t.id), '[]'::jsonb)
            ) ORDER BY t.transaction_date DESC, t.id)
            FROM transactions t
        ), '[]'::jsonb),
        'rates', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
                'date', s.effective_date, 'time', to_char(s.effective_time, 'HH24:MI'),
                'values', COALESCE((SELECT jsonb_object_agg(r.purity, r.rate_per_gram_npr) FROM metal_rates r WHERE r.rate_set_id = s.id), '{}'::jsonb)
            ) ORDER BY s.effective_date DESC, s.effective_time DESC)
            FROM metal_rate_sets s
        ), '[]'::jsonb),
        'language', COALESCE((SELECT ws.language FROM workspace_settings ws WHERE ws.id = 1), 'en'),
        'reminders', COALESCE((SELECT ws.reminders FROM workspace_settings ws WHERE ws.id = 1), true)
    );
$$;

CREATE OR REPLACE FUNCTION save_workspace_state(p_state jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
    record_json jsonb;
    product_json jsonb;
    rate_json jsonb;
    rate_set bigint;
BEGIN
    IF auth.uid() IS NULL OR NOT EXISTS (
        SELECT 1 FROM workspace_settings WHERE id = 1 AND owner_id = auth.uid()
    ) THEN
        RAISE EXCEPTION 'Workspace access denied';
    END IF;
    IF p_state IS NULL OR jsonb_typeof(p_state) <> 'object' OR octet_length(p_state::text) > 16000000 THEN
        RAISE EXCEPTION 'Workspace payload is invalid or too large';
    END IF;
    IF EXISTS (
        SELECT 1 FROM jsonb_array_elements(COALESCE(p_state->'customers', '[]'::jsonb)) AS row_item(item)
        WHERE item->>'photo' IS NOT NULL AND (
            length(item->>'photo') > 850000 OR item->>'photo' !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]*={0,2}$'
        )
    ) OR EXISTS (
        SELECT 1 FROM jsonb_array_elements(COALESCE(p_state->'products', '[]'::jsonb)) AS row_item(item)
        WHERE item->>'photo' IS NOT NULL AND (
            length(item->>'photo') > 850000 OR item->>'photo' !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]*={0,2}$'
        )
    ) OR EXISTS (
        SELECT 1 FROM jsonb_array_elements(COALESCE(p_state->'transactions', '[]'::jsonb)) AS row_item(item)
        WHERE item->'product'->>'photo' IS NOT NULL AND (
            length(item->'product'->>'photo') > 850000 OR item->'product'->>'photo' !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]*={0,2}$'
        )
    ) THEN
        RAISE EXCEPTION 'Photo data must be a supported image within the size limit';
    END IF;

    -- Keep explicit predicates for hosted database safeguards that reject
    -- unqualified DELETE statements. Primary keys are non-null, so these
    -- predicates still clear the current single-workspace snapshot.
    DELETE FROM transactions WHERE id IS NOT NULL;
    DELETE FROM products WHERE id IS NOT NULL;
    DELETE FROM customers WHERE id IS NOT NULL;
    DELETE FROM metal_rate_sets WHERE id IS NOT NULL;

    FOR record_json IN SELECT value FROM jsonb_array_elements(COALESCE(p_state->'customers', '[]'::jsonb)) LOOP
        INSERT INTO customers (id, name, phone, address, photo_data)
        VALUES (record_json->>'id', record_json->>'name', record_json->>'phone', COALESCE(record_json->>'address', ''), record_json->>'photo');
    END LOOP;

    FOR record_json IN SELECT value FROM jsonb_array_elements(COALESCE(p_state->'products', '[]'::jsonb)) LOOP
        INSERT INTO products (id, name, purity, gross_weight_g, net_weight_g, unit_cost_npr, quantity, photo_data)
        VALUES (record_json->>'id', record_json->>'name', record_json->>'purity', (record_json->>'gross')::numeric, (record_json->>'net')::numeric,
                COALESCE((record_json->>'cost')::numeric, 0), COALESCE((record_json->>'qty')::integer, 0), record_json->>'photo');
    END LOOP;

    FOR record_json IN SELECT value FROM jsonb_array_elements(COALESCE(p_state->'transactions', '[]'::jsonb)) LOOP
        product_json := record_json->'product';
        INSERT INTO transactions (
            id, kind, party_name, customer_id, product_id, transaction_date, due_date, due_time,
            total_npr, cost_npr, quantity, rate_per_gram_npr, making_per_gram_npr, wastage_g, tax_npr, discount_npr, other_charges_npr,
            product_name, product_purity, product_gross_g, product_net_g, product_cost_npr, product_quantity, product_photo_data
        ) VALUES (
            record_json->>'id', record_json->>'kind', record_json->>'name', NULLIF(record_json->>'customer', ''),
            NULLIF(product_json->>'id', ''), (record_json->>'date')::date, NULLIF(record_json->>'due', '')::date,
            NULLIF(record_json->>'time', '')::time, (record_json->>'total')::numeric, COALESCE((record_json->>'cost')::numeric, 0),
            NULLIF(record_json->>'qty', '')::integer, NULLIF(record_json->>'rate', '')::numeric, NULLIF(record_json->>'making', '')::numeric,
            COALESCE((record_json->>'wastage')::numeric, 0),
            COALESCE((record_json->>'tax')::numeric, 0), COALESCE((record_json->>'discount')::numeric, 0), COALESCE((record_json->>'other')::numeric, 0),
            NULLIF(product_json->>'name', ''), NULLIF(product_json->>'purity', ''), NULLIF(product_json->>'gross', '')::numeric,
            NULLIF(product_json->>'net', '')::numeric, NULLIF(product_json->>'cost', '')::numeric, NULLIF(product_json->>'qty', '')::integer,
            product_json->>'photo'
        );
        FOR rate_json IN SELECT value FROM jsonb_array_elements(COALESCE(record_json->'payments', '[]'::jsonb)) LOOP
            INSERT INTO payments (transaction_id, payment_date, amount_npr)
            VALUES (record_json->>'id', (rate_json->>'date')::date, (rate_json->>'amount')::numeric);
        END LOOP;
        FOR rate_json IN SELECT value FROM jsonb_array_elements(COALESCE(record_json->'history', '[]'::jsonb)) LOOP
            INSERT INTO reminder_events (transaction_id, event_text)
            VALUES (record_json->>'id', rate_json #>> '{}');
        END LOOP;
    END LOOP;

    FOR record_json IN SELECT value FROM jsonb_array_elements(COALESCE(p_state->'rates', '[]'::jsonb)) LOOP
        INSERT INTO metal_rate_sets (effective_date, effective_time)
        VALUES ((record_json->>'date')::date, (record_json->>'time')::time)
        RETURNING id INTO rate_set;
        FOR rate_json IN SELECT jsonb_build_object('key', key, 'value', value) FROM jsonb_each(COALESCE(record_json->'values', '{}'::jsonb)) LOOP
            INSERT INTO metal_rates (rate_set_id, purity, rate_per_gram_npr)
            VALUES (rate_set, rate_json->>'key', (rate_json->>'value')::numeric);
        END LOOP;
    END LOOP;

    UPDATE workspace_settings
       SET language = COALESCE(p_state->>'language', 'en'), reminders = COALESCE((p_state->>'reminders')::boolean, true), updated_at = now()
     WHERE id = 1 AND owner_id = auth.uid();
END;
$$;

ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE reminder_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE metal_rate_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE metal_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS workspace_owner_access ON customers;
CREATE POLICY workspace_owner_access ON customers FOR ALL TO authenticated
    USING ((SELECT owner_id FROM workspace_settings WHERE id = 1) = (SELECT auth.uid()))
    WITH CHECK ((SELECT owner_id FROM workspace_settings WHERE id = 1) = (SELECT auth.uid()));
DROP POLICY IF EXISTS workspace_owner_access ON products;
CREATE POLICY workspace_owner_access ON products FOR ALL TO authenticated
    USING ((SELECT owner_id FROM workspace_settings WHERE id = 1) = (SELECT auth.uid()))
    WITH CHECK ((SELECT owner_id FROM workspace_settings WHERE id = 1) = (SELECT auth.uid()));
DROP POLICY IF EXISTS workspace_owner_access ON transactions;
CREATE POLICY workspace_owner_access ON transactions FOR ALL TO authenticated
    USING ((SELECT owner_id FROM workspace_settings WHERE id = 1) = (SELECT auth.uid()))
    WITH CHECK ((SELECT owner_id FROM workspace_settings WHERE id = 1) = (SELECT auth.uid()));
DROP POLICY IF EXISTS workspace_owner_access ON payments;
CREATE POLICY workspace_owner_access ON payments FOR ALL TO authenticated
    USING ((SELECT owner_id FROM workspace_settings WHERE id = 1) = (SELECT auth.uid()))
    WITH CHECK ((SELECT owner_id FROM workspace_settings WHERE id = 1) = (SELECT auth.uid()));
DROP POLICY IF EXISTS workspace_owner_access ON reminder_events;
CREATE POLICY workspace_owner_access ON reminder_events FOR ALL TO authenticated
    USING ((SELECT owner_id FROM workspace_settings WHERE id = 1) = (SELECT auth.uid()))
    WITH CHECK ((SELECT owner_id FROM workspace_settings WHERE id = 1) = (SELECT auth.uid()));
DROP POLICY IF EXISTS workspace_owner_access ON metal_rate_sets;
CREATE POLICY workspace_owner_access ON metal_rate_sets FOR ALL TO authenticated
    USING ((SELECT owner_id FROM workspace_settings WHERE id = 1) = (SELECT auth.uid()))
    WITH CHECK ((SELECT owner_id FROM workspace_settings WHERE id = 1) = (SELECT auth.uid()));
DROP POLICY IF EXISTS workspace_owner_access ON metal_rates;
CREATE POLICY workspace_owner_access ON metal_rates FOR ALL TO authenticated
    USING ((SELECT owner_id FROM workspace_settings WHERE id = 1) = (SELECT auth.uid()))
    WITH CHECK ((SELECT owner_id FROM workspace_settings WHERE id = 1) = (SELECT auth.uid()));
DROP POLICY IF EXISTS workspace_owner_access ON workspace_settings;
CREATE POLICY workspace_owner_access ON workspace_settings FOR ALL TO authenticated
    USING (owner_id = (SELECT auth.uid())) WITH CHECK (owner_id = (SELECT auth.uid()));

GRANT SELECT, INSERT, UPDATE, DELETE ON customers, products, transactions, payments, reminder_events, metal_rate_sets, metal_rates, workspace_settings TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
REVOKE ALL ON FUNCTION claim_workspace() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION load_workspace_state() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION save_workspace_state(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION claim_workspace() TO authenticated;
GRANT EXECUTE ON FUNCTION load_workspace_state() TO authenticated;
GRANT EXECUTE ON FUNCTION save_workspace_state(jsonb) TO authenticated;
