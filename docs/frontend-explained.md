# How the DormNamo frontend works

This guide explains the React home page in `web/`, one idea at a time, with examples from the real code. It follows on from [architecture.md](architecture.md), which covers the server side. For the exact plan, see [specs.md](specs.md).

## 1. React and Vite

**React** is a library for building pages out of small pieces. Instead of finding an element and changing it by hand (`document.getElementById(...).textContent = ...`), you describe what the page should look like for the current data, and React updates the screen to match.

**Vite** is the tool around it. In development (`npm run dev`) it serves the page on port 5173 and reloads it the moment you save a file. For production (`npm run build`) it bundles everything into a few small files in `web/dist`.

Browsers cannot read JSX or `import "./Header.css"` on their own. Vite translates both into plain JavaScript and CSS, which is why there is a build step at all.

## 2. Components

A **component** is a function that returns a piece of the page. Its name starts with a capital letter, and you use it like an HTML tag.

```jsx
export default function OwnerBand() {
  return (
    <section className="owners" id="owners" aria-labelledby="owners-title">
      <div className="wrap">
        <h2 id="owners-title">Own a place near campus?</h2>
        <p>List it free. Students find you by distance, not by luck.</p>
      </div>
    </section>
  );
}
```

`App.jsx` builds the page from these pieces: `<Header />`, `<Hero>`, `<Rooms>`, `<OwnerBand />`, `<Footer />`. One component lives in one file, next to its CSS.

## 3. JSX

The HTML-like code inside the JavaScript is **JSX**. It looks like HTML with three differences you will meet straight away:

- `class` is written `className`, and `for` is written `htmlFor`, because those words already mean something in JavaScript.
- Curly braces hold JavaScript: `<h3>{h.n}</h3>` prints the listing's name.
- Conditions and lists use plain JavaScript: `&&` and `? :` for "show this or that", `.map()` for lists.

```jsx
{h.p != null ? (
  <p className="price">{formatPeso(h.p)}<small>/month</small></p>
) : (
  <p className="price np">Rate on request</p>
)}
```

Text in curly braces is **escaped**: a name like `<b>Dorm</b>` shows up as those characters and never turns into HTML. That is why listing names are safe to print. Never use `dangerouslySetInnerHTML`, which switches that protection off.

## 4. Props

**Props** are the inputs to a component, passed like HTML attributes. They flow one way: from parent to child.

```jsx
<RoomCard
  key={h.id}
  listing={h}
  photo={photoFor(i, columns)}
  saved={saved.isSaved(h.n)}
  onToggleSave={() => saved.toggle(h.n)}
  onOpen={onOpen}
/>
```

`RoomCard` receives them as one object, `function RoomCard({ listing, photo, saved, onToggleSave, onOpen })`. Props that are functions, such as `onOpen`, are how a child tells its parent something happened. The `key` helps React tell the cards in a list apart when the list changes.

## 5. State with `useState`

**State** is data that changes while the page is open, and that should redraw the page when it does. `useState` gives you the current value and a function to change it.

```jsx
const [menuOpen, setMenuOpen] = useState(false);
...
<button aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
<nav className="menu" hidden={!menuOpen}>
```

Calling `setMenuOpen(true)` makes React run `Header` again with the new value and update only what changed. You never touch `hidden` or `aria-expanded` yourself.

**Where should state live?** In the lowest component that every user of it sits under. The menu's open state is only used by `Header`, so it lives there. The filters are written by the hero and read by Rooms, so they live in `App`, the common parent, and travel down as props.

## 6. Effects with `useEffect`

Some work happens outside React: timers, `localStorage`, `fetch`, listeners on `document`. That goes in an **effect**, which runs after React has updated the screen.

```js
useEffect(() => {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // private mode or full storage: the heart still works for this visit
  }
}, [saved]);
```

The list at the end, `[saved]`, says when to run it again: here, whenever `saved` changes. An effect can return a **cleanup** function that undoes it, such as removing a listener. React calls it before running the effect again and when the component goes away.

In development, React runs every effect twice on purpose (the `<StrictMode>` in `main.jsx`) to catch effects with no cleanup. That double run does not happen in production.

## 7. Refs with `useRef`

A **ref** is a box that keeps a value between renders without causing a redraw. It has two everyday uses here.

Pointing at a real element, so you can call browser methods on it:

```jsx
const dialogRef = useRef(null);
...
dialogRef.current.showModal();
...
<dialog className="dlg" ref={dialogRef}>
```

Keeping something that is not for display, such as the search box's timer:

```js
const typingTimer = useRef(null);

function typeSearch(text) {
  setSearchText(text);
  clearTimeout(typingTimer.current);
  typingTimer.current = setTimeout(() => updateFilters({ q: text.trim() }), TYPING_DELAY);
}
```

If the timer were state, every key press would redraw the page twice for no reason.

## 8. Custom hooks

Functions that start with `use` and call other hooks are **custom hooks**. They package one job so a component can use it in one line.

```js
const listings = useListings(); // where listings come from
const saved = useSaved();       // hearts in localStorage
```

`useListings` hides the decision between the built-in list and the API. It is switched off with `const USE_API = false` until the database has every field the cards need, and when it is on, a slow or failing API still leaves the built-in list on screen. Components do not need to know any of that.

Two rules for every hook: call them at the top of a component, and never inside an `if` or a loop. React tells hooks apart by the order they are called in.

## 9. The folders

```
web/
  index.html        the one HTML page; React fills <div id="root">
  vite.config.js    Vite settings, including the /api proxy to Hono
  public/           files copied as they are: area photos, fonts and their licences
  src/main.jsx      the starting point: loads the global CSS and mounts <App />
  src/App.jsx       page layout and the shared state
  src/components/   one folder per component, its .jsx with its .css
  src/hooks/        custom hooks: useListings, useSaved, useGridColumns
  src/lib/          plain functions with no React: filtering, formatting, photos
  src/data/         the listings, until the API serves them
  src/styles/       global CSS: design tokens, fonts, base styles
```

## 10. One search, start to finish

```
1. You pick "Up to ₱4,000" in the hero's Budget dropdown
   Dropdown calls onChange("4000"), SearchBar calls setSearch({ ...search, budget: "4000" })
2. You press Search
   the form's onSubmit runs App's runSearch()
3. runSearch copies the hero into the filters
   updateFilters({ near, max: priceCap("4000", top), types })
4. It scrolls to Rooms and moves focus to its heading
5. React redraws App with the new filters and passes them down to Rooms
6. Rooms runs filterAndSort(listings, filters)
   the budget rule hides every place with no published rent
7. The cards redraw, and "1 place found" is read out to screen readers
```

Nothing in steps 5 to 7 is written by hand. You change the state, and React works out which parts of the page to redraw.

## Words to know

| Word | Meaning |
| --- | --- |
| Component | A function that returns part of the page |
| JSX | HTML-like syntax inside JavaScript |
| Props | Inputs a parent passes to a child |
| State | Data that changes and redraws the page |
| Render | React calling your component to see what the page should look like |
| Effect | Code that runs after a render, to talk to the world outside React |
| Ref | A box that keeps a value or an element without redrawing |
| Hook | A function starting with `use` that gives a component a React feature |

## What to study, in order

1. **Components, JSX and props**, by reading `OwnerBand`, then `RoomCard`.
2. **State**, with `Header`'s menu.
3. **Lifting state up**, by following `filters` from `App` into `Rooms` and `Filters`.
4. **Effects and refs**, in `useSaved`, then `DetailsDialog`.
5. **A full reusable component**, in `Dropdown`, which uses all of the above.

That order goes from the smallest file to the largest, so each one only uses ideas you have already met.
