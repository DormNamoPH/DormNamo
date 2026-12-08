import SearchBar from "./SearchBar.jsx";
import "./Hero.css";

// The top of the page. `children` is the name strip, which sits under the search bar.
export default function Hero({ search, onSearchChange, onSubmit, roomTypes, children }) {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="wrap">
        <h1 id="hero-title">
          Your home away from <span className="scribble">home</span>.
        </h1>
        <p className="lead">
          Compare boarding houses and dorms by price, distance and what reviewers say, without visiting every one.
        </p>
        <SearchBar search={search} onChange={onSearchChange} onSubmit={onSubmit} roomTypes={roomTypes} />
      </div>
      {children}
    </section>
  );
}
