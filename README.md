This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `src/app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Dashboard Admin (Better Auth)

Fitur publik (beranda, mixer, API katalog/audio) tetap dapat diakses tanpa akun.
Hanya dashboard admin di `/admin` yang membutuhkan login.

Env yang dibutuhkan:

```bash
BETTER_AUTH_SECRET="..."
BETTER_AUTH_URL="http://localhost:3000"
ADMIN_USERNAME="admin"
ADMIN_PASSWORD="password-admin-minimal-8-karakter"
```

Langkah setup:

```bash
npm run db:push        # sinkronkan schema (termasuk tabel auth Better Auth)
npm run db:seed-admin  # buat/perbarui akun admin dari ADMIN_USERNAME & ADMIN_PASSWORD
```

Login di `http://localhost:3000/admin/login` (username + password). Dari dashboard:

- **Audio** (`/admin/sounds`): tambah suara baru (upload audio via Vercel Blob client upload), edit metadata, ganti file, aktif/nonaktifkan, hapus.
- **Preset** (`/admin/presets`): buat/edit preset suasana beserta daftar suara dan volumenya, aktif/nonaktifkan, hapus.

Setiap perubahan memanggil `updateTag("catalog")` sehingga katalog publik dan `/api/audio/[slug]` langsung memakai data terbaru.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
