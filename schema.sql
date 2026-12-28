CREATE TABLE IF NOT EXISTS website_enquiries (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 email varchar(254) NOT NULL,
 service varchar(64) NOT NULL,
 brief varchar(900) NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
