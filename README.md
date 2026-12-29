# Tillora POS

A lightweight point-of-sale app built with HTML, CSS, and JavaScript. Supabase provides sign-in, role-protected store data, product photo storage, and synchronized activity logs.

Admins can use **Customize UI** in the POS to arrange the public landing page and POS panels independently for desktop, tablet, and mobile. The visual editor supports grid-snapped drag/resize, a draggable landing-section outline with Up/Down controls, safe text properties, add/remove for optional sections, undo/redo, JSON import/export, and reset. Layout values are validated against a fixed component/property allowlist; imported content is rendered only as text, never as HTML or executable code. Saved layouts are public-read and admin-write via row-level security.

## Supabase setup

Create a Supabase project, then configure the static app and backend:

1. Copy the project's **Project URL** and **anon/public or publishable key** into `supabase-config.js`. This file runs in visitors' browsers; never put a service-role key in it.
2. Install the [Supabase CLI](https://supabase.com/docs/guides/cli), log in, link the project, and apply all database migrations (including `site_layouts` for saved UI customization):

   ```text
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase db push
   ```

3. In Supabase **Authentication → URL Configuration**, set the Site URL to `https://flamingjustin.github.io/POS/` and add these Redirect URLs:
   - `https://flamingjustin.github.io/POS/login.html`
   - `http://localhost:4173/login.html`
4. Disable public sign-ups in **Authentication → Providers → Email**. Staff accounts are created by admin invitations only.
5. Set the invitation function's site URL and allowed browser origins, then deploy it:

   ```text
   supabase secrets set SITE_URL=https://flamingjustin.github.io/POS ALLOWED_ORIGINS=https://flamingjustin.github.io,http://localhost:4173,http://127.0.0.1:4173
   supabase functions deploy manage-users
   ```

6. Create the first admin account in **Authentication → Users**. In the SQL Editor, assign its role (replace the email):

   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin'
   from auth.users
   where lower(email) = lower('owner@example.com')
   on conflict (user_id) do update set role = excluded.role;
   ```

7. Sign in at `login.html`. On an empty store, an admin can import the saved catalog, settings, sales, product photos, and activity history from that browser. This one-time import is only available while the cloud store has no products or activity. After Supabase confirms the import, the old local copies are cleared from that browser.

The first admin is assigned through the Supabase dashboard/SQL Editor; after that, admins can invite staff from **Manage staff**. Invited staff set their password from the email link and can check out only. If someone forgets their password, they can choose **Forgot password?** on the sign-in page and follow the reset link sent to their email. Admins manage products and settings and view the activity log. Database row-level security enforces these roles; completed sale totals are calculated server-side.

Product images are stored in the public `product-images` bucket (catalog photos are public); only admins can upload, replace, or delete them. The Supabase service-role key is used only by Supabase itself and must never be copied into this repository or the browser app.

## Run locally

Serve the folder over HTTP (ES modules and Supabase auth do not work reliably when opened as `file://`), for example:

```text
python -m http.server 4173
```

Then open `http://localhost:4173/`. Configure `http://localhost:4173/login.html` as an allowed Supabase redirect URL and include the localhost origins in the Edge Function secret.

## Publish and update

For the first deployment, open the repository's **Settings → Pages** and select **GitHub Actions** as the build and deployment source. The workflow deploys the static site whenever a commit is pushed to `main`; database migrations and Edge Functions are deployed separately with the Supabase CLI.

The live site is <https://flamingjustin.github.io/POS/>. Configure `supabase-config.js` before publishing the login-enabled site. GitHub Pages serves the public anon or publishable key, which is expected; database access is protected by Supabase authentication and row-level security.

The app imports legacy data from the browser where an admin first completes setup. Sales or edits that were never saved in that browser cannot be reconstructed.
