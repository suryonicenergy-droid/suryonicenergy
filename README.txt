SURYONIC ENERGY Professional Website Package

Upload ALL files in this folder to the root of your GitHub Pages repository:
index.html
about.html
services.html
pm-surya-ghar.html
calculator.html
projects.html
contact.html
privacy.html
admin.html
style.css
app.js
logo.svg

Important:
1. The public website and multi-page navigation work on GitHub Pages.
2. Lead popup/form UI is included, but permanent lead saving is intentionally disabled until a secure backend is connected.
3. Admin dashboard UI is included, but secure login/data/photo management requires Firebase or Supabase.
4. Do not put an admin password directly inside HTML or JavaScript.
5. Replace project placeholders with real installation photos only after you have rights/permission to publish them.

SUPABASE BACKEND:
- supabase-config.js contains the project URL and public publishable key only.
- contact.html submits leads to public.customer_enquiries.
- admin.html uses Supabase Auth and checks public.is_suryonic_admin() before displaying data.
- admin.js provides the private enquiry dashboard.
- Never add a Supabase secret/service_role key or database password to this repository.
- Deploy all files together to the GitHub Pages repository root.
