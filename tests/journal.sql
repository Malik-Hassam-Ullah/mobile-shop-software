DO $$
DECLARE
 org uuid:=gen_random_uuid(); usr uuid:=gen_random_uuid(); shop uuid:=gen_random_uuid(); role_id uuid:=gen_random_uuid();
 cash uuid:=gen_random_uuid(); equity uuid:=gen_random_uuid(); period uuid:=gen_random_uuid(); entry uuid:=gen_random_uuid();
BEGIN
 INSERT INTO organizations VALUES(org,'Ledger test');
 INSERT INTO branches VALUES(shop,org,'B01','Sample','Market',true);
 INSERT INTO roles VALUES(role_id,org,'Test',ARRAY[]::text[]);
 INSERT INTO users VALUES(usr,org,'poster','unused',true,role_id);
 INSERT INTO ledger_accounts VALUES(cash,org,'100','Cash','ASSET',true),(equity,org,'300','Capital','EQUITY',true);
 INSERT INTO financial_periods VALUES(period,org,current_date,current_date,true);
 BEGIN
 INSERT INTO journal_entries(id,org_id,period_id,actor,doc_no,source_id,event,business_date)
 VALUES(entry,org,period,usr,'J1',entry,'OPEN',current_date);
 RAISE EXCEPTION 'Locked period accepted';
 EXCEPTION WHEN check_violation THEN NULL; END;
 UPDATE financial_periods SET locked=false WHERE id=period;
 BEGIN
 INSERT INTO journal_entries(id,org_id,period_id,actor,doc_no,source_id,event,business_date)
 VALUES(entry,org,period,usr,'J1',entry,'OPEN',current_date);
 INSERT INTO journal_lines VALUES(gen_random_uuid(),org,entry,cash,shop,12.30,0);
 SET CONSTRAINTS ALL IMMEDIATE;
 RAISE EXCEPTION 'Unbalanced journal accepted';
 EXCEPTION WHEN check_violation THEN NULL; END;
 INSERT INTO journal_entries(id,org_id,period_id,actor,doc_no,source_id,event,business_date)
 VALUES(entry,org,period,usr,'J1',entry,'OPEN',current_date);
 INSERT INTO journal_lines VALUES(gen_random_uuid(),org,entry,cash,shop,12.30,0),(gen_random_uuid(),org,entry,equity,shop,0,12.30);
 SET CONSTRAINTS ALL IMMEDIATE;
 BEGIN
 UPDATE journal_lines SET debit=20 WHERE account_id=cash;
 RAISE EXCEPTION 'Posted edit allowed';
 EXCEPTION WHEN check_violation THEN NULL; END;
END $$;

