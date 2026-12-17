-- Deleting an entry, or moving it to another transaction, must not leave either one unbalanced.
CREATE OR REPLACE FUNCTION "ledger_entries_balance"() RETURNS trigger AS $$
DECLARE
  checked uuid;
BEGIN
  FOREACH checked IN ARRAY CASE TG_OP
    WHEN 'INSERT' THEN ARRAY[NEW."transactionId"]
    WHEN 'DELETE' THEN ARRAY[OLD."transactionId"]
    ELSE ARRAY[OLD."transactionId", NEW."transactionId"]
  END LOOP
    IF (SELECT sum("amount") FROM "LedgerEntry" WHERE "transactionId" = checked) <> 0 THEN
      RAISE EXCEPTION 'Ledger transaction % is unbalanced', checked;
    END IF;
  END LOOP;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER "LedgerEntry_balance" ON "LedgerEntry";
CREATE CONSTRAINT TRIGGER "LedgerEntry_balance"
  AFTER INSERT OR UPDATE OR DELETE ON "LedgerEntry"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION "ledger_entries_balance"();
