# File & Firmware Management System

A web-based management system for files and firmware, built with Next.js. Supports role-based access control, folder permission management, firmware lifecycle management, and product category organization.

## Features

- **File Management**: Folder tree structure with upload, download, and delete operations
- **Firmware Management**: Upload, version control, status lifecycle (Draft / Released / EOL)
- **Role-Based Access Control**: Admin and User roles with granular permissions
- **Folder Permissions**: Per-folder upload/download/delete permissions with cascade to sub-folders
- **Firmware Permissions**: View/Download and Full Management permission levels
- **Product Categories**: Admin-configurable categories for organizing firmware by product line
- **System Configuration**: Domain name, IP address, and port configuration from the UI
- **User Management**: Create, edit, and delete users with company/department info

## Tech Stack

- **Framework**: Next.js 16 (App Router, Turbopack)
- **Language**: TypeScript
- **Database**: PostgreSQL
- **ORM**: Prisma 7 with PrismaPg adapter
- **Authentication**: NextAuth.js v5 (JWT strategy)
- **Styling**: Tailwind CSS 4
- **Icons**: Lucide React

## Prerequisites

Before installation, make sure the following software is installed on your server:

| Software | Version | Purpose |
|----------|---------|---------|
| [Node.js](https://nodejs.org/) | v18.x or later (v20+ recommended) | JavaScript runtime |
| [PostgreSQL](https://www.postgresql.org/download/) | 14 or later | Database |
| [Git](https://git-scm.com/) | Any recent version | Clone the repository |

## Installation Guide

### 1. Clone the Repository

```bash
git clone https://github.com/andrewliuusa/Filemanagement.git
cd Filemanagement
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Create the PostgreSQL Database

Connect to PostgreSQL and create a new database:

```bash
# Connect to PostgreSQL (use your own credentials)
psql -U postgres

# In the PostgreSQL shell:
CREATE DATABASE file_firmware_manager;
\q
```

### 4. Configure Environment Variables

Create a `.env` file in the project root:

```bash
cp .env.example .env   # Or create manually
```

Edit `.env` with your settings:

```env
# Database connection
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/file_firmware_manager?schema=public"

# Auth.js (NextAuth v5) configuration
AUTH_SECRET="generate-a-random-32-char-string-here"
AUTH_URL="http://YOUR_DOMAIN_OR_IP:3000"

# Default admin bootstrap (used by `npm run db:ensure-admin`)
DEFAULT_ADMIN_EMAIL="admin@example.com"
DEFAULT_ADMIN_PASSWORD="change-me-before-first-deploy"
DEFAULT_ADMIN_NAME="System Admin"

# File upload directory
UPLOAD_DIR="./uploads"
```

**Important notes:**
- Replace `YOUR_PASSWORD` with your PostgreSQL password
- Replace `YOUR_DOMAIN_OR_IP` with your server's actual domain or IP address
- Generate a secure `AUTH_SECRET` using: `openssl rand -base64 32`
- Set `DEFAULT_ADMIN_PASSWORD` to a strong value — it will be used on first bootstrap only

### 5. Initialize the Database

Push the Prisma schema to create all tables:

```bash
npm run db:push
```

### 6. Bootstrap the Default Admin (Required for new deployments)

New deployments have no users, so the login page has nothing to authenticate
against. Run the bootstrap script once to create an initial admin:

```bash
npm run db:ensure-admin
```

This is **idempotent and safe**: it only creates an admin when the users table
is empty. On subsequent runs it detects existing users and skips.

The admin credentials come from your `.env`:

| Env var | Default | Notes |
|---|---|---|
| `DEFAULT_ADMIN_EMAIL` | `admin@example.com` | |
| `DEFAULT_ADMIN_PASSWORD` | `admin123` | **Change this in production before running** |
| `DEFAULT_ADMIN_NAME` | `System Admin` | |

> **Warning**: Change the admin password immediately after first login.

### 6b. Seed Test Data (Optional, development only)

For development/demo environments you can populate extra test users and sample
folders:

```bash
npm run db:seed
```

This creates `admin@example.com`/`admin123`, `user@example.com`/`user123`,
`pm@example.com`/`pm123456`, plus Engineering/Software/Hardware/Sales folders.
**Do not run this on production.**

### 7. Generate Prisma Client

```bash
npx prisma generate
```

### 8. Build and Start

**For development:**

```bash
npm run dev
```

**For production:**

```bash
npm run build
npm run start
```

The application will be available at `http://localhost:3000` by default.

## Production Deployment

### Running on a Custom Port

```bash
# Development
npx next dev -p 8080

# Production
npx next start -p 8080
```

### Running with a Domain Name

1. Update `.env`:
   ```env
   AUTH_URL="https://your-domain.com"
   ```

2. Configure the domain in the admin panel:
   **Settings > System > Site URL Configuration**

3. Set up a reverse proxy (Nginx example):
   ```nginx
   server {
       listen 80;
       server_name your-domain.com;

       client_max_body_size 500M;  # Adjust for large firmware files

       location / {
           proxy_pass http://127.0.0.1:3000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
           proxy_cache_bypass $http_upgrade;
       }
   }
   ```

### Running as a Background Service

**Using PM2 (recommended):**

```bash
# Install PM2 globally
npm install -g pm2

# Start the application
pm2 start npm --name "file-manager" -- start

# Auto-start on server reboot
pm2 startup
pm2 save

# View logs
pm2 logs file-manager

# Restart
pm2 restart file-manager
```

**Using systemd (Linux):**

Create `/etc/systemd/system/file-manager.service`:

```ini
[Unit]
Description=File & Firmware Management System
After=network.target postgresql.service

[Service]
Type=simple
User=www-data
WorkingDirectory=/path/to/Filemanagement
ExecStart=/usr/bin/npm start
Restart=on-failure
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

Then:

```bash
sudo systemctl enable file-manager
sudo systemctl start file-manager
```

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server with hot reload |
| `npm run build` | Build for production |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm run db:push` | Sync Prisma schema to database |
| `npm run db:seed` | Seed database with test data (dev/demo only) |
| `npm run db:ensure-admin` | Create default admin if users table is empty (safe to re-run) |
| `npm run db:studio` | Open Prisma Studio (database GUI) |

## Project Structure

```
├── app/
│   ├── (dashboard)/          # Authenticated pages
│   │   ├── files/            # File management page
│   │   ├── firmware/         # Firmware management page
│   │   └── settings/         # Admin settings (users, permissions, categories, system)
│   ├── api/                  # API routes
│   │   ├── auth/             # NextAuth endpoints
│   │   ├── files/            # File upload/download/delete
│   │   ├── firmware/         # Firmware CRUD & download
│   │   ├── folders/          # Folder CRUD & permissions
│   │   ├── product-categories/ # Product category CRUD
│   │   ├── system-config/    # System configuration
│   │   └── users/            # User CRUD & permissions
│   ├── login/                # Login page
│   └── layout.tsx            # Root layout
├── components/               # Shared React components
├── lib/                      # Utility functions
├── prisma/
│   ├── schema.prisma         # Database schema
│   └── seed.ts               # Database seed script
├── uploads/                  # File upload storage (auto-created)
└── .env                      # Environment variables (not in git)
```

## Troubleshooting

### "ECONNREFUSED" when starting the app
- Make sure PostgreSQL is running
- Verify `DATABASE_URL` in `.env` is correct
- Check that the database `file_firmware_manager` exists

### "AUTH_SECRET" / "NEXTAUTH_SECRET" error
- Make sure `AUTH_SECRET` is set in `.env` (NextAuth v5 name)
- It must be at least 32 characters long

### "UntrustedHost" error on login
- Auth.js rejects requests whose Host header it doesn't recognize.
- This project sets `trustHost: true` in `auth.config.ts`, which handles reverse
  proxies and bare-IP deployments. If you removed it, either put it back or set
  `AUTH_TRUST_HOST=true` in the environment.

### `Cannot read properties of undefined (reading 'role')` on dashboard
- Means the session reached a page without a valid user. Usually caused by an
  `UntrustedHost` failure upstream (fix that first) or a stale JWT cookie —
  clear cookies and sign in again.

### File upload fails
- Check that the `uploads/` directory is writable
- For large files, increase the server timeout and body size limits

### Cannot access from other machines
- Make sure the firewall allows the port (default 3000)
- Set `AUTH_URL` to the server's external IP or domain, not `localhost`

## License

Private project. All rights reserved.
