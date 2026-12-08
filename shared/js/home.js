/* ==========================================================
   home.js - fills the hero search bar and listing strip, runs the Rooms finder (filter panel,
   sort, room cards, saved hearts, details dialog) from HOUSES (data/data.js), and the header menu.
   Listing text goes into the page with textContent only, never innerHTML.

   One filter state (F) drives the Rooms grid. The filter panel edits it live; the hero search
   is a form that writes Where / Budget / Room type into it when submitted.
   Budget rule (same as the original browse.js): once a max price is set, a listing shows only
   if it publishes a rent at or under it, so places with no published rent show only at "Any".
   Sort options and "Recommended" are copied from the original browse.js.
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
    heart: ["M12 20s-7.5-4.6-9.2-9.4C1.6 7.2 3.9 4 7.3 4c2 0 3.6 1.1 4.7 2.7C13.1 5.1 14.7 4 16.7 4c3.4 0 5.7 3.2 4.5 6.6C19.5 15.4 12 20 12 20z"],
    close: ["M6 6l12 12M18 6 6 18"],
  };

  /* Area photos from Wikimedia Commons (as PHOTOS.area in the original photos.js). No listing has
     its own photos yet, so every card shows one, labelled "Area photo", rotated by list position
     so neighbouring cards differ. */
  var AREA = [
    {
      thumb: "img/area/tibanga-avenue-500.jpg",
      w: 500,
      h: 375,
      alt: "Andres Bonifacio Avenue in Tibanga, the main road beside MSU-IIT, lined with shops and fast-food places",
      credit: "Patrickroque01",
      license: "CC BY-SA 4.0",
      page: "https://commons.wikimedia.org/wiki/File:Iligan_Tibanga,_Andres_Bonfacio_Avenue_(Iligan,_Lanao_Del_Norte;_10-15-2023).jpg",
    },
    {
      thumb: "img/area/msu-iit-gym-500.jpg",
      w: 500,
      h: 225,
      alt: "The MSU-IIT gymnasium with the big MSU-IIT letters in front and students walking by",
      credit: "Exec8",
      license: "CC BY-SA 4.0",
      page: "https://commons.wikimedia.org/wiki/File:Facade_of_Mindanao_State_University_%E2%80%93_Iligan_Institute_of_Technology_Gymnasium.jpg",
    },
  ];

  var hasPhone = function (h) {
    return /\d/.test(h.c || "");
  };
  var uniq = function (t, i, all) {
    return t && all.indexOf(t) === i;
  };
  var ROOM_TYPES = HOUSES.map(function (h) {
    return h.t;
  })
    .filter(uniq)
    .sort();
  var MUST = typeof AMS !== "undefined" ? AMS : [];

  /* Max price slider: ₱500 up to the next ₱500 above the highest rent (listed, or offered in the
     hero's Budget menu), so the highest real rent is still a cap. The top stop means "Any". */
  var TOP = (function () {
    var hi = 0;
    HOUSES.forEach(function (h) {
      if (h.p != null) hi = Math.max(hi, h.p);
    });
    Array.prototype.forEach.call($("qBudget").options, function (o) {
      if (o.value) hi = Math.max(hi, +o.value);
    });
    return Math.max(1000, Math.floor(hi / 500) * 500 + 500);
  })();

  var F = { q: "", near: "", max: null, types: [], am: [], sort: "rec" };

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

  /* ---------- saved places (hearts): listing names in localStorage ---------- */
  var SAVE_KEY = "dn2:saved";
  var saved = (function () {
    try {
      var v = JSON.parse(localStorage.getItem(SAVE_KEY) || "[]");
      return Array.isArray(v) ? v : [];
    } catch (e) {
      return [];
    }
  })();
  function toggleSaved(name) {
    var i = saved.indexOf(name);
    if (i < 0) saved.push(name);
    else saved.splice(i, 1);
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(saved));
    } catch (e) {
      /* private mode or full storage: the heart still works for this visit */
    }
    return i < 0;
  }

  /* ---------- filtering and sorting ---------- */
  function matches(h, f) {
    if (f.q && (h.n + " " + h.a).toLowerCase().indexOf(f.q.toLowerCase()) < 0) return false;
    if (f.near && h.s !== f.near) return false;
    if (f.max != null && (h.p == null || h.p > f.max)) return false;
    if (f.types.length && f.types.indexOf(h.t) < 0) return false;
    return f.am.every(function (a) {
      return (h.am || []).indexOf(a) >= 0;
    });
  }
  function count(f) {
    return HOUSES.filter(function (h) {
      return matches(h, f);
    }).length;
  }
  /* original utils.js ratingScore: the Google average, or 0 when nobody has rated it */
  function ratingScore(h) {
    return h.r && h.rc ? h.r : 0;
  }
  /* Recommended: featured, then verified, then rating (also the order of the hero's listing strip) */
  function recommended(a, b) {
    return (b.f || 0) - (a.f || 0) || (b.v || 0) - (a.v || 0) || ratingScore(b) - ratingScore(a);
  }
  function sortRows(rows) {
    var s = F.sort;
    return rows.sort(function (a, b) {
      if (s === "pa") return (a.p == null ? 1e9 : a.p) - (b.p == null ? 1e9 : b.p);
      if (s === "pd") return (b.p == null ? -1 : b.p) - (a.p == null ? -1 : a.p);
      if (s === "rt") return ratingScore(b) - ratingScore(a);
      if (s === "ds") return a.d - b.d;
      return recommended(a, b);
    });
  }
  function activeCount() {
    return (F.q ? 1 : 0) + (F.near ? 1 : 0) + (F.max != null ? 1 : 0) + F.types.length + F.am.length;
  }

  /* ---------- room card ---------- */
  function card(h, pos, cols) {
    var li = el("li", "card");
    /* the original rotates by list position so neighbours differ; with an even number of columns
       that stacks the same photo down each column, so alternate it per row as well */
    var k = cols % 2 === 0 ? pos + Math.floor(pos / cols) : pos;
    var p = AREA[k % AREA.length];

    var ph = el("div", "ph");
    var img = el("img");
    img.src = p.thumb;
    img.width = p.w;
    img.height = p.h;
    img.alt = "Area near " + h.n + ": " + p.alt;
    img.loading = "lazy";
    img.decoding = "async";
    ph.appendChild(img);

    var label = el("p", "ph-label", "Area photo · ");
    var a = el("a", null, "© " + p.credit);
    a.href = p.page;
    a.target = "_blank";
    a.rel = "noopener";
    a.appendChild(el("span", "visually-hidden", " on Wikimedia Commons (opens in a new tab)"));
    label.appendChild(a);
    label.appendChild(document.createTextNode(", " + p.license));
    ph.appendChild(label);

    var heart = el("button", "heart");
    heart.type = "button";
    heart.setAttribute("aria-label", "Save " + h.n);
    heart.setAttribute("aria-pressed", String(saved.indexOf(h.n) >= 0));
    heart.dataset.name = h.n;
    heart.appendChild(icon("heart"));
    ph.appendChild(heart);
    li.appendChild(ph);

    var cb = el("div", "cb");
    var head = el("div", "c-head");
    head.appendChild(el("h3", null, h.n));
    if (ratingScore(h)) {
      var rate = el("p", "rate");
      rate.appendChild(icon("star", "star"));
      var num = el("span", null, h.r.toFixed(1));
      num.setAttribute("aria-hidden", "true");
      rate.appendChild(num);
      var cnt = el("span", "rc", "(" + h.rc + ")");
      cnt.setAttribute("aria-hidden", "true");
      rate.appendChild(cnt);
      rate.appendChild(
        el("span", "visually-hidden", "Rated " + h.r.toFixed(1) + " from " + h.rc + (h.rc === 1 ? " review" : " reviews")),
      );
      head.appendChild(rate);
    }
    cb.appendChild(head);
    cb.appendChild(el("p", "c-meta", h.t + " · " + h.a));

    var dist = el("p", "c-dist");
    dist.appendChild(icon("pin"));
    dist.appendChild(document.createTextNode(h.d.toFixed(1) + " km from " + h.s));
    dist.appendChild(el("sup", null, "1"));
    cb.appendChild(dist);

    if (h.p != null) {
      var price = el("p", "price", peso.format(h.p));
      price.appendChild(el("small", null, "/month"));
      cb.appendChild(price);
    } else {
      cb.appendChild(el("p", "price np", "Rate on request"));
    }

    var foot = el("div", "c-foot");
    if (hasPhone(h)) {
      var ph2 = el("span", "c-phone");
      ph2.appendChild(icon("phone"));
      ph2.appendChild(document.createTextNode("Phone listed"));
      foot.appendChild(ph2);
    }
    var more = el("button", "btn btn-blue", "View details");
    more.type = "button";
    more.dataset.open = HOUSES.indexOf(h);
    more.setAttribute("aria-label", "View details: " + h.n);
    foot.appendChild(more);
    cb.appendChild(foot);
    li.appendChild(cb);
    return li;
  }

  /* ---------- empty state: say which one filter to loosen, like a friend would ---------- */
  function loosen() {
    var best = null;
    function tryIt(change, say) {
      var f = {};
      for (var k in F) f[k] = F[k];
      change(f);
      var n = count(f);
      if (n && (!best || n > best.n)) best = { n: n, say: say(n) };
    }
    var places = function (n) {
      return n + (n === 1 ? " place" : " places");
    };
    if (F.max != null)
      tryIt(
        function (f) {
          f.max = null;
        },
        function (n) {
          return (
            "Most owners here don't post their rent online. Slide Max price back to Any and you'll see " +
            places(n) +
            " to ask about."
          );
        },
      );
    if (F.am.length)
      tryIt(
        function (f) {
          f.am = [];
        },
        function (n) {
          return (
            "Hardly anyone lists amenities yet. Untick " +
            (F.am.length === 1 ? "“" + F.am[0] + "”" : "the must-haves") +
            " and " +
            places(n) +
            " come back, then ask the owner what's included."
          );
        },
      );
    if (F.types.length)
      tryIt(
        function (f) {
          f.types = [];
        },
        function (n) {
          return "Open it up to every room type and " + places(n) + " come back.";
        },
      );
    if (F.q)
      tryIt(
        function (f) {
          f.q = "";
        },
        function (n) {
          return (
            "Nothing here is called “" +
            F.q +
            "”. Check the spelling, or clear the search box to see " +
            places(n) +
            "."
          );
        },
      );
    if (F.near)
      tryIt(
        function (f) {
          f.near = "";
        },
        function (n) {
          return "Set Near back to Any school and " + places(n) + " come back.";
        },
      );
    return best ? best.say : "Try fewer filters at once.";
  }

  var shown = [];
  function columns() {
    return getComputedStyle($("grid")).gridTemplateColumns.split(" ").length;
  }
  /* re-pick the photos when the grid gains or loses a column */
  var resizing;
  window.addEventListener("resize", function () {
    clearTimeout(resizing);
    resizing = setTimeout(function () {
      if (columns() !== render.cols) render();
    }, 200);
  });
  function render() {
    shown = sortRows(
      HOUSES.filter(function (h) {
        return matches(h, F);
      }),
    );
    var grid = $("grid");
    var cols = columns();
    grid.replaceChildren.apply(
      grid,
      shown.map(function (h, i) {
        return card(h, i, cols);
      }),
    );
    render.cols = cols;

    var res = $("res");
    var b = el("b", null, String(shown.length));
    res.replaceChildren(b, document.createTextNode(shown.length === 1 ? " place found" : " places found"));

    var n = activeCount();
    ["fCount", "fCount2"].forEach(function (id) {
      $(id).hidden = !n;
      $(id).textContent = n;
    });
    $("reset").hidden = !n;

    $("empty").hidden = shown.length > 0;
    if (!shown.length) $("emptyMsg").textContent = loosen();
  }

  /* ---------- filter panel ---------- */
  function setPrice(v) {
    v = Math.min(TOP, Math.max(500, +v || TOP));
    F.max = v >= TOP ? null : v;
    var s = $("fP");
    s.value = v;
    s.style.setProperty("--fill", (((v - 500) / (TOP - 500)) * 100).toFixed(1) + "%");
    var txt = F.max == null ? "Any" : peso.format(F.max);
    $("fPv").textContent = txt;
    s.setAttribute("aria-valuetext", F.max == null ? "Any price" : "Up to " + txt);
  }

  function chips(box, values, key) {
    values.forEach(function (v) {
      var c = el("button", "chip", v);
      c.type = "button";
      c.dataset.v = v;
      c.setAttribute("aria-pressed", "false");
      box.appendChild(c);
    });
    box.addEventListener("click", function (e) {
      var c = e.target.closest(".chip");
      if (!c) return;
      var i = F[key].indexOf(c.dataset.v);
      if (i < 0) F[key].push(c.dataset.v);
      else F[key].splice(i, 1);
      c.setAttribute("aria-pressed", String(i < 0));
      render();
    });
  }
  function syncChips() {
    [
      ["fTypes", "types"],
      ["fAm", "am"],
    ].forEach(function (pair) {
      $(pair[0])
        .querySelectorAll(".chip")
        .forEach(function (c) {
          c.setAttribute("aria-pressed", String(F[pair[1]].indexOf(c.dataset.v) >= 0));
        });
    });
  }

  fill($("qNear"), typeof SCHOOLS !== "undefined" ? SCHOOLS : ["MSU-IIT"]);
  $("qNear").value = "MSU-IIT"; /* every listing today is near MSU-IIT */
  fill($("qType"), ROOM_TYPES);
  fill($("fNear"), typeof SCHOOLS !== "undefined" ? SCHOOLS : ["MSU-IIT"]);
  chips($("fTypes"), ROOM_TYPES, "types");
  chips($("fAm"), MUST, "am");
  $("fP").max = TOP;
  setPrice(TOP);

  /* ---------- custom dropdowns ----------
     Native select menus take their look from the browser and OS (a dark theme turns them dark),
     so each select is hidden and drawn as a button plus a listbox. The select stays the source
     of truth: code reads select.value and listens for "change", and without JS the plain select
     shows. The hit area is the select's closest .field (hero) or .dd (Rooms section).
     Keyboard: Enter, Space, Up and Down open; arrows, Home and End move; Enter or Space picks;
     Escape and Tab close. Typing a letter jumps to the next option starting with it. */
  var dropdowns = [];

  function dropdown(select) {
    var field = select.closest(".field, .dd");
    var wrap = select.parentNode;
    var id = select.id;
    var btn = el("button", "dd-btn");
    var value = el("span", "dd-value");
    var list = el("ul", "dd-list");
    var active = 0;

    btn.type = "button";
    btn.id = id + "Btn";
    btn.setAttribute("aria-haspopup", "listbox");
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-controls", id + "List");
    btn.setAttribute("aria-labelledby", select.getAttribute("aria-labelledby") + " " + btn.id);
    btn.appendChild(value);
    list.id = id + "List";
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-labelledby", select.getAttribute("aria-labelledby"));
    list.tabIndex = -1;
    list.hidden = true;

    var items = Array.prototype.map.call(select.options, function (o, i) {
      var li = el("li", "dd-opt", o.textContent);
      li.id = id + "Opt" + i;
      li.setAttribute("role", "option");
      li.addEventListener("click", function (e) {
        e.stopPropagation();
        pick(i);
      });
      li.addEventListener("mousemove", function () {
        if (active !== i) move(i);
      });
      list.appendChild(li);
      return li;
    });

    select.hidden = true;
    select.tabIndex = -1;
    wrap.insertBefore(btn, select);
    field.appendChild(list);

    function sync() {
      var i = Math.max(0, select.selectedIndex);
      value.textContent = select.options[i] ? select.options[i].textContent : "";
      items.forEach(function (li, j) {
        li.setAttribute("aria-selected", String(j === i));
      });
    }
    function move(i) {
      active = Math.max(0, Math.min(items.length - 1, i));
      items.forEach(function (li, j) {
        li.classList.toggle("is-active", j === active);
      });
      list.setAttribute("aria-activedescendant", items[active].id);
      var li = items[active];
      if (li.offsetTop < list.scrollTop) list.scrollTop = li.offsetTop;
      else if (li.offsetTop + li.offsetHeight > list.scrollTop + list.clientHeight)
        list.scrollTop = li.offsetTop + li.offsetHeight - list.clientHeight;
    }
    function open() {
      dropdowns.forEach(function (d) {
        if (d.btn !== btn) d.close(false);
      });
      list.hidden = false;
      field.classList.add("is-open");
      btn.setAttribute("aria-expanded", "true");
      move(Math.max(0, select.selectedIndex));
      list.focus({ preventScroll: true });
    }
    function close(refocus) {
      if (list.hidden) return;
      list.hidden = true;
      field.classList.remove("is-open");
      btn.setAttribute("aria-expanded", "false");
      if (refocus) btn.focus({ preventScroll: true });
    }
    function pick(i) {
      if (select.selectedIndex !== i) {
        select.selectedIndex = i;
        select.dispatchEvent(new Event("change", { bubbles: true }));
      }
      sync();
      close(true);
    }

    /* the whole field is the hit area, as with the native select. While the list is open,
       a press on the field must not move focus: the list's focusout would close it and the
       click would open it again. */
    field.addEventListener("mousedown", function (e) {
      if (!list.hidden) e.preventDefault();
    });
    field.addEventListener("click", function (e) {
      if (list.contains(e.target)) return;
      if (list.hidden) open();
      else close(true);
    });
    btn.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        open();
      }
    });
    list.addEventListener("keydown", function (e) {
      var k = e.key;
      if (k === "ArrowDown") move(active + 1);
      else if (k === "ArrowUp") move(active - 1);
      else if (k === "Home") move(0);
      else if (k === "End") move(items.length - 1);
      else if (k === "Enter" || k === " ") pick(active);
      else if (k === "Escape") close(true);
      else if (k === "Tab") {
        close(false);
        return; /* let focus move on to the next field */
      } else if (k.length === 1) {
        for (var n = 1; n <= items.length; n++) {
          var j = (active + n) % items.length;
          if (items[j].textContent.charAt(0).toLowerCase() === k.toLowerCase()) {
            move(j);
            break;
          }
        }
      } else return;
      e.preventDefault();
    });
    list.addEventListener("focusout", function (e) {
      if (!field.contains(e.relatedTarget)) close(false);
    });

    sync();
    return { btn: btn, field: field, sync: sync, close: close };
  }

  ["qNear", "qBudget", "qType", "fNear", "sort"].forEach(function (id) {
    dropdowns.push(dropdown($(id)));
  });
  function syncDropdowns() {
    dropdowns.forEach(function (d) {
      d.sync();
    });
  }
  document.addEventListener("click", function (e) {
    dropdowns.forEach(function (d) {
      if (!d.field.contains(e.target)) d.close(false);
    });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      dropdowns.forEach(function (d) {
        d.close(false);
      });
    }
  });

  /* ---------- panel inputs: everything filters as you go ---------- */
  var typing;
  $("fQ").addEventListener("input", function (e) {
    clearTimeout(typing);
    var v = e.target.value.trim();
    typing = setTimeout(function () {
      F.q = v;
      render();
    }, 150);
  });
  $("fQ").addEventListener("keydown", function (e) {
    if (e.key === "Enter") e.preventDefault(); /* nothing to submit; the list is already filtered */
  });
  $("fNear").addEventListener("change", function (e) {
    F.near = e.target.value;
    render();
  });
  $("fP").addEventListener("input", function (e) {
    setPrice(e.target.value);
    render();
  });
  $("sort").addEventListener("change", function (e) {
    F.sort = e.target.value;
    render();
  });

  /* phones: the panel folds behind the Filters button */
  $("fToggle").addEventListener("click", function () {
    var open = $("filters").classList.toggle("is-open");
    this.setAttribute("aria-expanded", String(open));
  });

  /* ---------- search bar: writes Where, Budget and Room type into the filter state ---------- */
  function goToRooms() {
    $("rooms").scrollIntoView({ block: "start" });
    $("rooms-title").focus({ preventScroll: true });
  }

  $("search").addEventListener("submit", function (e) {
    e.preventDefault();
    F.near = $("qNear").value;
    $("fNear").value = F.near;
    setPrice($("qBudget").value || TOP);
    F.types = $("qType").value ? [$("qType").value] : [];
    syncChips();
    syncDropdowns();
    render();
    goToRooms();
  });

  /* "Show all rooms": clears the panel, the chips, the search box and the hero search */
  function reset() {
    clearTimeout(typing);
    F.q = "";
    F.near = "";
    F.types = [];
    F.am = [];
    $("fQ").value = "";
    $("fNear").value = "";
    setPrice(TOP);
    $("qNear").value = "MSU-IIT";
    $("qBudget").value = "";
    $("qType").value = "";
    syncChips();
    syncDropdowns();
    render();
  }
  $("reset").addEventListener("click", function () {
    reset();
    $("rooms-title").focus({ preventScroll: true }); /* the button hides itself, so focus moves on */
  });
  $("emptyReset").addEventListener("click", function () {
    reset();
    $("rooms-title").focus({ preventScroll: true });
  });

  /* ---------- hearts and "View details" on the cards ---------- */
  $("grid").addEventListener("click", function (e) {
    var heart = e.target.closest(".heart");
    if (heart) {
      heart.setAttribute("aria-pressed", String(toggleSaved(heart.dataset.name)));
      return;
    }
    var more = e.target.closest("[data-open]");
    if (more) details(HOUSES[+more.dataset.open], more);
  });

  /* ---------- listing strip: every name, in Recommended order, drifting right to left ----------
     The set is built twice so the CSS loop (translateX -50%) has no seam; the copy is aria-hidden
     and inert, so keyboards and screen readers meet each place once. A name opens the same
     details dialog as "View details", and focus returns to it on close. */
  var STRIP_SPEED = 40; /* px a second */

  function strip() {
    var box = $("strip");
    var view = $("stripView");
    var track = $("stripTrack");
    var pause = $("stripPause");
    var rows = HOUSES.slice().sort(recommended);

    function set(copy) {
      var ul = el("ul", "strip-set");
      rows.forEach(function (h) {
        var li = el("li");
        var b = el("button", "strip-name", h.n);
        b.type = "button";
        b.dataset.open = HOUSES.indexOf(h);
        b.setAttribute("aria-label", "View details: " + h.n);
        li.appendChild(b);
        ul.appendChild(li);
      });
      if (copy) {
        ul.setAttribute("aria-hidden", "true");
        ul.setAttribute("inert", "");
      }
      return ul;
    }
    track.replaceChildren(set(false), set(true));
    box.hidden = false;

    /* the same speed at any width: the duration follows the width of one set */
    function pace() {
      var w = track.firstChild.getBoundingClientRect().width;
      if (w) track.style.setProperty("--strip-dur", (w / STRIP_SPEED).toFixed(1) + "s");
    }
    pace();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(pace);
    var sizing;
    window.addEventListener("resize", function () {
      clearTimeout(sizing);
      sizing = setTimeout(pace, 200);
    });

    pause.addEventListener("click", function () {
      var paused = box.classList.toggle("is-paused");
      pause.setAttribute("aria-label", paused ? "Play the moving names" : "Pause the moving names");
    });

    track.addEventListener("click", function (e) {
      var b = e.target.closest("[data-open]");
      if (b) details(HOUSES[+b.dataset.open], b);
    });

    /* Tabbing onto a name that has drifted under a faded edge (or out of sight) moves the loop
       so the name sits in the middle. Keyboard focus only: a mouse press must not move the name
       away from the pointer before the click lands. */
    view.addEventListener("focusin", function (e) {
      var b = e.target;
      var anim = track.getAnimations ? track.getAnimations()[0] : null;
      var keyboard = true;
      try {
        keyboard = b.matches(":focus-visible");
      } catch (err) {
        /* older browsers: treat every focus as keyboard focus */
      }
      if (!anim || !keyboard || anim.currentTime == null) return;
      var v = view.getBoundingClientRect();
      var r = b.getBoundingClientRect();
      var edge = v.width * 0.14;
      if (r.left >= v.left + edge && r.right <= v.right - edge) return;
      var dur = anim.effect.getComputedTiming().duration;
      var w = track.firstChild.getBoundingClientRect().width;
      if (!dur || !w) return;
      var dx = r.left + r.width / 2 - (v.left + v.width / 2);
      var t = (anim.currentTime % dur) + (dx / w) * dur;
      anim.currentTime = Math.max(0, Math.min(dur - 1, t));
    });
  }

  /* ---------- details dialog ---------- */
  var dlg = $("dlg");
  var opener = null;

  function row(dl, label, value) {
    var wrap = el("div");
    wrap.appendChild(el("dt", null, label));
    var dd = el("dd");
    if (typeof value === "string") dd.textContent = value;
    else dd.appendChild(value);
    wrap.appendChild(dd);
    dl.appendChild(wrap);
    return dd;
  }

  function details(h, from) {
    opener = from;
    var body = $("dlgBody");
    var top = el("div", "dlg-top");
    top.appendChild(el("p", "dlg-kick", h.t + " · " + h.a));
    var title = el("h2", null, h.n);
    title.id = "dlgTitle";
    top.appendChild(title);
    if (h.ds) top.appendChild(el("p", "dlg-ds", h.ds));

    var dl = el("dl", "dlg-facts");
    var rent = el("span", h.p != null ? "dlg-rent" : "dlg-none");
    if (h.p != null) {
      rent.textContent = peso.format(h.p);
      rent.appendChild(el("small", null, " a month"));
    } else rent.textContent = "Ask the owner for rent";
    row(dl, "Rent", rent);
    row(dl, "Distance", h.d.toFixed(1) + " km from " + h.s + " in a straight line");
    row(dl, "Rating", ratingScore(h) ? h.r.toFixed(1) + " from " + h.rc + (h.rc === 1 ? " Google review" : " Google reviews") : "No ratings yet");

    if (h.am && h.am.length) {
      var ams = el("ul", "dlg-ams");
      h.am.forEach(function (a) {
        ams.appendChild(el("li", null, a));
      });
      row(dl, "Amenities", ams);
    } else row(dl, "Amenities", el("span", "dlg-none", "Amenities not published"));

    if (hasPhone(h)) {
      var tel = el("a", null, h.c);
      tel.href = "tel:" + h.c.replace(/[^\d+]/g, "");
      row(dl, "Contact", tel);
    } else row(dl, "Contact", el("span", "dlg-none", "No phone listed"));

    var acts = el("div", "dlg-acts");
    if (h.map) {
      var map = el("a", "dlg-map", "See it on Google Maps");
      map.href = h.map;
      map.target = "_blank";
      map.rel = "noopener";
      map.appendChild(el("span", "visually-hidden", " (opens in a new tab)"));
      acts.appendChild(map);
    }
    var close = el("button", "btn btn-outline", "Close");
    close.type = "button";
    close.addEventListener("click", function () {
      dlg.close();
    });
    acts.appendChild(close);

    body.replaceChildren(top, dl, acts);
    dlg.showModal();
    body.scrollTop = 0;
  }

  $("dlgX").addEventListener("click", function () {
    dlg.close();
  });
  /* a click on the backdrop lands on the dialog element itself, outside its padding-free body */
  dlg.addEventListener("click", function (e) {
    if (e.target === dlg) dlg.close();
  });
  dlg.addEventListener("close", function () {
    if (opener && document.contains(opener)) opener.focus();
    opener = null;
  });

  /* ---------- header menu: a disclosure; Escape and outside clicks close it ---------- */
  var menuBtn = $("menuBtn");
  var menu = $("menu");

  function setMenu(open, refocus) {
    menu.hidden = !open;
    menuBtn.setAttribute("aria-expanded", String(open));
    if (!open && refocus) menuBtn.focus();
  }

  menuBtn.addEventListener("click", function () {
    setMenu(menu.hidden);
  });
  menu.addEventListener("click", function (e) {
    if (e.target.closest("a")) setMenu(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !menu.hidden) setMenu(false, true);
  });
  document.addEventListener("click", function (e) {
    if (!menu.hidden && !menu.contains(e.target) && !menuBtn.contains(e.target)) setMenu(false);
  });

  strip();
  render();
})();
