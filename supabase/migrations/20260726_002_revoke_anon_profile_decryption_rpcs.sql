revoke all on function public.get_profiles_decrypted(uuid[]) from public, anon;
revoke all on function public.get_current_profile_decrypted() from public, anon;
revoke all on function public.get_admin_profiles_decrypted() from public, anon;

grant execute on function public.get_profiles_decrypted(uuid[]) to authenticated;
grant execute on function public.get_current_profile_decrypted() to authenticated;
grant execute on function public.get_admin_profiles_decrypted() to authenticated;
