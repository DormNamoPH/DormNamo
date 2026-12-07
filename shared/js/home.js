/* ==========================================================
   home.js - fills the hero stats, the search bar and the Rooms grid from HOUSES (data/data.js).
   Listing text goes into the page with textContent only, never innerHTML.
   Budget rule (same as the original browse.js): once a budget is picked, a listing shows only
   if it publishes a rent at or under it, so places with no published rent appear under
   "Any budget" only.
   ========================================================== */
(function () {
  var $ = function (id) {
    return document.getElementById(id);
  };
  var peso = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 0 });
  var SVGNS = "http://www.w3.org/2000/svg";
  var ICONS = {
    pin: ["M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"],
    star: ["m12 3.8 2.5 5.1 5.6.8-4 3.9.9 5.6L12 16.6l-5 2.6.9-5.6-4-3.9 5.6-.8z"],
    phone: ["M5 4h3.5l1.8 4.5-2.3 1.4a11 11 0 0 0 5.1 5.1l1.4-2.3L19 14.5V18a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2z"],
  };

  var hasPhone = function (h) {
    return /\d/.test(h.c || "");
  };
  var F = { near: "", max: null, type: "" };

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function icon(name, cls) {
    var svg = document.createElementNS(SVGNS, "svg");
    svg.setAttribute("class", "ic" + (cls ? " " + cls : ""));
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    ICONS[name].forEach(function (d) {
      var p = document.createElementNS(SVGNS, "path");
      p.setAttribute("d", d);
      svg.appendChild(p);
    });
    if (name === "pin") {
      var c = document.createElementNS(SVGNS, "circle");
      c.setAttribute("cx", "12");
      c.setAttribute("cy", "9.5");
      c.setAttribute("r", "2.5");
      svg.appendChild(c);
    }
    return svg;
  }

  function fill(select, values) {
    values.forEach(function (v) {
      var o = document.createElement("option");
      o.value = v;
      o.textContent = v;
      select.appendChild(o);
    });
  }

  /* ---------- stats, computed from the data ---------- */
  function stats() {
    var prices = HOUSES.map(function (h) {
      return h.p;
    }).filter(function (p) {
      return p != null;
    });
    $("sCount").textContent = HOUSES.length;
    $("sPhone").textContent = HOUSES.filter(hasPhone).length;
    $("sMin").textContent = prices.length ? peso.format(Math.min.apply(null, prices)) : "n/a";
  }

  /* ---------- filtering ---------- */
  function matches(h) {
    if (F.near && h.s !== F.near) return false;
    if (F.type && h.t !== F.type) return false;
    if (F.max != null && (h.p == null || h.p > F.max)) return false;
    return true;
  }

  function card(h) {
    var li = el("li", "card");
    li.appendChild(el("span", "tag", h.t));
    li.appendChild(el("h3", null, h.n));
    li.appendChild(el("p", "meta", h.a));

    var facts = el("ul", "facts");
    var dist = el("li");
    dist.appendChild(icon("pin"));
    dist.appendChild(document.createTextNode(h.d.toFixed(1) + " km to " + h.s));
    dist.appendChild(el("sup", null, "1"));
    facts.appendChild(dist);

    if (h.r != null) {
      var rate = el("li");
      rate.appendChild(icon("star", "star"));
      rate.appendChild(
        document.createTextNode(h.r.toFixed(1) + " (" + h.rc + (h.rc === 1 ? " review)" : " reviews)")),
      );
      rate.appendChild(el("sup", null, "2"));
      facts.appendChild(rate);
    }
    if (hasPhone(h)) {
      var tel = el("li");
      tel.appendChild(icon("phone"));
      tel.appendChild(document.createTextNode(h.c));
      facts.appendChild(tel);
    }
    li.appendChild(facts);

    if (h.am && h.am.length) li.appendChild(el("p", "amen", h.am.join(" · ")));

    if (h.p != null) {
      var price = el("p", "price", peso.format(h.p) + " ");
      price.appendChild(el("small", null, "/ month"));
      li.appendChild(price);
    } else {
      li.appendChild(el("p", "price np", "Ask the owner for rent"));
    }
    return li;
  }

  function render() {
    var rows = HOUSES.filter(matches).sort(function (x, y) {
      return x.d - y.d || y.r - x.r;
    });
    var grid = $("grid");
    grid.replaceChildren.apply(grid, rows.map(card));

    var filtered = !!F.type || F.max != null; // Where has one choice, so it never narrows the list
    $("res").textContent = filtered
      ? "Showing " + rows.length + " of " + HOUSES.length + " places"
      : HOUSES.length + " places, closest first";
    $("reset").hidden = !filtered;

    var empty = $("empty");
    empty.hidden = rows.length > 0;
    if (!rows.length) {
      var noRent = HOUSES.filter(function (h) {
        return h.p == null && (!F.type || h.t === F.type) && (!F.near || h.s === F.near);
      }).length;
      empty.textContent =
        F.max == null
          ? "No places match this search yet."
          : "No place publishes a rent in this budget." +
            (noRent ? " " + noRent + " matching places have not published rent, so ask the owner." : "");
    }
  }

  /* ---------- search bar ---------- */
  fill($("qNear"), typeof SCHOOLS !== "undefined" ? SCHOOLS : ["MSU-IIT"]);
  fill($("qType"), typeof TYPES !== "undefined" ? TYPES : []);

  $("search").addEventListener("submit", function (e) {
    e.preventDefault();
    F.near = $("qNear").value;
    F.max = $("qBudget").value ? +$("qBudget").value : null;
    F.type = $("qType").value;
    render();
    var title = $("rooms-title");
    $("rooms").scrollIntoView({ block: "start" });
    title.focus({ preventScroll: true });
  });

  $("reset").addEventListener("click", function () {
    $("qBudget").value = "";
    $("qType").value = "";
    F.max = null;
    F.type = "";
    render();
    $("rooms-title").focus();
  });

  stats();
  render();
})();
