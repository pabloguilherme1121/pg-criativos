REVOKE CREATE ON SCHEMA public FROM PUBLIC, pg10_app;
GRANT USAGE ON SCHEMA public TO pg10_app;
GRANT SELECT,INSERT,UPDATE,DELETE ON pg9_companies,pg9_rows,pg9_undo TO pg10_app;
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['pg9_companies','pg9_rows','pg9_undo'] LOOP
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('CREATE POLICY pg10_scope ON %I FOR ALL TO pg10_app USING (tenant = current_setting(''pg10.tenant'',true)) WITH CHECK (tenant = current_setting(''pg10.tenant'',true))',t);
 END LOOP;
END $$;
