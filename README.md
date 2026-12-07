# DormNamo

A website where students search for dormitories near campus and landlords
post listings. Built as a learning project for a full-stack workflow.

Status: in development (MVP)

## Features
- Search listings by price, room type and distance
- Listing pages with photos and an inquiry form
- Landlord accounts with listing management
- Listings are reviewed before they are published

## Tech stack
- Frontend: Next.js
- Backend: Node.js, Express
- Database: PostgreSQL (Prisma migrations soon)
- Photo storage: Cloudinary

## Getting started

Prerequisites: Node 20+, PostgreSQL 16+

```bash
git clone <repo-url>
cd dorm-finder
cp .env.example .env      # then fill in the values
npm install
npx prisma migrate dev    # create tables
npm run seed              # sample data
npm run dev               # starts frontend and backend
```

Frontend runs at http://localhost:3000, API at http://localhost:4000.

## Environment variables
Listed in `.env.example`. Never commit your real `.env`.

## Project structure
```
frontend/   pages and components
backend/    routes, services, data access
docs/       spec, database schema, API contract
```

## Scripts
- `npm run dev`: start in development
- `npm test`: run the test suite
- `npm run lint`: check code style

## Documentation
- [Spec](docs/spec.md)
- [Database schema](docs/schema.md)
- [API contract](docs/api-contract.md)

## Workflow
Work on a feature branch, open a pull request, and merge only when tests pass.

## Licence
MIT