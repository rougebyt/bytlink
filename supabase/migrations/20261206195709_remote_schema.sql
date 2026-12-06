drop extension if exists "pg_net";

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();


  create policy "Users can delete own files"
  on "storage"."objects"
  as permissive
  for delete
  to authenticated
using (((bucket_id = 'project-files'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));



  create policy "Users can read own files"
  on "storage"."objects"
  as permissive
  for select
  to authenticated
using (((bucket_id = 'project-files'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));



  create policy "Users can upload own files"
  on "storage"."objects"
  as permissive
  for insert
  to authenticated
with check (((bucket_id = 'project-files'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));



