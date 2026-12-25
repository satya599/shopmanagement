# Backend database

`schema.sql` defines the PostgreSQL database structure for the shop management app. It includes customers, inventory, sales/purchases/expenses, payment history, reminder history, metal rate history, and workspace preferences.

Apply it to an empty PostgreSQL database with:

```sh
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f backend/schema.sql
```

The frontend currently saves records in browser storage. This schema is the backend data model; an API and database connection still need to be implemented before the app reads or writes these tables.
