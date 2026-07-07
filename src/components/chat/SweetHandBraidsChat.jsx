import { useState, useEffect, useRef, useCallback } from "react";

/* ═══ CONFIG (reads from .env via Vite) ═══ */
const CONTACT_PHONE = import.meta.env.VITE_CONTACT_PHONE || "+1 (929) 202-9714";
const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL || "hello@sweethandbraids.com";

const STYLES = [
  { id: "knotless_box_braids", label: "Knotless Box Braids", emoji: "✨", time: "4-8 hrs", price: "$150-350" },
  { id: "goddess_locs", label: "Goddess Locs", emoji: "👑", time: "5-8 hrs", price: "$180-350" },
  { id: "passion_twists", label: "Passion Twists", emoji: "💫", time: "3-6 hrs", price: "$140-280" },
  { id: "butterfly_locs", label: "Butterfly Locs", emoji: "🦋", time: "5-8 hrs", price: "$180-320" },
  { id: "cornrows", label: "Feed-In Cornrows", emoji: "💎", time: "2-5 hrs", price: "$80-200" },
  { id: "fulani_braids", label: "Fulani Braids", emoji: "🌺", time: "3-6 hrs", price: "$120-250" },
  { id: "tribal_braids", label: "Tribal Braids", emoji: "🔥", time: "4-7 hrs", price: "$150-300" },
  { id: "crochet_braids", label: "Crochet Braids", emoji: "🌀", time: "2-4 hrs", price: "$80-180" },
];

const uid = () => Math.random().toString(36).slice(2, 10);
const fmt = (d) => new Date(d).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
const dur = (s) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;

/* ═══ LOCAL ASSISTANT HELPERS ═══ */
const getAssistantReply = (message, styleId = null) => {
  const text = message.toLowerCase();
  if (styleId) {
    const style = STYLES.find((entry) => entry.id === styleId);
    return style
      ? `That style is a beautiful choice. ${style.label} is a great option for clients who want a polished, protective look. I can help you compare it with a few alternatives or prep your appointment request.`
      : "That style sounds lovely. I can help you compare options or prepare your appointment request.";
  }
  if (text.includes("book") || text.includes("appointment") || text.includes("schedule")) {
    return "I can help you request an appointment. Tell me your preferred service, date range, and any hair goals, and I’ll help you get started.";
  }
  if (text.includes("photo") || text.includes("hair") || text.includes("recommend")) {
    return "I can help you explore braiding ideas and recommend styles that fit your hair goals. Share what you like, and I’ll guide you through the best options.";
  }
  if (text.includes("call") || text.includes("phone") || text.includes("contact")) {
    return `You can reach our salon directly at ${CONTACT_PHONE} or email ${CONTACT_EMAIL}. We’ll be happy to help you with your booking request.`;
  }
  return "Thanks for reaching out. I can help you browse protective styles, answer questions about services, and prepare an appointment request for Sweet Hand Braids.";
};

const buildBookingPrompt = () => ({
  available_slots: [
    { date: "Tue", time: "10:00 AM" },
    { date: "Wed", time: "2:00 PM" },
    { date: "Thu", time: "4:30 PM" },
  ],
});

/* ═══ DESIGN TOKENS ═══ */
const T = {
  font: "'Cormorant Garamond', Georgia, serif",
  body: "'DM Sans', system-ui, sans-serif",
  gold: "#C48B5C", goldL: "#D4A574", cream: "#FFF9F3", creamD: "#F5EDE3",
  esp: "#2A1810", gray: "#6B5E55", rose: "#C9A08F", green: "#2D8B5E", red: "#E05555",
};

/* ═══ FAB + WINDOW STYLES ═══ */
const s = {
  fab: {
    position: "fixed", bottom: 24, right: 24, width: 64, height: 64, borderRadius: "50%",
    background: `linear-gradient(135deg, ${T.gold}, ${T.goldL})`, border: "none", cursor: "pointer",
    display: "flex", alignItems: "center", justifyContent: "center",
    boxShadow: "0 8px 32px rgba(196,139,92,.4)", zIndex: 9998,
    animation: "fabP 3s ease-in-out infinite",
    transition: "transform .2s cubic-bezier(.34,1.56,.64,1)",
  },
  window: {
    position: "fixed", bottom: 100, right: 24, width: 400, maxWidth: "calc(100vw - 32px)",
    height: 620, maxHeight: "calc(100vh - 120px)", borderRadius: 24, overflow: "hidden",
    display: "flex", flexDirection: "column",
    background: T.cream, boxShadow: "0 20px 60px rgba(42,24,16,.2), 0 0 0 1px rgba(42,24,16,.05)",
    zIndex: 9999, transition: "all .35s cubic-bezier(.22,1,.36,1)",
  },
};

export default function SweetHandBraidsChat() {
  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState("welcome");
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [sid] = useState(() => `sess_${uid()}`);
  const [cust, setCust] = useState({ name: "", phone: "", email: "" });
  const [styles, setStyles] = useState(false);
  const [pulse, setPulse] = useState(true);
  const [unread, setUnread] = useState(0);
  const [imgPrev, setImgPrev] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [connError, setConnError] = useState(null);

  const endRef = useRef(null);
  const fileRef = useRef(null);
  const inputRef = useRef(null);

  const scroll = useCallback(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), []);
  useEffect(() => { scroll(); }, [msgs, typing, scroll]);
  useEffect(() => { if (isOpen) { setUnread(0); setPulse(false); } }, [isOpen]);
  useEffect(() => {
    const goOnline = () => { setOnline(true); setConnError(null); };
    const goOffline = () => { setOnline(false); setConnError("You're offline. Check your internet connection."); };
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => { window.removeEventListener("online", goOnline); window.removeEventListener("offline", goOffline); };
  }, []);
  useEffect(() => () => {}, []);

  const addMsg = (role, text, extra = {}) => {
    const m = { id: uid(), role, text, time: new Date(), ...extra };
    setMsgs(p => [...p, m]);
    if (!isOpen && role === "assistant") setUnread(p => p + 1);
  };

  const send = async (msg, type = "text", styleId = null) => {
    if (!online) {
      addMsg("assistant", "You're offline right now. Please check your connection and try again.");
      return;
    }
    setTyping(true); setConnError(null);
    try {
      await new Promise((resolve) => setTimeout(resolve, 650));
      const response = getAssistantReply(msg, styleId);
      const bookingPrompt = type === "style_selection" || /book|appointment|schedule/i.test(msg) ? buildBookingPrompt() : null;
      setTyping(false);
      addMsg("assistant", response, { bookingPrompt });
    } catch {
      setTyping(false);
      addMsg("assistant", "I hit a snag while preparing your reply. Please try again in a moment.");
    }
  };

  const doSend = () => { const t = input.trim(); if (!t) return; addMsg("user", t); setInput(""); send(t); };
  const pickStyle = (st) => { setStyles(false); addMsg("user", `I'm interested in ${st.label}`, { chip: st }); send(`I want ${st.label}`, "style_selection", st.id); };

  const handleImg = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    const url = URL.createObjectURL(f); setImgPrev(url); setUploading(true);
    addMsg("user", "📸 Uploaded a photo for style recommendations", { image: url });
    try {
      await new Promise((resolve) => setTimeout(resolve, 700));
      setUploading(false); setImgPrev(null);
      addMsg("assistant", "Thanks for sharing that photo. I can help you compare styles and prepare a booking request, even without a live AI backend.");
    } catch {
      setUploading(false); setImgPrev(null);
      addMsg("assistant", "I had trouble with that photo — could you try another? 📸");
    }
  };

  const identify = (e) => {
    e.preventDefault(); if (!cust.name.trim()) return; setView("chat");
    addMsg("assistant", `Hey ${cust.name.split(" ")[0]}! 💕 Welcome to Sweet Hand Braids! I can help you browse braiding styles, answer service questions, and prepare an appointment request.\n\nWhat would you like to explore today?`);
  };

  const openContactOptions = () => setView("callPicker");
  const backToChat = () => setView("chat");

  /* ═══ STYLES ═══ */
  const CSS = `
    @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600;700&family=DM+Sans:wght@400;500;600;700&display=swap');
    @keyframes fabP{0%,100%{transform:scale(1);box-shadow:0 8px 32px rgba(196,139,92,.4)}50%{transform:scale(1.08);box-shadow:0 12px 40px rgba(196,139,92,.55)}}
    @keyframes pulse{0%,100%{opacity:1}50%{opacity:.5}}
    @keyframes msgIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
    @keyframes tBounce{0%,60%,100%{transform:translateY(0)}30%{transform:translateY(-6px)}}
    @keyframes slideUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
    @keyframes ring{0%{box-shadow:0 0 0 0 rgba(196,139,92,.5)}70%{box-shadow:0 0 0 20px rgba(196,139,92,0)}100%{box-shadow:0 0 0 0 rgba(196,139,92,0)}}
    @keyframes flash{0%{opacity:0}20%{opacity:1}100%{opacity:0}}
    @keyframes wave{0%,100%{height:8px}50%{height:24px}}
    .shb-sb::-webkit-scrollbar{width:5px}.shb-sb::-webkit-scrollbar-thumb{background:#D4CCC4;border-radius:10px}
    .shb-i:focus{border-color:${T.gold}!important;box-shadow:0 0 0 3px ${T.gold}15!important}
    .shb-sc:hover{border-color:${T.gold}60!important;transform:translateY(-2px);box-shadow:0 6px 20px rgba(196,139,92,.15)}
    .shb-tb:hover{background:${T.gold}12!important;color:${T.gold}!important}
    .shb-cl:hover{background:rgba(255,255,255,.22)!important;color:#FFF!important}
    .shb-cb:hover{transform:scale(1.1)!important}.shb-cb:active{transform:scale(.95)!important}
  `;

  const bubble = (u) => ({
    maxWidth: "82%", padding: "12px 16px", fontSize: 14, lineHeight: 1.6, fontFamily: T.body,
    borderRadius: u ? "20px 20px 6px 20px" : "20px 20px 20px 6px",
    background: u ? `linear-gradient(135deg,${T.gold},${T.goldL})` : "#FFF",
    color: u ? "#FFF" : T.esp, wordBreak: "break-word", whiteSpace: "pre-wrap",
    boxShadow: u ? "0 4px 16px rgba(196,139,92,.3)" : "0 2px 12px rgba(42,24,16,.06)",
    border: u ? "none" : "1px solid rgba(42,24,16,.04)",
  });

  const ava = {
    width: 32, height: 32, borderRadius: "50%", marginRight: 8, flexShrink: 0,
    background: `linear-gradient(135deg,${T.goldL},${T.rose})`,
    display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16,
    boxShadow: "0 2px 8px rgba(196,139,92,.25)",
  };

  const ctrl = (bg, sz = 52) => ({
    width: sz, height: sz, borderRadius: "50%", border: "none", background: bg,
    cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
    transition: "all .2s cubic-bezier(.34,1.56,.64,1)", boxShadow: `0 4px 16px ${bg}60`,
  });

  const toolBtn = (active = false, accent = false) => ({
    background: active ? `${T.gold}15` : accent ? `${T.green}10` : "transparent",
    border: active ? `1.5px solid ${T.gold}40` : accent ? `1.5px solid ${T.green}30` : "1.5px solid transparent",
    borderRadius: 10, padding: "6px 10px", fontSize: 12, cursor: "pointer",
    color: active ? T.gold : accent ? T.green : T.gray, fontFamily: T.body,
    fontWeight: accent ? 600 : 500, transition: "all .2s", display: "flex", alignItems: "center", gap: 4,
  });

  /* ═══ SUB-RENDERS ═══ */

  const Header = () => (
    <div style={{ background: `linear-gradient(135deg,${T.esp} 0%,#3D2820 60%)`, padding: "20px 20px 16px", position: "relative", overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, opacity: .06, backgroundImage: "repeating-linear-gradient(45deg,transparent,transparent 8px,rgba(255,255,255,.5) 8px,rgba(255,255,255,.5) 9px)" }} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", position: "relative", zIndex: 1 }}>
        <div>
          <h2 style={{ fontFamily: T.font, fontSize: 22, fontWeight: 600, color: "#FFF", letterSpacing: ".02em", lineHeight: 1.2, margin: 0 }}>Sweet Hand Braids</h2>
          <p style={{ fontFamily: T.body, fontSize: 12, color: online ? T.rose : "#FF8A8A", marginTop: 4, letterSpacing: ".04em", textTransform: "uppercase", fontWeight: 500 }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: online ? "#5CD67B" : "#E05555", display: "inline-block", marginRight: 6, boxShadow: online ? "0 0 6px rgba(92,214,123,.6)" : "0 0 6px rgba(224,85,85,.6)", animation: "pulse 2s ease-in-out infinite" }} />
            {online ? "Stylist Concierge • Online Now" : "Offline • Reconnecting..."}
          </p>
        </div>
        <button className="shb-cl" style={{ background: "rgba(255,255,255,.12)", border: "none", borderRadius: 12, width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "rgba(255,255,255,.7)", fontSize: 18, backdropFilter: "blur(8px)" }} onClick={() => setIsOpen(false)}>✕</button>
      </div>
      {connError && (
        <div style={{ marginTop: 8, padding: "6px 12px", borderRadius: 8, background: "rgba(224,85,85,.15)", display: "flex", alignItems: "center", justifyContent: "space-between", position: "relative", zIndex: 1 }}>
          <span style={{ fontSize: 11, color: "#FF8A8A", fontFamily: T.body, fontWeight: 500 }}>{connError}</span>
          <button onClick={() => setConnError(null)} style={{ background: "none", border: "none", color: "#FF8A8A", cursor: "pointer", fontSize: 14, padding: 0, lineHeight: 1 }}>✕</button>
        </div>
      )}
    </div>
  );

  /* ─── CONTACT OPTIONS ─── */
  const CallPicker = () => (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 32, background: `linear-gradient(180deg,${T.cream},#FFFCF8)`, animation: "slideUp .35s cubic-bezier(.22,1,.36,1)" }}>
      <div style={{ fontSize: 48, marginBottom: 16 }}>📞</div>
      <h3 style={{ fontFamily: T.font, fontSize: 24, fontWeight: 600, color: T.esp, marginBottom: 8, textAlign: "center" }}>Contact the Salon</h3>
      <p style={{ fontSize: 14, color: T.gray, textAlign: "center", lineHeight: 1.6, marginBottom: 24, maxWidth: 280 }}>We’re keeping the chat experience simple while we rework the voice and AI integrations.</p>

      <button onClick={() => window.open(`tel:${CONTACT_PHONE.replace(/\D/g, "")}`, "_self")} style={{ width: "100%", maxWidth: 320, padding: "14px 20px", borderRadius: 16, border: `1.5px solid ${T.creamD}`, background: "#FFF", cursor: "pointer", fontSize: 13, color: T.esp, fontWeight: 600, fontFamily: T.body, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginBottom: 12 }}>
        📱 Call {CONTACT_PHONE}
      </button>
      <a href={`mailto:${CONTACT_EMAIL}`} style={{ width: "100%", maxWidth: 320, padding: "14px 20px", borderRadius: 16, border: `1.5px solid ${T.creamD}`, background: "#FFF", cursor: "pointer", fontSize: 13, color: T.esp, fontWeight: 600, fontFamily: T.body, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, textDecoration: "none", marginBottom: 12 }}>
        ✉️ Email {CONTACT_EMAIL}
      </a>
      <button onClick={() => setView("chat")} style={{ marginTop: 8, background: "none", border: "none", color: T.gold, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: T.body }}>← Back to chat</button>
    </div>
  );

  /* ─── WELCOME ─── */
  const Welcome = () => (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: "0 20px 20px", overflowY: "auto", background: `linear-gradient(180deg,transparent,${T.cream})` }} className="shb-sb">
      <div style={{ textAlign: "center", padding: "24px 0 20px" }}>
        <span style={{ fontSize: 48, display: "block", marginBottom: 12 }}>👑</span>
        <h3 style={{ fontFamily: T.font, fontSize: 26, color: T.esp, fontWeight: 600, lineHeight: 1.2, margin: "0 0 8px" }}>Your Personal<br/>Hair Stylist</h3>
        <p style={{ fontSize: 14, color: T.gray, lineHeight: 1.6, margin: "0 0 20px" }}>Chat with our styling team, explore braiding options, and request an appointment.</p>
      </div>
      <form onSubmit={identify}>
        {[{ label: "Your Name *", ph: "e.g. Tasha", key: "name", type: "text", req: true }, { label: "Phone Number", ph: "+1 (555) 000-0000", key: "phone", type: "tel" }, { label: "Email", ph: "you@email.com", key: "email", type: "email" }].map(f => (
          <div key={f.key} style={{ marginBottom: 14 }}>
            <label style={{ fontSize: 11, fontWeight: 600, color: T.gray, textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 6, display: "block" }}>{f.label}</label>
            <input className="shb-i" style={{ width: "100%", border: `1.5px solid ${T.creamD}`, borderRadius: 12, padding: "12px 14px", fontSize: 14, fontFamily: T.body, background: "#FFF", color: T.esp, outline: "none", boxSizing: "border-box" }}
              placeholder={f.ph} type={f.type} value={cust[f.key]} onChange={(e) => setCust(p => ({ ...p, [f.key]: e.target.value }))} required={f.req} />
          </div>
        ))}
        <button type="submit" style={{ width: "100%", padding: 14, border: "none", borderRadius: 14, background: `linear-gradient(135deg,${T.gold},${T.goldL})`, color: "#FFF", fontSize: 15, fontWeight: 600, fontFamily: T.body, cursor: "pointer", boxShadow: "0 6px 24px rgba(196,139,92,.35)", marginTop: 6 }}>✨ Start chatting with our team</button>
      </form>
      <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "16px 0", color: "#C5B8AD", fontSize: 12, fontWeight: 500 }}>
        <div style={{ flex: 1, height: 1, background: T.creamD }} /><span>OR</span><div style={{ flex: 1, height: 1, background: T.creamD }} />
      </div>
      <button onClick={() => setView("callPicker")}
        style={{ width: "100%", padding: 13, border: `2px solid ${T.creamD}`, borderRadius: 14, background: "transparent", color: T.esp, fontSize: 14, fontWeight: 600, fontFamily: T.body, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
        📞 Contact the salon directly
      </button>
      <div style={{ textAlign: "center", padding: "12px 0 2px", fontSize: 10, color: "#C5B8AD", letterSpacing: ".04em" }}>Sweet Hand Braids • Styling Concierge</div>
    </div>
  );

  /* ─── CHAT ─── */
  const Chat = () => (
    <>
      <div style={{ flex: 1, overflowY: "auto", padding: "16px 16px 8px", background: `linear-gradient(180deg,${T.cream},#FFFCF8)` }} className="shb-sb">
        {msgs.map(m => (
          <div key={m.id} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start", marginBottom: 12, animation: "msgIn .35s cubic-bezier(.22,1,.36,1)" }}>
            {m.role === "assistant" && <div style={ava}>👑</div>}
            <div>
              {m.image && <div style={{ borderRadius: 14, overflow: "hidden", marginBottom: 6 }}><img src={m.image} alt="" style={{ width: "100%", maxHeight: 160, objectFit: "cover", display: "block" }} /></div>}
              {m.chip && <div style={{ display: "inline-flex", alignItems: "center", gap: 6, background: `${T.gold}12`, borderRadius: 10, padding: "5px 12px", marginBottom: 6, fontSize: 12, color: T.gold, fontWeight: 600 }}>{m.chip.emoji} {m.chip.label}</div>}
              <div style={bubble(m.role === "user")}>{m.text}</div>
              {m.images?.length > 0 && <div style={{ display: "flex", gap: 8, marginTop: 10, overflowX: "auto", paddingBottom: 4 }}>{m.images.map((img, i) => <img key={i} src={img.image_urls?.[0] || img} alt="" style={{ width: 100, height: 100, borderRadius: 12, objectFit: "cover", border: `2px solid ${T.creamD}`, flexShrink: 0, cursor: "pointer" }} />)}</div>}
              {m.bookingPrompt && (
                <div style={{ background: `linear-gradient(135deg,${T.cream},#FFF)`, border: `1.5px solid ${T.gold}30`, borderRadius: 14, padding: 14, marginTop: 10 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: T.esp, marginBottom: 8 }}>📅 Available Slots</div>
                  <div style={{ display: "flex", flexWrap: "wrap" }}>
                    {(m.bookingPrompt.available_slots || []).map((sl, i) => <span key={i} style={{ display: "inline-block", padding: "6px 12px", borderRadius: 8, background: `${T.gold}12`, border: `1px solid ${T.gold}30`, fontSize: 12, fontWeight: 600, color: T.gold, cursor: "pointer", margin: "4px 4px 0 0" }} onClick={() => { addMsg("user", `Book me for ${sl.date} at ${sl.time}`); send(`Please book for ${sl.date} at ${sl.time}`); }}>{sl.date} • {sl.time}</span>)}
                  </div>
                </div>
              )}
              <div style={{ fontSize: 10, marginTop: 5, color: m.role === "user" ? "rgba(255,255,255,.7)" : "#B5A99A", textAlign: m.role === "user" ? "right" : "left" }}>{fmt(m.time)}</div>
            </div>
          </div>
        ))}
        {typing && <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 0", animation: "msgIn .3s ease" }}><div style={ava}>👑</div><div style={{ background: "#FFF", borderRadius: "20px 20px 20px 6px", padding: "14px 20px", display: "flex", gap: 5, boxShadow: "0 2px 12px rgba(42,24,16,.06)", border: "1px solid rgba(42,24,16,.04)" }}>{[0,1,2].map(i => <div key={i} style={{ width: 7, height: 7, borderRadius: "50%", background: T.rose, animation: `tBounce 1.4s ease-in-out ${i*.16}s infinite` }} />)}</div></div>}
        <div ref={endRef} />
      </div>
      {styles && (
        <div style={{ padding: "8px 16px 0", background: "#FFFDF9", borderTop: `1px solid ${T.creamD}` }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: T.esp }}>Pick a Style ✨</span>
            <button onClick={() => setStyles(false)} style={{ background: "none", border: "none", color: T.gray, cursor: "pointer", fontSize: 18 }}>×</button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, paddingBottom: 8 }}>
            {STYLES.map(st => <div key={st.id} className="shb-sc" style={{ background: "#FFF", borderRadius: 14, padding: 12, border: `1.5px solid ${T.creamD}`, cursor: "pointer", textAlign: "center", transition: "all .25s cubic-bezier(.34,1.56,.64,1)" }} onClick={() => pickStyle(st)}>
              <div style={{ fontSize: 22, marginBottom: 3 }}>{st.emoji}</div>
              <div style={{ fontSize: 12, fontWeight: 600, color: T.esp, lineHeight: 1.3 }}>{st.label}</div>
              <div style={{ fontSize: 10, color: T.gray, marginTop: 2 }}>{st.time} • {st.price}</div>
            </div>)}
          </div>
        </div>
      )}
      {imgPrev && <div style={{ padding: "0 16px" }}><div style={{ position: "relative", marginBottom: 10, borderRadius: 14, overflow: "hidden", border: `2px solid ${T.gold}40` }}><img src={imgPrev} alt="" style={{ width: "100%", height: 120, objectFit: "cover", display: "block" }} />{!uploading && <button onClick={() => setImgPrev(null)} style={{ position: "absolute", top: 6, right: 6, width: 24, height: 24, borderRadius: "50%", background: "rgba(0,0,0,.5)", border: "none", color: "#FFF", fontSize: 14, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>×</button>}{uploading && <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,.3)", display: "flex", alignItems: "center", justifyContent: "center", color: "#FFF", fontSize: 13, fontWeight: 600 }}>Analyzing... ✨</div>}</div></div>}
      <div style={{ padding: "12px 16px 16px", borderTop: `1px solid ${T.creamD}`, background: "#FFFDF9" }}>
        <div style={{ display: "flex", gap: 4, marginBottom: 10, flexWrap: "wrap" }}>
          <button className="shb-tb" style={toolBtn(styles)} onClick={() => setStyles(!styles)}>💇‍♀️ Styles</button>
          <button className="shb-tb" style={toolBtn()} onClick={() => fileRef.current?.click()}>📸 Photo</button>
          <button className="shb-tb" style={toolBtn()} onClick={() => { addMsg("user", "What appointments are available this week?"); send("What appointments are available this week?"); }}>📅 Book</button>
          <button className="shb-tb" style={toolBtn(false, true)} onClick={() => setView("callPicker")}>📞 Call</button>
        </div>
        <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleImg} />
        <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
          <textarea ref={inputRef} className="shb-i" style={{ flex: 1, border: `1.5px solid ${T.creamD}`, borderRadius: 16, padding: "12px 16px", fontSize: 14, fontFamily: T.body, background: "#FFF", color: T.esp, outline: "none", resize: "none", minHeight: 44, maxHeight: 120, lineHeight: 1.5 }}
            placeholder="Ask about a style, send a photo..." value={input}
            onChange={(e) => { setInput(e.target.value); e.target.style.height = "auto"; e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px"; }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); doSend(); } }} rows={1} />
          <button style={{ width: 44, height: 44, borderRadius: 14, border: "none", cursor: input.trim() ? "pointer" : "default", display: "flex", alignItems: "center", justifyContent: "center", background: input.trim() ? `linear-gradient(135deg,${T.gold},${T.goldL})` : T.creamD, transition: "all .3s cubic-bezier(.34,1.56,.64,1)", transform: input.trim() ? "scale(1)" : "scale(.92)", boxShadow: input.trim() ? "0 4px 16px rgba(196,139,92,.35)" : "none", flexShrink: 0 }}
            onClick={doSend} disabled={!input.trim()}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M5 12h14M13 5l7 7-7 7" stroke={input.trim() ? "#FFF" : "#B5A99A"} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </div>
        <div style={{ textAlign: "center", padding: "8px 0 2px", fontSize: 10, color: "#C5B8AD" }}>Sweet Hand Braids • Available 24/7</div>
      </div>
    </>
  );

  /* ═══ MAIN ═══ */
  return (
    <>
      <style>{CSS}</style>
      {!isOpen && (
        <button style={s.fab} onClick={() => setIsOpen(true)} aria-label="Open chat">
          <span style={{ fontSize: 28, color: "#FFF", filter: "drop-shadow(0 1px 2px rgba(0,0,0,.2))" }}>✨</span>
          {unread > 0 && <span style={{ position: "absolute", top: -4, right: -4, minWidth: 22, height: 22, borderRadius: 11, background: "#E25555", color: "#FFF", fontSize: 12, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 6px", border: "2px solid #FFF" }}>{unread}</span>}
        </button>
      )}
      {isOpen && (
        <div style={s.window}>
          {Header()}
          {view === "welcome" && Welcome()}
          {view === "chat" && Chat()}
          {view === "callPicker" && CallPicker()}
        </div>
      )}
    </>
  );
}
