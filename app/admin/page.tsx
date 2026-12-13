"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { ArrowDownToLine, CalendarDays, CheckCircle2, ChevronDown, ClipboardList, Download, LogOut, Mail, Plus, Search, ShieldCheck, Users, XCircle } from "lucide-react";

type EventRow = { id: string; slug: string; groom_name: string; bride_name: string; event_date: string | null };
type RsvpRow = { id: string; guest_name: string; attendance: "Hadir" | "Tidak Hadir"; pax_count: number | null; meal_preferences: string[] | null; wish_message: string | null; created_at: string };
type GuestRow = { id: string; name: string; slug: string; phone: string | null; max_pax: number | null; created_at: string };

const supabase = getSupabase();
const panel = "rounded-2xl border border-[#e8dfd2] bg-white shadow-[0_8px_28px_rgba(49,25,18,.05)]";
const field = "w-full rounded-xl border border-[#ded5c8] bg-white px-4 py-3 text-sm text-[#34231f] outline-none transition focus:border-[#a77b3a] focus:ring-2 focus:ring-[#c59f4e]/15";
const button = "inline-flex items-center justify-center gap-2 rounded-xl bg-[#3b0712] px-4 py-3 text-sm font-semibold text-[#fff8ed] transition hover:bg-[#55101e] disabled:cursor-not-allowed disabled:opacity-50";

function csvCell(value: unknown) {
  const text = value == null ? "" : String(value);
  return '"' + text.replace(/"/g, '""') + '"';
}
function downloadCsv(filename: string, rows: unknown[][]) {
  const content = "\uFEFF" + rows.map(row => row.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = filename; link.click();
  URL.revokeObjectURL(url);
}
function messageOf(error: unknown) {
  return error instanceof Error ? error.message : "Terjadi kesalahan. Silakan coba lagi.";
}

export default function AdminPage() {
  const [sessionReady, setSessionReady] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [events, setEvents] = useState<EventRow[]>([]);
  const [eventId, setEventId] = useState("");
  const [rsvps, setRsvps] = useState<RsvpRow[]>([]);
  const [guests, setGuests] = useState<GuestRow[]>([]);
  const [tab, setTab] = useState<"overview" | "rsvps" | "guests">("overview");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("Semua");
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestPax, setGuestPax] = useState("2");
  const [notice, setNotice] = useState("");

  const loadDashboard = useCallback(async (selectedEventId?: string) => {
    if (!supabase) return;
    setBusy(true); setError("");
    try {
      const { data: assignments, error: assignmentError } = await supabase
        .from("event_admins").select("event_id");
      if (assignmentError) throw assignmentError;
      const ids = [...new Set((assignments || []).map((row: {event_id:string}) => row.event_id))];
      if (!ids.length) { setEvents([]); setRsvps([]); setGuests([]); return; }
      const { data: eventData, error: eventError } = await supabase
        .from("wedding_events").select("id,slug,groom_name,bride_name,event_date").in("id", ids).order("created_at", { ascending: false });
      if (eventError) throw eventError;
      const nextEvents = (eventData || []) as EventRow[];
      setEvents(nextEvents);
      const activeId = selectedEventId && ids.includes(selectedEventId) ? selectedEventId : (eventId && ids.includes(eventId) ? eventId : nextEvents[0]?.id || "");
      setEventId(activeId);
      if (!activeId) { setRsvps([]); setGuests([]); return; }
      const [rsvpResult, guestResult] = await Promise.all([
        supabase.from("rsvps").select("id,guest_name,attendance,pax_count,meal_preferences,wish_message,created_at").eq("event_id", activeId).order("created_at", { ascending: false }).range(0, 4999),
        supabase.from("guests").select("id,name,slug,phone,max_pax,created_at").eq("event_id", activeId).order("created_at", { ascending: false }).range(0, 4999)
      ]);
      if (rsvpResult.error) throw rsvpResult.error;
      if (guestResult.error) throw guestResult.error;
      setRsvps((rsvpResult.data || []) as RsvpRow[]);
      setGuests((guestResult.data || []) as GuestRow[]);
    } catch (err) { setError(messageOf(err)); }
    finally { setBusy(false); }
  }, [eventId]);

  useEffect(() => {
    if (!supabase) { setError("Konfigurasi Supabase belum tersedia."); setSessionReady(true); return; }
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setUserEmail(data.session?.user.email || "");
      if (data.session) void loadDashboard();
      setSessionReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user.email || "");
      if (session) void loadDashboard();
      else { setEvents([]); setRsvps([]); setGuests([]); }
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, [loadDashboard]);

  useEffect(() => {
    if (!supabase || !userEmail || !eventId) return;
    const channel = supabase.channel("admin-rsvps-" + eventId)
      .on("postgres_changes", { event: "*", schema: "public", table: "rsvps", filter: "event_id=eq." + eventId }, () => { void loadDashboard(eventId); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [eventId, userEmail, loadDashboard]);

  const activeEvent = events.find(event => event.id === eventId);
  const present = rsvps.filter(row => row.attendance === "Hadir").length;
  const absent = rsvps.filter(row => row.attendance === "Tidak Hadir").length;
  const totalPax = rsvps.filter(row => row.attendance === "Hadir").reduce((sum, row) => sum + (row.pax_count || 1), 0);
  const wishes = rsvps.filter(row => row.wish_message?.trim()).length;
  const filteredRsvps = useMemo(() => rsvps.filter(row => {
    const matchesQuery = row.guest_name.toLowerCase().includes(query.toLowerCase()) || (row.wish_message || "").toLowerCase().includes(query.toLowerCase());
    return matchesQuery && (statusFilter === "Semua" || row.attendance === statusFilter);
  }), [rsvps, query, statusFilter]);
  const filteredGuests = useMemo(() => guests.filter(row => row.name.toLowerCase().includes(query.toLowerCase()) || (row.phone || "").includes(query)), [guests, query]);

  async function signIn(e: FormEvent) {
    e.preventDefault(); if (!supabase) return;
    setBusy(true); setError("");
    const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (authError) setError("Login gagal. Periksa email dan password admin.");
    else { setPassword(""); setNotice("Berhasil masuk."); }
  }
  async function signOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUserEmail(""); setEvents([]); setRsvps([]); setGuests([]);
  }
  async function addGuest(e: FormEvent) {
    e.preventDefault(); if (!supabase || !eventId || !guestName.trim()) return;
    setBusy(true); setError(""); setNotice("");
    const slugBase = guestName.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "tamu";
    const slug = slugBase + "-" + crypto.randomUUID().slice(0, 8);
    const { error: insertError } = await supabase.from("guests").insert({ event_id: eventId, name: guestName.trim(), slug, phone: guestPhone.trim() || null, max_pax: Number(guestPax) || 1 });
    setBusy(false);
    if (insertError) setError(insertError.message);
    else { setGuestName(""); setGuestPhone(""); setGuestPax("2"); setNotice("Tamu berhasil ditambahkan."); await loadDashboard(eventId); }
  }
  async function deleteGuest(id: string) {
    if (!supabase || !confirm("Hapus data tamu ini?")) return;
    const { error: deleteError } = await supabase.from("guests").delete().eq("id", id);
    if (deleteError) setError(deleteError.message);
    else { setNotice("Data tamu dihapus."); await loadDashboard(eventId); }
  }
  function exportRsvps() {
    const rows = [["Nama tamu","Kehadiran","Jumlah orang","Preferensi makanan","Ucapan","Waktu konfirmasi"], ...filteredRsvps.map(row => [row.guest_name,row.attendance,row.pax_count ?? 1,(row.meal_preferences || []).join("; "),row.wish_message || "",new Date(row.created_at).toLocaleString("id-ID")])];
    downloadCsv("rsvp-" + (activeEvent?.slug || "acara") + ".csv", rows);
  }
  function exportGuests() {
    const rows = [["Nama tamu","Nomor telepon","Maksimal orang","Link undangan"], ...filteredGuests.map(row => [row.name,row.phone || "",row.max_pax ?? 1,typeof window !== "undefined" ? window.location.origin + "/undangan-" + (activeEvent?.slug || "") + ".html?to=" + encodeURIComponent(row.name) : ""])];
    downloadCsv("daftar-tamu-" + (activeEvent?.slug || "acara") + ".csv", rows);
  }

  if (!sessionReady) return <main className="min-h-screen grid place-items-center bg-[#f7f4ef] text-[#3b0712]">Memeriksa sesi admin...</main>;

  if (!userEmail) return (
    <main className="min-h-screen bg-[#f7f4ef] px-4 py-10 text-[#34231f]">
      <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center">
        <div className={panel + " p-7 sm:p-9"}>
          <div className="mb-7 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#3b0712] text-[#e3c785]"><ShieldCheck size={24}/></div>
          <p className="text-xs font-bold uppercase tracking-[.22em] text-[#9a7544]">Wedding Invitation</p>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-[#3b0712]">Admin Dashboard</h1>
          <p className="mt-2 text-sm leading-6 text-[#76665e]">Masuk untuk mengelola RSVP dan daftar tamu undangan.</p>
          <form onSubmit={signIn} className="mt-7 space-y-4">
            <label className="block text-sm font-medium">Email admin<input className={field+" mt-2"} type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="admin@email.com"/></label>
            <label className="block text-sm font-medium">Password<input className={field+" mt-2"} type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Masukkan password"/></label>
            {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <button className={button+" w-full"} disabled={busy}>{busy ? "Memproses..." : "Masuk ke Dashboard"}</button>
          </form>
          <p className="mt-6 text-center text-xs leading-5 text-[#8a7c72]">Akses hanya untuk akun yang sudah diberi izin pada acara terkait.</p>
        </div>
        <a href="/" className="mt-5 text-center text-sm text-[#80684e] hover:underline">Kembali ke website undangan</a>
      </div>
    </main>
  );

  return (
    <main className="min-h-screen bg-[#f7f4ef] text-[#34231f]">
      <header className="sticky top-0 z-20 border-b border-[#e7ded1] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#a27a43]">Wedding Invitation</p><h1 className="font-serif text-xl font-semibold text-[#3b0712]">Panel Admin</h1></div>
          <div className="flex items-center gap-3"><span className="hidden max-w-[190px] truncate text-xs text-[#76665e] sm:block">{userEmail}</span><button onClick={signOut} className="inline-flex items-center gap-2 rounded-xl border border-[#e6ddd1] px-3 py-2 text-xs font-semibold text-[#6a5148] hover:bg-[#faf7f2]"><LogOut size={15}/>Keluar</button></div>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        {events.length > 0 && <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end"><div><p className="text-xs font-semibold uppercase tracking-[.16em] text-[#9a7544]">Acara aktif</p><h2 className="mt-1 font-serif text-2xl font-semibold text-[#3b0712]">{activeEvent?.groom_name} & {activeEvent?.bride_name}</h2><p className="mt-1 text-xs text-[#89796e]">/{activeEvent?.slug}</p></div><label className="flex items-center gap-2 text-xs font-semibold text-[#76665e]">Pilih acara <span className="relative"><select className={field+" min-w-[190px] appearance-none pr-9"} value={eventId} onChange={e=>{setEventId(e.target.value);void loadDashboard(e.target.value);}}>{events.map(event=><option key={event.id} value={event.id}>{event.groom_name} & {event.bride_name}</option>)}</select><ChevronDown size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"/></span></label></div>}
        {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
        {notice && <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}
        {!events.length ? <section className={panel+" mx-auto max-w-xl p-8 text-center"}><ShieldCheck className="mx-auto text-[#a77b3a]" size={34}/><h2 className="mt-4 font-serif text-2xl font-semibold text-[#3b0712]">Akun belum terhubung ke acara</h2><p className="mt-2 text-sm leading-6 text-[#76665e]">Login berhasil, tetapi akun ini belum diberi akses ke acara mana pun. Hubungi administrator untuk menghubungkan akun ke acara.</p><button className={button+" mt-5"} onClick={signOut}>Keluar</button></section> : <>
          <nav className="mb-6 flex gap-2 overflow-x-auto pb-1">{([{id:"overview",label:"Ringkasan",icon:ClipboardList},{id:"rsvps",label:"Data RSVP",icon:CalendarDays},{id:"guests",label:"Daftar Tamu",icon:Users}] as const).map(item=><button key={item.id} onClick={()=>{setTab(item.id);setQuery("");}} className={"inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold "+(tab===item.id?"bg-[#3b0712] text-white":"border border-[#e7ded1] bg-white text-[#705c50] hover:bg-[#faf7f2]")}><item.icon size={16}/>{item.label}</button>)}</nav>
          {tab==="overview" && <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[{label:"Total konfirmasi",value:rsvps.length,icon:ClipboardList},{label:"Hadir",value:present,icon:CheckCircle2},{label:"Tidak hadir",value:absent,icon:XCircle},{label:"Total tamu hadir",value:totalPax,icon:Users}].map(card=><section key={card.label} className={panel+" p-5"}><div className="flex items-center justify-between"><p className="text-sm text-[#806f64]">{card.label}</p><span className="rounded-xl bg-[#f6f0e6] p-2 text-[#9b743e]"><card.icon size={18}/></span></div><p className="mt-4 font-serif text-4xl font-semibold text-[#3b0712]">{card.value}</p></section>)}
            </div>
            <div className="mt-5 grid gap-5 lg:grid-cols-[1.2fr_.8fr]">
              <section className={panel+" p-5"}><div className="flex items-center justify-between"><h3 className="font-serif text-xl font-semibold text-[#3b0712]">RSVP terbaru</h3><button onClick={()=>setTab("rsvps")} className="text-xs font-semibold text-[#9a7544]">Lihat semua</button></div><div className="mt-4 divide-y divide-[#f0e9df]">{rsvps.slice(0,6).map(row=><div key={row.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{row.guest_name}</p><p className="mt-1 text-xs text-[#8a7c72]">{new Date(row.created_at).toLocaleString("id-ID")}</p></div><span className={"shrink-0 rounded-full px-3 py-1 text-xs font-semibold "+(row.attendance==="Hadir"?"bg-emerald-50 text-emerald-700":"bg-stone-100 text-stone-600")}>{row.attendance}</span></div>)}{!rsvps.length&&<p className="py-8 text-center text-sm text-[#8a7c72]">Belum ada RSVP masuk.</p>}</div></section>
              <section className={panel+" p-5"}><h3 className="font-serif text-xl font-semibold text-[#3b0712]">Aktivitas acara</h3><div className="mt-5 space-y-4"><div className="flex items-center justify-between text-sm"><span className="text-[#806f64]">Ucapan terkirim</span><strong>{wishes}</strong></div><div className="h-2 overflow-hidden rounded-full bg-[#f0e9df]"><div className="h-full rounded-full bg-[#a77b3a]" style={{width:(rsvps.length?Math.min(100,wishes/rsvps.length*100):0)+"%"}}/></div><div className="flex items-center justify-between text-sm"><span className="text-[#806f64]">Tamu terdaftar</span><strong>{guests.length}</strong></div><div className="gold-line"/><p className="text-xs leading-5 text-[#8a7c72]">Data diperbarui otomatis saat ada RSVP baru melalui Supabase Realtime.</p><button className={button+" w-full"} onClick={exportRsvps}><Download size={16}/>Ekspor RSVP CSV</button></div></section>
            </div>
          </>}
          {tab==="rsvps" && <section className={panel+" overflow-hidden"}><div className="flex flex-col gap-3 border-b border-[#eee7de] p-5 sm:flex-row sm:items-center sm:justify-between"><div><h3 className="font-serif text-xl font-semibold text-[#3b0712]">Data RSVP</h3><p className="mt-1 text-xs text-[#8a7c72]">{filteredRsvps.length} data ditampilkan</p></div><div className="flex flex-col gap-2 sm:flex-row"><div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9a8b7d]"/><input className={field+" pl-9"} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Cari nama atau ucapan"/></div><select className={field+" sm:w-40"} value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option>Semua</option><option>Hadir</option><option>Tidak Hadir</option></select><button className={button} onClick={exportRsvps}><Download size={16}/>CSV</button></div></div><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-[#faf7f2] text-xs uppercase tracking-wide text-[#8a7c72]"><tr><th className="px-5 py-4">Nama</th><th className="px-5 py-4">Status</th><th className="px-5 py-4">Jumlah</th><th className="px-5 py-4">Preferensi</th><th className="px-5 py-4">Ucapan</th><th className="px-5 py-4">Waktu</th></tr></thead><tbody className="divide-y divide-[#f0e9df]">{filteredRsvps.map(row=><tr key={row.id}><td className="px-5 py-4 font-semibold">{row.guest_name}</td><td className="px-5 py-4"><span className={"rounded-full px-3 py-1 text-xs font-semibold "+(row.attendance==="Hadir"?"bg-emerald-50 text-emerald-700":"bg-stone-100 text-stone-600")}>{row.attendance}</span></td><td className="px-5 py-4">{row.pax_count??1}</td><td className="px-5 py-4 text-xs">{(row.meal_preferences||[]).join(", ")||"—"}</td><td className="max-w-[220px] px-5 py-4 text-xs text-[#76665e]">{row.wish_message||"—"}</td><td className="px-5 py-4 text-xs text-[#8a7c72]">{new Date(row.created_at).toLocaleString("id-ID")}</td></tr>)}{!filteredRsvps.length&&<tr><td colSpan={6} className="px-5 py-12 text-center text-[#8a7c72]">Data RSVP tidak ditemukan.</td></tr>}</tbody></table></div></section>}
          {tab==="guests" && <div className="grid items-start gap-5 lg:grid-cols-[.75fr_1.25fr]"><section className={panel+" p-5"}><h3 className="font-serif text-xl font-semibold text-[#3b0712]">Tambah tamu</h3><form onSubmit={addGuest} className="mt-4 space-y-3"><label className="block text-xs font-semibold text-[#76665e]">Nama lengkap<input className={field+" mt-2"} required value={guestName} onChange={e=>setGuestName(e.target.value)} placeholder="Nama tamu"/></label><label className="block text-xs font-semibold text-[#76665e]">Nomor telepon (opsional)<input className={field+" mt-2"} value={guestPhone} onChange={e=>setGuestPhone(e.target.value)} placeholder="08xxxxxxxxxx"/></label><label className="block text-xs font-semibold text-[#76665e]">Maksimal jumlah orang<input className={field+" mt-2"} type="number" min="1" max="10" value={guestPax} onChange={e=>setGuestPax(e.target.value)}/></label><button className={button+" w-full"} disabled={busy}><Plus size={16}/>Simpan tamu</button></form></section><section className={panel+" overflow-hidden"}><div className="flex flex-col gap-3 border-b border-[#eee7de] p-5 sm:flex-row sm:items-center sm:justify-between"><div><h3 className="font-serif text-xl font-semibold text-[#3b0712]">Daftar tamu</h3><p className="mt-1 text-xs text-[#8a7c72]">{filteredGuests.length} tamu terdaftar</p></div><div className="flex gap-2"><input className={field} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Cari nama / telepon"/><button className={button} onClick={exportGuests}><ArrowDownToLine size={16}/>CSV</button></div></div><div className="divide-y divide-[#f0e9df]">{filteredGuests.map(row=><div key={row.id} className="flex items-center justify-between gap-3 px-5 py-4"><div className="min-w-0"><p className="truncate text-sm font-semibold">{row.name}</p><p className="mt-1 text-xs text-[#8a7c72]">{row.phone||"Tanpa nomor telepon"} · Maks. {row.max_pax??1} orang</p></div><button onClick={()=>void deleteGuest(row.id)} className="rounded-lg border border-red-100 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50">Hapus</button></div>)}{!filteredGuests.length&&<p className="px-5 py-10 text-center text-sm text-[#8a7c72]">Belum ada data tamu.</p>}</div></section></div>}
        </>}
        <footer className="py-8 text-center text-[11px] text-[#9b8b7f]">Admin Panel · Wedding Invitation · Data acara dilindungi oleh Row Level Security</footer>
      </div>
    </main>
  );
}
