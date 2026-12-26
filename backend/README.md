# Supabase database setup

The frontend uses Supabase Auth and calls the `load_workspace_state`, `save_workspace_state`, and `claim_workspace` RPCs. Those functions and the relational tables are defined in `schema.sql`.

Invoice wastage weight and the optional invoice product photo are stored with each transaction. Re-run the full schema after pulling changes so the `wastage_g` column and updated state functions are installed.

1. In the Supabase dashboard, open **SQL Editor** and run all of `schema.sql`.
2. In **Authentication**, enable Email/password and create the single owner account in the Supabase dashboard. Disable public sign-ups before sharing the app URL. Add the preview and deployed app origins to the allowed redirect URLs so password recovery can return to the app.
3. Copy that user's Auth UID and assign workspace ownership in the SQL Editor:

   ```sql
   UPDATE public.workspace_settings
   SET owner_id = 'AUTH_USER_UUID'
   WHERE id = 1 AND owner_id IS NULL;
   ```

   Replace `AUTH_USER_UUID` with the UID from the Supabase Auth users page. The app will reject all other signed-in accounts.
4. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in the app's `.env` file. Do not use a service-role key in the frontend.
5. Restart the Vite dev server and sign in. The app loads workspace records from Supabase and writes changes through the database RPC.

Row-level security restricts shop records to the configured owner account. This schema currently supports one owner account per workspace. Existing browser records are copied into an empty database after sample records are removed; browser copies are cleared after that migration succeeds.
