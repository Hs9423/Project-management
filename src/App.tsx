import { useState, useMemo, useEffect } from "react";
import { 
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, 
  ResponsiveContainer, AreaChart, Area, CartesianGrid 
} from "recharts";
import { 
  LayoutDashboard, CheckSquare, LayoutList, Calendar, Users, 
  Settings, Folder, Search, Plus, X, LogOut, Check, AlertTriangle, Menu, 
  UserPlus, Command, Inbox, ChevronRight, FileText
} from "lucide-react";

// ── palette & constants ────────────────────────────────────────────────
const PRIORITIES = ["Critical", "High", "Medium", "Low"];
const P_COLOR = { Critical:"#ef4444", High:"#f97316", Medium:"#eab308", Low:"#10b981" };
const P_BG    = { Critical:"#fef2f2", High:"#fff7ed", Medium:"#fefce8", Low:"#ecfdf5" };
const PROJ_COLORS = ["#4f46e5", "#10b981", "#f59e0b", "#ec4899", "#3b82f6", "#8b5cf6", "#ef4444", "#14b8a6"];
const STATUSES = ["To Do", "In Progress", "In Review", "Done"];
const STATUS_COLOR = { "To Do":"#64748b", "In Progress":"#3b82f6", "In Review":"#f59e0b", "Done":"#10b981" };
const STATUS_BG    = { "To Do":"#f1f5f9", "In Progress":"#eff6ff", "In Review":"#fffbeb", "Done":"#ecfdf5" };
const VIEWS = ["dashboard", "tasks", "board", "timeline", "team"];

const VIEW_ICONS = { 
  dashboard: <LayoutDashboard size={18} />, 
  tasks: <CheckSquare size={18} />, 
  board: <LayoutList size={18} />, 
  timeline: <Calendar size={18} />, 
  team: <Users size={18} />
};
const VIEW_LABELS = { 
  dashboard:"Dashboard", tasks:"Tasks", board:"Board", 
  timeline:"Timeline", team:"Team"
};

let _id = Date.now();
const uid = () => ++_id;
const today = new Date();
const fmt = (d: string | number | Date) => (d instanceof Date ? d : new Date(d)).toISOString().split("T")[0];
const daysAgo = (n: number) => fmt(new Date(+today - n*86400000));
const daysAhead = (n: number) => fmt(new Date(+today + n*86400000));
const isOverdue = (t: any) => t.dueDate && new Date(t.dueDate) < today && t.status !== "Done";

// ── Shared Cloud Database Simulation ────────────────────────────────────
const STORAGE_KEY = "projectos_notion_db_v1";

const createEmptyDb = () => ({
  projects: [], tasks: [], activities: []
});

function loadDb() {
  try { const d = localStorage.getItem(STORAGE_KEY); return d ? JSON.parse(d) : createEmptyDb(); } catch { return createEmptyDb(); }
}
function saveDb(d: any) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(d)); } catch {}
}

const getUsers = () => JSON.parse(localStorage.getItem("pos_users") || "{}");

// ── tiny components ────────────────────────────────────────────────────
const Avatar = ({ m, size=32 }: any) => m ? (
  <div title={m.name} style={{ width:size, height:size, borderRadius:"50%", background:m.color || "#4f46e5", display:"flex", alignItems:"center", justifyContent:"center", fontSize:size*.35, fontWeight:600, color:"#fff", flexShrink:0, border:"2px solid #fff", boxShadow:"0 2px 4px rgba(0,0,0,0.1)" }}>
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
      const users = getUsers();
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
          <div style={{ width:64, height:64, borderRadius:16, background:"rgba(255,255,255,0.2)", backdropFilter:"blur(12px)", display:"inline-flex", alignItems:"center", justifyContent:"center", color:"#fff", marginBottom:16, border:"1px solid rgba(255,255,255,0.3)" }}>
            <Command size={32} />
          </div>
          <h1 style={{ color:"#fff", fontSize:32, fontWeight:800, letterSpacing:"-0.02em" }}>ProjectOS <span style={{fontWeight:300}}>Pro</span></h1>
          <p style={{ color:"rgba(255,255,255,0.8)", fontSize:15, marginTop:8 }}>The ultimate collaborative workspace.</p>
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
  const [db, setDb] = useState<any>(null);

  // Re-load DB periodically for real-time like experience across tabs
  useEffect(() => {
    if (!user) return;
    const interval = setInterval(() => { setDb(loadDb()); }, 5000);
    return () => clearInterval(interval);
  }, [user]);

  const onAuth = (u: any) => {
    setUser(u);
    setDb(loadDb());
  };

  const updateDb = (fn: any) => {
    setDb((currentDb: any) => {
      const newDb = fn(currentDb);
      saveDb(newDb);
      return newDb;
    });
  };

  if (!user || !db) return <AuthScreen onAuth={onAuth} />;
  return <Platform user={user} db={db} updateDb={updateDb} onLogout={() => { setUser(null); setDb(null); }} />;
}

// ══════════════════════════════════════════════════════════════════════
// PLATFORM
// ══════════════════════════════════════════════════════════════════════
function Platform({ user, db, updateDb, onLogout }: any) {
  const [view, setView] = useState("dashboard");
  const [activePid, setAPid] = useState<number | null>(null);
  const [modal, setModal] = useState<any>(null);
  const [search, setSearch] = useState("");
  const [fStatus, setFS] = useState("All");
  const [fPri, setFP] = useState("All");
  const [sort, setSort] = useState("dueDate");
  const [collapsed, setCol] = useState(false);
  const [dragTask, setDrag] = useState<any>(null);

  // Dynamic Members & Filtering
  const allUsersObj = getUsers();
  const getMember = (id: number) => Object.values(allUsersObj).find((u: any) => u.id === id);

  // User's Projects (Owner or Collaborator)
  const myProjects = db.projects.filter((p: any) => p.ownerId === user.id || p.collaboratorIds?.includes(user.id));
  const myProjectIds = myProjects.map((p: any) => p.id);
  const myTasks = db.tasks.filter((t: any) => myProjectIds.includes(t.projectId));
  const myActivities = db.activities.filter((a: any) => myProjectIds.includes(a.projectId));

  const proj = (id: number) => myProjects.find((p: any) => p.id === id);
  const pTasks = (pid: number) => myTasks.filter((t: any) => t.projectId === pid);
  const pct = (pid: number) => { 
    const pt = pTasks(pid); 
    return pt.length ? Math.round((pt.filter((t: any) => t.status === "Done").length / pt.length) * 100) : 0; 
  };

  // Derive unique members involved in my projects
  const involvedMemberIds = new Set<number>();
  myProjects.forEach((p: any) => {
    involvedMemberIds.add(p.ownerId);
    if (p.collaboratorIds) p.collaboratorIds.forEach((id: number) => involvedMemberIds.add(id));
  });
  const myTeam = Array.from(involvedMemberIds).map(id => getMember(id)).filter(Boolean);

  const visTasks = useMemo(() => {
    let t = activePid ? myTasks.filter((t: any) => t.projectId === activePid) : myTasks;
    if (fStatus !== "All") t = t.filter((x: any) => x.status === fStatus);
    if (fPri !== "All") t = t.filter((x: any) => x.priority === fPri);
    if (search) t = t.filter((x: any) => x.title.toLowerCase().includes(search.toLowerCase()));
    
    return [...t].sort((a, b) => {
      if (sort === "dueDate") return (a.dueDate || "9999") < (b.dueDate || "9999") ? -1 : 1;
      if (sort === "priority") return PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority);
      if (sort === "status") return STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status);
      return a.title.localeCompare(b.title);
    });
  }, [myTasks, activePid, fStatus, fPri, search, sort]);

  // DB Mutations
  const saveTask = (form: any) => {
    updateDb((d: any) => {
      const ts = form.id ? d.tasks.map((t: any) => t.id === form.id ? { ...t, ...form } : t) : [...d.tasks, { ...form, id: uid(), ownerId: user.id }];
      const acts = form.id ? d.activities : [{ id: uid(), memberId: user.id, action: "Created task", target: form.title, projectId: form.projectId, time: fmt(today) }, ...d.activities];
      return { ...d, tasks: ts, activities: acts };
    });
    setModal(null);
  };
  
  const delTask = (id: number) => { 
    updateDb((d: any) => ({ ...d, tasks: d.tasks.filter((t: any) => t.id !== id) })); 
    setModal(null); 
  };
  
  const moveStatus = (tid: number, st: string) => updateDb((d: any) => ({
    ...d, 
    tasks: d.tasks.map((t: any) => t.id === tid ? { ...t, status: st, completedAt: st === "Done" ? fmt(today) : null } : t),
    activities: [{ id: uid(), memberId: user.id, action: `Moved to ${st}`, target: d.tasks.find((t: any) => t.id === tid)?.title, projectId: d.tasks.find((t: any) => t.id === tid)?.projectId, time: fmt(today) }, ...d.activities]
  }));
  
  const saveProj = (form: any) => { 
    updateDb((d: any) => {
      if (form.id) {
        return { ...d, projects: d.projects.map((p: any) => p.id === form.id ? { ...p, ...form } : p) };
      } else {
        return { 
          ...d, 
          projects: [...d.projects, { ...form, id: uid(), ownerId: user.id, collaboratorIds: [] }],
          activities: [{ id: uid(), memberId: user.id, action: "Created project", target: form.name, projectId: null, time: fmt(today) }, ...d.activities]
        };
      }
    }); 
    setModal(null); 
  };
  
  const delProj = (id: number) => { 
    updateDb((d: any) => ({ ...d, projects: d.projects.filter((p: any) => p.id !== id), tasks: d.tasks.filter((t: any) => t.projectId !== id) })); 
    setModal(null); 
    setAPid(null); 
  };

  const inviteMember = (pid: number, emailToInvite: string) => {
    const targetUser = allUsersObj[emailToInvite.toLowerCase()];
    if (!targetUser) return "User with this email is not registered yet.";
    if (targetUser.id === user.id) return "You are already the owner.";
    
    updateDb((d: any) => {
      const p = d.projects.find((pr:any) => pr.id === pid);
      if (p && !p.collaboratorIds?.includes(targetUser.id)) {
        p.collaboratorIds = [...(p.collaboratorIds || []), targetUser.id];
      }
      return { ...d };
    });
    return null; // Success
  };
  
  const openTask = (t: any) => setModal({ type: "task", data: t || { id: null, projectId: activePid || myProjects[0]?.id || null, title: "", status: "To Do", priority: "Medium", assigneeId: user.id, tags: [], dueDate: "", startDate: "", subtasks: [], description: "", completedAt: null } });
  const openProj = (p: any) => setModal({ type: "project", data: p || { id: null, name: "", color: PROJ_COLORS[myProjects.length % PROJ_COLORS.length], description: "", status: "Planning", startDate: fmt(today), endDate: daysAhead(30) } });
  const openInvite = (p: any) => setModal({ type: "invite", data: p });

  // chart data computations
  const statusData = STATUSES.map(s => ({ name: s, value: myTasks.filter((t: any) => t.status === s).length }));
  const priData = PRIORITIES.map(p => ({ name: p, value: myTasks.filter((t: any) => t.priority === p).length }));
  const burndown = Array.from({ length: 8 }, (_, i) => { const d = daysAgo(7 - i); return { date: d.slice(5).replace('-', '/'), done: myTasks.filter((t: any) => t.completedAt && t.completedAt <= d).length }; });
  const memberLoad = myTeam.map((m: any) => ({ name: m.name.split(' ')[0], tasks: myTasks.filter((t: any) => t.assigneeId === m.id).length, done: myTasks.filter((t: any) => t.assigneeId === m.id && t.status === "Done").length }));

  return (
    <div style={{ display:"flex", height:"100vh", background:"#FAFAFA", overflow:"hidden", fontFamily:"var(--font-family)" }}>
      {/* ── Notion-style Sidebar ── */}
      <div style={{ width: collapsed ? 0 : 260, opacity: collapsed ? 0 : 1, background:"#F7F7F5", borderRight:"1px solid rgba(0,0,0,0.06)", display:"flex", flexDirection:"column", transition:"all 0.3s cubic-bezier(0.4, 0, 0.2, 1)", zIndex:10, overflow:"hidden" }}>
        
        {/* Workspace Switcher */}
        <div style={{ padding:"16px", display:"flex", alignItems:"center", gap:10, cursor:"pointer", transition:"background 0.2s" }} className="sidebar-hover">
          <Avatar m={user} size={28} />
          <div style={{ flex:1, overflow:"hidden" }}>
             <div style={{ fontWeight:600, fontSize:14, color:"#37352F", whiteSpace:"nowrap", textOverflow:"ellipsis" }}>{user.name}'s Workspace</div>
          </div>
          <Menu size={16} color="#37352F" onClick={() => setCol(true)} />
        </div>

        {/* Global Views */}
        <div style={{ padding:"10px 16px" }}>
          <div onClick={() => openTask(null)} style={{ display:"flex", alignItems:"center", gap:8, color:"#37352F", fontWeight:500, fontSize:14, cursor:"pointer", padding:"8px 10px", borderRadius:6, marginBottom:16 }} className="sidebar-hover">
            <Plus size={16} color="#37352F" /> New Task
          </div>
          {VIEWS.map(v => (
            <button key={v} onClick={() => { setView(v); if (v !== "tasks") setAPid(null); }} style={{ width:"100%", display:"flex", alignItems:"center", gap:12, padding:"8px 10px", borderRadius:6, background: view === v && !activePid ? "rgba(0,0,0,0.04)" : "transparent", color: "#37352F", fontWeight: view === v && !activePid ? 600 : 500, transition:"background 0.2s", fontSize:14, border:"none", cursor:"pointer", marginBottom:2 }}>
              {(VIEW_ICONS as any)[v]} <span style={{ textTransform:"capitalize" }}>{(VIEW_LABELS as any)[v]}</span>
            </button>
          ))}
        </div>
        
        {/* Private Projects */}
        <div style={{ flex:1, overflowY:"auto", padding:"16px 16px 0" }}>
           <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:10, padding:"0 4px" }}>
             <span style={{ fontSize:12, color:"#9CA3AF", fontWeight:600 }}>PRIVATE PROJECTS</span>
             <Plus size={16} color="#9CA3AF" style={{cursor:"pointer"}} onClick={() => openProj(null)} />
           </div>
           
           {myProjects.length === 0 ? (
             <div style={{ padding:"12px 10px", fontSize:13, color:"#9CA3AF", fontStyle:"italic" }}>No projects yet.</div>
           ) : (
             myProjects.map((p: any) => {
                const act = activePid === p.id;
                return (
                  <div key={p.id} onClick={() => { setAPid(p.id); setView("board"); }} style={{ padding:"8px 10px", cursor:"pointer", borderRadius:6, background: act ? "rgba(0,0,0,0.04)" : "transparent", marginBottom:2, transition:"background 0.2s", display:"flex", alignItems:"center", gap:10 }}>
                    <span style={{ width:10, height:10, borderRadius:2, background:p.color, flexShrink:0 }} />
                    <span style={{ fontSize:14, fontWeight: act ? 600 : 500, color: "#37352F", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", flex:1 }}>{p.name}</span>
                  </div>
                );
              })
           )}
        </div>

        {/* Footer Account */}
        <div style={{ padding:"16px", borderTop:"1px solid rgba(0,0,0,0.06)", cursor:"pointer" }} className="sidebar-hover" onClick={onLogout}>
           <div style={{ display:"flex", alignItems:"center", gap:10, color:"#DC2626", fontWeight:500, fontSize:14 }}>
              <LogOut size={16} /> Sign out
           </div>
        </div>
      </div>

      {/* ── Main Canvas (Notion-style) ── */}
      <div style={{ flex:1, display:"flex", flexDirection:"column", overflow:"hidden", position:"relative", background:"#FFFFFF" }}>
        
        {/* Topbar / Breadcrumbs */}
        <div style={{ padding:"16px 32px", display:"flex", alignItems:"center", justifyContent:"space-between", zIndex:5, minHeight:60 }}>
          <div style={{ display:"flex", alignItems:"center", gap:10, color:"#37352F" }}>
            {collapsed && <Menu size={20} style={{cursor:"pointer"}} onClick={() => setCol(false)} />}
            <div style={{ fontSize:14, display:"flex", alignItems:"center", gap:8, fontWeight:500 }}>
              <span>{user.name}'s Workspace</span>
              <span style={{ color:"#9CA3AF" }}>/</span>
              <span>{activePid ? proj(activePid)?.name : (VIEW_LABELS as any)[view]}</span>
            </div>
          </div>
          
          <div style={{ display:"flex", alignItems:"center", gap:16 }}>
            {activePid && (
              <button className="btn" style={{ padding:"8px 14px", background:"transparent", border:"1px solid var(--color-border)", borderRadius:8, fontSize:13, color:"#37352F", display:"flex", alignItems:"center", gap:6 }} onClick={() => openInvite(proj(activePid))}>
                 <UserPlus size={16} /> Share
              </button>
            )}
            <div style={{ position:"relative" }}>
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search..." style={{ padding:"8px 14px 8px 36px", borderRadius:8, border:"1px solid rgba(0,0,0,0.1)", background:"#FAFAFA", fontSize:13, width:200 }} />
              <Search size={16} style={{ position:"absolute", left:12, top:9, color:"#9CA3AF" }} />
            </div>
          </div>
        </div>

        {/* Dynamic Content Canvas */}
        <div style={{ flex:1, overflowY:"auto", padding:"40px" }}>
          <div style={{ maxWidth: 1000, margin: "0 auto" }}>
            
            {/* Header Area (Like Notion Page Title) */}
            <div style={{ marginBottom:48 }}>
               {activePid && <div style={{ fontSize:48, marginBottom:16 }}>{proj(activePid)?.name.charAt(0)}</div>} 
               <h1 style={{ fontSize: 36, fontWeight:800, color:"#37352F", letterSpacing:"-0.02em", marginBottom:8 }}>
                  {activePid ? proj(activePid)?.name : (VIEW_LABELS as any)[view]}
               </h1>
               {activePid && <p style={{ fontSize:16, color:"#787774", fontWeight:400 }}>{proj(activePid)?.description}</p>}
               {activePid && myTasks.filter((t:any)=>t.projectId === activePid).length > 0 && (
                 <div style={{ display:"flex", alignItems:"center", gap:12, marginTop:24 }}>
                    <Avatar m={getMember(proj(activePid)?.ownerId)} size={24} />
                    {proj(activePid)?.collaboratorIds?.map((id:number) => <Avatar key={id} m={getMember(id)} size={24} />)}
                 </div>
               )}
            </div>

            {/* Empty State vs Real View */}
            {view === "dashboard" && !activePid && myProjects.length === 0 ? (
               <EmptyState type="workspace" onAction={() => openProj(null)} />
            ) : view === "dashboard" && !activePid ? (
               <DashView tasks={myTasks} projects={myProjects} activities={myActivities} statusData={statusData} priData={priData} burndown={burndown} memberLoad={memberLoad} pct={pct} pTasks={pTasks} proj={proj} getMember={getMember} openProj={openProj} CTip={CTip} />
            ) : (view === "tasks" || activePid && view !== "board") ? (
               myTasks.length === 0 ? <EmptyState type="tasks" onAction={() => openTask(null)} /> : 
               <TasksView tasks={visTasks} projects={myProjects} fStatus={fStatus} setFS={setFS} fPri={fPri} setFP={setFP} sort={sort} setSort={setSort} isOverdue={isOverdue} getMember={getMember} proj={proj} openTask={openTask} moveStatus={moveStatus} activePid={activePid} />
            ) : view === "board" ? (
               <BoardView tasks={activePid ? myTasks.filter((t: any) => t.projectId === activePid) : myTasks} getMember={getMember} openTask={openTask} moveStatus={moveStatus} dragTask={dragTask} setDrag={setDrag} isOverdue={isOverdue} activePid={activePid} />
            ) : view === "team" ? (
               <TeamView members={myTeam} tasks={myTasks} activities={myActivities} proj={proj} getMember={getMember} />
            ) : null}
            
          </div>
        </div>
      </div>

      {modal?.type === "task" && <TaskModal data={modal.data} projects={myProjects} members={myTeam} onSave={saveTask} onDelete={delTask} onClose={() => setModal(null)} />}
      {modal?.type === "project" && <ProjModal data={modal.data} onSave={saveProj} onDelete={delProj} onClose={() => setModal(null)} />}
      {modal?.type === "invite" && <InviteModal project={modal.data} onInvite={inviteMember} onClose={() => setModal(null)} members={myTeam} getMember={getMember} />}
      
      <style dangerouslySetInnerHTML={{__html: `
        .sidebar-hover:hover { background: rgba(0,0,0,0.04) !important; }
        .empty-dash { border: 1px dashed rgba(0,0,0,0.15); border-radius: 12px; padding: 60px 40px; text-align: center; }
      `}} />
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════
// VIEWS & EMPTY STATES
// ══════════════════════════════════════════════════════════════════════
function EmptyState({ type, onAction }: any) {
  if (type === "workspace") {
    return (
      <div className="empty-dash">
         <div style={{ background:"#F7F7F5", width:80, height:80, borderRadius:"50%", display:"flex", alignItems:"center", justifyContent:"center", margin:"0 auto 24px" }}>
            <Folder size={32} color="#9CA3AF" />
         </div>
         <h2 style={{ fontSize:24, fontWeight:700, color:"#37352F", marginBottom:12 }}>Your workspace is empty</h2>
         <p style={{ color:"#787774", fontSize:15, maxWidth:400, margin:"0 auto 32px", lineHeight:1.5 }}>
           Welcome to ProjectOS Pro. Get started by creating your first project and inviting your team members to collaborate.
         </p>
         <button className="btn btn-primary" style={{ padding:"12px 24px", fontSize:15, borderRadius:8 }} onClick={onAction}>
           <Plus size={18} /> Create a new project
         </button>
      </div>
    );
  }
  return (
    <div className="empty-dash" style={{ padding:"40px" }}>
      <CheckSquare size={32} color="#9CA3AF" style={{ margin:"0 auto 16px" }} />
      <h3 style={{ fontSize:18, fontWeight:600, color:"#37352F", marginBottom:16 }}>No tasks here yet</h3>
      <button className="btn" style={{ border:"1px solid var(--color-border)", color:"#37352F" }} onClick={onAction}>
         <Plus size={16} /> Create Task
      </button>
    </div>
  );
}

function DashView({ tasks, projects, activities, statusData, priData, burndown, memberLoad, pct, pTasks, proj, getMember, openProj, CTip }: any) {
  const done = tasks.filter((t: any) => t.status === "Done").length;
  const ov = tasks.filter((t: any) => isOverdue(t)).length;
  
  return (
    <div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(200px, 1fr))", gap:20, marginBottom:40 }}>
        {[
          ["Projects", projects.length, "#4f46e5", <Folder size={20} color="#4f46e5" />], 
          ["Total Tasks", tasks.length, "#0f172a", <CheckSquare size={20} color="#0f172a" />], 
          ["Completed", `${done}`, "#10b981", <Check size={20} color="#10b981" />]
        ].map(([l, v, c, i]: any) => (
          <div key={l} style={{ padding:"24px", display:"flex", flexDirection:"column", gap:16, border:"1px solid rgba(0,0,0,0.06)", borderRadius:12 }}>
            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
               {i} <span style={{ fontSize:13, color:"#787774", fontWeight:600, textTransform:"uppercase" }}>{l}</span>
            </div>
            <div style={{ fontSize:36, fontWeight:800, color:c, lineHeight:1 }}>{v}</div>
          </div>
        ))}
      </div>
      
      <div style={{ display:"grid", gridTemplateColumns:"2fr 1fr", gap:24, marginBottom:24 }}>
        <div style={{ padding:"24px", border:"1px solid rgba(0,0,0,0.06)", borderRadius:12 }}>
          <h3 style={{ fontSize:15, marginBottom:20, fontWeight:600, color:"#37352F" }}>Completion Velocity</h3>
          <div style={{ height: 260 }}>
            {tasks.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={burndown}>
                <defs>
                  <linearGradient id="colorDone" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fontSize:12, fill:"#9CA3AF", dy: 10}} />
                <YAxis axisLine={false} tickLine={false} tick={{fontSize:12, fill:"#9CA3AF"}} />
                <Tooltip content={<CTip />} />
                <Area type="monotone" dataKey="done" stroke="#4f46e5" strokeWidth={3} fillOpacity={1} fill="url(#colorDone)" />
              </AreaChart>
            </ResponsiveContainer>
            ) : <EmptyState type="tasks" onAction={() => window.alert("Add tasks first!")} />}
          </div>
        </div>
        
        <div style={{ padding:"24px", border:"1px solid rgba(0,0,0,0.06)", borderRadius:12 }}>
          <h3 style={{ fontSize:15, marginBottom:20, fontWeight:600, color:"#37352F" }}>Recent Activity</h3>
          <div style={{ display:"flex", flexDirection:"column", gap:16, flex:1, overflowY:"auto" }}>
            {activities.length === 0 && <div style={{ fontSize:13, color:"#9CA3AF" }}>No activities yet.</div>}
            {activities.slice(0, 6).map((a: any) => {
              const m = getMember(a.memberId);
              return (
                <div key={a.id} style={{ display:"flex", gap:12, alignItems:"flex-start" }}>
                  <Avatar m={m} size={28} />
                  <div>
                     <p style={{ fontSize:13, color:"#37352F" }}><b>{m?.name.split(' ')[0]}</b> {a.action}</p>
                     <p style={{ fontSize:14, fontWeight:500, color:"#0F172A", marginTop:2 }}>{a.target}</p>
                     <p style={{ fontSize:11, color:"#9CA3AF", marginTop:4 }}>{a.time}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function TasksView({ tasks, fStatus, setFS, fPri, setFP, sort, setSort, isOverdue, getMember, proj, openTask, moveStatus, activePid }: any) {
  return (
    <div style={{ display:"flex", flexDirection:"column", height:"100%" }}>
      <div style={{ display:"flex", gap:16, marginBottom:24, flexWrap:"wrap" }}>
        <div style={{ display:"flex", background:"#F7F7F5", padding:4, borderRadius:8, border:"1px solid rgba(0,0,0,0.06)" }}>
          {["All", ...STATUSES].map((s: string) => (
            <button key={s} onClick={() => setFS(s)} style={{ padding:"6px 14px", borderRadius:6, fontSize:13, fontWeight:600, color: fStatus === s ? "#000" : "#787774", background: fStatus === s ? "#fff" : "transparent", boxShadow: fStatus === s ? "0 1px 2px rgba(0,0,0,0.05)" : "none", transition:"all 0.2s" }}>
              {s}
            </button>
          ))}
        </div>
      </div>
      
      <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
        {tasks.map((task: any) => {
          const p = proj(task.projectId); 
          const m = getMember(task.assigneeId); 
          const ov = isOverdue(task);
          
          return (
            <div key={task.id} onClick={() => openTask(task)} style={{ padding:"16px 20px", display:"flex", alignItems:"center", gap:16, cursor:"pointer", borderBottom:"1px solid rgba(0,0,0,0.06)", opacity: task.status === "Done" ? 0.6 : 1 }} className="sidebar-hover">
              <div onClick={e => { e.stopPropagation(); moveStatus(task.id, task.status === "Done" ? "To Do" : "Done"); }} style={{ width:20, height:20, borderRadius:4, border:`2px solid ${task.status === "Done" ? "#10b981" : "#cbd5e1"}`, background: task.status === "Done" ? "#10b981" : "transparent", display:"flex", alignItems:"center", justifyContent:"center" }}>
                {task.status === "Done" && <Check size={14} color="#fff" strokeWidth={3} />}
              </div>
              <div style={{ flex:1 }}>
                <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:4 }}>
                  <span style={{ fontSize:15, fontWeight:600, textDecoration: task.status === "Done" ? "line-through" : "none", color: "#37352F" }}>{task.title}</span>
                  {ov && <Badge label="Overdue" color="#ef4444" bg="#fef2f2" />}
                </div>
                <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                  <Badge label={task.priority} color={(P_COLOR as any)[task.priority]} bg={(P_BG as any)[task.priority]} />
                  <Badge label={task.status} color={(STATUS_COLOR as any)[task.status]} bg={(STATUS_BG as any)[task.status]} />
                  {!activePid && p && <div style={{ fontSize:12, color:"#787774", fontWeight:500, display:"flex", alignItems:"center", gap:4 }}><Folder size={12}/>{p.name}</div>}
                </div>
              </div>
              <div style={{ display:"flex", alignItems:"center", gap:24 }}>
                {task.dueDate && <span style={{ fontSize:12, color: ov ? "#ef4444" : "#787774", fontWeight:500 }}><Calendar size={14} style={{verticalAlign:"middle", marginRight:4}}/> {task.dueDate}</span>}
                {m && <Avatar m={m} size={28} />}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function BoardView({ tasks, getMember, openTask, moveStatus, dragTask, setDrag, isOverdue, activePid }: any) {
  if (!activePid) return <div style={{padding:20}}>Please select a project to view the board.</div>;
  if (tasks.length === 0) return <EmptyState type="tasks" onAction={() => openTask(null)} />;
  
  return (
    <div style={{ display:"flex", gap:24, height:"100%", overflowX:"auto", paddingBottom:20 }}>
      {STATUSES.map(st => {
        const col = tasks.filter((t: any) => t.status === st);
        return (
          <div key={st} onDragOver={e => e.preventDefault()} onDrop={() => { if(dragTask && dragTask.status !== st) moveStatus(dragTask.id, st); setDrag(null); }} style={{ width:300, minWidth:300, background:"#F7F7F5", borderRadius:8, padding:16, display:"flex", flexDirection:"column" }}>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:16 }}>
              <div style={{ display:"flex", gap:8, alignItems:"center" }}>
                <span style={{ fontWeight:600, fontSize:13, color:"#787774", textTransform:"uppercase" }}>{st}</span>
                <span style={{ background:"rgba(0,0,0,0.06)", padding:"2px 8px", borderRadius:20, fontSize:12, fontWeight:600, color:"#37352F" }}>{col.length}</span>
              </div>
            </div>
            
            <div style={{ flex:1, overflowY:"auto", display:"flex", flexDirection:"column", gap:12 }}>
              {col.map((task: any) => {
                const m = getMember(task.assigneeId);
                const ov = isOverdue(task);
                return (
                  <div key={task.id} draggable onDragStart={() => setDrag(task)} onClick={() => openTask(task)} style={{ background:"#fff", border:"1px solid rgba(0,0,0,0.06)", borderRadius:8, padding:16, cursor:"grab", boxShadow:"0 1px 3px rgba(0,0,0,0.04)" }}>
                    <div style={{ display:"flex", gap:6, marginBottom:10 }}>
                       <Badge label={task.priority} color={(P_COLOR as any)[task.priority]} bg={(P_BG as any)[task.priority]} />
                       {ov && <Badge label="Overdue" color="#ef4444" bg="#fef2f2" />}
                    </div>
                    <div style={{ fontWeight:600, fontSize:14, marginBottom:16, lineHeight:1.4, color:"#37352F" }}>{task.title}</div>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                      {task.dueDate && <span style={{ fontSize:12, color: ov ? "#ef4444" : "#9CA3AF", display:"flex", gap:4, alignItems:"center", fontWeight:500 }}><Calendar size={12} /> {task.dueDate}</span>}
                      {m && <Avatar m={m} size={24} />}
                    </div>
                  </div>
                );
              })}
              <button onClick={() => openTask({ status: st, priority: "Medium" })} style={{ padding:12, borderRadius:8, background:"transparent", color:"#787774", fontWeight:500, fontSize:13, display:"flex", alignItems:"center", gap:6, transition:"background 0.2s", border:"none", cursor:"pointer" }} className="sidebar-hover">
                <Plus size={16} /> New task
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function TeamView({ members, getMember }: any) {
  return (
    <div>
      <h3 style={{ fontSize:15, fontWeight:600, marginBottom:24, color:"#37352F" }}>Collaborator Directory</h3>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill, minmax(280px, 1fr))", gap:20 }}>
         {members.map((m: any) => (
           <div key={m.id} style={{ display:"flex", alignItems:"center", gap:16, padding:"20px", border:"1px solid rgba(0,0,0,0.06)", borderRadius:12 }}>
             <Avatar m={m} size={48} />
             <div>
               <div style={{ fontSize:16, fontWeight:600, color:"#37352F" }}>{m.name}</div>
               <div style={{ fontSize:13, color:"#787774", marginTop:2 }}>{m.email}</div>
             </div>
           </div>
         ))}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════
// MODALS (Notion Overlays)
// ══════════════════════════════════════════════════════════════════════
function TaskModal({ data, projects, members, onSave, onDelete, onClose }: any) {
  const [form, setForm] = useState({ ...data, tags: [...(data.tags || [])] });
  const [tagIn, setTagIn] = useState("");
  const F = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));

  return (
    <Modal title={form.id ? "Edit Task" : "New Task"} onClose={onClose} width={600}>
      <input value={form.title} onChange={e => F("title", e.target.value)} placeholder="Task Title" style={{ fontSize: 24, fontWeight:700, border:"none", borderBottom:"1px solid rgba(0,0,0,0.06)", padding:"0 0 16px", borderRadius:0, marginBottom:24, color:"#37352F" }} />
      <textarea value={form.description || ""} onChange={e => F("description", e.target.value)} placeholder="Add description..." rows={4} style={{ resize: "vertical", border:"none", background:"#FAFAFA", padding:16, marginBottom:24, fontSize:15 }} />
      
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
        <Field label="Project" required>
          <select value={form.projectId || ""} onChange={e => F("projectId", +e.target.value)} style={{background:"#FAFAFA", border:"1px solid rgba(0,0,0,0.06)"}}>
            <option value="" disabled>Select project</option>
            {projects.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </Field>
        <Field label="Assignee">
          <select value={form.assigneeId || ""} onChange={e => F("assigneeId", +e.target.value || null)} style={{background:"#FAFAFA", border:"1px solid rgba(0,0,0,0.06)"}}>
            <option value="">Unassigned</option>
            {members.map((m: any) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </Field>
        <Field label="Status">
          <select value={form.status} onChange={e => F("status", e.target.value)} style={{background:"#FAFAFA", border:"1px solid rgba(0,0,0,0.06)"}}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select>
        </Field>
        <Field label="Priority">
          <select value={form.priority} onChange={e => F("priority", e.target.value)} style={{background:"#FAFAFA", border:"1px solid rgba(0,0,0,0.06)"}}>{PRIORITIES.map(p => <option key={p}>{p}</option>)}</select>
        </Field>
        <Field label="Due date"><input type="date" value={form.dueDate || ""} onChange={e => F("dueDate", e.target.value)} style={{background:"#FAFAFA", border:"1px solid rgba(0,0,0,0.06)"}} /></Field>
      </div>

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 12, paddingTop: 24, marginTop: 12, borderTop: "1px solid rgba(0,0,0,0.06)" }}>
        {form.id && <button type="button" className="btn btn-danger" onClick={() => onDelete(form.id)} style={{ marginRight: "auto" }}>Delete</button>}
        <button type="button" className="btn btn-primary" onClick={() => onSave(form)}>Save</button>
      </div>
    </Modal>
  );
}

function ProjModal({ data, onSave, onDelete, onClose }: any) {
  const [form, setForm] = useState({ ...data });
  const F = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));

  return (
    <Modal title={form.id ? "Project Settings" : "Create Workspace"} onClose={onClose} width={500}>
      <Field label="Workspace Name" required><input value={form.name || ""} onChange={e => F("name", e.target.value)} placeholder="e.g. Acme Roadmap" style={{ fontSize: 16, padding: 14 }} /></Field>
      <Field label="Description"><textarea value={form.description || ""} onChange={e => F("description", e.target.value)} placeholder="What's this workspace about?" rows={3} style={{ resize: "vertical" }} /></Field>
      
      <Field label="Accent Color">
        <div style={{ display: "flex", gap: 12, marginTop: 8 }}>
          {PROJ_COLORS.map(c => (
            <div key={c} onClick={() => F("color", c)} style={{ width: 28, height: 28, borderRadius: 4, background: c, cursor: "pointer", border: `2px solid ${form.color === c ? "#0f172a" : "transparent"}`, transition: "all 0.2s", transform: form.color === c ? "scale(1.15)" : "scale(1)" }} />
          ))}
        </div>
      </Field>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 12, paddingTop: 24, marginTop: 16, borderTop: "1px solid rgba(0,0,0,0.06)" }}>
        {form.id && <button type="button" className="btn btn-danger" onClick={() => onDelete(form.id)} style={{ marginRight: "auto" }}>Delete</button>}
        <button type="button" className="btn btn-primary" onClick={() => onSave(form)}>Initialize</button>
      </div>
    </Modal>
  );
}

function InviteModal({ project, onInvite, onClose, members, getMember }: any) {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");

  const submit = () => {
    if (!email.includes("@")) return setMsg("Enter a valid email.");
    const err = onInvite(project.id, email);
    if (err) setMsg(err);
    else { setMsg("Contributor added successfully!"); setEmail(""); }
  };

  return (
    <Modal title={`Share "${project.name}"`} onClose={onClose} width={450}>
       <p style={{ fontSize:14, color:"#787774", marginBottom:24 }}>
          Invite anyone with a ProjectOS Pro account to collaborate on this workspace.
       </p>
       
       <div style={{ display:"flex", gap:12, marginBottom:24 }}>
          <input value={email} onChange={e => setEmail(e.target.value)} placeholder="Email of existing user" style={{ flex:1 }} />
          <button className="btn btn-primary" onClick={submit}>Invite</button>
       </div>

       {msg && <div style={{ fontSize:13, color: msg.includes("success") ? "#10b981" : "#ef4444", marginBottom:24 }}>{msg}</div>}
       
       <h4 style={{ fontSize:13, fontWeight:600, color:"#9CA3AF", marginBottom:12 }}>CURRENT COLLABORATORS</h4>
       <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
          <div style={{ display:"flex", alignItems:"center", gap:12 }}>
            <Avatar m={getMember(project.ownerId)} size={32} />
            <div>
               <div style={{ fontSize:14, fontWeight:500 }}>{getMember(project.ownerId)?.name} <span style={{fontSize:11, background:"#e0e7ff", color:"#4f46e5", padding:"2px 6px", borderRadius:4, marginLeft:8}}>Owner</span></div>
            </div>
          </div>
          {project.collaboratorIds?.map((id: number) => {
            const m = getMember(id);
            if (!m) return null;
            return (
              <div key={id} style={{ display:"flex", alignItems:"center", gap:12 }}>
                <Avatar m={m} size={32} />
                <div style={{ fontSize:14, fontWeight:500 }}>{m.name}</div>
              </div>
            );
          })}
       </div>
    </Modal>
  )
}
