# Whales Auction

Live player auction with a single season-isolated data model.

- Every season from **Season 13** onwards lives in the `Season*` tables and is
  isolated by its `season` column.
- The **newest season is editable** (open bidding, place bids, undo, finalize,
  reset, add/remove players).
- **Older seasons are permanent read-only archives.** Every write route returns
  `403` for them.
- **Start next season** copies the active season's teams and players into
  `active + 1` with fresh purses, then locks the previous season.
- Season 13 was migrated from the old `Team` / `Player` / `Purchase` tables,
  verified row-for-row, and those legacy tables were dropped.

## Pages

| Page | Purpose |
| --- | --- |
| `/` | Season overview and links |
| `/live?season=14` | Live auction board (DB polling) |
| `/history?season=14` | Every bid, every team, every player |
| `/teams?season=14` | Team squads and PDF export |
| `/admin` | Season manager (reset active, start next) |
| `/admin/bidding` | Live bid control for the active season |

## Database

The remote MySQL database is managed with plain SQL, not Prisma Migrate.

```bash
# Create the season tables (already applied)
npx prisma db execute --file prisma/seasons.sql --schema prisma/schema.prisma

# Drop the legacy tables after the migration was verified (already applied)
npx prisma db execute --file prisma/legacy-drop.sql --schema prisma/schema.prisma
```

Never run `prisma migrate` or `prisma db push` against this database.

## Admin

Set `ADMIN_USERNAME`, `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET` in `.env`, then
sign in at `/admin/login`.

---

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

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
