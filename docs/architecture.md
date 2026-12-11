# DormNamo Architecture

This guide explains each part of the DormNamo architecture. It follows one idea at a time, in the order you need them, and every example comes from this project. For the exact plan and status, see [specs.md](specs.md).

## 1. Frontend and backend

The frontend is what the user sees: the HTML, CSS and JavaScript running in their browser, such as `index.html`. The backend is a program running on another computer that the user never sees. It keeps the data and enforces the rules.

Think of a restaurant. The frontend is the dining area and the menu, and the backend is the kitchen. Customers never walk into the kitchen; they ask the waiter, and the waiter brings the food back.

## 2. Servers, ports and localhost

A server is a program that waits for requests and answers them. It keeps running and listens on a **port**, which is like a door number on the computer. Many programs can run at once because each uses its own door: our server listens on `8787`, and PostgreSQL listens on `5432`.

`localhost` means "this same computer". So `http://localhost:8787` means "my own PC, door 8787".

## 3. Node.js

JavaScript was first made to run only inside browsers. **Node.js** lets JavaScript run outside the browser, as a normal program, the way Python or Java do.

That means the frontend and backend are written in the same language, which makes the whole project easier to learn and to read.

```bash
node index.js   # Node runs your file
```

## 4. npm and packages

**npm** is Node's package manager. A package is code someone else wrote and published, so you download it instead of writing it yourself.

- `package.json` lists the packages the project needs, like an ingredient list.
- `node_modules/` holds the downloaded packages. It is large and never goes into git, because anyone can rebuild it with `npm install`.
- `npm run dev` runs the command named `dev` in `package.json`.

## 5. HTTP: requests and responses

The browser and the server talk using **HTTP**, always in pairs: a request, then a response.

A request has a **method** (what you want to do), a **path** (which thing) and sometimes a **body** (data you send). The common methods are:

| Method | Meaning |
| --- | --- |
| `GET` | Read something |
| `POST` | Create something |
| `PATCH` | Change something |
| `DELETE` | Remove something |

A response has a **status code** (how it went) and a **body** (the answer):

| Code | Meaning |
| --- | --- |
| `200` | OK |
| `201` | Created |
| `400` | You sent bad data |
| `401` | You are not logged in |
| `404` | Not found |
| `500` | The server broke |

## 6. Hono, the web framework

You can build a server with plain Node, but it takes a lot of repetitive code. **Hono** is a framework that shortens it.

Its main idea is the **route**: "if a request has this method and this path, run this function".

```js
app.get("/api/health", async (c) => {
  return c.text("ok");
});
```

Read it as: "for a GET to `/api/health`, answer `ok`". One route handles one **endpoint**. The `c` is the context: it holds the request details and the tools to answer, such as `c.text()` and `c.json()`.

## 7. APIs and JSON

An **API** is the set of endpoints a program offers, like the kitchen's menu of what it can cook.

**JSON** is a text format for data that looks like a JavaScript object, and both sides understand it.

```json
{ "name": "T&D Dormitory", "rent": null, "rating": 5.0 }
```

The server sends JSON; the browser reads it with `fetch`, turns it into a JavaScript object and draws the cards.

## 8. Databases and PostgreSQL

Variables in a program disappear when the program stops. A **database** keeps data on disk, so it survives restarts.

**PostgreSQL** is the database we use. It stores data in **tables**, which work like spreadsheets:

- A **column** is one kind of information, such as `name` or `rent`, and has a **type**, such as `text` or `integer`.
- A **row** is one thing, such as one dorm.

The database also guards rules. With `rent integer CHECK (rent > 0)`, a negative rent is refused before it is ever saved.

`NULL` means "no value", which is not the same as zero. A rent of `NULL` means the owner never published a price. Storing zero instead would be a lie: it would say the room is free.

## 9. SQL

**SQL** is the language for talking to a database. It is a separate language from JavaScript.

```sql
SELECT name, rent FROM listings ORDER BY distance_km;              -- read
INSERT INTO listings (name, type) VALUES ('Dorm A', 'Dormitory');  -- add
```

`psql` is a program where you type SQL by hand, like a terminal for the database.

## 10. pg, the database driver

Node cannot talk to PostgreSQL on its own. **pg** is the translator: Node hands it SQL, pg sends it to the database and brings the rows back.

A **pool** keeps a few connections open and ready. Opening a connection is slow, so the pool reuses them, like keeping a few phone lines open instead of dialling every time.

```js
const { rows } = await db.query("select * from listings");
```

`await` means "wait for the database's answer before running the next line". The database is slow compared to the CPU, so the code has to wait for it.

## 11. `.env` and secrets

The server needs the database password, but the password must not go in the code, because the code goes to GitHub where others can read it.

So secrets live in `server/.env`, the code reads them through `process.env.DATABASE_URL`, and `.gitignore` tells git never to save that file.

```
postgres://dormnamo:PASSWORD@localhost:5432/dormnamo
           user     password computer  port database
```

If you change `.env`, restart the server. Watch mode reloads code changes but does not re-read `.env`.

## 12. Migrations

The shape of the database changes over time as we add columns and tables. A **migration** is one numbered file holding one change.

- `001` creates the table, `002` adds columns, and they always run in order.
- A migration that has already run is never edited, because others may have run it already. Make a new file instead.

Migrations work like git commits for the database's shape: any new computer runs `001`, `002`, `003` in order and ends up with the same database as yours.

```bash
psql -U dormnamo -d dormnamo -h localhost -f sql/002_listing_details.sql
```

## 13. Schema and API contract

These two sound alike but do different jobs.

- The **schema** is the shape of the database: its tables, columns, types and rules. It is written in SQL.
- The **API contract** is the promise each endpoint makes: what you send, what comes back and which errors can happen. It is written in the docs and enforced in code with **zod**, a library that checks every request's shape before it reaches the database.

Agreeing on the contract first lets frontend and backend work be built at the same time.

## 14. Security basics

**Never trust the browser.** Anyone can edit the page's JavaScript or send a fake request, so the server checks everything again: who is logged in, who owns the listing, and every field.

**Watch out for SQL injection.** Never glue user text into SQL; pass it as a `$1` placeholder instead.

```js
db.query("select * from listings where id = $1", [id]);   // safe
db.query("select * from listings where id = " + id);      // unsafe
```

With the unsafe version, a user could send `1; DROP TABLE listings` and delete the whole table.

**Logins use a cookie.** After you sign in, Better Auth gives the browser a **cookie**, and the browser sends it with every request, so the server knows who you are. Each route then checks what that person may do: only the owner edits a listing, only the people in a chat read it, and an admin reads a chat only through a report about it.

## 15. One request, start to finish

```
1. You open http://localhost:8787
2. The browser asks the server for index.html and gets the page
3. home.js runs fetch("/api/listings")
4. Hono matches the route GET /api/listings
5. pg sends "select ... from listings" to PostgreSQL on port 5432
6. PostgreSQL sends the rows back
7. Hono turns the rows into JSON with status 200
8. The browser receives the JSON and draws the dorm cards
```

If the server is down, step 3 fails and the page uses `data.js` instead, so it is never empty.

## Words to know

| Word | Meaning |
| --- | --- |
| Endpoint | One method plus a path, such as `GET /api/listings` |
| Route | The code that handles one endpoint |
| Query | One SQL command |
| Driver | A library that lets code talk to a database |
| Framework | A library that gives the structure, and you fill in the parts |
| Migration | A numbered file that changes the database's shape |
| Environment variable | A setting kept outside the code, such as a password |

## What to study, in order

1. **HTTP:** methods, paths and status codes.
2. **SQL basics:** `SELECT`, `INSERT`, `UPDATE`, `WHERE`.
3. **Node and Hono routes.**
4. **pg:** queries and placeholders.
5. **Security:** checking input, injection and logins.

That is the same order the backend is being built in, so each step you study becomes the next thing you can build.
