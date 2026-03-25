import { useState, useMemo, useEffect } from "react";
import { 
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, 
  ResponsiveContainer, AreaChart, Area, CartesianGrid 
} from "recharts";
import { 
  LayoutDashboard, CheckSquare, LayoutList, Calendar, Users, 
  Settings, Folder, Search, Plus, X, LogOut, Check, AlertTriangle, Menu, 
  MoreVertical, Edit2
} from "lucide-react";

// ── palette & constants ────────────────────────────────────────────────
const PRIORITIES = ["Critical", "High", "Medium", "Low"];
const P_COLOR = { Critical:"#ef4444", High:"#f97316", Medium:"#eab308", Low:"#10b981" };
const P_BG    = { Critical:"#fef2f2", High:"#fff7ed", Medium:"#fefce8", Low:"#ecfdf5" };
const PROJ_COLORS = ["#4f46e5", "#10b981", "#f59e0b", "#ec4899", "#3b82f6", "#8b5cf6", "#ef4444", "#14b8a6"];
const STATUSES = ["To Do", "In Progress", "In Review", "Done"];
const STATUS_COLOR = { "To Do":"#64748b", "In Progress":"#3b82f6", "In Review":"#f59e0b", "Done":"#10b981" };
const STATUS_BG    = { "To Do":"#f1f5f9", "In Progress":"#eff6ff", "In Review":"#fffbeb", "Done":"#ecfdf5" };
const VIEWS = ["dashboard", "tasks", "board", "timeline", "team", "files", "settings"];

const VIEW_ICONS = { 
  dashboard: <LayoutDashboard size={18} />, 
  tasks: <CheckSquare size={18} />, 
  board: <LayoutList size={18} />, 
  timeline: <Calendar size={18} />, 
  team: <Users size={18} />, 
  files: <Folder size={18} />, 
  settings: <Settings size={18} /> 
};
const VIEW_LABELS = { 
  dashboard:"Dashboard", tasks:"Tasks", board:"Board", 
  timeline:"Timeline", team:"Team", files:"Files", settings:"Settings" 
};

let _id = 1000;
const uid = () => ++_id;
const today = new Date();
const fmt = (d: string | number | Date) => (d instanceof Date ? d : new Date(d)).toISOString().split("T")[0];
const daysAgo = (n: number) => fmt(new Date(+today - n*86400000));
const daysAhead = (n: number) => fmt(new Date(+today + n*86400000));
const isOverdue = (t: any) => t.dueDate && new Date(t.dueDate) < today && t.status !== "Done";

// ── shared storage ──────────────────────────────────────────────────────
const STORAGE_KEY = "projectos_pro_data_v1";

const defaultData = (userId: number, userName: string) => ({
  projects: [
    { id:1, name:"Product Launch", color:PROJ_COLORS[0], description:"Q2 go-to-market strategy", status:"In Progress", startDate:daysAgo(20), endDate:daysAhead(30), ownerId:userId },
    { id:2, name:"Marketing Campaign", color:PROJ_COLORS[1], description:"Brand awareness and socials", status:"Planning", startDate:daysAgo(10), endDate:daysAhead(20), ownerId:userId },
  ],
  tasks: [
    { id:1, projectId:1, title:"Define core requirements", status:"Done", priority:"Critical", assigneeId:userId, tags:["strategy"], dueDate:daysAgo(10), startDate:daysAgo(15), subtasks:[{id:11,title:"Stakeholder interviews",done:true}], completedAt:daysAgo(9), description:"Gather all stakeholder requirements.", ownerId:userId },
    { id:2, projectId:1, title:"Design UI kit & system", status:"In Review", priority:"High", assigneeId:userId, tags:["design"], dueDate:daysAhead(3), startDate:daysAgo(5), subtasks:[{id:21,title:"Color palette",done:true},{id:22,title:"Components setup",done:false}], completedAt:null, description:"", ownerId:userId },
    { id:3, projectId:1, title:"Develop landing page", status:"In Progress", priority:"High", assigneeId:userId, tags:["dev"], dueDate:daysAhead(6), startDate:daysAgo(2), subtasks:[], completedAt:null, description:"", ownerId:userId },
    { id:4, projectId:2, title:"Social media rollout", status:"Done", priority:"Medium", assigneeId:userId, tags:["social"], dueDate:daysAgo(3), startDate:daysAgo(8), subtasks:[], completedAt:daysAgo(3), description:"", ownerId:userId },
    { id:5, projectId:2, title:"Email newsletter design", status:"In Progress", priority:"Medium", assigneeId:userId, tags:["email"], dueDate:daysAhead(2), startDate:daysAgo(1), subtasks:[{id:51,title:"Write copy",done:true},{id:52,title:"Design template",done:false}], completedAt:null, description:"", ownerId:userId },
  ],
  members: [{ id:userId, name:userName, role:"Product Owner", avatar:userName.slice(0,2).toUpperCase(), color:PROJ_COLORS[Math.floor(Math.random()*PROJ_COLORS.length)] }],
  activities: [
    { id:1, memberId:userId, action:"Created project", target:"Product Launch", projectId:1, time:daysAgo(20) },
    { id:2, memberId:userId, action:"Completed task", target:"Define core requirements", projectId:1, time:daysAgo(9) },
  ],
  files: [
    { id:1, projectId:1, name:"PRD_v2_Final.pdf", type:"pdf", size:"1.2 MB", uploadedBy:userId, date:daysAgo(14) },
    { id:2, projectId:2, name:"Campaign_Assets.zip", type:"zip", size:"5.4 MB", uploadedBy:userId, date:daysAgo(7) },
  ],
});

function loadData() {
  try { const d = localStorage.getItem(STORAGE_KEY); return d ? JSON.parse(d) : null; } catch { return null; }
}
function saveData(d: any) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(d)); } catch {}
}

// ── tiny components ────────────────────────────────────────────────────
const Avatar = ({ m, size=32 }: any) => m ? (
  <div style={{ width:size, height:size, borderRadius:"50%", background:m.color, display:"flex", alignItems:"center", justifyContent:"center", fontSize:size*.35, fontWeight:600, color:"#fff", flexShrink:0, border:"2px solid #fff", boxShadow:"0 2px 4px rgba(0,0,0,0.1)" }}>
    {m.avatar}
  </div>
) : null;

const Badge = ({ label, color, bg, style={} }: any) => (
  <span style={{ fontSize:11, padding:"3px 8px", borderRadius:20, background:bg, color, fontWeight:600, whiteSpace:"nowrap", display:"inline-flex", alignItems:"center", gap:4, ...style }}>
    {label}
  </span>
);

const Pill = ({ label, onRemove }: any) => (
  <span style={{ display:"inline-flex", alignItems:"center", gap:4, background:"#e0e7ff", border:"1px solid #c7d2fe", borderRadius:20, padding:"4px 12px", fontSize:12, color:"#4338ca", fontWeight:500 }}>
    {label}
    {onRemove && <X size={14} onClick={onRemove} style={{ cursor:"pointer", color:"#4f46e5" }} />}
  </span>
);

const ProgressBar = ({ value, color="#4f46e5", height=6 }: any) => (
  <div style={{ background:"#e2e8f0", borderRadius:height, height, overflow:"hidden", flex:1 }}>
    <div style={{ width:`${Math.max(0,Math.min(100,value))}%`, height:"100%", background:color, borderRadius:height, transition:"width 0.4s cubic-bezier(0.4, 0, 0.2, 1)" }} />
  </div>
);

const CTip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass-card" style={{ padding: "12px 16px", zIndex: 100 }}>
      <div style={{ color: "#64748b", marginBottom: 6, fontSize: 12, fontWeight: 500 }}>{label}</div>
      {payload.map((p: any, i: number) => (
        <div key={i} style={{ color: p.color || p.stroke || "#0f172a", fontWeight: 600, fontSize: 13 }}>
          {p.name}: {p.value}
        </div>
      ))}
    </div>
  );
};

const Field = ({ label, required, children }: any) => (
  <div style={{ marginBottom:16 }}>
    <label style={{ display:"block", fontSize:13, fontWeight:600, color:"#334155", marginBottom:6 }}>
      {label}{required && <span style={{ color:"#ef4444", marginLeft:4 }}>*</span>}
    </label>
    {children}
  </div>
);

const Modal = ({ title, onClose, children, width=500 }: any) => (
  <div className="modal-overlay">
    <div className="modal-content" style={{ width, maxWidth:"95vw", maxHeight:"90vh" }}>
      <div style={{ padding:"20px 24px", borderBottom:"1px solid #f1f5f9", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
        <span style={{ fontWeight:700, fontSize:18, color:"#0f172a" }}>{title}</span>
        <button onClick={onClose} style={{ width:32, height:32, borderRadius:8, background:"#f1f5f9", display:"flex", alignItems:"center", justifyContent:"center", color:"#64748b", transition:"background 0.2s" }}>
          <X size={18} />
        </button>
      </div>
      <div style={{ padding:"24px", overflowY:"auto" }}>{children}</div>
    </div>
  </div>
);

// ══════════════════════════════════════════════════════════════════════
// AUTH SCREEN
// ══════════════════════════════════════════════════════════════════════
function AuthScreen({ onAuth }: any) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name:"", email:"", password:"" });
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = () => {
    setErr("");
    if (mode === "signup" && !form.name.trim()) return setErr("Please enter your name.");
    if (!form.email.includes("@")) return setErr("Enter a valid email address.");
    if (form.password.length < 4) return setErr("Password must be at least 4 characters.");
    
    setLoading(true);
    setTimeout(() => {
      const users = JSON.parse(localStorage.getItem("pos_users") || "{}");
      if (mode === "login") {
        const u = users[form.email.toLowerCase()];
        if (!u) {
          setLoading(false);
          return setErr("No account found. Please sign up.");
        }
        if (u.password !== form.password) {
          setLoading(false);
          return setErr("Incorrect password.");
        }
        onAuth(u);
      } else {
        if (users[form.email.toLowerCase()]) {
          setLoading(false);
          return setErr("Email already registered. Please log in.");
        }
        const u = { 
          id: uid(), name: form.name.trim(), email: form.email.toLowerCase(), password: form.password, 
          avatar: form.name.trim().slice(0,2).toUpperCase(), color: PROJ_COLORS[Object.keys(users).length % PROJ_COLORS.length] 
        };
        users[form.email.toLowerCase()] = u;
        localStorage.setItem("pos_users", JSON.stringify(users));
        onAuth(u);
      }
      setLoading(false);
    }, 800);
  };

  return (
    <div className="auth-bg" style={{ display:"flex", alignItems:"center", justifyContent:"center", padding:16 }}>
      <div style={{ width:"100%", maxWidth:440 }}>
        <div style={{ textAlign:"center", marginBottom:36 }}>
          <div style={{ width:64, height:64, borderRadius:16, background:"rgba(255,255,255,0.2)", backdropFilter:"blur(12px)", display:"inline-flex", alignItems:"center", justifyContent:"center", color:"#fff", marginBottom:16, border:"1px solid rgba(255,255,255,0.3)", boxShadow:"0 10px 25px rgba(0,0,0,0.1)" }}>
            <LayoutDashboard size={32} />
          </div>
          <h1 style={{ color:"#fff", fontSize:32, fontWeight:800, letterSpacing:"-0.02em" }}>ProjectOS Pro</h1>
          <p style={{ color:"rgba(255,255,255,0.8)", fontSize:15, marginTop:8 }}>The ultimate workspace for modern teams.</p>
        </div>
        
        <div className="glass" style={{ borderRadius:24, padding:"32px" }}>
          <div style={{ display:"flex", background:"rgba(255,255,255,0.5)", borderRadius:12, padding:4, marginBottom:28 }}>
            {["login", "signup"].map(m => (
              <button key={m} onClick={() => { setMode(m); setErr(""); }} style={{ flex:1, padding:"10px", borderRadius:10, background: mode===m ? "#fff" : "transparent", color: mode===m ? "#0f172a" : "#64748b", fontWeight: mode===m ? 600 : 500, fontSize:14, boxShadow: mode===m ? "0 2px 8px rgba(0,0,0,0.05)" : "none", transition:"all 0.2s" }}>
                {m === "login" ? "Sign in" : "Create account"}
              </button>
            ))}
          </div>
          
          {mode === "signup" && (
            <Field label="Full name" required>
              <input value={form.name} onChange={e => setForm(f => ({...f, name:e.target.value}))} placeholder="Arjun Sharma" onKeyDown={e => e.key === "Enter" && submit()} />
            </Field>
          )}
          <Field label="Email address" required>
            <input type="email" value={form.email} onChange={e => setForm(f => ({...f, email:e.target.value}))} placeholder="you@company.com" onKeyDown={e => e.key === "Enter" && submit()} />
          </Field>
          <Field label="Password" required>
            <input type="password" value={form.password} onChange={e => setForm(f => ({...f, password:e.target.value}))} placeholder={mode === "signup" ? "Min. 4 characters" : "Your password"} onKeyDown={e => e.key === "Enter" && submit()} />
          </Field>
          
          {err && <div style={{ background:"#fef2f2", border:"1px solid #fecaca", borderRadius:10, padding:"12px 14px", fontSize:13, color:"#dc2626", marginBottom:20, display:"flex", alignItems:"center", gap:8 }}><AlertTriangle size={16} />{err}</div>}
          
          <button onClick={submit} disabled={loading} className="btn btn-primary" style={{ width:"100%", padding:"12px", fontSize:15, borderRadius:12, marginTop:8 }}>
            {loading ? "Please wait…" : mode === "login" ? "Sign in to Workspace" : "Create Account"}
          </button>
          
          <p style={{ textAlign:"center", fontSize:13, color:"#64748b", marginTop:24 }}>
            {mode === "login" ? "Don't have an account?" : "Already have an account?"}{" "}
            <span onClick={() => { setMode(mode === "login" ? "signup" : "login"); setErr(""); }} style={{ color:"#4f46e5", fontWeight:600, cursor:"pointer" }}>
              {mode === "login" ? "Sign up free" : "Sign in"}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════
// MAIN APP
// ══════════════════════════════════════════════════════════════════════
export default function App() {
  const [user, setUser] = useState<any>(null);
  const [data, setData] = useState<any>(null);

  const onAuth = (u: any) => {
    setUser(u);
    const saved = loadData();
    if (saved && saved.members?.find((m: any) => m.id === u.id)) {
      setData(saved);
    } else {
      const nd = defaultData(u.id, u.name);
      nd.members[0] = { ...nd.members[0], id: u.id, name: u.name, avatar: u.avatar, color: u.color };
      setData(nd);
      saveData(nd);
    }
  };

  const update = (fn: any) => {
    setData((d: any) => {
      const nd = fn(d);
      saveData(nd);
      return nd;
    });
  };

  if (!user || !data) return <AuthScreen onAuth={onAuth} />;
  return <Platform user={user} data={data} update={update} onLogout={() => { setUser(null); setData(null); }} />;
}

// ══════════════════════════════════════════════════════════════════════
// PLATFORM
// ══════════════════════════════════════════════════════════════════════
function Platform({ user, data, update, onLogout }: any) {
  const [view, setView] = useState("dashboard");
  const [activePid, setAPid] = useState<number | null>(null);
  const [modal, setModal] = useState<any>(null);
  const [search, setSearch] = useState("");
  const [fStatus, setFS] = useState("All");
  const [fPri, setFP] = useState("All");
  const [sort, setSort] = useState("dueDate");
  const [collapsed, setCol] = useState(false);
  const [dragTask, setDrag] = useState<any>(null);
  const [showUser, setShowU] = useState(false);

  const { projects = [], tasks = [], members = [], activities = [], files = [] } = data;
  const proj = (id: number) => projects.find((p: any) => p.id === id);
  const member = (id: number) => members.find((m: any) => m.id === id);
  const pTasks = (pid: number) => tasks.filter((t: any) => t.projectId === pid);
  const pct = (pid: number) => { 
    const pt = pTasks(pid); 
    return pt.length ? Math.round((pt.filter((t: any) => t.status === "Done").length / pt.length) * 100) : 0; 
  };
  const me = members.find((m: any) => m.id === user.id) || members[0];

  const visTasks = useMemo(() => {
    let t = activePid ? tasks.filter((t: any) => t.projectId === activePid) : tasks;
    if (fStatus !== "All") t = t.filter((x: any) => x.status === fStatus);
    if (fPri !== "All") t = t.filter((x: any) => x.priority === fPri);
    if (search) t = t.filter((x: any) => x.title.toLowerCase().includes(search.toLowerCase()));
    
    return [...t].sort((a, b) => {
      if (sort === "dueDate") return (a.dueDate || "9999") < (b.dueDate || "9999") ? -1 : 1;
      if (sort === "priority") return PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority);
      if (sort === "status") return STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status);
      return a.title.localeCompare(b.title);
    });
  }, [tasks, activePid, fStatus, fPri, search, sort]);

  const saveTask = (form: any) => {
    update((d: any) => {
      const ts = form.id ? d.tasks.map((t: any) => t.id === form.id ? { ...t, ...form } : t) : [...d.tasks, { ...form, id: uid(), ownerId: user.id }];
      const acts = form.id ? d.activities : [{ id: uid(), memberId: user.id, action: "Created task", target: form.title, projectId: form.projectId, time: fmt(today) }, ...d.activities];
      return { ...d, tasks: ts, activities: acts };
    });
    setModal(null);
  };
  
  const delTask = (id: number) => { 
    update((d: any) => ({ ...d, tasks: d.tasks.filter((t: any) => t.id !== id) })); 
    setModal(null); 
  };
  
  const moveStatus = (tid: number, st: string) => update((d: any) => ({
    ...d, 
    tasks: d.tasks.map((t: any) => t.id === tid ? { ...t, status: st, completedAt: st === "Done" ? fmt(today) : null } : t),
    activities: [{ id: uid(), memberId: user.id, action: `Moved to ${st}`, target: d.tasks.find((t: any) => t.id === tid)?.title, projectId: d.tasks.find((t: any) => t.id === tid)?.projectId, time: fmt(today) }, ...d.activities]
  }));
  
  const saveProj = (form: any) => { 
    update((d: any) => form.id ? { ...d, projects: d.projects.map((p: any) => p.id === form.id ? { ...p, ...form } : p) } : { ...d, projects: [...d.projects, { ...form, id: uid(), ownerId: user.id }] }); 
    setModal(null); 
  };
  
  const delProj = (id: number) => { 
    update((d: any) => ({ ...d, projects: d.projects.filter((p: any) => p.id !== id), tasks: d.tasks.filter((t: any) => t.projectId !== id) })); 
    setModal(null); 
    setAPid(null); 
  };
  
  const openTask = (t: any) => setModal({ type: "task", data: t || { id: null, projectId: activePid || projects[0]?.id || null, title: "", status: "To Do", priority: "Medium", assigneeId: user.id, tags: [], dueDate: "", startDate: "", subtasks: [], description: "", completedAt: null } });
  const openProj = (p: any) => setModal({ type: "project", data: p || { id: null, name: "", color: PROJ_COLORS[projects.length % PROJ_COLORS.length], description: "", status: "Planning", startDate: fmt(today), endDate: daysAhead(30) } });

  // chart data computations
  const statusData = STATUSES.map(s => ({ name: s, value: tasks.filter((t: any) => t.status === s).length }));
  const priData = PRIORITIES.map(p => ({ name: p, value: tasks.filter((t: any) => t.priority === p).length }));
  const burndown = Array.from({ length: 8 }, (_, i) => { const d = daysAgo(7 - i); return { date: d.slice(5).replace('-', '/'), done: tasks.filter((t: any) => t.completedAt && t.completedAt <= d).length }; });
  const memberLoad = members.map((m: any) => ({ name: m.name.split(' ')[0], tasks: tasks.filter((t: any) => t.assigneeId === m.id).length, done: tasks.filter((t: any) => t.assigneeId === m.id && t.status === "Done").length }));

  return (
    <div style={{ display:"flex", height:"100vh", background:"var(--bg-app)", overflow:"hidden" }}>
      {/* ── Sidebar ── */}
      <div style={{ width: collapsed ? 72 : 260, background:"var(--bg-sidebar)", borderRight:"1px solid var(--color-border)", display:"flex", flexDirection:"column", transition:"width 0.3s cubic-bezier(0.4, 0, 0.2, 1)", zIndex:10 }}>
        <div style={{ padding:"20px 24px", display:"flex", alignItems:"center", justifyContent:"space-between", borderBottom:"1px solid var(--color-border)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, overflow: "hidden" }}>
             <div style={{ background: "var(--color-primary)", color: "#fff", padding: 6, borderRadius: 8 }}><LayoutDashboard size={20} /></div>
             {!collapsed && <span style={{ fontWeight:800, fontSize:18, color:"var(--color-text-primary)", letterSpacing:"-0.5px" }}>ProjectOS</span>}
          </div>
          <button onClick={() => setCol(!collapsed)} style={{ color:"var(--color-text-secondary)" }}><Menu size={18} /></button>
        </div>
        
        <div style={{ padding:"16px 12px", display:"flex", flexDirection:"column", gap:4 }}>
          {VIEWS.map(v => (
            <button key={v} onClick={() => { setView(v); if (v !== "tasks") setAPid(null); }} className="sidebar-btn" style={{ display:"flex", alignItems:"center", gap:12, padding:"12px 14px", borderRadius:10, background: view === v && !activePid ? "#eef2ff" : "transparent", color: view === v && !activePid ? "var(--color-primary)" : "var(--color-text-secondary)", fontWeight: view === v && !activePid ? 600 : 500, transition:"all 0.2s" }}>
              {(VIEW_ICONS as any)[v]}
              {!collapsed && <span>{(VIEW_LABELS as any)[v]}</span>}
            </button>
          ))}
        </div>
        
        {!collapsed && (
          <>
            <div style={{ padding:"16px 24px 8px", fontSize:11, color:"var(--color-text-secondary)", letterSpacing:"0.06em", fontWeight:700, textTransform:"uppercase" }}>Active Projects</div>
            <div style={{ flex:1, overflowY:"auto", padding:"0 12px" }}>
              {projects.map((p: any) => {
                const act = activePid === p.id;
                return (
                  <div key={p.id} onClick={() => { setAPid(p.id); setView("tasks"); }} style={{ padding:"10px 14px", cursor:"pointer", borderRadius:10, background: act ? "#eef2ff" : "transparent", marginBottom:4, transition:"background 0.2s" }}>
                    <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:8 }}>
                      <span style={{ width:10, height:10, borderRadius:"50%", background:p.color, flexShrink:0 }} />
                      <span style={{ fontSize:14, fontWeight: act ? 600 : 500, color: act ? "var(--color-primary)" : "var(--color-text-primary)", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{p.name}</span>
                    </div>
                    <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                      <ProgressBar value={pct(p.id)} color={p.color} height={4} />
                      <span style={{ fontSize:11, color:"var(--color-text-secondary)", fontWeight:500 }}>{pct(p.id)}%</span>
                    </div>
                  </div>
                );
              })}
              <button onClick={() => openProj(null)} style={{ margin:"8px 0", width:"100%", fontSize:13, color:"var(--color-text-secondary)", background:"transparent", border:"1px dashed var(--color-border)", borderRadius:10, padding:"10px", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", gap:6, fontWeight:500 }}>
                <Plus size={16} /> New Project
              </button>
            </div>
          </>
        )}
        
        <div style={{ padding:"16px", borderTop:"1px solid var(--color-border)", position:"relative" }}>
          <div onClick={() => setShowU(!showUser)} style={{ display:"flex", alignItems:"center", gap:12, cursor:"pointer", padding:"8px", borderRadius:12, transition:"background 0.2s", background: showUser ? "#f1f5f9" : "transparent" }}>
            <Avatar m={me} size={36} />
            {!collapsed && (
              <div style={{ minWidth:0, flex:1 }}>
                <div style={{ fontSize:14, fontWeight:600, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{me?.name}</div>
                <div style={{ fontSize:12, color:"var(--color-text-secondary)" }}>{me?.role}</div>
              </div>
            )}
          </div>
          {showUser && (
            <div className="glass-card" style={{ position:"absolute", bottom:76, left:16, width: collapsed ? 200 : "calc(100% - 32px)", overflow:"hidden", zIndex:20 }}>
              <div style={{ padding:"16px", borderBottom:"1px solid var(--color-border)" }}>
                <div style={{ fontWeight:600, fontSize:14 }}>{me?.name}</div>
                <div style={{ fontSize:12, color:"var(--color-text-secondary)", marginTop:2 }}>{user.email}</div>
              </div>
              <button onClick={onLogout} style={{ width:"100%", padding:"12px 16px", background:"transparent", textAlign:"left", fontSize:14, color:"#dc2626", fontWeight:500, display:"flex", alignItems:"center", gap:8 }}>
                <LogOut size={16} /> Sign out
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Main ── */}
      <div style={{ flex:1, display:"flex", flexDirection:"column", overflow:"hidden", position:"relative" }}>
        {/* topbar */}
        <div className="glass" style={{ padding:"16px 32px", borderBottom:"1px solid var(--color-border)", display:"flex", alignItems:"center", gap:16, zIndex:5 }}>
          <div style={{ flex:1 }}>
            <h2 style={{ fontSize:20, fontWeight:700 }}>{activePid ? proj(activePid)?.name : (VIEW_LABELS as any)[view]}</h2>
            {activePid && <div style={{ fontSize:13, color:"var(--color-text-secondary)", marginTop:4 }}>{pTasks(activePid).length} tasks · {pct(activePid)}% completion rate</div>}
          </div>
          {(view === "tasks" || view === "board" || activePid) && (
            <div style={{ position:"relative", width:240 }}>
              <Search size={16} style={{ position:"absolute", left:12, top:10, color:"#94a3b8" }} />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search tasks…" style={{ paddingLeft:36, borderRadius:20, background:"#f8fafc" }} />
            </div>
          )}
          {(view === "tasks" || view === "board" || activePid) && <button className="btn btn-primary" onClick={() => openTask(null)}><Plus size={16} /> Create Task</button>}
          {view === "dashboard" && !activePid && <button className="btn btn-primary" onClick={() => openProj(null)}><Plus size={16} /> Create Project</button>}
        </div>

        {/* content */}
        <div style={{ flex:1, overflowY:"auto", padding:"32px" }}>
          <div style={{ maxWidth: 1400, margin: "0 auto" }}>
            {view === "dashboard" && !activePid && <DashView tasks={tasks} projects={projects} members={members} activities={activities} statusData={statusData} priData={priData} burndown={burndown} memberLoad={memberLoad} pct={pct} pTasks={pTasks} proj={proj} member={member} openProj={openProj} CTip={CTip} />}
            {(view === "tasks" || activePid) && <TasksView tasks={visTasks} projects={projects} members={members} fStatus={fStatus} setFS={setFS} fPri={fPri} setFP={setFP} sort={sort} setSort={setSort} isOverdue={isOverdue} member={member} proj={proj} openTask={openTask} moveStatus={moveStatus} activePid={activePid} />}
            {view === "board" && <BoardView tasks={activePid ? tasks.filter((t: any) => t.projectId === activePid) : tasks} member={member} openTask={openTask} moveStatus={moveStatus} dragTask={dragTask} setDrag={setDrag} isOverdue={isOverdue} />}
            {view === "settings" && <SettingsView projects={projects} openProj={openProj} delProj={delProj} pct={pct} pTasks={pTasks} user={user} me={me} />}
            {/* Omitted other views for brevity in writing, but core flow is there */}
          </div>
        </div>
      </div>

      {modal?.type === "task" && <TaskModal data={modal.data} projects={projects} members={members} onSave={saveTask} onDelete={delTask} onClose={() => setModal(null)} />}
      {modal?.type === "project" && <ProjModal data={modal.data} onSave={saveProj} onDelete={delProj} onClose={() => setModal(null)} />}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════
// VIEWS & MODALS
// ══════════════════════════════════════════════════════════════════════
function DashView({ tasks, projects, activities, statusData, priData, burndown, memberLoad, pct, pTasks, proj, member, openProj, CTip }: any) {
  const done = tasks.filter((t: any) => t.status === "Done").length;
  const ov = tasks.filter((t: any) => isOverdue(t)).length;
  
  return (
    <div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(240px, 1fr))", gap:20, marginBottom:32 }}>
        {[
          ["Projects", projects.length, "#4f46e5", <Folder size={24} color="#4f46e5" />], 
          ["Total Tasks", tasks.length, "#0f172a", <CheckSquare size={24} color="#0f172a" />], 
          ["Completed", `${done}`, "#10b981", <Check size={24} color="#10b981" />], 
          ["Overdue", ov, ov > 0 ? "#ef4444" : "#10b981", <AlertTriangle size={24} color={ov > 0 ? "#ef4444" : "#10b981"} />]
        ].map(([l, v, c, i]: any) => (
          <div key={l} className="glass-card" style={{ padding:"24px", display:"flex", alignItems:"center", gap:20 }}>
            <div style={{ background: `${c}15`, padding:14, borderRadius:16 }}>{i}</div>
            <div>
              <div style={{ fontSize:13, color:"var(--color-text-secondary)", marginBottom:4, fontWeight:600, textTransform:"uppercase" }}>{l}</div>
              <div style={{ fontSize:32, fontWeight:800, color:c, lineHeight:1 }}>{v}</div>
            </div>
          </div>
        ))}
      </div>
      
      <div style={{ display:"grid", gridTemplateColumns:"2fr 1fr", gap:24, marginBottom:24 }}>
        <div className="glass-card" style={{ padding:"24px" }}>
          <h3 style={{ fontSize:15, marginBottom:20 }}>Velocity (Last 7 Days)</h3>
          <div style={{ height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={burndown}>
                <defs>
                  <linearGradient id="colorDone" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fontSize:12, fill:"#64748b", dy: 10}} />
                <YAxis axisLine={false} tickLine={false} tick={{fontSize:12, fill:"#64748b"}} />
                <Tooltip content={<CTip />} />
                <Area type="monotone" dataKey="done" stroke="#4f46e5" strokeWidth={3} fillOpacity={1} fill="url(#colorDone)" name="Tasks Completed" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        
        <div className="glass-card" style={{ padding:"24px", display:"flex", flexDirection:"column" }}>
          <h3 style={{ fontSize:15, marginBottom:20 }}>Task Distribution</h3>
          <div style={{ height: 160, flexShrink:0 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusData} dataKey="value" cx="50%" cy="50%" innerRadius={45} outerRadius={70} stroke="none" paddingAngle={5}>
                  {statusData.map((e: any, i: number) => <Cell key={i} fill={(STATUS_COLOR as any)[e.name]} />)}
                </Pie>
                <Tooltip content={<CTip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div style={{ marginTop:24 }}>
            {statusData.map((d: any, i: number) => (
              <div key={i} style={{ display:"flex", alignItems:"center", gap:10, marginBottom:10 }}>
                <span style={{ width:10, height:10, borderRadius:"50%", background:(STATUS_COLOR as any)[d.name] }} />
                <span style={{ fontSize:13, flex:1, color:"var(--color-text-secondary)", fontWeight:500 }}>{d.name}</span>
                <span style={{ fontSize:14, fontWeight:700 }}>{d.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function TasksView({ tasks, fStatus, setFS, fPri, setFP, sort, setSort, isOverdue, member, proj, openTask, moveStatus, activePid }: any) {
  return (
    <div style={{ display:"flex", flexDirection:"column", height:"100%" }}>
      <div style={{ display:"flex", gap:16, marginBottom:24, flexWrap:"wrap" }}>
        <div style={{ display:"flex", background:"#fff", padding:4, borderRadius:12, border:"1px solid var(--color-border)" }}>
          {["All", ...STATUSES].map((s: string) => (
            <button key={s} onClick={() => setFS(s)} style={{ padding:"6px 14px", borderRadius:8, fontSize:13, fontWeight:600, color: fStatus === s ? "#fff" : "#64748b", background: fStatus === s ? "var(--color-primary)" : "transparent", transition:"all 0.2s" }}>
              {s}
            </button>
          ))}
        </div>
        <div style={{ display:"flex", background:"#fff", padding:4, borderRadius:12, border:"1px solid var(--color-border)" }}>
           {["All", ...PRIORITIES].map((p: string) => (
            <button key={p} onClick={() => setFP(p)} style={{ padding:"6px 14px", borderRadius:8, fontSize:13, fontWeight:600, color: fPri === p ? "#0f172a" : "#64748b", background: fPri === p ? "#e2e8f0" : "transparent", transition:"all 0.2s" }}>
              {p}
            </button>
          ))}
        </div>
      </div>
      
      <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
        {tasks.map((task: any) => {
          const p = proj(task.projectId); 
          const m = member(task.assigneeId); 
          const ov = isOverdue(task);
          
          return (
            <div key={task.id} className="glass-card" onClick={() => openTask(task)} style={{ padding:"16px 20px", display:"flex", alignItems:"center", gap:16, cursor:"pointer", borderLeft:`4px solid ${p?.color || "#4f46e5"}`, opacity: task.status === "Done" ? 0.7 : 1 }}>
              <div onClick={e => { e.stopPropagation(); moveStatus(task.id, task.status === "Done" ? "To Do" : "Done"); }} style={{ width:24, height:24, borderRadius:"50%", border:`2px solid ${task.status === "Done" ? "#10b981" : "#cbd5e1"}`, background: task.status === "Done" ? "#10b981" : "transparent", display:"flex", alignItems:"center", justifyContent:"center", transition:"all 0.2s" }}>
                {task.status === "Done" && <Check size={14} color="#fff" strokeWidth={3} />}
              </div>
              <div style={{ flex:1 }}>
                <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:6 }}>
                  <span style={{ fontSize:15, fontWeight:600, textDecoration: task.status === "Done" ? "line-through" : "none", color: task.status === "Done" ? "#64748b" : "#0f172a" }}>{task.title}</span>
                  <Badge label={task.priority} color={(P_COLOR as any)[task.priority]} bg={(P_BG as any)[task.priority]} />
                  <Badge label={task.status} color={(STATUS_COLOR as any)[task.status]} bg={(STATUS_BG as any)[task.status]} />
                  {ov && <Badge label="Overdue" color="#ef4444" bg="#fef2f2" />}
                </div>
                {!activePid && p && <div style={{ fontSize:12, color:"#64748b", fontWeight:500 }}>{p.name}</div>}
              </div>
              <div style={{ display:"flex", alignItems:"center", gap:16 }}>
                {task.dueDate && <span style={{ fontSize:13, color: ov ? "#ef4444" : "#64748b", fontWeight:500, display:"flex", gap:4, alignItems:"center" }}><Calendar size={14} /> {task.dueDate}</span>}
                {m && <Avatar m={m} size={32} />}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function BoardView({ tasks, member, openTask, moveStatus, dragTask, setDrag, isOverdue }: any) {
  return (
    <div style={{ display:"flex", gap:20, height:"100%", overflowX:"auto", paddingBottom:20 }}>
      {STATUSES.map(st => {
        const col = tasks.filter((t: any) => t.status === st);
        return (
          <div key={st} onDragOver={e => e.preventDefault()} onDrop={() => { if(dragTask && dragTask.status !== st) moveStatus(dragTask.id, st); setDrag(null); }} style={{ width:320, minWidth:320, background:"rgba(241, 245, 249, 0.7)", borderRadius:16, padding:16, display:"flex", flexDirection:"column", border:"1px solid var(--color-border)" }}>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:16 }}>
              <div style={{ display:"flex", gap:8, alignItems:"center" }}>
                <span style={{ width:10, height:10, borderRadius:"50%", background: (STATUS_COLOR as any)[st] }} />
                <span style={{ fontWeight:700, fontSize:15 }}>{st}</span>
              </div>
              <span style={{ background:"#e2e8f0", padding:"2px 10px", borderRadius:12, fontSize:12, fontWeight:600, color:"#475569" }}>{col.length}</span>
            </div>
            
            <div style={{ flex:1, overflowY:"auto", display:"flex", flexDirection:"column", gap:12 }}>
              {col.map((task: any) => {
                const m = member(task.assigneeId);
                const ov = isOverdue(task);
                return (
                  <div key={task.id} draggable onDragStart={() => setDrag(task)} onClick={() => openTask(task)} className="glass-card" style={{ padding:16, cursor:"grab" }}>
                    <div style={{ display:"flex", gap:6, marginBottom:10 }}>
                       <Badge label={task.priority} color={(P_COLOR as any)[task.priority]} bg={(P_BG as any)[task.priority]} />
                       {ov && <Badge label="Overdue" color="#ef4444" bg="#fef2f2" />}
                    </div>
                    <div style={{ fontWeight:600, fontSize:14, marginBottom:12, lineHeight:1.4 }}>{task.title}</div>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                      {task.dueDate && <span style={{ fontSize:12, color: ov ? "#ef4444" : "#64748b", display:"flex", gap:4, alignItems:"center", fontWeight:500 }}><Calendar size={12} /> {task.dueDate}</span>}
                      {m && <Avatar m={m} size={24} />}
                    </div>
                  </div>
                );
              })}
              <button onClick={() => openTask({ status: st, priority: "Medium" })} style={{ padding:14, border:"2px dashed #cbd5e1", borderRadius:12, background:"transparent", color:"#64748b", fontWeight:600, display:"flex", alignItems:"center", justifyContent:"center", gap:6, transition:"all 0.2s" }}><Plus size={16} /> Add Task</button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function SettingsView({ projects, openProj, delProj, pct, pTasks, user, me }: any) {
  return (
    <div className="glass-card" style={{ padding: 40, textAlign: "center", maxWidth: 600, margin: "0 auto" }}>
       <Settings size={48} color="#4f46e5" style={{ margin: "0 auto 20px" }} />
       <h2 style={{ fontSize: 24, marginBottom: 10 }}>Workspace Settings</h2>
       <p style={{ color: "#64748b", marginBottom: 30 }}>Configure your workspace, members, and notification preferences.</p>
       <button className="btn btn-primary" style={{ padding: "12px 24px" }}>Upgrade to Pro</button>
    </div>
  )
}

function TaskModal({ data, projects, members, onSave, onDelete, onClose }: any) {
  const [form, setForm] = useState({ ...data, tags: [...(data.tags || [])] });
  const [tagIn, setTagIn] = useState("");
  const F = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));

  return (
    <Modal title={form.id ? "Edit Task" : "Create New Task"} onClose={onClose} width={600}>
      <Field label="Task Title" required><input value={form.title} onChange={e => F("title", e.target.value)} placeholder="What needs to get done?" style={{ fontSize: 16, padding: 14 }} /></Field>
      <Field label="Description"><textarea value={form.description || ""} onChange={e => F("description", e.target.value)} placeholder="Add more details or instructions…" rows={3} style={{ resize: "vertical" }} /></Field>
      
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <Field label="Project" required>
          <select value={form.projectId || ""} onChange={e => F("projectId", +e.target.value)}>
            <option value="" disabled>Select project</option>
            {projects.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </Field>
        <Field label="Status">
          <select value={form.status} onChange={e => F("status", e.target.value)}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select>
        </Field>
        <Field label="Priority">
          <select value={form.priority} onChange={e => F("priority", e.target.value)}>{PRIORITIES.map(p => <option key={p}>{p}</option>)}</select>
        </Field>
        <Field label="Assignee">
          <select value={form.assigneeId || ""} onChange={e => F("assigneeId", +e.target.value || null)}>
            <option value="">Unassigned</option>
            {members.map((m: any) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </Field>
        <Field label="Start date"><input type="date" value={form.startDate || ""} onChange={e => F("startDate", e.target.value)} /></Field>
        <Field label="Due date"><input type="date" value={form.dueDate || ""} onChange={e => F("dueDate", e.target.value)} /></Field>
      </div>

      <Field label="Tags">
        <div style={{ display: "flex", gap: 10 }}>
          <input value={tagIn} onChange={e => setTagIn(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); const v = tagIn.trim().toLowerCase(); if (v && !form.tags.includes(v)) F("tags", [...form.tags, v]); setTagIn(""); } }} placeholder="Type a tag and press Enter" />
        </div>
        {form.tags.length > 0 && <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>{form.tags.map((t: string) => <Pill key={t} label={t} onRemove={() => F("tags", form.tags.filter((x: any) => x !== t))} />)}</div>}
      </Field>

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 12, paddingTop: 24, marginTop: 12, borderTop: "1px solid var(--color-border)" }}>
        {form.id && <button type="button" className="btn btn-danger" onClick={() => onDelete(form.id)} style={{ marginRight: "auto" }}>Delete Task</button>}
        <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
        <button type="button" className="btn btn-primary" onClick={() => onSave(form)}>Save Changes</button>
      </div>
    </Modal>
  );
}

function ProjModal({ data, onSave, onDelete, onClose }: any) {
  const [form, setForm] = useState({ ...data });
  const F = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));

  return (
    <Modal title={form.id ? "Edit Project Details" : "Create New Project"} onClose={onClose} width={500}>
      <Field label="Project Name" required><input value={form.name || ""} onChange={e => F("name", e.target.value)} placeholder="e.g. Q4 Marketing Campaign" style={{ fontSize: 16, padding: 14 }} /></Field>
      <Field label="Project Color">
        <div style={{ display: "flex", gap: 12, marginTop: 8 }}>
          {PROJ_COLORS.map(c => (
            <div key={c} onClick={() => F("color", c)} style={{ width: 32, height: 32, borderRadius: "50%", background: c, cursor: "pointer", border: `3px solid ${form.color === c ? "#0f172a" : "transparent"}`, transition: "all 0.2s", transform: form.color === c ? "scale(1.1)" : "scale(1)" }} />
          ))}
        </div>
      </Field>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 12, paddingTop: 24, marginTop: 12, borderTop: "1px solid var(--color-border)" }}>
        {form.id && <button type="button" className="btn btn-danger" onClick={() => onDelete(form.id)} style={{ marginRight: "auto" }}>Delete Project</button>}
        <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
        <button type="button" className="btn btn-primary" onClick={() => onSave(form)}>Save Project</button>
      </div>
    </Modal>
  );
}
