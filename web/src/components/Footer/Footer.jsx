import "./Footer.css";

// The numbered notes explain the small 1 next to every distance on the cards.
export default function Footer() {
  return (
    <footer className="site-foot" id="footer">
      <div className="wrap">
        <ol>
          <li>
            Distances are straight-line from the school you choose under Near (or the one a place is listed near), not
            walking routes. Maps © OpenStreetMap contributors.
          </li>
          <li>
            Ratings and review counts come from Google Maps. Rent is shown only where a source publishes it; otherwise, ask
            the owner.
          </li>
        </ol>
        <div className="foot-bar">
          <nav aria-label="Footer">
            <a href="#rooms">Rooms</a>
            <a href="#/landowners">List your place</a>
            <a href="#/privacy">Privacy</a>
            <a href="#/terms">Terms</a>
            <a href="#top">Back to top</a>
          </nav>
          <p className="legal">DormNamo, Iligan City.</p>
        </div>
      </div>
    </footer>
  );
}
