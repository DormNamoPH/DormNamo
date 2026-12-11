import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Icon from "../Icon/Icon.jsx";
import { formatPeso } from "../../lib/format.js";
import { samplePhotoFor } from "../../lib/photos.js";
import { roomHref } from "../../hooks/useRoute.js";
import Report from "../Report/Report.jsx";
import Blocked from "./Blocked.jsx";
import { OfferCard, OfferForm } from "./Offer.jsx";
import Emoji from "./Emoji.jsx";
import { KINDS } from "../../lib/upload.js";
import { moveInText, offerStatus } from "../../lib/offers.js";
import Avatar from "../Avatar/Avatar.jsx";
import Skeleton from "../Skeleton/Skeleton.jsx";
import "./Messages.css";

// The Messages page, at #/messages and #/messages/<id>: a messenger like the original site's.
// Conversations on the left, the open chat on the right. On a phone only one shows at a time:
// the list, or the chat with a way back. Text, offers, tenant groups, photos and emoji (phases 1 to 4).
// `threads` is useThreads(), `chat` is useChat() for the open conversation.

const TABS = [
  ["all", "All"],
  ["dm", "Direct"],
  ["group", "Groups"],
];
const STEPS = ["Interested", "Negotiating", "Agreed · tenant group"];
const STEP_AT = { inquiry: 0, negotiating: 1, agreed: 2 };
const ROLE = { owner: "Landowner", student: "Student" };

const timeFmt = new Intl.DateTimeFormat("en-PH", { hour: "numeric", minute: "2-digit" });
const dateFmt = new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric" });
const dayFmt = new Intl.DateTimeFormat("en-PH", { weekday: "long", month: "long", day: "numeric" });

const sameDay = (a, b) => a.toDateString() === b.toDateString();

// "3:41 PM" today, "Dec 3" before: a list row only has room for one short stamp
function when(at) {
  const d = new Date(at);
  return sameDay(d, new Date()) ? timeFmt.format(d) : dateFmt.format(d);
}

// The line between days in a chat
function dayLabel(at) {
  const d = new Date(at);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (sameDay(d, today)) return "Today";
  if (sameDay(d, yesterday)) return "Yesterday";
  return dayFmt.format(d);
}

// What a list row says about the last message
function preview(t) {
  const m = t.last;
  if (!m) return "";
  // in a group several people talk, so the preview says who; in a direct chat only "You"
  const who = m.mine ? "You: " : t.kind === "group" && m.senderName ? `${m.senderName}: ` : "";
  if (m.kind === "interest") return `${who}Interested in ${t.listing.name}`;
  if (m.kind === "offer") return `${who}Offer: ${formatPeso(m.data.rent)} a month`;
  if (m.kind === "system") return m.body; // already names who did it
  if (m.kind === "photo") return `${who}Photo`;
  return who + m.body;
}

// What a chat is called: the other person, or for a group, its place
const chatName = (t) => (t.kind === "group" ? t.listing.name : (t.other?.name ?? t.listing.name));
const memberCount = (t) => `${t.members?.length ?? 0} ${t.members?.length === 1 ? "member" : "members"}`;

// A direct chat shows the other person's picture; a group, which has many, shows its first letter.
const chatImage = (t) => (t?.kind === "dm" ? (t.other?.image ?? null) : null);

export default function Messages({ user, threadId, onAuth, threads, chat }) {
  const [filter, setFilter] = useState("all");
  const open = threadId ? threads.rows.find((t) => t.id === threadId) : null;
  const shown = threads.rows.filter((t) => filter === "all" || t.kind === filter);
  const count = (k) => threads.rows.filter((t) => k === "all" || t.kind === k).length;

  // Arriving from a long room page ("I'm interested" sits far down on a phone) must not land
  // mid-page. Before paint, so there is no lurch; again for each chat, since a phone shows one
  // pane at a time.
  useLayoutEffect(() => {
    scrollTo({ top: 0, behavior: "instant" });
  }, [threadId]);

  return (
    <section className="mx" aria-label="Messages">
      {/* A phone shows one pane; a guest's should be the sign-in prompt, not an empty list. */}
      <div className={threadId || !user ? "mx-grid is-open" : "mx-grid"}>
        <aside className="mx-side" aria-label="Conversations">
          <div className="mx-side-h">
            <h1>Messages</h1>
            <div className="mx-tabs" role="tablist" aria-label="Show">
              {TABS.map(([k, label]) => (
                <button key={k} type="button" role="tab" aria-selected={filter === k} onClick={() => setFilter(k)}>
                  {label} <span>{count(k)}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="mx-list">
            {user && !threads.ready && <Skeleton kind="threads" rows={4} label="Loading your chats" />}
            {shown.map((t) => (
              <a key={t.id} className="mx-item" href={`#/messages/${t.id}`} aria-current={t.id === threadId ? "true" : undefined}>
                <Avatar name={chatName(t)} image={chatImage(t)} />
                <span className="mx-it">
                  <span className="mx-it-h">
                    <b>{chatName(t)}</b>
                    <small>{t.last ? when(t.last.at) : ""}</small>
                  </span>
                  <small className="mx-sub">
                    {t.kind === "group"
                      ? `Tenants' group · ${memberCount(t)}`
                      : t.myRole === "owner"
                        ? `Interested in your ${t.listing.name}`
                        : `About ${t.listing.name}`}
                  </small>
                  <span className={t.unread ? "mx-prev is-new" : "mx-prev"}>{preview(t)}</span>
                </span>
                {t.unread > 0 && (
                  <span className="mx-dot">
                    {t.unread}
                    <span className="visually-hidden"> unread</span>
                  </span>
                )}
              </a>
            ))}
            {(!user || threads.ready) && shown.length === 0 && (
              <div className="mx-none">
                <Icon name="message" />
                <p>
                  {filter === "group" ? (
                    "No tenant groups yet. When a landowner and a student agree a deal, the student joins that place's group chat."
                  ) : (
                    <>
                      No conversations yet. Open a place listed by its landowner and tap <b>I'm interested · Message</b>.
                    </>
                  )}
                </p>
                <a className="btn btn-blue mx-browse" href="#rooms">
                  Browse rooms
                </a>
              </div>
            )}
          </div>
          {user && <Blocked onChange={threads.refresh} />}
        </aside>

        <div className="mx-chat">
          {!user ? (
            <div className="mx-empty">
              <Icon name="message" />
              <h2>Messages need an account</h2>
              <p>Guests can't receive replies. Create a free account to message landowners about their places.</p>
              <div className="mx-empty-acts">
                <button type="button" className="btn btn-gold" onClick={() => onAuth("signup")}>
                  Create account
                </button>
                <button type="button" className="mx-link" onClick={() => onAuth("signin")}>
                  Sign in
                </button>
              </div>
            </div>
          ) : !threadId ? (
            <div className="mx-empty">
              <Icon name="message" />
              <h2>Your conversations</h2>
              <p>Pick one on the left to read it and reply.</p>
            </div>
          ) : chat.missing ? (
            <div className="mx-empty">
              <h2>That conversation is not here</h2>
              <p>It may have been removed, or the link is not yours to open.</p>
              <a className="mx-link" href="#/messages">
                Back to your conversations
              </a>
            </div>
          ) : (
            <Chat key={threadId} threadId={threadId} thread={open} chat={chat} onSent={threads.refresh} />
          )}
        </div>
      </div>
    </section>
  );
}

// One open conversation: who, which place, how far the deal is, the messages and the box.
function Chat({ threadId, thread: t, chat, onSent }) {
  const logRef = useRef(null);
  const boxRef = useRef(null);
  const fileRef = useRef(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [sendingPhoto, setSendingPhoto] = useState(false);
  const [error, setError] = useState("");
  const [reporting, setReporting] = useState(false);
  const [offering, setOffering] = useState(false); // the offer form is open
  const [cancelling, setCancelling] = useState(false); // "Cancel deal" is asking to confirm
  const [blocking, setBlocking] = useState(false); // "Block" is asking to confirm

  // The newest message stays in view: on opening, and whenever one arrives. Before paint, so
  // the chat never shows its top for a frame and then jumps.
  const count = chat.rows.length;
  useLayoutEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [count]);

  // A message arrived (or left): refresh the list too, so its last line and order match the
  // chat instead of waiting for the list's own slower check.
  useEffect(() => {
    if (count) onSent();
    // onSent is a new function each render; only a change in the count should refresh
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);

  async function send(e) {
    e?.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    setError("");
    try {
      await chat.send(body);
      setText("");
      boxRef.current?.focus(); // the count change above refreshes the list
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // A photo picked from the device goes out at once, as in every messenger. The input is
  // emptied afterwards so picking the same file again still counts as a change.
  async function sendPhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || sendingPhoto) return;
    setSendingPhoto(true);
    setError("");
    try {
      await chat.sendPhoto(file);
    } catch (err) {
      setError(err.message);
    } finally {
      setSendingPhoto(false);
    }
  }

  // An emoji goes where the cursor is, not always at the end, and the cursor lands after it
  function addEmoji(char) {
    const box = boxRef.current;
    const start = box?.selectionStart ?? text.length;
    const end = box?.selectionEnd ?? text.length;
    const next = text.slice(0, start) + char + text.slice(end);
    if (next.length > 2000) return;
    setText(next);
    requestAnimationFrame(() => box?.setSelectionRange(start + char.length, start + char.length));
  }

  // Enter sends; Shift+Enter makes a new line, as in every messenger
  function onKey(e) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) send(e);
  }

  // Where the deal is. The list says so too, but it checks less often than the chat, so the
  // chat's own messages win: an offer means negotiating, an accepted one means agreed.
  const statusOf = offerStatus(chat.rows);
  const offers = chat.rows.filter((m) => m.kind === "offer");
  const agreed = offers.find((m) => statusOf(m) === "accepted") ?? null;
  const wasCancelled = offers.some((m) => statusOf(m) === "cancelled");
  const deal = agreed
    ? "agreed"
    : (offers.length && t?.status === "inquiry") || (wasCancelled && t?.status === "agreed")
      ? "negotiating"
      : t?.status;
  const isGroup = t?.kind === "group";
  // A direct chat can be read-only: "suspended" (an admin suspended them), "blocked" (I blocked
  // them) or "closed" (they blocked me; the server never says so). Null when it is open.
  const closed = t?.closed ?? null;
  const canOffer = !closed && t?.kind === "dm" && (deal === "inquiry" || deal === "negotiating");
  const waiting = offers.some((m) => statusOf(m) === "open");
  const at = STEP_AT[deal];

  async function answer(offerId, action) {
    setError("");
    try {
      await chat.answer(offerId, action);
    } catch (err) {
      setError(err.message);
    }
  }
  async function block(on) {
    setError("");
    try {
      await chat.block(on);
      setBlocking(false);
      onSent(); // the list carries the chat's closed state
    } catch (err) {
      setError(err.message);
    }
  }
  async function cancelDeal() {
    setError("");
    try {
      await chat.cancel();
      setCancelling(false);
    } catch (err) {
      setError(err.message);
    }
  }
  const thumb = t ? (t.listing.photo ?? samplePhotoFor({ id: t.listing.id }).src) : null;

  // a day line goes before the first message of each day
  const newDay = chat.rows.map((m, i) => i === 0 || dayLabel(m.at) !== dayLabel(chat.rows[i - 1].at));

  return (
    <>
      <header className="mx-h">
        <a className="mx-back" href="#/messages" aria-label="Back to conversations">
          <Icon name="chevron" />
        </a>
        <Avatar name={t ? chatName(t) : ""} image={chatImage(t)} />
        <div className="mx-h-t">
          <b>{t ? chatName(t) : "Conversation"}</b>
          {isGroup ? <small>Tenants' group · {memberCount(t)}</small> : t?.other && <small>{ROLE[t.other.role]}</small>}
        </div>
        {/* reporting is also what lets an admin read this chat; nothing else does */}
        <button type="button" className="mx-report" onClick={() => setReporting(true)}>
          <Icon name="flag" />
          <span className="mx-h-lbl">Report</span>
        </button>
        {t?.kind === "dm" && (
          <button
            type="button"
            className="mx-report mx-block"
            aria-expanded={closed === "blocked" ? undefined : blocking}
            onClick={() => (closed === "blocked" ? block(false) : setBlocking((b) => !b))}
          >
            <Icon name="ban" />
            <span className="mx-h-lbl">{closed === "blocked" ? "Unblock" : "Block"}</span>
          </button>
        )}
      </header>
      {blocking && closed !== "blocked" && (
        <div className="mx-blockq" role="group" aria-labelledby="mxBlockQ">
          <p id="mxBlockQ" role="alert">
            <strong>Block {t?.other?.name ?? "this person"}?</strong> Neither of you can write in your chats, and they
            can't start a new one with you. They are not told. You can still report this conversation.
          </p>
          <div className="mx-blockq-acts">
            <button type="button" className="mx-offer-yes mx-block-yes" onClick={() => block(true)}>
              Yes, block
            </button>
            {/* the safe choice gets the keyboard first */}
            <button type="button" className="mx-offer-no" autoFocus onClick={() => setBlocking(false)}>
              Keep chatting
            </button>
          </div>
        </div>
      )}
      <Report
        key={reporting ? "open" : "shut"}
        target={reporting ? { kind: "thread", id: threadId, name: t ? chatName(t) : "" } : null}
        onClose={() => setReporting(false)}
      />

      {t && (
        <div className="mx-place">
          <a className="mx-place-b" href={roomHref({ id: t.listing.id, n: t.listing.name })}>
            <img src={thumb} alt="" />
            <span>
              <b>{t.listing.name}</b>
              <small>{t.listing.rent == null ? "Rate on request" : `${formatPeso(t.listing.rent)} a month listed`}</small>
            </span>
          </a>
          {t.kind === "dm" && (
            <ol className={deal === "declined" ? "mx-steps is-closed" : "mx-steps"} aria-label="Deal progress">
              {STEPS.map((s, i) => (
                <li key={s} className={i < at ? "is-done" : i === at ? "is-on" : ""} aria-current={i === at ? "step" : undefined}>
                  {s}
                </li>
              ))}
            </ol>
          )}
          {isGroup && (
            <p className="mx-members">
              {t.members?.map((p) => (p.role === "owner" ? `${p.name} (Landowner)` : p.name)).join(", ")}
            </p>
          )}
          {agreed && (
            <div className="mx-deal">
              <p>
                <b>
                  Agreed: {formatPeso(agreed.data.rent)} a month, moving in {moveInText(agreed.data.moveIn)}.
                </b>{" "}
                See the room in person and get a receipt before you pay anything.
              </p>
              {cancelling ? (
                <div className="mx-deal-acts" role="group" aria-label="Confirm cancelling">
                  <span>
                    Cancel this deal? {t.myRole === "student" ? "You leave the tenants' group." : "The student leaves the tenants' group."}
                  </span>
                  <button type="button" className="mx-offer-yes" onClick={cancelDeal}>
                    Yes, cancel it
                  </button>
                  <button type="button" className="mx-offer-no" onClick={() => setCancelling(false)}>
                    Keep it
                  </button>
                </div>
              ) : (
                <div className="mx-deal-acts">
                  {t.groupId && (
                    <a className="mx-offer-yes mx-deal-go" href={`#/messages/${t.groupId}`}>
                      Open the tenants' group
                    </a>
                  )}
                  <button type="button" className="mx-deal-x" onClick={() => setCancelling(true)}>
                    Cancel deal
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* aria-live: a reply that arrives while the chat is open is read out */}
      <div className="mx-log" ref={logRef} aria-live="polite">
        {!chat.ready && <Skeleton kind="chat" rows={5} label="Loading messages" />}
        {chat.rows.map((m, i) => {
          return (
            <div key={m.id}>
              {newDay[i] && (
                <p className="mx-day">
                  <span>{dayLabel(m.at)}</span>
                </p>
              )}
              {m.kind === "system" ? (
                <p className="mx-sys">{m.body}</p>
              ) : (
                <div className={m.mine ? "mx-msg is-mine" : "mx-msg"}>
                  {/* in a group, name the sender of a run of messages; a direct chat has one other person */}
                  {isGroup && !m.mine && (i === 0 || newDay[i] || chat.rows[i - 1].senderName !== m.senderName || chat.rows[i - 1].kind === "system") && (
                    <small className="mx-from">{m.senderName}</small>
                  )}
                  {m.kind === "offer" ? (
                    <OfferCard m={m} status={statusOf(m)} onAnswer={(action) => answer(m.id, action)} />
                  ) : m.kind === "interest" ? (
                    <div className="mx-card">
                      <span className="mx-card-k">
                        <Icon name="heart" />
                        Interested in this place
                      </span>
                      <b>{m.data?.name ?? t?.listing.name}</b>
                      {m.body && <p>{m.body}</p>}
                    </div>
                  ) : m.kind === "photo" ? (
                    m.data?.url ? (
                      // width and height hold its space before it loads, so the chat does not jump
                      <a className="mx-photo" href={m.data.full} target="_blank" rel="noreferrer">
                        <img
                          src={m.data.url}
                          width={m.data.width}
                          height={m.data.height}
                          alt={m.mine ? "Photo you sent" : `Photo from ${m.senderName ?? "them"}`}
                          loading="lazy"
                        />
                        <span className="visually-hidden"> (opens larger in a new tab)</span>
                      </a>
                    ) : (
                      <p className="mx-bub mx-bub-gone">{m.data?.expired ? "Photo expired" : "Photo unavailable"}</p>
                    )
                  ) : (
                    <p className="mx-bub">{m.body}</p>
                  )}
                  <small className="mx-at">{timeFmt.format(new Date(m.at))}</small>
                </div>
              )}
            </div>
          );
        })}
        {chat.ready && chat.rows.length === 0 && <p className="mx-sys">Say hello</p>}
      </div>

      {offering && canOffer && (
        <OfferForm
          listedRent={t.listing.rent}
          isCounter={waiting}
          onSend={async (fields) => {
            await chat.offer(fields);
            setOffering(false);
          }}
          onCancel={() => setOffering(false)}
        />
      )}
      {closed ? (
        <p className="mx-closed">
          {closed === "suspended"
            ? "This account has been suspended by DormNamo, so the conversation is closed."
            : closed === "blocked"
              ? "You blocked this person, so neither of you can write here. Unblock them above to talk again."
              : "This conversation is closed."}{" "}
          You can still read it{deal === "agreed" ? " and cancel the deal above." : "."}
        </p>
      ) : (
      <form className="mx-comp" onSubmit={send}>
        {/* the deal's own action, beside the box: a price and a day, never typed as plain text */}
        {canOffer && (
          <button
            type="button"
            className="mx-offer-btn"
            aria-expanded={offering}
            aria-label={waiting ? "Make a counter-offer" : "Make an offer"}
            title={waiting ? "Make a counter-offer" : "Make an offer"}
            onClick={() => setOffering((o) => !o)}
          >
            ₱
          </button>
        )}
        {/* the real file input is hidden; this button opens it, so it looks like the others */}
        <input
          ref={fileRef}
          type="file"
          accept={KINDS.join(",")}
          className="visually-hidden"
          tabIndex={-1}
          aria-hidden="true"
          onChange={sendPhoto}
        />
        <button
          type="button"
          className="mx-tool"
          aria-label={sendingPhoto ? "Sending photo" : "Send a photo"}
          title="Send a photo"
          disabled={sendingPhoto}
          aria-busy={sendingPhoto}
          onClick={() => fileRef.current?.click()}
        >
          <Icon name="image" />
        </button>
        <Emoji onPick={addEmoji} />
        <label className="visually-hidden" htmlFor="mxText">
          Message
        </label>
        <textarea
          id="mxText"
          ref={boxRef}
          rows={1}
          maxLength={2000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKey}
          placeholder={sendingPhoto ? "Sending photo…" : "Write a message"}
        />
        <button type="submit" className="mx-send" disabled={busy || !text.trim()} aria-label="Send">
          <Icon name="send" />
        </button>
      </form>
      )}
      <p className="mx-err" role="alert">
        {error}
      </p>
    </>
  );
}
