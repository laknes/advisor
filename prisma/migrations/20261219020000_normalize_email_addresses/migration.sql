DO $$
DECLARE duplicate_emails TEXT;
BEGIN
  SELECT string_agg(email_group, '; ')
  INTO duplicate_emails
  FROM (
    SELECT lower(btrim(email)) || ' => ' || string_agg(email, ', ' ORDER BY email) AS email_group
    FROM "users"
    GROUP BY lower(btrim(email))
    HAVING count(*) > 1
  ) duplicates;

  IF duplicate_emails IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot normalize email addresses; resolve these case-insensitive duplicates first: %', duplicate_emails;
  END IF;
END $$;

UPDATE "users" SET "email" = lower(btrim("email")) WHERE "email" <> lower(btrim("email"));
CREATE UNIQUE INDEX "users_email_lower_key" ON "users" (lower("email"));
