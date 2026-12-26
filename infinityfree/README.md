# Kestrel Estates — InfinityFree Upload Package

This folder contains a complete **PHP + MySQL + React** build ready to upload to **InfinityFree** (`htdocs/`).

## Steps to Deploy on InfinityFree

1. **Create a MySQL Database**
   - Log in to InfinityFree → open your hosting account → **MySQL Databases**.
   - Create a new database and copy:
     - **MySQL Hostname** (e.g. `sql200.infinityfree.com`)
     - **Database Name** (e.g. `if0_12345678_kestrel`)
     - **MySQL Username** (e.g. `if0_12345678`)
     - **MySQL Password** (your vPanel password)

2. **Import the Database Schema & Demo Data**
   - In InfinityFree, click **phpMyAdmin** next to your database.
   - Select your database on the left, click **Import**, choose `database.sql`, and click **Go**.

3. **Configure Database Credentials**
   - Open `api/config.php` and replace the 4 `DB_*` placeholder values with your real InfinityFree MySQL details.
   - Confirm `ADMIN_EMAIL` matches your admin email (`yahya.alasady2012@gmail.com`).

4. **Upload Files to `htdocs/`**
   - Using an FTP client (recommended: FileZilla) or InfinityFree File Manager, upload **all files inside this `infinityfree/` folder** directly into your site's `htdocs/` directory:
     - `index.html`
     - `assets/`
     - `src/` (contains the property photography)
     - `api/` (contains `index.php`, `config.php`, `.htaccess`)
     - `uploads/` (contains `.htaccess`)
     - `.htaccess` (important: make sure hidden dotfiles are uploaded!)
   - Do **not** upload `database.sql` or `README.md` into `htdocs/` (or delete them after setup).

5. **Authorize Your Domain in Firebase**
   - In the Firebase Console for project `seismic-dub-d3x0l` → **Authentication → Settings → Authorized domains**, add your InfinityFree domain (for example: `yoursite.infinityfreeapp.com`).

## Notes & Free Hosting Limitations

- **Uploading property photos on PHP:** When uploading files inside Admin → Properties → Images, upload images one file at a time (or add external image URLs) for best compatibility with PHP's multipart parser.
- **Firebase token verification:** `api/index.php` verifies Firebase ID tokens using PHP OpenSSL and Google's public certificates cached in `api/.cache/`. If InfinityFree's free tier blocks outbound HTTPS requests from PHP to Google, public browsing/search/contact/inquiry submission will still work normally, while logged-in/admin PHP routes may require a host that allows outbound HTTPS (or a standard PHP/Node VPS).
- **Security:** `api/.htaccess` blocks public access to `api/config.php`, and `uploads/.htaccess` disables script execution inside `uploads/`.
