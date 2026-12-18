-- Read-only checks. Never alter a discrepancy to make the report pass.
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
DO $$
BEGIN
 IF EXISTS(
 SELECT e.id FROM journal_entries e LEFT JOIN journal_lines l ON l.entry_id=e.id
 GROUP BY e.id HAVING count(l.id)<2 OR sum(l.debit)<>sum(l.credit)
 ) THEN RAISE EXCEPTION 'Unbalanced journal'; END IF;
 IF EXISTS(
 SELECT d.id FROM retail_documents d LEFT JOIN journal_entries e
 ON d.org_id=e.org_id AND d.id=e.source_id AND d.kind=e.event WHERE e.id IS NULL
 ) THEN RAISE EXCEPTION 'Missing source journal'; END IF;
 IF EXISTS(
 WITH movements AS (
 SELECT d.branch_id,l.product_id,
 sum(CASE WHEN d.kind IN ('SALE','DISPATCH') THEN -l.qty ELSE l.qty END) AS qty,
 sum(CASE WHEN d.kind IN ('SALE','DISPATCH') THEN -l.cost ELSE l.cost END) AS value
 FROM retail_documents d JOIN stock_movement_lines l ON d.id=l.trade_id GROUP BY 1,2
 )
 SELECT FROM movements m FULL JOIN inventory_balances b USING(branch_id,product_id)
 WHERE coalesce(m.qty,0)<>coalesce(b.qty,0) OR coalesce(m.value,0)<>coalesce(b.value,0)
 ) THEN RAISE EXCEPTION 'Movement projection mismatch'; END IF;
 IF EXISTS(
 WITH units AS (SELECT branch_id,product_id,count(*) qty,sum(cost) value FROM device_units WHERE state='AVAILABLE' GROUP BY 1,2),
 serialized AS (SELECT b.* FROM inventory_balances b JOIN products p ON p.id=b.product_id WHERE p.serial)
 SELECT FROM units u FULL JOIN serialized b USING(branch_id,product_id)
 WHERE coalesce(u.qty,0)<>coalesce(b.qty,0) OR coalesce(u.value,0)<>coalesce(b.value,0)
 ) THEN RAISE EXCEPTION 'Device projection mismatch'; END IF;
 IF EXISTS(
 SELECT FROM cash_sessions s WHERE s.expected<>s.opening+coalesce((SELECT sum(cash) FROM retail_documents WHERE shift_id=s.id),0)
 ) THEN RAISE EXCEPTION 'Cash drawer mismatch'; END IF;
 IF EXISTS(
 WITH balances AS (
 SELECT l.branch_id,a.code,sum(l.debit-l.credit) net FROM journal_lines l JOIN ledger_accounts a ON a.id=l.account_id
 WHERE a.code IN ('110','115','120','200') GROUP BY 1,2
 ), refs AS (
 SELECT branch_id,'110' AS code,value AS net FROM inventory_balances
 UNION ALL SELECT branch_id,'115',cost FROM device_units WHERE state='TRANSIT'
 UNION ALL SELECT d.branch_id,'115',l.cost FROM retail_documents d JOIN stock_movement_lines l ON d.id=l.trade_id
 WHERE d.kind='DISPATCH' AND l.device_id IS NULL AND NOT EXISTS(SELECT FROM retail_documents r WHERE r.original=d.id AND r.kind='RECEIVE')
 UNION ALL SELECT d.branch_id,CASE d.kind WHEN 'SALE' THEN '120' ELSE '200' END,
 (CASE d.kind WHEN 'SALE' THEN 1 ELSE -1 END)*(d.total-abs(d.cash)-coalesce((SELECT sum(r.total) FROM retail_documents r WHERE r.original=d.id AND r.kind IN ('COLLECT','PAY')),0))
 FROM retail_documents d WHERE d.kind IN ('SALE','PURCHASE') AND NOT EXISTS(SELECT FROM retail_documents r WHERE r.original=d.id AND r.kind='RETURN')
 ), expected AS (SELECT branch_id,code,sum(net) net FROM refs GROUP BY 1,2)
 SELECT FROM balances b FULL JOIN expected e USING(branch_id,code)
 WHERE coalesce(b.net,0)<>coalesce(e.net,0)
 ) THEN RAISE EXCEPTION 'GL stock, transit, customer or supplier balance mismatch'; END IF;
END $$;
SELECT (SELECT count(*) FROM retail_documents) AS documents,(SELECT count(*) FROM journal_entries) AS journals,(SELECT count(*) FROM stock_movement_lines) AS movements,(SELECT count(*) FROM device_units) AS phones;
COMMIT;
