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

# NextAuth configuration
NEXTAUTH_SECRET="generate-a-random-32-char-string-here"
NEXTAUTH_URL="http://YOUR_DOMAIN_OR_IP:3000"

# File upload directory
UPLOAD_DIR="./uploads"
```

**Important notes:**
- Replace `YOUR_PASSWORD` with your PostgreSQL password
- Replace `YOUR_DOMAIN_OR_IP` with your server's actual domain or IP address
- Generate a secure `NEXTAUTH_SECRET` using: `openssl rand -base64 32`

### 5. Initialize the Database

Push the Prisma schema to create all tables:

```bash
npm run db:push
```

### 6. Seed the Database (Optional)

Populate the database with initial test data:

```bash
npm run db:seed
```

This creates the following test accounts:

| Role | Email | Password | Notes |
|------|-------|----------|-------|
| Admin | admin@example.com | admin123 | Full system access |
| User | user@example.com | user123 | Basic access with firmware view permission |
| Product Manager | pm@example.com | pm123456 | Firmware management permission |

It also creates sample folders: Engineering (with Software and Hardware sub-folders) and Sales.

> **Warning**: Change the default passwords immediately after first login in a production environment.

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
   NEXTAUTH_URL="https://your-domain.com"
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
| `npm run db:seed` | Seed database with test data |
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

### "NEXTAUTH_SECRET" error
- Make sure `NEXTAUTH_SECRET` is set in `.env`
- It must be at least 32 characters long

### File upload fails
- Check that the `uploads/` directory is writable
- For large files, increase the server timeout and body size limits

### Cannot access from other machines
- Make sure the firewall allows the port (default 3000)
- Set `NEXTAUTH_URL` to the server's external IP or domain, not `localhost`

## License

Private project. All rights reserved.
