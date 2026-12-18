CREATE TABLE ledger_accounts(
 id uuid PRIMARY KEY,org_id uuid NOT NULL REFERENCES organizations,
 code text NOT NULL,name text NOT NULL,kind text NOT NULL CHECK(kind IN ('ASSET','LIABILITY','EQUITY','REVENUE','COGS','EXPENSE')),
 postable boolean NOT NULL DEFAULT true, UNIQUE(org_id,id), UNIQUE(org_id,code)
);
CREATE TABLE financial_periods(
 id uuid PRIMARY KEY,org_id uuid NOT NULL REFERENCES organizations,
 first_day date NOT NULL,last_day date NOT NULL,locked boolean NOT NULL DEFAULT true,
 CHECK(first_day<=last_day),UNIQUE(org_id,id)
);
CREATE TABLE journal_entries(
 id uuid PRIMARY KEY,org_id uuid NOT NULL,period_id uuid NOT NULL,actor uuid NOT NULL,
 doc_no text NOT NULL,source_id uuid NOT NULL,event text NOT NULL,business_date date NOT NULL,
 created_xid xid8 NOT NULL DEFAULT pg_current_xact_id(), posted_at timestamptz NOT NULL DEFAULT now(), reversal_of uuid,
 currency text NOT NULL DEFAULT 'PKR' CHECK(currency='PKR'),
 UNIQUE(org_id,id), UNIQUE(org_id,doc_no), UNIQUE(org_id,source_id,event), UNIQUE(org_id,reversal_of),
 FOREIGN KEY(org_id,period_id) REFERENCES financial_periods(org_id,id),
 FOREIGN KEY(org_id,actor) REFERENCES users(org_id,id),
 FOREIGN KEY(org_id,reversal_of) REFERENCES journal_entries(org_id,id),
 CHECK(reversal_of IS DISTINCT FROM id)
);
CREATE TABLE journal_lines(
 id uuid PRIMARY KEY,org_id uuid NOT NULL,entry_id uuid NOT NULL,account_id uuid NOT NULL,branch_id uuid NOT NULL,
 debit numeric(18,2) NOT NULL,credit numeric(18,2) NOT NULL,
 CHECK(debit <> 'NaN' AND credit <> 'NaN' AND ((debit>0 AND credit=0) OR (credit>0 AND debit=0))),
 FOREIGN KEY(org_id,entry_id) REFERENCES journal_entries(org_id,id),
 FOREIGN KEY(org_id,account_id) REFERENCES ledger_accounts(org_id,id),
 FOREIGN KEY(org_id,branch_id) REFERENCES branches(org_id,id)
);
CREATE INDEX line_entry ON journal_lines(entry_id);
CREATE INDEX line_account ON journal_lines(org_id,branch_id,account_id);
CREATE INDEX journal_date ON journal_entries(org_id,business_date);
CREATE FUNCTION check_journal_period() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 NEW.created_xid:=pg_current_xact_id();
 PERFORM 1 FROM financial_periods WHERE id=NEW.period_id AND org_id=NEW.org_id
 AND NOT locked AND NEW.business_date BETWEEN first_day AND last_day FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Period unavailable' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER open_period BEFORE INSERT ON journal_entries FOR EACH ROW EXECUTE FUNCTION check_journal_period();
CREATE FUNCTION check_line_source() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS(SELECT FROM journal_entries WHERE id=NEW.entry_id AND created_xid=pg_current_xact_id()) THEN
 RAISE EXCEPTION 'Cannot extend posted entry' USING ERRCODE='23514'; END IF;
 PERFORM 1 FROM ledger_accounts WHERE id=NEW.account_id AND postable FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Nonposting account' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER eligible_line BEFORE INSERT ON journal_lines FOR EACH ROW EXECUTE FUNCTION check_line_source();
CREATE FUNCTION enforce_balance() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM journal_lines WHERE entry_id=coalesce((to_jsonb(NEW)->>'entry_id')::uuid,NEW.id) HAVING count(*)>=2 AND sum(debit)=sum(credit)) THEN
 RAISE EXCEPTION 'Unbalanced journal' USING ERRCODE='23514'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER balanced AFTER INSERT ON journal_entries DEFERRABLE INITIALLY DEFERRED
 FOR EACH ROW EXECUTE FUNCTION enforce_balance();
CREATE CONSTRAINT TRIGGER balanced_lines AFTER INSERT ON journal_lines DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION enforce_balance();
CREATE TRIGGER frozen_entries BEFORE UPDATE OR DELETE ON journal_entries FOR EACH ROW EXECUTE FUNCTION reject_history_change();
CREATE TRIGGER frozen_lines BEFORE UPDATE OR DELETE ON journal_lines FOR EACH ROW EXECUTE FUNCTION reject_history_change();


