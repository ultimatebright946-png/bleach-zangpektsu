import React from 'react';
import { createRoot } from 'react-dom/client';
import { ShieldCheck, Users, Flag, Wallet, Headset, Activity, Settings, Search, Bell, ChevronRight } from 'lucide-react';
import './style.css';

const nav = [
  ['Overview', Activity], ['Users', Users], ['Reports', Flag],
  ['Moderation', ShieldCheck], ['Support', Headset], ['Payments (view only)', Wallet],
  ['Audit log', ShieldCheck], ['Settings', Settings]
];
const cards = [
  {label:'Open reports',value:'—',note:'Connect moderation API',icon:Flag},
  {label:'Active users',value:'—',note:'Connect user service',icon:Users},
  {label:'Pending tickets',value:'—',note:'Connect support API',icon:Headset},
  {label:'Payment review',value:'—',note:'Read-only overview',icon:Wallet}
];
function App(){
  const [active,setActive]=React.useState('Overview');
  return <div className="layout">
    <aside className="sidebar">
      <div className="brand"><div className="mark">◉</div><div><b>BYROXIA</b><small>CONTROL CENTER</small></div></div>
      <div className="workspace">PLATFORM <span>● Secure</span></div>
      {nav.map(([name,Icon])=><button key={name} className={`nav ${active===name?'selected':''}`} onClick={()=>setActive(name)}><Icon size={17}/>{name}<ChevronRight size={14}/></button>)}
      <div className="sidebar-bottom"><div className="avatar">C</div><div><b>The Creator</b><small>Owner account · verified by API</small></div></div>
    </aside>
    <main className="main">
      <header><div className="crumb">Byroxia <span>/</span> {active}</div><div className="head-actions"><button className="iconbtn"><Search size={18}/></button><button className="iconbtn"><Bell size={18}/></button><span className="pill">CONTROL PANEL</span></div></header>
      <section className="welcome"><div><div className="eyebrow">BYROXIA TECHNOLOGY</div><h1>{active === 'Overview' ? 'Command center' : active}</h1><p>Manage the ecosystem with verified roles, scoped permissions, and traceable actions.</p></div><div className="secure"><ShieldCheck size={18}/> Server-authorized access</div></section>
      <section className="cards">{cards.map(({label,value,note,icon:Icon})=><article className="card" key={label}><div className="cardtop"><span>{label}</span><Icon size={19}/></div><strong>{value}</strong><small>{note}</small></article>)}</section>
      <section className="grid">
        <article className="panel"><div className="panelhead"><div><h2>Access & roles</h2><p>Permission model overview</p></div><span className="badge">RBAC</span></div>
          {['Creator — full ownership','Global Moderator — community scope','RPG Moderator — game scope','Support Moderator — ticket scope','Website Moderator — content scope'].map((x,i)=><div className="role" key={x}><span className={`dot d${i}`}></span><span>{x}</span><span className="scope">Defined server-side</span></div>)}
        </article>
        <article className="panel"><div className="panelhead"><div><h2>Recent activity</h2><p>Audit events will appear here</p></div><span className="badge">AUDIT</span></div>
          <div className="empty"><ShieldCheck size={28}/><b>No connected audit feed</b><span>Mount the moderation API and populate this panel with real audit records.</span></div>
        </article>
      </section>
      <footer>BYROXIA × THE NARRATOR <span>Phase 4 · Dashboard interface module</span></footer>
    </main>
  </div>
}
createRoot(document.getElementById('root')).render(<App/>);
