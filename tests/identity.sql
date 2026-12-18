DO $$
DECLARE
 a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); r uuid:=gen_random_uuid();
 u uuid:=gen_random_uuid(); shop uuid:=gen_random_uuid();
BEGIN
 INSERT INTO organizations VALUES(a,'First'),(b,'Second');
 INSERT INTO branches VALUES(shop,b,'B01','Other','Test',true);
 INSERT INTO roles VALUES(r,a,'Manager',ARRAY['branches.read']);
 INSERT INTO users VALUES(u,a,'test','unused',true,r);
 BEGIN
 INSERT INTO user_branches VALUES(a,u,shop);
 RAISE EXCEPTION 'Cross-org assignment accepted';
 EXCEPTION WHEN foreign_key_violation THEN NULL; END;
 BEGIN
 INSERT INTO branches VALUES(gen_random_uuid(),b,'B01','Duplicate','Test',true);
 RAISE EXCEPTION 'Duplicate branch accepted';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 INSERT INTO audit_events(id,actor,org_id,action,request_id) VALUES(gen_random_uuid(),u,a,'test','test');
 BEGIN
 DELETE FROM audit_events WHERE actor=u;
 RAISE EXCEPTION 'Audit deletion accepted';
 EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
