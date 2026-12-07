import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api, unwrapList } from './api';
import './styles.css';

const DEMO_USERS = [
  { id: '8a2f4c10-91b2-4e8a-b12f-c91d', email: 'maya.patel@university.edu', role: 'student' },
  { id: '3f19d004-44a1-4c2b-903a-810e', email: 'liam.chen@university.edu', role: 'student' },
  { id: '7c44e912-10b8-4a1d-883c-552a', email: 'sofia.rodriguez@university.edu', role: 'organizer' },
  { id: '5b81a309-72c4-4f9e-a110-401b', email: 'marcus.vance@university.edu', role: 'organizer' },
  { id: '1d00f881-63e2-4b7c-994d-772f', email: 'dean.keller@university.edu', role: 'admin' },
];
const titleCase = (s = '') => String(s).replaceAll('_', ' ').replace(/\b\w/g, c => c.toUpperCase());
const idOf = x => x?.id ?? x?.event_id ?? x?.uuid;
const statusOf = e => e?.status || (Number(e?.registered_count || e?.registrations_count || 0) >= Number(e?.capacity || 0) ? 'closed' : 'open');
const countOf = e => Number(e?.registered_count ?? e?.registrations_count ?? e?.registration_count ?? e?.attendee_count ?? 0);
const shortId = x => x ? `${String(x).slice(0, 8)}…${String(x).slice(-4)}` : '—';

function App() {
  const [user, setUser] = useState(DEMO_USERS[0]);
  const [roleMenu, setRoleMenu] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const [view, setView] = useState('browse');
  const [events, setEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [lastEndpoint, setLastEndpoint] = useState('GET /api/events');
  const [selected, setSelected] = useState(null);
  const [roster, setRoster] = useState([]);
  const [rosterOpen, setRosterOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ title: '', capacity: 60, status: 'open' });

  const loadEvents = useCallback(async () => {
    setBusy(true); setLastEndpoint('GET /api/events');
    try { setEvents(unwrapList(await api.events(), ['events', 'data', 'results'])); setNotice(null); }
    catch (error) { setNotice({ type: 'error', text: `${error.message}. Check that the Render API is awake and allows browser requests.` }); }
    finally { setBusy(false); }
  }, []);
  const loadMyRegistrations = useCallback(async () => {
    setLastEndpoint('GET /api/me/registrations');
    try { setRegistrations(unwrapList(await api.myRegistrations(user.id), ['registrations', 'data', 'results'])); }
    catch (error) { setRegistrations([]); setNotice({ type: 'error', text: `Could not load registrations: ${error.message}` }); }
  }, [user.id]);
  useEffect(() => { loadEvents(); }, [loadEvents]);
  useEffect(() => { if (view === 'registrations') loadMyRegistrations(); }, [view, loadMyRegistrations]);
  useEffect(() => { if (notice) { const t = setTimeout(() => setNotice(null), 5500); return () => clearTimeout(t); } }, [notice]);

  const myEventIds = useMemo(() => new Set(registrations.map(r => String(r.event_id ?? r.event?.id ?? r.eventId ?? ''))), [registrations]);
  const visibleEvents = useMemo(() => events.filter(e => {
    const status = statusOf(e);
    return (filter === 'all' || status === filter) && `${e.title || ''} ${e.description || ''} ${e.location || e.venue || ''}`.toLowerCase().includes(search.toLowerCase());
  }), [events, filter, search]);
  const mine = user.role === 'organizer' ? events.filter(e => String(e.organizer_id ?? e.organizerId) === user.id) : events;
  const navTo = next => { setView(next); setSelected(null); };

  async function openEvent(event) {
    setLastEndpoint(`GET /api/events/${idOf(event)}`);
    try { setSelected(await api.event(idOf(event))); }
    catch { setSelected(event); }
  }
  async function registerFor(event) {
    setBusy(true); setLastEndpoint('POST /api/registrations');
    try {
      await api.register(user.id, idOf(event));
      setNotice({ type: 'success', text: `You're registered for ${event.title}.` });
      await Promise.all([loadEvents(), loadMyRegistrations()]);
      setSelected(null);
    } catch (error) { setNotice({ type: 'error', text: `Registration failed: ${error.message}` }); }
    finally { setBusy(false); }
  }
  async function showRoster(event) {
    setLastEndpoint(`GET /api/events/${idOf(event)}/registrations`);
    try { setRoster(unwrapList(await api.roster(idOf(event)), ['registrations', 'data', 'results'])); }
    catch (error) { setRoster([]); setNotice({ type: 'error', text: `Could not load attendee roster: ${error.message}` }); }
    setSelected(event); setRosterOpen(true);
  }
  function createEvent(e) {
    e.preventDefault();
    setNotice({ type: 'error', text: 'The available design and endpoint references do not specify an event creation endpoint, so publishing is not connected yet.' });
    setCreateOpen(false);
  }
  const openCount = events.filter(e => statusOf(e) === 'open').length;

  return <>
    <header className="topbar">
      <a className="brand" href="#" onClick={e => { e.preventDefault(); navTo('browse'); }}><span className="brand-mark">ϟ</span><span>CampusPulse</span></a>
      <div className="top-divider" />
      <div className="menu-wrap">
        <button className="select-button" onClick={() => { setRoleMenu(!roleMenu); setUserMenu(false); }}>▦ <span>Role: {titleCase(user.role)}</span><span className="chevron">⌄</span></button>
        {roleMenu && <div className="dropdown role-menu">{['student', 'organizer', 'admin'].map(role => <button key={role} onClick={() => { const candidate = DEMO_USERS.find(u => u.role === role); setUser(candidate); setRoleMenu(false); navTo(role === 'organizer' ? 'organizer' : role === 'admin' ? 'admin' : 'browse'); }}><b>{titleCase(role)}</b><small>{role === 'student' ? 'Browse and register for events' : role === 'organizer' ? 'Manage events and rosters' : 'Campus reports and analytics'}</small></button>)}</div>}
      </div>
      <div className="top-spacer" />
      <span className="db-tag"><i /> users.id</span>
      <div className="menu-wrap"><button className="select-button user-select" onClick={() => { setUserMenu(!userMenu); setRoleMenu(false); }}>◉ <span>{shortId(user.id)}</span><span className="chevron">⌄</span></button>
        {userMenu && <div className="dropdown user-menu">{DEMO_USERS.map(u => <button key={u.id} onClick={() => { setUser(u); setUserMenu(false); navTo(u.role === 'organizer' ? 'organizer' : u.role === 'admin' ? 'admin' : 'browse'); }}><b>{u.email}</b><small>{shortId(u.id)} · {u.role}</small></button>)}</div>}
      </div>
    </header>
    <div className="layout">
      <aside className="sidebar">
        <section className="identity panel"><div className="identity-head"><span>Active workspace</span><span className="role-pill">{titleCase(user.role)}</span></div><b>{user.email}</b><code>{user.id}</code><p>{user.role === 'student' ? 'Browse campus events and register for open seats.' : user.role === 'organizer' ? 'Manage your events and view attendee rosters.' : 'Review campus event capacity and registration activity.'}</p></section>
        <nav className="nav panel" aria-label="Workspace views">
          {(user.role === 'student' ? [['browse','⌕','Browse events',openCount],['registrations','▣','My registrations',registrations.length]] : user.role === 'organizer' ? [['organizer','▤','Organizer studio',mine.length],['browse','⌕','Browse events',openCount]] : [['admin','▥','Admin reports',events.length],['browse','⌕','Browse events',openCount]]).map(([id, icon, label, count]) => <button key={id} className={view === id ? 'active' : ''} onClick={() => navTo(id)}><span><i>{icon}</i>{label}</span><small>{count}</small></button>)}
        </nav>
        {(view === 'browse' || view === 'registrations') && <section className="filter-panel panel"><b>Filter by status</b><div className="chips">{['all','open','almost_full','closed'].map(f => <button className={filter === f ? 'chosen' : ''} key={f} onClick={() => setFilter(f)}>{titleCase(f)}</button>)}</div></section>}
        <section className="api-binding"><b>Active API binding</b><code>{lastEndpoint}</code><small>{busy ? 'Request in progress…' : `${events.length} events loaded · ${api.baseUrl}`}</small></section>
      </aside>
      <main className="main">
        {notice && <div className={`notice ${notice.type}`} role="status">{notice.text}<button onClick={() => setNotice(null)} aria-label="Dismiss">×</button></div>}
        {view === 'browse' && <>
          <div className="page-heading"><div><div className="eyebrow">YOUR CAMPUS, IN THE LOOP</div><h1>Find your next thing.</h1><p>Discover the talks, workshops, and moments happening around campus.</p></div><button className="button secondary" onClick={loadEvents}>↻ Refresh</button></div>
          <div className="hero"><div><span className="hero-kicker">CAMPUS LIFE, UNFILTERED</span><h2>Make room for<br/>something memorable.</h2><p>Good ideas. Great people. Your next favorite day starts here.</p><button className="button hero-button" onClick={() => document.getElementById('event-grid')?.scrollIntoView({ behavior: 'smooth' })}>Explore events <span>→</span></button></div><div className="hero-orbit"><span>✳</span><i>✦</i><b>✺</b></div><div className="hero-stamp">{openCount}<small>events<br/>to explore</small></div></div>
          <section className="section-head"><div><div className="eyebrow">ON THE CALENDAR</div><h2>Upcoming events</h2></div><div className="search"><span>⌕</span><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search events" aria-label="Search events"/></div></section>
          {busy && !events.length ? <div className="empty panel">Connecting to CampusPulse…</div> : <EventGrid events={visibleEvents} onOpen={openEvent} onRegister={registerFor} myEventIds={myEventIds} busy={busy} />}
          {!busy && !visibleEvents.length && <div className="empty panel">{events.length ? 'No events match these filters.' : 'No event data was returned. Check the API connection and refresh.'}</div>}
        </>}
        {view === 'registrations' && <><PageTitle eyebrow="YOUR CAMPUS PLANS" title="My registrations" subtitle="The events you have saved a seat for."/><div className="table-panel panel"><div className="table-title"><b>Registered events</b><code>GET /api/me/registrations</code></div><div className="table-scroll"><table><thead><tr><th>Event</th><th>Event ID</th><th>Status</th><th>Registration</th></tr></thead><tbody>{registrations.map((r,i) => { const ev = events.find(e => String(idOf(e)) === String(r.event_id ?? r.event?.id ?? r.eventId)); return <tr key={r.id || i}><td><b>{r.event?.title || ev?.title || r.title || 'Campus event'}</b></td><td><code>{shortId(r.event_id ?? idOf(r.event) ?? idOf(ev))}</code></td><td><span className={`status ${statusOf(ev || r)}`}>{titleCase(statusOf(ev || r))}</span></td><td>{r.created_at ? new Date(r.created_at).toLocaleDateString() : 'Registered'}</td></tr>; })}</tbody></table></div>{!registrations.length && <div className="empty-inline">No registrations found for {user.email}.</div>}</div></>}
        {view === 'organizer' && <><div className="page-heading"><PageTitle eyebrow="ORGANIZER WORKSPACE" title="Your events, all together." subtitle="Keep an eye on attendance and make your next event happen."/><button className="button primary" onClick={() => setCreateOpen(true)}>＋ Create event</button></div><div className="kpis"><Kpi label="Events you host" value={mine.length} icon="▤"/><Kpi label="Total registrations" value={mine.reduce((n,e) => n + countOf(e),0)} icon="▣"/><Kpi label="Open seats" value={mine.reduce((n,e) => n + Math.max(0,Number(e.capacity || 0)-countOf(e)),0)} icon="⌁"/></div><section className="section-head"><div><div className="eyebrow">YOUR PROGRAMMING</div><h2>Hosted events</h2></div></section><div className="table-panel panel"><div className="table-scroll"><table><thead><tr><th>Event</th><th>Registrations</th><th>Status</th><th>Attendees</th></tr></thead><tbody>{mine.map((e,i) => <tr key={idOf(e)||i}><td><b>{e.title || 'Untitled event'}</b><small className="table-sub">{e.location || e.venue || e.date || ''}</small></td><td>{countOf(e)} / {e.capacity ?? '—'}</td><td><span className={`status ${statusOf(e)}`}>{titleCase(statusOf(e))}</span></td><td><button className="text-button" onClick={() => showRoster(e)}>View roster →</button></td></tr>)}</tbody></table></div>{!mine.length && <div className="empty-inline">No hosted events are associated with this organizer ID.</div>}</div><section className="section-head"><div><div className="eyebrow">DISCOVER</div><h2>Campus events</h2></div></section><EventGrid events={events.slice(0,4)} onOpen={openEvent} onRegister={registerFor} myEventIds={myEventIds} busy={busy}/></>}
        {view === 'admin' && <><PageTitle eyebrow="CAMPUS OVERVIEW" title="Admin reports" subtitle="Campus-wide event capacity and registration activity."/><div className="kpis"><Kpi label="Campus events" value={events.length} icon="▤"/><Kpi label="Total registrations" value={events.reduce((n,e)=>n+countOf(e),0)} icon="▣"/><Kpi label="Average fill rate" value={`${events.length ? Math.round(events.reduce((n,e)=>n+(e.capacity ? countOf(e)/Number(e.capacity) : 0),0)/events.length*100) : 0}%`} icon="◒"/></div><section className="section-head"><div><div className="eyebrow">LIVE CAPACITY</div><h2>Capacity by event</h2></div></section><div className="capacity-list panel">{events.map((e,i)=>{const pct=e.capacity?Math.min(100,Math.round(countOf(e)/Number(e.capacity)*100)):0;return <div className="capacity-row" key={idOf(e)||i}><div><b>{e.title || 'Untitled event'}</b><span>{countOf(e)} / {e.capacity ?? '—'} · {pct}%</span></div><div className="progress"><i style={{width:`${pct}%`}}/></div></div>})}{!events.length&&<div className="empty-inline">No event data available.</div>}</div><section className="section-head"><div><div className="eyebrow">CAMPUS DIRECTORY</div><h2>Events & registrations</h2></div></section><div className="table-panel panel"><div className="table-scroll"><table><thead><tr><th>Event ID</th><th>Title</th><th>Organizer ID</th><th>Registered / cap</th><th>Status</th></tr></thead><tbody>{events.map((e,i)=><tr key={idOf(e)||i}><td><code>{shortId(idOf(e))}</code></td><td><b>{e.title||'Untitled event'}</b></td><td><code>{shortId(e.organizer_id??e.organizerId)}</code></td><td>{countOf(e)} / {e.capacity??'—'}</td><td><span className={`status ${statusOf(e)}`}>{titleCase(statusOf(e))}</span></td></tr>)}</tbody></table></div></div></>}
      </main>
    </div>
    {selected && !rosterOpen && <div className="overlay" onClick={() => setSelected(null)}><section className="modal detail-modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setSelected(null)}>×</button><EventDetail event={selected} onRegister={() => registerFor(selected)} already={myEventIds.has(String(idOf(selected)))} busy={busy}/></section></div>}
    {rosterOpen && <div className="overlay" onClick={() => setRosterOpen(false)}><section className="modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setRosterOpen(false)}>×</button><div className="eyebrow">ATTENDEE LIST</div><h2>{selected?.title || 'Event roster'}</h2><p className="modal-sub">GET /api/events/{idOf(selected)}/registrations</p><div className="table-scroll"><table><thead><tr><th>Attendee ID</th><th>Registered</th></tr></thead><tbody>{roster.map((r,i)=><tr key={r.id||i}><td><code>{r.user_id ?? r.user?.id ?? '—'}</code></td><td>{r.created_at ? new Date(r.created_at).toLocaleString() : '—'}</td></tr>)}</tbody></table></div>{!roster.length&&<div className="empty-inline">No attendee rows returned.</div>}</section></div>}
    {createOpen && <div className="overlay" onClick={() => setCreateOpen(false)}><form className="modal create-modal" onSubmit={createEvent} onClick={e=>e.stopPropagation()}><button type="button" className="modal-close" onClick={() => setCreateOpen(false)}>×</button><div className="eyebrow">NEW ON CAMPUS</div><h2>Create an event</h2><label>Event title<input required value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></label><label>Capacity<input type="number" min="1" value={form.capacity} onChange={e=>setForm({...form,capacity:e.target.value})}/></label><label>Status<select value={form.status} onChange={e=>setForm({...form,status:e.target.value})}><option value="open">Open</option><option value="closed">Closed</option></select></label><div className="modal-actions"><button type="button" className="button secondary" onClick={() => setCreateOpen(false)}>Cancel</button><button className="button primary">Publish event</button></div><small>Event creation will connect when its API endpoint is available.</small></form></div>}
    <footer>CampusPulse <span>Made for the moments between classes.</span></footer>
  </>;
}

function PageTitle({eyebrow,title,subtitle}) { return <div className="page-title"><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{subtitle}</p></div>; }
function Kpi({label,value,icon}) { return <article className="kpi panel"><span className="kpi-icon">{icon}</span><div><small>{label}</small><b>{value}</b></div></article>; }
function EventGrid({events,onOpen,onRegister,myEventIds,busy}) { return <div className="event-grid" id="event-grid">{events.map((e,i)=>{const id=idOf(e);const pct=e.capacity?Math.min(100,Math.round(countOf(e)/Number(e.capacity)*100)):0;return <article className="event-card panel" key={id||i}><div className={`event-art art-${i%4}`}><span>{['✳','✹','✦','❋'][i%4]}</span><small>{titleCase(e.category||e.type||'CAMPUS EVENT')}</small></div><div className="event-content"><div className="event-meta"><span>{e.date ? String(e.date) : e.start_time ? new Date(e.start_time).toLocaleString() : 'Date to be announced'}</span><span className={`status ${statusOf(e)}`}>{titleCase(statusOf(e))}</span></div><h3>{e.title||'Campus event'}</h3><p>{e.description||'A chance to meet people, try something new, and get more out of campus life.'}</p><div className="event-bottom"><span>⌖ {e.location||e.venue||'Campus'}</span><span>{countOf(e)} / {e.capacity??'—'} seats</span></div><div className="progress"><i style={{width:`${pct}%`}}/></div><div className="card-actions"><button className="text-button" onClick={()=>onOpen(e)}>View details →</button><button disabled={busy||statusOf(e)==='closed'||myEventIds.has(String(id))} className="button primary compact" onClick={()=>onRegister(e)}>{myEventIds.has(String(id))?'Registered':statusOf(e)==='closed'?'Full':'Register'}</button></div></div></article>})}</div>; }
function EventDetail({event,onRegister,already,busy}) { const [detail,setDetail]=useState(event); useEffect(()=>{let active=true;api.event(idOf(event)).then(x=>{if(active)setDetail(x)}).catch(()=>{});return()=>{active=false}},[event]); return <><div className="eyebrow">EVENT DETAILS</div><h2>{detail.title||'Campus event'}</h2><p className="modal-sub">GET /api/events/{idOf(event)}</p><p>{detail.description||'Join your campus community for this upcoming event.'}</p><div className="detail-facts"><span>◷ {detail.date||detail.start_time||'Date to be announced'}</span><span>⌖ {detail.location||detail.venue||'Campus'}</span><span>▣ {countOf(detail)} / {detail.capacity??'—'} seats</span><span className={`status ${statusOf(detail)}`}>{titleCase(statusOf(detail))}</span></div><button className="button primary" disabled={already||busy||statusOf(detail)==='closed'} onClick={onRegister}>{already?'Already registered':statusOf(detail)==='closed'?'Registration closed':'Register for event'}</button></>; }

createRoot(document.getElementById('root')).render(<App/>);
