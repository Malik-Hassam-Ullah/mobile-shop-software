ALTER TABLE products ADD FOREIGN KEY(org_id) REFERENCES organizations, ADD CHECK(price>0 AND price<'Infinity' AND reorder>=0);
ALTER TABLE inventory_balances ADD FOREIGN KEY(org_id,branch_id) REFERENCES branches(org_id,id);
ALTER TABLE device_units ADD FOREIGN KEY(org_id,branch_id) REFERENCES branches(org_id,id);
ALTER TABLE cash_sessions ADD FOREIGN KEY(org_id,branch_id) REFERENCES branches(org_id,id);
ALTER TABLE retail_documents ADD FOREIGN KEY(org_id,branch_id) REFERENCES branches(org_id,id);
ALTER TABLE command_outbox ADD FOREIGN KEY(org_id,branch_id) REFERENCES branches(org_id,id);
ALTER TABLE cash_sessions ADD FOREIGN KEY(org_id,actor) REFERENCES users(org_id,id);
ALTER TABLE retail_documents ADD FOREIGN KEY(org_id,actor) REFERENCES users(org_id,id);
ALTER TABLE command_outbox ADD FOREIGN KEY(org_id,actor) REFERENCES users(org_id,id);
ALTER TABLE inventory_balances ADD FOREIGN KEY(org_id,product_id) REFERENCES products(org_id,id);
ALTER TABLE device_units ADD FOREIGN KEY(org_id,product_id) REFERENCES products(org_id,id);
ALTER TABLE stock_movement_lines ADD FOREIGN KEY(org_id,product_id) REFERENCES products(org_id,id);
ALTER TABLE document_sequences ADD FOREIGN KEY(branch_id) REFERENCES branches(id);
ALTER TABLE inventory_balances ADD CHECK(qty>=0 AND value>=0 AND value<'Infinity' AND (qty>0 OR value=0));
ALTER TABLE device_units ADD CHECK(state IN ('AVAILABLE','SOLD','TRANSIT','QUARANTINE') AND cost>0 AND cost<'Infinity'), ADD UNIQUE(org_id,product_id,id);
ALTER TABLE device_identifiers ADD CHECK(slot IN (1,2) AND imei ~ '^[0-9]{15}$');
ALTER TABLE stock_movement_lines ADD CHECK(qty>0 AND (device_id IS NULL OR qty=1) AND price>0 AND cost>=0 AND price<'Infinity' AND cost<'Infinity'), ADD FOREIGN KEY(org_id,product_id,device_id) REFERENCES device_units(org_id,product_id,id);
ALTER TABLE cash_sessions ADD CHECK(opening>=0 AND expected>=0 AND (actual IS NULL OR actual>=0) AND ((closed IS NULL)=(actual IS NULL)));
CREATE UNIQUE INDEX one_open_drawer ON cash_sessions(branch_id) WHERE closed IS NULL;
ALTER TABLE retail_documents ADD FOREIGN KEY(org_id,branch_id,shift_id) REFERENCES cash_sessions(org_id,branch_id,id),
 ADD FOREIGN KEY(org_id,original) REFERENCES retail_documents(org_id,id),
 ADD FOREIGN KEY(org_id,destination) REFERENCES branches(org_id,id),
 ADD CHECK(kind IN ('PURCHASE','SALE','RETURN','COLLECT','PAY','EXPENSE','DISPATCH','RECEIVE') AND total>0 AND total<'Infinity' AND abs(cash)<=total AND (cash=0 OR shift_id IS NOT NULL) AND destination IS DISTINCT FROM branch_id);
CREATE UNIQUE INDEX bill_reference ON retail_documents(org_id,lower(party),lower(reference)) WHERE kind='PURCHASE';
CREATE UNIQUE INDEX one_reversal ON retail_documents(original,kind) WHERE kind IN ('RETURN','RECEIVE');
CREATE TRIGGER immutable_retail_documents BEFORE UPDATE OR DELETE ON retail_documents FOR EACH ROW EXECUTE FUNCTION reject_history_change();
CREATE TRIGGER immutable_stock_movement_lines BEFORE UPDATE OR DELETE ON stock_movement_lines FOR EACH ROW EXECUTE FUNCTION reject_history_change();
CREATE TRIGGER immutable_device_identifiers BEFORE UPDATE OR DELETE ON device_identifiers FOR EACH ROW EXECUTE FUNCTION reject_history_change();
