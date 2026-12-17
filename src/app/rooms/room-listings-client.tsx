"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { closeRoomListing, createRoomListing, loadRoomListings, reportRoomListing, type RoomFilters, type RoomListing } from "./actions";

type CollegeOption = { id: string; name: string };
const TYPE_LABEL: Record<string, string> = {
  roommate: "Looking for a roommate",
  available_room: "Room available",
  looking_for_room: "Looking for a room",
};

function formatBudget(min: number | null, max: number | null) {
  if (min === null && max === null) return "Budget flexible";
  const amount = (value: number) => new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(value);
  if (min !== null && max !== null) return `${amount(min)}–${amount(max)} / month · local currency`;
  if (min !== null) return `From ${amount(min)} / month · local currency`;
  return `Up to ${amount(max!)} / month · local currency`;
}

function RoomCreateForm({ colleges, onClose }: { colleges: CollegeOption[]; onClose: () => void }) {
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const budget = (name: string) => {
      const raw = String(form.get(name) ?? "").trim();
      return raw === "" ? null : Number(raw);
    };
    startTransition(async () => {
      const result = await createRoomListing({
        title: String(form.get("title") ?? ""),
        description: String(form.get("description") ?? ""),
        location: String(form.get("location") ?? ""),
        collegeId: String(form.get("collegeId") ?? "") || null,
        budgetMin: budget("budgetMin"),
        budgetMax: budget("budgetMax"),
        roomType: String(form.get("roomType") ?? ""),
        contactPreference: String(form.get("contactPreference") ?? ""),
      });
      setNotice(result.message);
      if (result.ok) window.location.reload();
    });
  }

  return (
    <form className="room-form" onSubmit={submit}>
      <div className="room-form-heading"><div><span className="live-feed-eyebrow">Room board</span><h2>Post a listing</h2></div><button type="button" onClick={onClose} aria-label="Close listing form">Close</button></div>
      <label>Listing type<select name="roomType" required defaultValue="roommate"><option value="roommate">Looking for a roommate</option><option value="available_room">Room available</option><option value="looking_for_room">Looking for a room</option></select></label>
      <label>Title<input name="title" minLength={5} maxLength={120} required placeholder="Quiet room near campus" /></label>
      <label>Location<input name="location" minLength={2} maxLength={180} required placeholder="Neighborhood or campus area" /></label>
      <label>College<select name="collegeId" defaultValue=""><option value="">Not listed</option>{colleges.map((college) => <option value={college.id} key={college.id}>{college.name}</option>)}</select></label>
      <div className="room-budget-fields">
        <label>Minimum monthly budget<input name="budgetMin" type="number" min="0" max="2147483647" step="1" inputMode="numeric" /></label>
        <label>Maximum monthly budget<input name="budgetMax" type="number" min="0" max="2147483647" step="1" inputMode="numeric" /></label>
      </div>
      <p className="room-form-help">Enter amounts in the local currency for the location. Don’t include email addresses, phone numbers, or other private details in the description.</p>
      <label>Description<textarea name="description" maxLength={3000} rows={4} placeholder="Share the essentials, timing, and what kind of roommate would fit." /></label>
      <label>Preferred contact option<select name="contactPreference" defaultValue="platform"><option value="platform">Hush (when messaging is available)</option><option value="email">Email</option><option value="phone">Phone</option></select></label>
      <p className="room-form-help">This records a preference only. The listing does not publish an email address or phone number.</p>
      <button className="live-feed-more" type="submit" disabled={pending}>{pending ? "Publishing…" : "Publish listing"}</button>
      {notice && <p role="status">{notice}</p>}
    </form>
  );
}

function RoomReport({ roomId }: { roomId: string }) {
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await reportRoomListing({ roomId, reason: String(form.get("reason") ?? ""), details: String(form.get("details") ?? "") });
      setNotice(result.message);
      if (result.ok) setOpen(false);
    });
  }
  return (
    <div className="room-report">
      <button type="button" className="room-text-button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>Report listing</button>
      {open && <form onSubmit={submit}>
        <label>Reason<select name="reason" defaultValue="spam"><option value="spam">Spam or scam</option><option value="harassment">Harassment</option><option value="threats">Threats</option><option value="personal_information">Personal information</option><option value="sexual_content">Sexual content</option><option value="hate">Hate</option><option value="misinformation">Misleading information</option><option value="other">Other</option></select></label>
        <label>Details<textarea name="details" maxLength={2000} rows={2} /></label>
        <button type="submit" disabled={pending}>{pending ? "Sending…" : "Send report"}</button>
      </form>}
      {notice && <p role="status">{notice}</p>}
    </div>
  );
}

function RoomCard({ listing }: { listing: RoomListing }) {
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState("");
  function close() {
    startTransition(async () => {
      const result = await closeRoomListing(listing.id);
      if (!result.ok) setNotice(result.message ?? "We couldn't close this listing.");
      else window.location.reload();
    });
  }
  return (
    <article className="room-card">
      <div className="room-card-top"><span className="community-category">{TYPE_LABEL[listing.room_type] ?? "Room listing"}</span><time dateTime={listing.created_at}>{new Date(listing.created_at).toLocaleDateString()}</time></div>
      <h2>{listing.title}</h2>
      <p className="room-card-location">{listing.location}{listing.college_name ? ` · ${listing.college_name}` : ""}</p>
      <p className="room-card-budget">{formatBudget(listing.budget_min, listing.budget_max)}</p>
      {listing.description && <p className="room-card-description">{listing.description}</p>}
      <div className="room-card-bottom"><span>Posted by {listing.author_label}</span><span>Preferred contact: {listing.contact_preference}</span></div>
      <div className="room-card-actions">{listing.is_mine ? <button type="button" className="room-text-button" disabled={pending} onClick={close}>{pending ? "Closing…" : "Close listing"}</button> : <RoomReport roomId={listing.id} />}</div>
      {notice && <p className="community-notice" role="status">{notice}</p>}
    </article>
  );
}

export function RoomListingsClient({ initialListings, initialHasMore, initialError, filters, colleges, signedIn }: {
  initialListings: RoomListing[];
  initialHasMore: boolean;
  initialError?: string;
  filters: RoomFilters;
  colleges: CollegeOption[];
  signedIn: boolean;
}) {
  const [listings, setListings] = useState(initialListings);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [error, setError] = useState(initialError);
  const [createOpen, setCreateOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  function loadMore() {
    const last = listings[listings.length - 1];
    if (!last) return;
    startTransition(async () => {
      const result = await loadRoomListings(filters, { createdAt: last.created_at, id: last.id });
      if (result.error) setError(result.error);
      else {
        setListings((current) => [...current, ...result.listings]);
        setHasMore(result.listings.length === 20);
      }
    });
  }

  return (
    <main className="rooms-page">
      <header className="live-feed-header"><Link href="/" aria-label="Hush home">hush</Link><nav><Link href="/feed">Feed</Link><Link href="/communities">Communities</Link></nav></header>
      <section className="rooms-main">
        <span className="live-feed-eyebrow">Room board</span><h1>Find a room or roommate</h1>
        <p className="live-feed-intro">Explore student room listings by area, college, and budget. Keep personal contact details private.</p>
        {!signedIn ? <p className="live-feed-notice"><Link href="/auth?mode=login&returnTo=%2Frooms">Sign in</Link> to browse and post room listings.</p> : (
          <>
            <button className="room-create-toggle" type="button" aria-expanded={createOpen} onClick={() => setCreateOpen((value) => !value)}>{createOpen ? "Close form" : "Post a room listing"}</button>
            {createOpen && <RoomCreateForm colleges={colleges} onClose={() => setCreateOpen(false)} />}
            <form className="room-filters" method="get" action="/rooms">
              <label>Type<select name="roomType" defaultValue={filters.roomType ?? ""}><option value="">All listing types</option><option value="roommate">Looking for roommate</option><option value="available_room">Room available</option><option value="looking_for_room">Looking for a room</option></select></label>
              <label>Area or keyword<input name="search" maxLength={80} defaultValue={filters.search} placeholder="City, area, or keyword" /></label>
              <label>Budget up to<input name="budgetMax" type="number" min="0" max="2147483647" step="1" defaultValue={filters.budgetMax ?? ""} /></label>
              <button type="submit">Search rooms</button>
              <Link href="/rooms">Clear</Link>
            </form>
            {error && <p className="live-feed-notice" role="status">{error}</p>}
            {!error && listings.length === 0 && <div className="live-feed-empty"><h2>No open listings match</h2><p>Try another area or search, or post a listing of your own.</p></div>}
            <section className="room-list" aria-label="Room listings">{listings.map((listing) => <RoomCard key={listing.id} listing={listing} />)}</section>
            {hasMore && !error && <button className="live-feed-more" type="button" disabled={pending} onClick={loadMore}>{pending ? "Loading…" : "Load more listings"}</button>}
          </>
        )}
      </section>
    </main>
  );
}
