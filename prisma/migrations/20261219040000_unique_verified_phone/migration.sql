DO $$
DECLARE
  duplicate_phones TEXT;
BEGIN
  SELECT string_agg(phone, ', ' ORDER BY phone)
  INTO duplicate_phones
  FROM (
    SELECT phone
    FROM "users"
    WHERE "phoneVerified" = TRUE AND phone IS NOT NULL
    GROUP BY phone
    HAVING COUNT(*) > 1
  ) duplicates;

  IF duplicate_phones IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot add verified phone uniqueness: duplicate verified phone values exist. Resolve duplicates before retrying.';
  END IF;
END $$;

CREATE UNIQUE INDEX "users_verified_phone_key"
ON "users" (phone)
WHERE "phoneVerified" = TRUE AND phone IS NOT NULL;
