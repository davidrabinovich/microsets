# SMTP Setup (Resend)

Do not store raw keys in tracked files. Keep local secrets in `docs/LOCAL_SECRETS.md` and/or `.env`.

## Supabase SMTP values
- Host: `smtp.resend.com`
- Port: `587`
- Username: `resend`
- Password: your `RESEND_API_KEY`

## Supabase Dashboard path
- `Authentication` -> `Settings` -> `SMTP Settings`

## Recommended sender
- `noreply@<your-domain>` (must be verified in Resend)
