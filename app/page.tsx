// Copyright (c) 2026 Dré Van Wyk - All Rights Reserved.
// SIM WORTH - Proprietary Software.
// Unauthorized copying, forking, or redistribution is prohibited.
"use client";
import React, { useState, useEffect, useRef } from "react";
import { createClient } from "@supabase/supabase-js";
import { isNotificationSoundMuted, setNotificationSoundMuted, shouldPlaySound, playNotificationSound } from "../lib/notification-sound";

const supabase = createClient(
process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co",
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key", {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  }
});
// SAFE ERROR HELPER ONLY - no monkey-patching, no window at build time
// RLS in Supabase already protects profiles, so we don't strip select() here.
const showSafeError = (friendlyMsg: string, error?: any) => {
  if (error) console.log("[SIM-WORTH-ERROR]", error);
  if (typeof window !== "undefined") window.alert(friendlyMsg);
};

type Product = { id: string; img: string; price: number; oldPrice: number; owner_email?: string; owner_handle?: string; title?: string; status?: string; views?: number; likes?: number; city?: string; city_display?: string; };
// ===== POLICY PLANS - SINGLE SOURCE OF TRUTH =====
const POLICY_PLANS = {
  GOLD: { label:"Gold Plan", signup:600, monthly:100, payout:10000, maxMembers:30, status:"LIVE" },
  SILVER: { label:"$ilver Plan", signup:300, monthly:50, payout:5000, maxMembers:60, status:"LIVE", upgradeFee:400 },
  BRONZE: { label:"Brons Plan", signup:120, monthly:20, payout:0, maxMembers:90, status:"LIVE", covers:"Funeral tent, chairs and pots only" },
} as const;

// Personal information is stored only in personal_info.data, never in profiles.
const PERSONAL_FIELDS: Record<string, any[]> = {
  me: [
    {key:"identity",label:"👤 I Identify As",privacy:"public",options:["Alpha Male","Beta Male","Sigma Male","Man","Male","Woman","Female","Boy","Girl","Lady","Gentleman","Teen","Adult","Elder","King","Queen","Prince","Princess","Emperor","Empress","Chief","Boss","CEO","Hustler","Builder","Legend","Millionaire","Billionaire","Mother","Father","Mama","Baba","Gogo","Mkhulu","Husband","Wife","Brother","Sister","Auntie","Uncle","Cousin","Son","Daughter","Bra","Sisi","Indoda","Pastor","Priest","Deacon","Prophet","Apostle","Bishop","Reverend","Imam","Rabbi","Sangoma","Inyanga","Christian","Muslim","Straight Tomboy","Gay Tomboy","Trans Male","Trans Female","Soft Girl","Baddie","Gentle Giant","Introvert","Extrovert","Loner","Nerd","Geek","Gamer","Clown","Savage","Idiot","Weirdo","Ghost","Alien","Robot"]},
    {key:"sexuality",label:"❤️ Sexuality",privacy:"private",options:["Straight","Gay","Lesbian","Bisexual","Asexual","Pansexual","Prefer not to say"]},
    {key:"relationship",label:"💍 Relationship",privacy:"public",options:["Single","Dating","Engaged","Married","Divorced","Widowed","It's Complicated","Prefer not to say"]},
    {key:"languages",label:"🗣️ Languages",privacy:"public",multi:true,options:["English","isiZulu","isiXhosa","Afrikaans","Sesotho","Setswana","Sepedi","Xitsonga","siSwati","Tshivenda","isiNdebele","Shona","Portuguese","French"]},
    {key:"hometown",label:"🏠 Hometown",privacy:"friends",text:true,options:["Johannesburg","Pretoria","Durban","Cape Town","Soweto","Polokwane","Mbombela","Bloemfontein","Gqeberha","East London"]},
    {key:"religion",label:"🙏 Religion",privacy:"friends",options:["Christian","Muslim","Hindu","Jewish","Traditional African","Atheist","Agnostic","Spiritual","Prefer not to say"]},
    {key:"virgin",label:"🔒 Virgin",privacy:"private",adult:true,options:["Yes","No","Prefer not to say"]},
    {key:"body_count",label:"🔒 Body Count",privacy:"private",adult:true,options:["0","1","2","3-5","6-10","11-20","20+","Prefer not to say"]}
  ],
  health: [
    {key:"blood_type",label:"🩸 Blood Type",privacy:"private",options:["O+","O-","A+","A-","B+","B-","AB+","AB-","Don't Know"]},
    {key:"allergies",label:"🤧 Allergies",privacy:"private",multi:true,options:["Peanuts","Milk","Eggs","Seafood","Bee Stings","Penicillin","Dust","Pollen","Latex","None"]},
    {key:"conditions",label:"🏥 Conditions",privacy:"private",multi:true,options:["Asthma","Diabetes","High Blood Pressure","Epilepsy","Heart Condition","HIV","TB","Arthritis","None","Prefer not to say"]},
    {key:"medication",label:"💊 On Medication",privacy:"private",options:["Yes","No","Prefer not to say"]},
    {key:"disability",label:"♿ Disability",privacy:"private",options:["None","Physical","Visual","Hearing","Learning","Prefer not to say"]},
    {key:"mental_health",label:"🧠 Mental Health",privacy:"private",multi:true,options:["Depression","Anxiety","Bipolar","PTSD","ADHD","Autism","None","Prefer not to say"]},
    {key:"smoking",label:"🚬 Smoking",privacy:"private",options:["Never","Sometimes","Daily","Quit"]},
    {key:"alcohol",label:"🍺 Alcohol",privacy:"private",options:["Never","Sometimes","Weekends","Daily","Quit"]},
    {key:"organ_donor",label:"❤️ Organ Donor",privacy:"private",options:["Yes","No","Undecided"]},
    {key:"emergency_contact",label:"🚨 Emergency Contact",privacy:"private",text:true,forcePrivate:true}
  ],
  sizes: [
    {key:"height",label:"📏 Height",privacy:"friends",options:["140-149cm","150-159cm","160-169cm","170-179cm","180-189cm","190-199cm","200cm+"]},
    {key:"weight",label:"⚖️ Weight",privacy:"private",options:["40-49kg","50-59kg","60-69kg","70-79kg","80-89kg","90-99kg","100-119kg","120-149kg","150kg+"]},
    {key:"shoe_size",label:"👟 Shoe Size UK",privacy:"friends",options:["3","4","5","6","7","8","9","10","11","12","13","14","15"]},
    {key:"shirt_size",label:"👕 Shirt Size",privacy:"friends",options:["XS","S","M","L","XL","XXL","XXXL"]},
    {key:"pants_size",label:"👖 Pants/Waist",privacy:"friends",options:["28","30","32","34","36","38","40","42","44","46+"]},
    {key:"dress_size",label:"👗 Dress Size",privacy:"friends",options:["XS","S","M","L","XL","XXL","XXXL"]},
    {key:"hat_size",label:"🧢 Hat Size",privacy:"friends",options:["S","M","L","XL","One Size"]},
    {key:"ring_size",label:"💍 Ring Size",privacy:"friends",options:["A","B","C","D","E","F","G","H","I","J","K","L","M","N","O","P","4","5","6","7","8","9","10","11","12","13"]},
    {key:"glove_size",label:"🧤 Glove Size",privacy:"friends",options:["S","M","L","XL"]}
  ],
  dates: [
    {key:"date_of_birth",label:"🎂 Date of Birth",privacy:"friends",date:true},
    {key:"anniversary",label:"💍 Anniversary",privacy:"friends",date:true},
    {key:"wedding_date",label:"👰 Wedding Date",privacy:"private",date:true},
    {key:"started_work",label:"💼 Started Working",privacy:"private",date:true},
    {key:"quit_smoking_date",label:"🚬 Quit Smoking",privacy:"private",date:true},
    {key:"sober_since",label:"🍺 Sober Since",privacy:"private",date:true},
    {key:"licence_expiry",label:"🚗 Licence Expiry",privacy:"private",date:true},
    {key:"passport_expiry",label:"🛂 Passport Expiry",privacy:"private",date:true}
  ]
};
const PERSONAL_PRIVACY = [{value:"public",label:"🌍",title:"Public"},{value:"friends",label:"👨‍👩‍👧",title:"Friends & Family"},{value:"private",label:"🔒",title:"Only Me"}] as const;

// ===== No.3 AD TIMER =====
type AdMap = { [id: string]: string };
const readAdMap = (): AdMap => { try { if(typeof window==="undefined") return {}; return JSON.parse(localStorage.getItem("sim_ad_expiry") || "{}"); } catch { return {}; } };
const saveAdMap = (m: AdMap) => { try { if(typeof window==="undefined") return; localStorage.setItem("sim_ad_expiry", JSON.stringify(m)); } catch {} };

type HeaderProps = {
  avatarPreview: string; totalWorth: number; onAvatarClick: () => void; myUserId: string; myHandle: string; displayName?: string;
  userLocation?: string; userLat?: string; userLng?: string; streetAddress?: string; suburb?: string; city?: string;
  payLink?: string; payHandle?: string; payMethod?: string; profileStatus?: string;
  skills?: string[];
  onSettingsClick: () => void;
  onCountClick?: () => void;
  onNotesClick?: () => void;
  onAddressBookClick?: () => void;
};

// ===== TOP ONLY — logos / avatar / 4 buttons — NO name in here =====
function HeaderTop({ avatarPreview, totalWorth, onAvatarClick, myHandle, displayName, userLocation, userLat, userLng, streetAddress, suburb, city, payLink, payHandle, payMethod, profileStatus, skills, onSettingsClick, onCountClick, onNotesClick, onBancClick, onAddressBookClick, isMyProfile }: HeaderProps & { onBancClick?: () => void; onAddressBookClick?: () => void; isMyProfile?: boolean }) {
  const handlePayMe = () => {
    // MY profile: $IM Banc logo + button = open 4-button $IM Banc room
    if (isMyProfile && onBancClick) { onBancClick(); return; }
    // OTHER people's profile: still Pay Me to pay them
    if (payLink && payLink.startsWith("http")) { window.open(payLink, '_blank'); return; }
    if (payHandle) { window.open(`https://pay.capitecbank.co.za/${payHandle}`, '_blank'); return; }
    alert("Go to Edit Profile > Setup Pay Me!");
  };
  const handleVisitMe = () => {
  const finalAddress = streetAddress && suburb ? `${streetAddress}, ${suburb}, ${city}` : userLocation;
  if (!finalAddress) {
    return alert("No address saved for this profile.\n\n Add your address in $ettings");
  }
  // FORCE $IM Maps only - send STREET NAME straight, no lat/lng, no converting, no Google
  const q = encodeURIComponent(finalAddress);
  const packages = ["app.organicmaps.web.debug", "app.organicmaps"];
  let attempt = 0;
  const launchNext = () => {
    if (attempt >= packages.length) {
      window.location.href = `geo:0,0?q=${q}`;
      return;
    }
    const pkg = packages[attempt++];
    let opened = false;
    const onHide = () => { opened = true; };
    document.addEventListener("visibilitychange", onHide, { once: true });
    window.addEventListener("blur", onHide, { once: true });
    window.location.href = `intent://maps?q=${q}#Intent;action=android.intent.action.VIEW;package=${pkg};scheme=geo;end`;
    setTimeout(() => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("blur", onHide);
      if (!opened) launchNext();
    }, 900);
  };
  launchNext();
};
  const getProfileBadge = (status?: string) => {
    if (status === "searching" || status === "sold") return { text: "$earching ♥️", color: "white", bg: "#ff4444" };
    if (status === "taken" || status === "not_for_sale") return { text: "Taken 💍", color: "white", bg: "#555" };
    return { text: "FREE! 💚", color: "black", bg: "#00ff88" };
  };
  const badge = getProfileBadge(profileStatus);
  return (
    <div style={{background:"black", padding:"10px 10px 14px 10px", overflow:"visible"}}>
      <div style={{display:"flex", justifyContent:"space-between", alignItems:"flex-start"}}>
        <div style={{textAlign:"center"}}>
          <img src="/sim_banc.png" onClick={handlePayMe} style={{width:"85px", height:"85px", objectFit:"contain", cursor:"pointer"}} alt="banc"/>
          <div onClick={handlePayMe} style={{marginTop:"5px", border:"1px solid gold", color:"gold", padding:"4px 10px", borderRadius:"20px", fontSize:"10px", cursor:"pointer", background: payHandle || payLink ? "#1a1a00" : "black"}}>{isMyProfile ? "$IM ₿anc" : "Pay Me"}</div>
        </div>
        <div style={{textAlign:"center", display:"flex", flexDirection:"column", alignItems:"center", position:"relative"}}>
          <div style={{position:"relative"}}>
  <img src={avatarPreview} onClick={onAvatarClick} style={{width:"95px", height:"95px", borderRadius:"50%", border:"3px solid gold", objectFit:"cover", cursor:"pointer", filter: profileStatus==="sold" ? "grayscale(60%)" : "none"}} alt="avatar"/>
  <div style={{position:"absolute", bottom:"-8px", left:"50%", transform:"translateX(-50%)", background: badge.bg, color: badge.color, fontSize:"7px", fontWeight:"900", padding:"3px 8px", borderRadius:"12px", whiteSpace:"nowrap", border:"1px solid #222"}}>{badge.text}</div>
  
</div>
        </div>
        <div style={{textAlign:"center"}}>
          <img src="/sim_maps.png" onClick={()=>{ if(onAddressBookClick) onAddressBookClick(); }} style={{width:"85px", height:"85px", objectFit:"contain", cursor:"pointer"}} alt="maps"/>
<div onClick={()=>{ if(onAddressBookClick) onAddressBookClick(); }} style={{marginTop:"5px", border:"1px solid gold", color:"gold", padding:"4px 10px", borderRadius:"20px", fontSize:"10px", cursor:"pointer", background: "#1a1a00"}}>Addre$$</div>
        </div>
      </div>
      <div style={{display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:"8px", marginTop:"10px", padding:"0 4px"}}>
  <button onClick={onCountClick} style={{width:"88px", height:"72px", minWidth:"88px", maxWidth:"88px", minHeight:"72px", maxHeight:"72px", flexShrink:0, boxSizing:"border-box", appearance:"none", WebkitAppearance:"none", margin:0, fontFamily:"inherit", background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"14px", padding:"10px 6px", fontWeight:"900", fontSize:"11px", cursor:"pointer", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:"4px", lineHeight:"1.1", textAlign:"center", overflow:"hidden"}}><span style={{fontSize:"20px", lineHeight:"1"}}>🧮</span><span style={{whiteSpace:"nowrap"}}>COUNT$</span></button>
  <button onClick={onSettingsClick} style={{width:"88px", height:"72px", minWidth:"88px", maxWidth:"88px", minHeight:"72px", maxHeight:"72px", flexShrink:0, boxSizing:"border-box", appearance:"none", WebkitAppearance:"none", margin:0, fontFamily:"inherit", background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"14px", padding:"10px 6px", fontWeight:"900", fontSize:"11px", cursor:"pointer", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:"4px", lineHeight:"1.1", textAlign:"center", overflow:"hidden"}}><span style={{fontSize:"20px", lineHeight:"1"}}>⚙️</span><span style={{whiteSpace:"nowrap"}}>$ETTING$</span></button>
  <button onClick={onNotesClick} style={{width:"88px", height:"72px", minWidth:"88px", maxWidth:"88px", minHeight:"72px", maxHeight:"72px", flexShrink:0, boxSizing:"border-box", appearance:"none", WebkitAppearance:"none", margin:0, fontFamily:"inherit", background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"14px", padding:"10px 6px", fontWeight:"900", fontSize:"11px", cursor:"pointer", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:"4px", lineHeight:"1.1", textAlign:"center", overflow:"hidden"}}><span style={{fontSize:"20px", lineHeight:"1"}}>📝</span><span style={{whiteSpace:"nowrap"}}>NOTE$</span></button>
</div>
    </div>
  );
}

// ===== NAME ONLY — the anchor — never moves in the swap =====
function HeaderName({ displayName, myHandle, skills }: { displayName?: string; myHandle: string; skills?: string[] }) {
  return (
    <div style={{textAlign:"center", marginTop:"-6px", background:"black", padding:"0 10px 2px"}}>
      <div style={{color:"gold", fontWeight:"900", fontSize:"16px"}}>{displayName || "@"+myHandle}</div>
      <div style={{color:"#888", fontSize:"12px"}}>@{myHandle}</div>
      {skills && skills.length > 0 && <div style={{display:"flex", gap:"5px", justifyContent:"center", flexWrap:"wrap", marginTop:"5px"}}>{skills.map((s,i)=>(<span key={i} style={{background:"#1a1a00", border:"1px solid #D4AF37", color:"#D4AF37", fontSize:"9px", fontWeight:"700", padding:"3px 8px", borderRadius:"12px"}}>{s}</span>))}</div>}
    </div>
  );
}

// ===== OLD NAME — keeps everything else working exactly as before =====
function WatermarkHeader({ avatarPreview, totalWorth, onAvatarClick, myHandle, displayName, userLocation, userLat, userLng, streetAddress, suburb, city, payLink, payHandle, payMethod, profileStatus, skills, onSettingsClick, onCountClick, onNotesClick, onBancClick, onAddressBookClick, isMyProfile }: HeaderProps & { onBancClick?: () => void; onAddressBookClick?: () => void; isMyProfile?: boolean }) {
  return (
    <>
      <HeaderTop avatarPreview={avatarPreview} totalWorth={totalWorth} onAvatarClick={onAvatarClick} myHandle={myHandle} displayName={displayName} userLocation={userLocation} userLat={userLat} userLng={userLng} streetAddress={streetAddress} suburb={suburb} city={city} payLink={payLink} payHandle={payHandle} payMethod={payMethod} profileStatus={profileStatus} skills={skills} onSettingsClick={onSettingsClick} onCountClick={onCountClick} onNotesClick={onNotesClick} onBancClick={onBancClick} onAddressBookClick={onAddressBookClick} isMyProfile={isMyProfile} />
      <HeaderName displayName={displayName} myHandle={myHandle} skills={skills} />
    </>
  );
}

function WorthNotepad({ myUserId, onClose }: { myUserId: string; onClose: () => void }) {
  const [notes, setNotes] = useState<any[]>([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [activeId, setActiveId] = useState<any>(null);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showSaved, setShowSaved] = useState(false);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState<string|null>(null);
  const recognitionRef = useRef<any>(null);
  const baseRef = useRef("");
  const committedRef = useRef("");
  const wantListenRef = useRef(false);
  const speechErrorsRef = useRef(0);
  const speechRestartTimerRef = useRef<any>(null);
  const contentLiveRef = useRef("");
  const savedSnapshotRef = useRef("");
  const [showSaveConfirm, setShowSaveConfirm] = useState(false);
  const requestCloseRef = useRef<()=>void>(()=>{});
  const isDirty = JSON.stringify({title, content, activeId}) !== savedSnapshotRef.current && !!(title.trim() || content.trim());
  useEffect(() => { contentLiveRef.current = content; }, [content]);
  const snapshotNote = (t:string, c:string, id:any) => { savedSnapshotRef.current = JSON.stringify({title:t, content:c, activeId:id}); };
  const safeNotes = Array.isArray(notes) ? notes : [];
  const normalizeNotes = (value: any): any[] => Array.isArray(value)
    ? value.filter((n: any) => n && typeof n === "object").map((n: any) => ({
        ...n,
        title: typeof n.title === "string" ? n.title : "",
        content: typeof n.content === "string" ? n.content : ""
      }))
    : [];

  useEffect(() => {
    (window as any).__simNotesBack = () => requestCloseRef.current();
    void loadNotes();
    return () => {
      delete (window as any).__simNotesBack;
      wantListenRef.current = false;
      try { const SR=(window as any).Capacitor?.Plugins?.SpeechRecognition; SR?.stop?.(); } catch {}
      try { recognitionRef.current?.stop?.(); } catch {}
      if (speechRestartTimerRef.current) clearTimeout(speechRestartTimerRef.current);
    };
  }, []);
  // APK: preload voices, Android loads them late. Voice preload must never block Notepad.
  useEffect(() => {
    try {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.getVoices();
        window.speechSynthesis.onvoiceschanged = () => {
          try { window.speechSynthesis.getVoices(); } catch (e) { console.log("Voice preload failed", e); }
        };
      }
    } catch (e) { console.log("Voice preload failed", e); }
  }, []);

  async function loadNotes() {
    const loadOfflineNotes = (): any[] => {
      try {
        const cached = JSON.parse(localStorage.getItem("worth_notes_offline") || "[]");
        return normalizeNotes(cached);
      } catch (e) {
        console.log("Offline Worth Notes cache is invalid", e);
        return [];
      }
    };
    try {
      const { data, error } = await supabase.from("worth_notes").select("*").eq("user_id", myUserId).order("updated_at", { ascending: false });
      if (error) throw error;
      if (Array.isArray(data) && data.length > 0) {
        const validNotes = normalizeNotes(data);
        setNotes(validNotes);
        try { localStorage.setItem("worth_notes_offline", JSON.stringify(validNotes)); } catch (e) { console.log("Could not cache Worth Notes", e); }
      } else {
        setNotes(loadOfflineNotes());
      }
      snapshotNote("", "", null);
    } catch (e) {
      console.log("Worth Notes cloud load failed; using offline notes", e);
      setNotes(loadOfflineNotes());
      snapshotNote("", "", null);
    }
  }

  async function saveNote() {
    if (!content.trim() && !title.trim()) return;
    const payload: any = { title: title || "Untitled Note", content, user_id: myUserId, updated_at: new Date().toISOString() };
    const currentNotes = Array.isArray(notes) ? normalizeNotes(notes) : [];
    let newNotes: any[] = currentNotes;
    if (activeId && !String(activeId).startsWith("local_")) {
      newNotes = currentNotes.map(n => n.id === activeId ? { ...n, ...payload } : n);
      await supabase.from("worth_notes").update(payload).eq("id", activeId);
    } else {
      const { data } = await supabase.from("worth_notes").insert(payload).select().single();
      if (data) { newNotes = [normalizeNotes([data])[0], ...currentNotes]; setActiveId(data.id); }
      else { const tempId = "local_" + Date.now(); newNotes = [{ id: tempId, ...payload }, ...currentNotes]; setActiveId(tempId); }
    }
    setNotes(newNotes);
    const savedId = activeId || newNotes[0]?.id || null;
    snapshotNote(title, content, savedId);
    try { localStorage.setItem("worth_notes_offline", JSON.stringify(newNotes)); } catch (e) { console.log("Could not cache saved Worth Note", e); }
    alert("💾 Saved to Worth Cloud + Offline");
  }

  const stopNoteListening = () => {
    wantListenRef.current = false;
    if (speechRestartTimerRef.current) clearTimeout(speechRestartTimerRef.current);
    try { const SR=(window as any).Capacitor?.Plugins?.SpeechRecognition; if(typeof SR?.stop === "function") void SR.stop(); else if(typeof SR?.stopListening === "function") void SR.stopListening(); } catch {}
    try { recognitionRef.current?.stop?.(); } catch {}
    try { (window as any).__micStream?.getTracks().forEach((t:any)=>t.stop()); (window as any).__micStream=null; } catch {}
    setIsListening(false);
  };
  const requestClose = () => {
    if (isDirty) { setShowSaveConfirm(true); return; }
    stopNoteListening();
    onClose();
  };
  requestCloseRef.current = requestClose;
  const saveAndClose = async () => {
    try { await saveNote(); if (title.trim() || content.trim()) { stopNoteListening(); setShowSaveConfirm(false); onClose(); } }
    catch (e:any) { alert(e?.message || "Could not save note"); }
  };

  async function deleteNote(id: any) {
    const remainingNotes = (Array.isArray(notes) ? normalizeNotes(notes) : []).filter(n => n.id !== id);
    setNotes(remainingNotes);
    try { localStorage.setItem("worth_notes_offline", JSON.stringify(remainingNotes)); } catch (e) { console.log("Could not cache Worth Notes after delete", e); }
    if (!String(id).startsWith("local_")) {
      try { await supabase.from("worth_notes").delete().eq("id", id); } catch (e) { console.log("Could not delete cloud Worth Note", e); }
    }
    if (activeId === id) { setActiveId(null); setTitle(""); setContent(""); }
  }
  // ===== No.8 - RECEIPT TEMPLATE + SHARE + PDF + IMAGE =====
  const [showReceipt, setShowReceipt] = useState(false);
  const [rSeller, setRSeller] = useState("");
  const [rBuyer, setRBuyer] = useState("");
  const [rItem, setRItem] = useState("");
  const [rPrice, setRPrice] = useState("");
  const [rMethod, setRMethod] = useState("Cash");
  const [rDate, setRDate] = useState(new Date().toISOString().slice(0,10));

  const buildReceiptText = () => {
    const line = "----------------------------------------";
    return `🧾 $IM WORTH - RECEIPT\n${line}\nDate: ${rDate || new Date().toLocaleDateString()}\nSeller: ${rSeller || "________________"}\nBuyer: ${rBuyer || "________________"}\nItem: ${rItem || "________________"}\nPrice: R${rPrice || "0.00"}\nPayment: ${rMethod}\n${line}\nSeller Signature: ________________\nBuyer Signature: ________________\n\nThank you for shopping on $IM Worth! 🏆`;
  };

  const insertReceipt = () => {
    const txt = buildReceiptText();
    setContent((prev:any)=> (prev ? prev + "\n\n" + txt : txt));
    setTitle((prev:any)=> prev || `Receipt - ${rItem || "Item"}`);
    setShowReceipt(false);
  };

  const getShareText = (t:string, c:string) => `📝 ${t || "Worth Note"}\n\n${c || ""}\n\n— Sent from $IM Worth`;

  const shareNote = async (t:string, c:string) => {
    const text = getShareText(t, c);
    try {
      if ((navigator as any).share) { await (navigator as any).share({ title: t || "Worth Note", text }); return; }
    } catch {}
    try { await navigator.clipboard.writeText(text); alert("📋 Copied! Paste it anywhere to share"); }
    catch { window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank"); }
  };

  const saveAsPDF = (t:string, c:string) => {
    const w = window.open("", "_blank");
    if (!w) return alert("Allow popups bro, then try PDF again");
    w.document.write(`<html><head><title>${t || "Worth Note"}</title></head><body style="font-family:Arial;padding:40px;color:#111"><h1 style="color:#B8860B">📝 ${t || "Worth Note"}</h1><hr/><pre style="white-space:pre-wrap;font-family:Arial;font-size:16px;line-height:1.6">${c.replace(/</g,"&lt;")}</pre><hr/><p style="color:#888">Sent from $IM Worth • ${new Date().toLocaleString()}</p></body></html>`);
    w.document.close(); setTimeout(()=> w.print(), 300);
  };

    const saveAsImage = async (t:string, c:string) => {
    const full = `${t || "Worth Note"}\n\n${c || ""}\n\n— $IM Worth • ${new Date().toLocaleString()}`;
    const W = 900, pad = 60, lineH = 30;
    const words = full.split("\n");
    const lines: string[] = [];
    words.forEach((para:any)=>{
      let cur = "";
      para.split(" ").forEach((wd:any)=>{
        if ((cur + " " + wd).length > 52) { lines.push(cur); cur = wd; } else cur = cur ? cur + " " + wd : wd;
      });
      lines.push(cur);
    });
    const H = pad*2 + lines.length * lineH + 40;
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const ctx:any = cv.getContext("2d");
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0,0,W,H);
    ctx.fillStyle = "#B8860B"; ctx.fillRect(0,0,W,10);
    ctx.fillStyle = "#111"; ctx.font = "bold 32px Arial";
    lines.forEach((ln:string, i:number)=>{
      ctx.fillStyle = i===0 ? "#B8860B" : "#111";
      ctx.font = i===0 ? "bold 32px Arial" : "22px Arial";
      ctx.fillText(ln, pad, pad + 30 + i*lineH);
    });
        const fileName = `Worth_Note_${Date.now()}.png`;
    const blob = await new Promise<Blob|null>((res)=> cv.toBlob((b:any)=> res(b), "image/png"));
    if (blob) { await saveFileToPhone(blob, fileName); alert("🖼️ Image saved! ✅"); }
  };
    // ===== No.9 - SAVE TO PHONE STORAGE (APK + WEB) =====
  const saveFileToPhone = async (blob:Blob, fileName:string) => {
    try {
      const Cap:any = (window as any).Capacitor;
      const FS = Cap?.Plugins?.Filesystem;
if (Cap?.isNativePlatform?.() && FS) {
  const base64 = await new Promise<string>((res, rej)=>{
    const r = new FileReader(); r.onload = ()=> res(String(r.result).split(",")[1]); r.onerror = rej; r.readAsDataURL(blob);
  });
  // DIRECT SAVE — no Share sheet, no browser
  // PDFs / txt go to Documents, images go to Pictures so Gallery sees them
  const isImage = /\.(png|jpg|jpeg|webp)$/i.test(fileName);
  const dir = isImage ? "PICTURES" : "DOCUMENTS";
  await FS.writeFile({ path: fileName, data: base64, directory: dir, recursive: true });
  alert("✅ Saved!\n\n" + (isImage ? "Gallery > Pictures" : "Files > Documents") + " > " + fileName);
  return true;
}
    } catch(e){ console.log("phone save failed, web fallback", e); }
    // WEB FALLBACK
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = fileName;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=> URL.revokeObjectURL(url), 1000);
    return false;
  };
  // ===== READ ALOUD - APK + WEB =====
  async function speak() {
    if (isSpeaking) {
      try { (window as any).Capacitor?.Plugins?.TextToSpeech?.stop(); } catch {}
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      setIsSpeaking(false); return;
    }
    const text = `${title}. ${content}`.trim();
    if (!text || text === ".") return alert("Type something first bro, nothing to read!");
    setIsSpeaking(true);

    // 1) APK NATIVE - Capacitor TextToSpeech
    try {
      const TTS = (window as any).Capacitor?.Plugins?.TextToSpeech;
      if (TTS) { await TTS.speak({ text, lang: "en-US", rate: 1.0, pitch: 1.0, volume: 1.0 }); setIsSpeaking(false); return; }
    } catch (e) { console.log("TextToSpeech plugin failed; using web speech fallback", e); }

    // 2) WEB FALLBACK - never block on voices
    try {
      if (!("speechSynthesis" in window)) { setIsSpeaking(false); return alert("Read Aloud needs Capacitor TTS in APK - see step 2 below"); }
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "en-US"; utter.rate = 1; utter.pitch = 1; utter.volume = 1;
      const voices = window.speechSynthesis.getVoices();
      const english = voices.find(v => v.lang.startsWith("en")) || voices[0];
      if (english) utter.voice = english;
      utter.onend = () => setIsSpeaking(false);
      utter.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utter);
    } catch (e) {
      console.log("Web speech fallback failed", e);
      setIsSpeaking(false);
      alert("Read Aloud is unavailable on this device.");
    }
  }

  // ===== SPEAK TO TEXT - APK + WEB =====
    async function toggleListen() {
    if (wantListenRef.current || isListening) { stopNoteListening(); return; }
    wantListenRef.current = true;
    speechErrorsRef.current = 0;
    const startNative = async () => {
      const SR = (window as any).Capacitor?.Plugins?.SpeechRecognition;
      if (!SR) return false;
      let perm:any = null;
      try { perm = await SR.checkPermissions(); } catch {}
      if (perm?.speechRecognition !== "granted") { try { perm = await SR.requestPermissions(); } catch (e:any) { console.log("STT perm request failed", e); } }
      if (perm?.speechRecognition !== "granted") { wantListenRef.current=false; alert("Mic blocked.\n\nGo to: Settings > Apps > SIM Worth > Permissions > Microphone = Allow"); return true; }
      try { await SR.removeAllListeners(); } catch {}
      if (!committedRef.current) committedRef.current = contentLiveRef.current || content;
      baseRef.current = committedRef.current;
      if (typeof SR.addListener === "function") {
        SR.addListener("partialResults", (d:any) => {
          if (!wantListenRef.current) return;
          const heard = (d.matches || []).join(" ");
          const next = committedRef.current + (committedRef.current && !committedRef.current.endsWith(" ") ? " " : "") + heard;
          contentLiveRef.current = next; setContent(next);
        });
        SR.addListener("listeningState", (d:any) => {
          if (d?.status === "stopped" && wantListenRef.current) {
            const current = contentLiveRef.current || content;
            committedRef.current = current;
            baseRef.current = current;
            scheduleNativeRestart();
          } else if (d?.status === "stopped" && !wantListenRef.current) setIsListening(false);
          else if (d?.status === "started") setIsListening(true);
        });
      }
      try {
        if (typeof SR.start === "function") {
          const res:any = await SR.start({ language:"en-US", maxResults:5, prompt:"Speak your idea...", partialResults:true, popup:false });
          if (res?.matches?.length && wantListenRef.current) {
            const heard=res.matches.join(" "); const next=committedRef.current+(committedRef.current&&!committedRef.current.endsWith(" ")?" ":"")+heard;
            contentLiveRef.current=next; setContent(next);
          }
        } else if (typeof SR.startListening === "function") await SR.startListening({language:"en-US",maxResults:5,prompt:"Speak your idea...",partialResults:true,popup:false});
        else throw new Error("SpeechRecognition plugin has no start method");
        speechErrorsRef.current = 0;
        setIsListening(true); return true;
      } catch(e:any) {
        speechErrorsRef.current++;
        throw e;
      }
    };
    const scheduleNativeRestart = (lastError?:any) => {
      if (!wantListenRef.current) return;
      if (speechErrorsRef.current >= 5) { wantListenRef.current=false; setIsListening(false); alert("Speech recognition stopped after repeated errors: " + String(lastError?.message || lastError || "unknown speech error")); return; }
      if (speechRestartTimerRef.current) clearTimeout(speechRestartTimerRef.current);
      speechRestartTimerRef.current = setTimeout(async () => {
        if (!wantListenRef.current) return;
        try { await startNative(); }
        catch (e:any) { scheduleNativeRestart(e); }
      }, 300);
    };
    try {
      const nativeSR=(window as any).Capacitor?.Plugins?.SpeechRecognition;
      if (nativeSR) { committedRef.current=contentLiveRef.current || content; await startNative(); return; }
    } catch(e:any) { if (wantListenRef.current) scheduleNativeRestart(e); return; }
    const WebSR:any=(window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!WebSR) { wantListenRef.current=false; return alert("SPEAK needs the APK plugin. Web speech does not work inside the APK WebView."); }
    try {
      if (navigator.mediaDevices?.getUserMedia) { const stream=await navigator.mediaDevices.getUserMedia({audio:true}); (window as any).__micStream=stream; }
      committedRef.current=contentLiveRef.current || content;
      const rec=new WebSR(); rec.continuous=true; rec.interimResults=true; rec.lang="en-US";
      rec.onresult=(e:any)=>{let interim="",finalText="";for(let i=0;i<e.results.length;i++){if(e.results[i].isFinal)finalText+=e.results[i][0].transcript;else interim+=e.results[i][0].transcript;}if(finalText){committedRef.current+= (committedRef.current&&!committedRef.current.endsWith(" ")?" ":"")+finalText.trim();}const next=committedRef.current+(interim? (committedRef.current&&!committedRef.current.endsWith(" ")?" ":"")+interim : "");contentLiveRef.current=next;setContent(next);};
      rec.onend=()=>{if(wantListenRef.current){committedRef.current=contentLiveRef.current||committedRef.current;if(speechRestartTimerRef.current)clearTimeout(speechRestartTimerRef.current);speechRestartTimerRef.current=setTimeout(()=>{if(!wantListenRef.current)return;try{rec.start();speechErrorsRef.current=0;setIsListening(true);}catch(e:any){speechErrorsRef.current++;if(speechErrorsRef.current>=5){wantListenRef.current=false;setIsListening(false);alert("Mic error: "+(e?.message||"speech recognition failed"));}}},300);}else setIsListening(false);};
      rec.onerror=(e:any)=>{speechErrorsRef.current++;if(speechErrorsRef.current>=5){wantListenRef.current=false;setIsListening(false);alert("Mic error: "+(e?.error||"not-allowed"));}};
      recognitionRef.current=rec;rec.start();setIsListening(true);
    } catch(e:any) { wantListenRef.current=false;setIsListening(false);try{(window as any).__micStream?.getTracks().forEach((t:any)=>t.stop());(window as any).__micStream=null;}catch{}alert("Browser speech recognition failed: "+(e?.message||e)); }
  }

  const filtered = (Array.isArray(safeNotes) ? safeNotes : []).filter((n: any) =>
    (typeof n?.title === "string" ? n.title : "").toLowerCase().includes(search.toLowerCase()) ||
    (typeof n?.content === "string" ? n.content : "").toLowerCase().includes(search.toLowerCase())
  );

  // ===== SAVED NOTES PAGE - OWN PAGE, STICKY SEARCH =====
  if (showSaved) {
    return (
      <div style={{position:"fixed", inset:0, width:"100vw", height:"100dvh", boxSizing:"border-box", padding:"12px", paddingBottom:"calc(12px + env(safe-area-inset-bottom))", background:"black", zIndex:9999, display:"flex", flexDirection:"column", overflow:"hidden"}}>
        <div style={{display:"flex", justifyContent:"space-between", alignItems:"center", padding:"15px", flexShrink:0}}>
          <h2 style={{color:"#D4AF37", margin:0}}>📝 SAVED NOTE$</h2>
          <button onClick={()=>setShowSaved(false)} style={{background:"#222", color:"#fff", border:"1px solid #D4AF37", padding:"8px 14px", borderRadius:"20px"}}>← Back</button>
        </div>
        {/* STICKY SEARCH - never scrolls away */}
        <div style={{position:"sticky", top:0, zIndex:10, background:"black", padding:"0 15px 10px 15px", flexShrink:0}}>
          <input value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="🔍 Search note by name..." style={{width:"100%", padding:"12px", borderRadius:"10px", background:"#111", border:"1px solid #D4AF37", color:"#fff", fontSize:"16px"}} />
          <div style={{color:"#888", fontSize:"12px", marginTop:"6px"}}>{filtered.length} note(s)</div>
        </div>
        <div style={{flex:1, minHeight:0, overflowY:"auto", padding:"0 15px 20px 15px"}}>
          {filtered.map((n:any)=>(
            <div key={n?.id ?? `note-${filtered.indexOf(n)}`} onClick={()=>{setActiveId(n?.id ?? null); setTitle(typeof n?.title === "string" ? n.title : ""); setContent(typeof n?.content === "string" ? n.content : ""); snapshotNote(typeof n?.title === "string" ? n.title : "", typeof n?.content === "string" ? n.content : "", n?.id ?? null); setShowSaved(false);}} style={{border:"1px solid #333", borderRadius:"12px", padding:"12px", marginBottom:"8px", background:"#111", cursor:"pointer"}}>
                            <div style={{display:"flex", justifyContent:"space-between", alignItems:"center"}}><b style={{color:"#fff"}}>{typeof n?.title === "string" && n.title ? n.title : "Untitled Note"}</b><div style={{display:"flex", gap:"6px"}}><span onClick={(e)=>{e.stopPropagation(); shareNote(typeof n?.title === "string" ? n.title : "", typeof n?.content === "string" ? n.content : "");}} style={{background:"#25D366", padding:"4px 8px", borderRadius:"10px", fontSize:"11px"}}>📤 $hare</span><span onClick={(e)=>{e.stopPropagation(); saveAsPDF(typeof n?.title === "string" ? n.title : "", typeof n?.content === "string" ? n.content : "");}} style={{background:"#222", padding:"4px 8px", borderRadius:"10px", fontSize:"11px", border:"1px solid #D4AF37"}}>📄 PDF</span><span onClick={(e)=>{e.stopPropagation(); saveAsImage(typeof n?.title === "string" ? n.title : "", typeof n?.content === "string" ? n.content : "");}} style={{background:"#222", padding:"4px 8px", borderRadius:"10px", fontSize:"11px", border:"1px solid #D4AF37"}}>🖼️ Image</span><span onClick={(e)=>{e.stopPropagation(); deleteNote(n?.id);}}>🗑️</span></div></div>
              <div style={{color:"#888", fontSize:"13px"}}>{(typeof n?.content === "string" ? n.content : "").slice(0,80)}...</div>
            </div>
          ))}
          {filtered.length===0 && <div style={{color:"#888", textAlign:"center", marginTop:"40px"}}>No notes found bro</div>}
        </div>
        {showSaveConfirm && <div style={{position:"fixed",inset:0,zIndex:10020,background:"#000d",display:"flex",alignItems:"center",justifyContent:"center",padding:20}}><div style={{width:"100%",maxWidth:340,background:"#111",border:"1px solid #D4AF37",borderRadius:16,padding:18,textAlign:"center"}}><h3 style={{color:"#D4AF37",marginTop:0}}>Save this note?</h3><div style={{display:"flex",flexDirection:"column",gap:9}}><button disabled={!!busy} onClick={saveAndClose} style={{padding:12,border:0,borderRadius:10,background:"#D4AF37",color:"#000",fontWeight:900}}>💾 SAVE</button><button onClick={()=>{stopNoteListening();setShowSaveConfirm(false);onClose();}} style={{padding:12,border:"1px solid #555",borderRadius:10,background:"#222",color:"white",fontWeight:900}}>🗑️ DISCARD</button><button onClick={()=>setShowSaveConfirm(false)} style={{padding:12,border:"1px solid #555",borderRadius:10,background:"#111",color:"white",fontWeight:900}}>✖ CANCEL</button></div></div></div>}
      </div>
    );
  }

  // ===== EDITOR - FULL SCREEN =====
  return (
    <div style={{position:"fixed", inset:0, width:"100vw", height:"100dvh", boxSizing:"border-box", padding:"12px", paddingBottom:"calc(12px + env(safe-area-inset-bottom))", background:"black", zIndex:9999, display:"flex", flexDirection:"column", overflow:"hidden"}}>
      <div style={{display:"flex", justifyContent:"space-between", alignItems:"center", gap:"8px", flexShrink:0}}>
        <button onClick={()=>setShowSaved(true)} style={{background:"#D4AF37", color:"#000", fontWeight:"900", border:"none", padding:"8px 12px", borderRadius:"20px"}}>☰ Saved</button>
        <h2 style={{color:"#D4AF37", margin:0, fontSize:"18px", flex:1, textAlign:"center"}}>📝 WORTH NOTE$</h2>
        <button onClick={requestClose} style={{background:"#222", color:"#fff", border:"1px solid #D4AF37", padding:"8px 14px", borderRadius:"20px"}}>❌ Close</button>
      </div>
      <input value={title} onChange={(e)=>setTitle(e.target.value)} placeholder="Title..." style={{width:"100%", padding:"12px", borderRadius:"10px", background:"#111", border:"1px solid #333", color:"#fff", margin:"12px 0 8px 0", boxSizing:"border-box", flexShrink:0}} />
      <textarea value={content} onChange={(e)=>setContent(e.target.value)} placeholder="Speak or type your idea..." style={{width:"100%", flex:1, minHeight:0, padding:"12px", borderRadius:"12px", background:"#111", border:"1px solid #333", color:"#fff", fontSize:"16px", boxSizing:"border-box", resize:"none"}} />
      <div style={{display:"flex", gap:"8px", marginTop:"10px", flexShrink:0}}>
        <button onClick={toggleListen} style={{flex:1, padding:"12px", borderRadius:"10px", background: isListening ? "#ff0000" : "#D4AF37", color:"#000", fontWeight:"900", border:"none"}}>{isListening ? "⏹️ $TOP - Listening..." : "🎤 $PEAK"}</button>
        <button onClick={speak} style={{flex:1, padding:"12px", borderRadius:"10px", background:"#222", color:"#fff", fontWeight:"900", border:"1px solid #D4AF37"}}>{isSpeaking ? "⏹️ $TOP" : "🔊 READ ALOUD"}</button>
      </div>
            {showReceipt && (
        <div style={{background:"#111", border:"1px solid #D4AF37", borderRadius:"12px", padding:"12px", marginTop:"10px", display:"flex", flexDirection:"column", gap:"8px"}}>
          <div style={{color:"#D4AF37", fontWeight:"900"}}>🧾 Receipt — Fill In</div>
          <input value={rSeller} onChange={(e)=>setRSeller(e.target.value)} placeholder="Seller name / @handle" style={{padding:"10px", borderRadius:"8px", background:"#222", border:"1px solid #333", color:"#fff"}} />
          <input value={rBuyer} onChange={(e)=>setRBuyer(e.target.value)} placeholder="Buyer name / @handle" style={{padding:"10px", borderRadius:"8px", background:"#222", border:"1px solid #333", color:"#fff"}} />
          <input value={rItem} onChange={(e)=>setRItem(e.target.value)} placeholder="Item sold" style={{padding:"10px", borderRadius:"8px", background:"#222", border:"1px solid #333", color:"#fff"}} />
          <input value={rPrice} onChange={(e)=>setRPrice(e.target.value)} placeholder="Price R" inputMode="numeric" style={{padding:"10px", borderRadius:"8px", background:"#222", border:"1px solid #333", color:"#fff"}} />
          <div style={{display:"flex", gap:"8px"}}>
            <select value={rMethod} onChange={(e)=>setRMethod(e.target.value)} style={{flex:1, padding:"10px", borderRadius:"8px", background:"#222", color:"#fff", border:"1px solid #333"}}><option>Cash</option><option>Capitec Pay</option><option>Bank Transfer</option><option>Other</option></select>
            <input type="date" value={rDate} onChange={(e)=>setRDate(e.target.value)} style={{flex:1, padding:"10px", borderRadius:"8px", background:"#222", color:"#fff", border:"1px solid #333"}} />
          </div>
          <div style={{display:"flex", gap:"8px", flexShrink:0}}>
            <button onClick={insertReceipt} style={{flex:1, padding:"12px", borderRadius:"10px", background:"#D4AF37", color:"#000", fontWeight:"900", border:"none"}}>✅ INSERT RECEIPT INTO NOTE</button>
            <button onClick={()=>setShowReceipt(false)} style={{padding:"12px", borderRadius:"10px", background:"#222", color:"#fff", border:"1px solid #333"}}>Cancel</button>
          </div>
        </div>
      )}
      <div style={{display:"flex", gap:"8px", marginTop:"8px", flexShrink:0, flexWrap:"wrap"}}>
        <button onClick={()=>setShowReceipt(!showReceipt)} style={{flex:1, padding:"12px", borderRadius:"10px", background:"#1a1a00", color:"#D4AF37", fontWeight:"900", border:"1px solid #D4AF37"}}>🧾 RECEIPT</button>
        <button onClick={()=>shareNote(title, content)} style={{flex:1, padding:"12px", borderRadius:"10px", background:"#25D366", color:"#fff", fontWeight:"900", border:"none"}}>📤 SHARE</button>
        <button onClick={()=>saveAsPDF(title, content)} style={{flex:1, padding:"12px", borderRadius:"10px", background:"#222", color:"#fff", fontWeight:"900", border:"1px solid #D4AF37"}}>📄 PDF</button>
        <button onClick={()=>saveAsImage(title, content)} style={{flex:1, padding:"12px", borderRadius:"10px", background:"#222", color:"#fff", fontWeight:"900", border:"1px solid #D4AF37"}}>🖼️ IMAGE</button>
      </div>
      <div style={{display:"flex", gap:"8px", marginTop:"8px", flexShrink:0}}>
        <button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("saveNote");try{await saveNote();}finally{setBusy(null);}}} style={{flex:1, padding:"12px", borderRadius:"10px", background:"#D4AF37", color:"#000", fontWeight:"900", border:"none"}}>{busy==="saveNote" ? (<DollarLoader />) : "💾 SAVE TO $SD"}</button>
        <button onClick={()=>{setActiveId(null); setTitle(""); setContent("");}} style={{padding:"12px", borderRadius:"10px", background:"#111", color:"#fff", border:"1px solid #333"}}>+ NEW</button>
      </div>
      {showSaveConfirm && <div style={{position:"fixed",inset:0,zIndex:10020,background:"#000d",display:"flex",alignItems:"center",justifyContent:"center",padding:20}}><div style={{width:"100%",maxWidth:340,background:"#111",border:"1px solid #D4AF37",borderRadius:16,padding:18,textAlign:"center"}}><h3 style={{color:"#D4AF37",marginTop:0}}>Save this note?</h3><div style={{display:"flex",flexDirection:"column",gap:9}}><button disabled={!!busy} onClick={saveAndClose} style={{padding:12,border:0,borderRadius:10,background:"#D4AF37",color:"#000",fontWeight:900}}>💾 SAVE</button><button onClick={()=>{stopNoteListening();setShowSaveConfirm(false);onClose();}} style={{padding:12,border:"1px solid #555",borderRadius:10,background:"#222",color:"white",fontWeight:900}}>🗑️ DISCARD</button><button onClick={()=>setShowSaveConfirm(false)} style={{padding:12,border:"1px solid #555",borderRadius:10,background:"#111",color:"white",fontWeight:900}}>✖ CANCEL</button></div></div></div>}
    </div>
  );
}


// ===== $ideLoad / SIDELOAD — PHONE-OWNED FILE VAULT =====
function SideloadApp({myHandle,displayName,avatar,onBack,isBluetoothEnabled,gameMode}:{myHandle:string;displayName:string;avatar:string;onBack:()=>void;isBluetoothEnabled:boolean;gameMode:string}){
  const [tab,setTab]=useState<"home"|"transfer"|"sides">("home");
  const [mode,setMode]=useState<"nearby"|"far">(isBluetoothEnabled||gameMode==="offline"?"nearby":"far");
  const [folders,setFolders]=useState<any[]>([]);
  const [sides,setSides]=useState<any[]>([]);
  const [folderSearch,setFolderSearch]=useState("");
  const [selectedFolder,setSelectedFolder]=useState<string|null>(null);
  const [browseFriend,setBrowseFriend]=useState<any|null>(null);
  const [remoteFolders,setRemoteFolders]=useState<any[]>([]);
  const [remoteFolder,setRemoteFolder]=useState<any|null>(null);
  const [nearbyPeers,setNearbyPeers]=useState<any[]>([]);
  const [pairRequests,setPairRequests]=useState<any[]>([]);
  const [transfers,setTransfers]=useState<any[]>([]);
  const [history,setHistory]=useState<any[]>([]);
  const [incomingPreview,setIncomingPreview]=useState<any|null>(null);
  useEffect(()=>{(window as any).__simSideloadBack=()=>{if(incomingPreview){URL.revokeObjectURL(incomingPreview.url);setIncomingPreview(null);return true;}if(remoteFolder){setRemoteFolder(null);return true;}if(browseFriend){setBrowseFriend(null);return true;}if(selectedFolder){setSelectedFolder(null);return true;}if(tab!=="home"){setTab("home");return true;}return false;};return()=>{delete (window as any).__simSideloadBack;};},[incomingPreview,remoteFolder,browseFriend,selectedFolder,tab]);
  const [online,setOnline]=useState(typeof navigator!=="undefined"?navigator.onLine:false);
  const [scanBusy,setScanBusy]=useState(false);
  const [myPairCode,setMyPairCode]=useState("");
  const fileInputRef=useRef<HTMLInputElement|null>(null);
  const fileTargetRef=useRef<string|null>(null);
  const transferTimers=useRef<Record<string,any>>({});
  const transferStarted=useRef<Record<string,number>>({});
  const transferControlRef=useRef<Record<string,"running"|"paused"|"cancelled">>({});
  const channelRef=useRef<any>(null);
  const peerRef=useRef<any[]>([]);
  const foldersRef=useRef<any[]>([]);
  const myId=()=>`sl_${Date.now()}_${Math.random().toString(36).slice(2,8)}`;
  const dbOpen=()=>new Promise<IDBDatabase>((resolve,reject)=>{
    if(typeof indexedDB==="undefined") return reject(new Error("IndexedDB unavailable"));
    const req=indexedDB.open("sim_sideload_files",1);
    req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains("files"))req.result.createObjectStore("files");};
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
  const dbPut=async(id:string,blob:Blob)=>{const db=await dbOpen();await new Promise<void>((resolve,reject)=>{const tx=db.transaction("files","readwrite");tx.objectStore("files").put(blob,id);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});db.close();};
  const dbGet=async(id:string)=>{const db=await dbOpen();const value=await new Promise<any>((resolve,reject)=>{const tx=db.transaction("files","readonly");const req=tx.objectStore("files").get(id);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});db.close();return value as Blob|undefined;};
  const dbDelete=async(id:string)=>{try{const db=await dbOpen();await new Promise<void>((resolve,reject)=>{const tx=db.transaction("files","readwrite");tx.objectStore("files").delete(id);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});db.close();}catch{}};
  const bytesLabel=(n:number)=>n<1024?`${n} B`:n<1048576?`${(n/1024).toFixed(1)} KB`:n<1073741824?`${(n/1048576).toFixed(1)} MB`:`${(n/1073741824).toFixed(2)} GB`;
  const fileIcon=(f:any)=>String(f.type||"").startsWith("image/")?"🖼️":String(f.type||"").startsWith("video/")?"🎬":String(f.type||"").startsWith("audio/")?"🎵":String(f.type||"").includes("pdf")?"📕":"📄";
  const saveFolders=(v:any[])=>{foldersRef.current=v;setFolders(v);try{localStorage.setItem("sim_sideload_folders",JSON.stringify(v));}catch(e){console.warn("Sideload folder metadata save failed",e);}};
  const saveSides=(v:any[])=>{setSides(v);try{localStorage.setItem("sim_sideload_sides",JSON.stringify(v));}catch{}};
  const upsertSide=(person:any)=>{let current:any[]=[];try{current=JSON.parse(localStorage.getItem("sim_sideload_sides")||"[]");}catch{}saveSides([...current.filter(x=>x.handle!==person.handle),person]);};
  const touchSide=(handle:string)=>{let current:any[]=[];try{current=JSON.parse(localStorage.getItem("sim_sideload_sides")||"[]");}catch{}if(current.some(x=>x.handle===handle))saveSides(current.map(x=>x.handle===handle?{...x,online:true,lastSeen:new Date().toISOString()}:x));};
  const markSideOffline=(handle:string)=>{let current:any[]=[];try{current=JSON.parse(localStorage.getItem("sim_sideload_sides")||"[]");}catch{}if(current.some(x=>x.handle===handle))saveSides(current.map(x=>x.handle===handle?{...x,online:false,lastSeen:x.lastSeen||new Date().toISOString()}:x));};
  useEffect(()=>{try{let code=localStorage.getItem("sim_sideload_pair_code")||"";if(!code){code=String(Math.floor(100000+Math.random()*900000));localStorage.setItem("sim_sideload_pair_code",code);}setMyPairCode(code);}catch{setMyPairCode(String(Math.floor(100000+Math.random()*900000)));}},[]);
  useEffect(()=>{try{const f=JSON.parse(localStorage.getItem("sim_sideload_folders")||"[]");setFolders(Array.isArray(f)?f:[]);foldersRef.current=Array.isArray(f)?f:[];}catch{}try{const s=JSON.parse(localStorage.getItem("sim_sideload_sides")||"[]");setSides(Array.isArray(s)?s.map((x:any)=>({...x,online:false})):[]);}catch{}try{setHistory(JSON.parse(localStorage.getItem("sim_sideload_history")||"[]"));}catch{}},[]);
  useEffect(()=>{if(isBluetoothEnabled)setMode("nearby");else if(gameMode==="online")setMode("far");},[isBluetoothEnabled,gameMode]);
  useEffect(()=>{const on=()=>setOnline(navigator.onLine);window.addEventListener("online",on);window.addEventListener("offline",on);return()=>{window.removeEventListener("online",on);window.removeEventListener("offline",on);};},[]);
  useEffect(()=>()=>{Object.values(transferTimers.current).forEach(t=>{clearInterval(t);clearTimeout(t);});try{if(channelRef.current)supabase.removeChannel(channelRef.current);}catch{}},[]);
  const addHistory=(entry:any)=>setHistory(prev=>{const next=[entry,...prev].slice(0,100);try{localStorage.setItem("sim_sideload_history",JSON.stringify(next));}catch{}return next;});
  const ensureDownloads=()=>{let f=foldersRef.current.find(x=>x.name==="Downloads");if(f)return f.id;const n={id:myId(),name:"Downloads",createdAt:new Date().toISOString(),allowedHandles:[],files:[]};saveFolders([...foldersRef.current,n]);return n.id;};
  const createFolder=()=>{const name=prompt("New folder name — e.g. My Movies");if(!name?.trim())return;const clean=name.trim();if(folders.some(f=>f.name.toLowerCase()===clean.toLowerCase()))return alert("That folder already exists bro.");saveFolders([...folders,{id:myId(),name:clean,createdAt:new Date().toISOString(),allowedHandles:[],files:[]}]);};
  const renameFolder=(folder:any)=>{const name=prompt("Rename folder:",folder.name);if(!name?.trim())return;saveFolders(folders.map(f=>f.id===folder.id?{...f,name:name.trim()}:f));};
  const deleteFolder=async(folder:any)=>{if(!confirm(`Delete folder "${folder.name}" and its file records?`))return;for(const f of folder.files||[])await dbDelete(f.id);saveFolders(folders.filter(f=>f.id!==folder.id));if(selectedFolder===folder.id)setSelectedFolder(null);};
  const addFiles=async(list:FileList|null,targetOverride?:string|null)=>{if(!list||!list.length)return;let target=targetOverride||selectedFolder;if(!target){target=folders[0]?.id||null;}if(!target){const name=prompt("Add files to which folder?","My Files");if(!name?.trim())return;const f={id:myId(),name:name.trim(),createdAt:new Date().toISOString(),allowedHandles:[],files:[]};target=f.id;saveFolders([...folders,f]);}const added:any[]=[];for(const file of Array.from(list)){const id=myId();await dbPut(id,file);added.push({id,name:file.name,size:file.size,type:file.type||"application/octet-stream",folderId:target,addedAt:new Date().toISOString(),blobURL:""});}saveFolders(foldersRef.current.map(f=>f.id===target?{...f,files:[...(f.files||[]),...added]}:f));};
  const getFileBlob=async(file:any)=>{const b=await dbGet(file.id);if(!b)throw new Error("File bytes are not on this phone anymore. Please add the file again.");return b;};
  const downloadFile=async(file:any)=>{try{const blob=await getFileBlob(file);const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=file.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);}catch(e:any){alert(e.message||"Could not open file");}};
  const previewFile=async(file:any)=>{try{const blob=await getFileBlob(file);const url=URL.createObjectURL(blob);setIncomingPreview({file,url});}catch(e:any){alert(e.message||"Preview unavailable");}};
  const removeFile=async(file:any)=>{if(!confirm(`Delete ${file.name}?`))return;await dbDelete(file.id);saveFolders(foldersRef.current.map(f=>({...f,files:(f.files||[]).filter((x:any)=>x.id!==file.id)})));};
  const getNC=()=>((window as any).Capacitor?.Plugins?.NearbyChat||null);
  const sendPacket=async(handle:string,packet:any)=>{const peer=peerRef.current.find(p=>p.handle===handle)||nearbyPeers.find(p=>p.handle===handle);const NC=getNC();if(mode==="nearby"&&NC&&peer?.deviceId){await NC.send({endpointId:peer.deviceId,text:JSON.stringify(packet)});return true;}if(mode==="far"&&channelRef.current){await channelRef.current.send({type:"broadcast",event:"sideload_packet",payload:{...packet,to:handle,from:myHandle}});return true;}return false;};
  const waitForSideloadAck=(key:string,timeout=10000)=>new Promise<boolean>(resolve=>{const timer=setTimeout(()=>{delete sideloadAckWaitersRef.current[key];resolve(false);},timeout);sideloadAckWaitersRef.current[key]=(ok:boolean)=>{clearTimeout(timer);delete sideloadAckWaitersRef.current[key];resolve(ok);};});
  const openFriendFolders=async(friend:any)=>{if(!isSideOpen(friend.handle)){setBrowseFriend(null);setRemoteFolders([]);setRemoteFolder(null);alert("This friend is locked or unpaired. Folder access is blocked.");return;}setBrowseFriend(friend);setRemoteFolder(null);setRemoteFolders([]);const ok=await sendPacket(friend.handle,{type:"SIDELOAD_REQUEST_FOLDERS",handle:myHandle});if(!ok)alert("Friend is offline or timed out. Connect to FAR • ONLINE or pair nearby, then retry.");};
  const runTransferTicker=(id:string,total:number,startProgress:number,details:any={})=>{let progress=startProgress;const tickMs=180;transferTimers.current[id]=setInterval(()=>{progress=Math.min(100,progress+Math.max(1,Math.round((100*tickMs)/Math.max(2000,total))));setTransfers(prev=>prev.map(x=>x.id===id&&x.status==="Running"?{...x,progress,speed:Math.round((Number(x.size)||0)/(total/1000)/1024)}:x));if(progress>=100){clearInterval(transferTimers.current[id]);delete transferTimers.current[id];setTransfers(prev=>prev.map(x=>x.id===id?{...x,status:"Done",progress:100}:x));addHistory({id,file:details.fileName||"File",from:details.friend||"Friend",date:new Date().toISOString(),size:details.size||0,status:"Done"});}},tickMs);};
  const beginTransfer=async(friend:any,file:any)=>{const id=myId();const total=Math.max(2200,Math.min(5000,2200+Math.round((Number(file.size)||0)/500000)));const row={id,fileName:file.name,friend:friend.handle,progress:0,speed:0,status:"Running",direction:"Download",size:Number(file.size)||0,duration:total,createdAt:new Date().toISOString()};setTransfers(prev=>[row,...prev]);transferStarted.current[id]=Date.now();runTransferTicker(id,total,0,row);
    return id;
  };
  const pauseTransfer=(id:string)=>{const row=transfers.find(x=>x.id===id);if(!row)return;if(row.status==="Paused"){setTransfers(prev=>prev.map(x=>x.id===id?{...x,status:"Running"}:x));runTransferTicker(id,Math.max(500,row.duration||3000),row.progress||0,row);void sendPacket(row.friend,{type:"SIDELOAD_FILE_RESUME",id,handle:myHandle});return;}clearInterval(transferTimers.current[id]);delete transferTimers.current[id];setTransfers(prev=>prev.map(x=>x.id===id?{...x,status:"Paused"}:x));void sendPacket(row.friend,{type:"SIDELOAD_FILE_PAUSE",id,handle:myHandle});};
  const cancelTransfer=(id:string)=>{clearInterval(transferTimers.current[id]);delete transferTimers.current[id];const row=transfers.find(x=>x.id===id);setTransfers(prev=>prev.map(x=>x.id===id?{...x,status:"Cancelled"}:x));if(row){void sendPacket(row.friend,{type:"SIDELOAD_FILE_CANCEL",id,handle:myHandle});addHistory({id,file:row.fileName,from:row.friend,date:new Date().toISOString(),size:row.size,status:"Cancelled"});}};
  const pairFriend=async()=>{const NC=getNC();setScanBusy(true);if(!NC){setScanBusy(false);alert("NearbyChat is not available in this build. Use FAR • ONLINE while connected.");return;}try{await NC.start({handle:myHandle});}catch(e){console.log("Sideload scan start",e);}setTimeout(()=>setScanBusy(false),8000);};
  const requestPair=async(peer:any)=>{const handle=String(peer.handle||"").startsWith("@")?String(peer.handle):"@"+String(peer.handle||"");if(!handle||handle==="@Unknown")return alert("This nearby device has not shared its $IM handle yet.");const sent=await sendPacket(handle,{type:"SIDELOAD_PAIR_REQUEST",handle:myHandle,name:displayName||myHandle,pic:avatar,code:myPairCode});if(sent){setPairRequests(prev=>[...prev.filter(x=>x.handle!==handle),{handle,name:peer.name||handle,pic:peer.pic||"",outgoing:true}]);alert("Pair request sent to "+handle+". They must Accept.");}else alert("Could not reach this nearby peer. Try again when they appear online.");};
  const nearbyUsersFallback=(handle:string)=>peerRef.current.find(p=>p.handle===handle)||null;
  const acceptPair=(req:any)=>{let current:any[]=[];try{current=JSON.parse(localStorage.getItem("sim_sideload_sides")||"[]");}catch{}const next=[...current.filter(s=>s.handle!==req.handle),{handle:req.handle,name:req.name||req.handle,pic:req.pic||"",pairedAt:new Date().toISOString(),lastSeen:new Date().toISOString(),online:true,open:true}];saveSides(next);setPairRequests(prev=>prev.filter(x=>x.handle!==req.handle));void sendPacket(req.handle,{type:"SIDELOAD_PAIR_ACCEPT",handle:myHandle,name:displayName||myHandle,pic:avatar});};
  const unpair=(friend:any)=>{if(!confirm(`Unpair ${friend.handle}? They must pair again from scratch.`))return;void sendPacket(friend.handle,{type:"SIDELOAD_UNPAIR",handle:myHandle});saveSides(sides.filter(s=>s.handle!==friend.handle));clearSideAccess(friend.handle);setPairRequests(prev=>prev.filter(x=>x.handle!==friend.handle));if(browseFriend?.handle===friend.handle){setBrowseFriend(null);setRemoteFolders([]);}};
  const clearSideAccess=(handle:string)=>{saveFolders(foldersRef.current.map(f=>({...f,allowedHandles:Array.isArray(f.allowedHandles)?f.allowedHandles.filter((h:string)=>h!==handle):[]})));};
  const toggleSide=(friend:any)=>{const current=sides.find(s=>s.handle===friend.handle);const open=!(current?.open!==false);saveSides(sides.map(s=>s.handle===friend.handle?{...s,open}:s));if(!open)void sendPacket(friend.handle,{type:"SIDELOAD_LOCKED",handle:myHandle});else void sendMyFolderList(friend.handle);};
  const toggleFolderPermission=(folder:any,handle:string)=>{const current=Array.isArray(folder.allowedHandles)?folder.allowedHandles:[];const defaultAllowed=current.length===0?sides.filter(s=>s.open).map(s=>s.handle):current;const next=defaultAllowed.includes(handle)?defaultAllowed.filter((h:string)=>h!==handle):[...defaultAllowed,handle];saveFolders(folders.map(f=>f.id===folder.id?{...f,allowedHandles:next}:f));void sendMyFolderList(handle);};
  const isSideOpen=(handle:string)=>{try{const list=JSON.parse(localStorage.getItem("sim_sideload_sides")||"[]");const side=list.find((x:any)=>x.handle===handle);return !!side&&side.open!==false;}catch{return true;}};
  const sendMyFolderList=async(to:string)=>{let savedSides:any[]=[];try{savedSides=JSON.parse(localStorage.getItem("sim_sideload_sides")||"[]");}catch{}const list=foldersRef.current.filter(f=>{const allowed=Array.isArray(f.allowedHandles)?f.allowedHandles:[];return allowed.length===0?!!savedSides.find(s=>s.handle===to)&&savedSides.find(s=>s.handle===to)?.open!==false:allowed.includes(to);}).map(f=>({id:f.id,name:f.name,files:(f.files||[]).map((x:any)=>({id:x.id,name:x.name,size:x.size,type:x.type}))}));await sendPacket(to,{type:"SIDELOAD_FOLDERS",handle:myHandle,name:displayName||myHandle,folders:list});};

  const sendFileToPeer=async(to:string,fileId:string,transferId:string)=>{try{if(!isSideOpen(to))throw new Error("Owner has locked or revoked access.");transferControlRef.current[transferId]="running";const meta=foldersRef.current.flatMap(f=>f.files||[]).find((x:any)=>x.id===fileId);if(!meta)throw new Error("File not found on this phone.");const blob=await dbGet(fileId);if(!blob)throw new Error("Original file is no longer stored on this phone.");const chunkBytes=6750;const totalChunks=Math.ceil(blob.size/chunkBytes);const row={id:transferId,fileName:meta.name,friend:to,direction:"Upload",progress:0,speed:0,status:"Running",size:meta.size,duration:0,createdAt:new Date().toISOString()};setTransfers(prev=>[row,...prev.filter(x=>x.id!==transferId)]);await sendPacket(to,{type:"SIDELOAD_FILE_META",id:transferId,name:meta.name,size:meta.size,type:meta.type,totalChunks,handle:myHandle});for(let index=0;index<totalChunks;index++){while(transferControlRef.current[transferId]==="paused")await new Promise(r=>setTimeout(r,120));if(transferControlRef.current[transferId]==="cancelled")throw new Error("Transfer cancelled.");const part=blob.slice(index*chunkBytes,Math.min(blob.size,(index+1)*chunkBytes));const bytes=new Uint8Array(await part.arrayBuffer());let binary="";for(let j=0;j<bytes.length;j++)binary+=String.fromCharCode(bytes[j]);const chunkData=btoa(binary);let acknowledged=false;for(let attempt=0;attempt<4&&!acknowledged;attempt++){const ackKey=transferId+":"+index;const ack=waitForSideloadAck(ackKey,8000);await sendPacket(to,{type:"SIDELOAD_FILE_CHUNK",id:transferId,index,data:chunkData,handle:myHandle});acknowledged=await ack;}if(!acknowledged)throw new Error("Timed out waiting for chunk "+index+" acknowledgement.");const progress=Math.min(99,Math.round(((index+1)/Math.max(1,totalChunks))*100));setTransfers(prev=>prev.map(x=>x.id===transferId?{...x,progress,speed:Math.round((meta.size||0)/1024)}:x));}const doneAck=waitForSideloadAck(transferId+":DONE",15000);await sendPacket(to,{type:"SIDELOAD_FILE_DONE",id:transferId,handle:myHandle});if(!await doneAck)throw new Error("Receiver did not confirm file completion.");setTransfers(prev=>prev.map(x=>x.id===transferId?{...x,status:"Done",progress:100}:x));addHistory({id:transferId,file:meta.name,from:to,date:new Date().toISOString(),size:meta.size,status:"Done"});delete transferControlRef.current[transferId];}catch(e:any){setTransfers(prev=>prev.map(x=>x.id===transferId?{...x,status:"Failed"}:x));alert("Could not send file: "+(e?.message||"offline or timed out"));delete transferControlRef.current[transferId];}};
  useEffect(()=>{peerRef.current=nearbyPeers;},[nearbyPeers]);
  useEffect(()=>{const NC=getNC();let listeners:any[]=[];let mounted=true;(async()=>{if(NC){try{await NC.start({handle:myHandle});const a=await NC.addListener("onPeerFound",(e:any)=>{const peer={deviceId:e.endpointId,handle:(String(e.handle||e.name||"Unknown").startsWith("@")?String(e.handle||e.name):"@"+String(e.handle||e.name||"Unknown")),name:e.handle||e.name||"Nearby user",online:true};setNearbyPeers(prev=>[...prev.filter(x=>x.deviceId!==peer.deviceId),peer]);touchSide(peer.handle);});listeners.push(a);const lost=await NC.addListener("onPeerLost",(e:any)=>{const peer=peerRef.current.find(x=>x.deviceId===e.endpointId);if(peer){setNearbyPeers(prev=>prev.filter(x=>x.deviceId!==e.endpointId));markSideOffline(peer.handle);}});listeners.push(lost);const b=await NC.addListener("onMessage",(e:any)=>{let p:any;try{p=JSON.parse(e.text||"{}");}catch{return;}const from=p.handle||p.from;if(from)touchSide(from);if(p.type==="SIDELOAD_UNPAIR"){let list:any[]=[];try{list=JSON.parse(localStorage.getItem("sim_sideload_sides")||"[]");}catch{}saveSides(list.filter(x=>x.handle!==from));clearSideAccess(from);return;}if(p.type==="SIDELOAD_PAIR_REQUEST"){setPairRequests(prev=>[...prev.filter(x=>x.handle!==from),{handle:from,name:p.name||from,pic:p.pic||"",code:p.code,incoming:true}]);}else if(p.type==="SIDELOAD_PAIR_ACCEPT"){upsertSide({handle:from,name:p.name||from,pic:p.pic||"",pairedAt:new Date().toISOString(),lastSeen:new Date().toISOString(),online:true,open:true});setPairRequests(prev=>prev.filter(x=>x.handle!==from));}else if(p.type==="SIDELOAD_REQUEST_FOLDERS"){if(!isSideOpen(from)){void sendPacket(from,{type:"SIDELOAD_LOCKED",handle:myHandle});}else void sendMyFolderList(from);}else if(p.type==="SIDELOAD_FOLDERS"){if(browseFriend?.handle===from)setRemoteFolders(p.folders||[]);}else if(p.type==="SIDELOAD_LOCKED"){if(browseFriend?.handle===from){setBrowseFriend(null);setRemoteFolders([]);setRemoteFolder(null);}alert("Locked by owner");}else if(p.type==="SIDELOAD_FILE_REQUEST"){void sendFileToPeer(from,p.fileId,p.transferId);}else if(p.type==="SIDELOAD_FILE_PAUSE"){transferControlRef.current[p.id]="paused";setTransfers(prev=>prev.map(x=>x.id===p.id?{...x,status:"Paused"}:x));}else if(p.type==="SIDELOAD_FILE_RESUME"){transferControlRef.current[p.id]="running";setTransfers(prev=>prev.map(x=>x.id===p.id?{...x,status:"Running"}:x));}else if(p.type==="SIDELOAD_FILE_CANCEL"){transferControlRef.current[p.id]="cancelled";setTransfers(prev=>prev.map(x=>x.id===p.id?{...x,status:"Cancelled"}:x));const st=(window as any).__simSideloadIncoming;if(st?.meta?.id===p.id)(window as any).__simSideloadIncoming=null;}else if(p.type==="SIDELOAD_CHUNK_ACK"){sideloadAckWaitersRef.current[p.id+":"+p.index]?.(true);}else if(p.type==="SIDELOAD_FILE_DONE_ACK"){sideloadAckWaitersRef.current[p.id+":DONE"]?.(true);}else if(p.type==="SIDELOAD_FILE_META"){if((window as any).__simSideloadIncoming?.meta?.id!==p.id)(window as any).__simSideloadIncoming={meta:p,chunks:[]};}else if(p.type==="SIDELOAD_FILE_CHUNK"){const st=(window as any).__simSideloadIncoming;if(st?.meta?.id===p.id){st.chunks[p.index]=p.data;void sendPacket(from,{type:"SIDELOAD_CHUNK_ACK",id:p.id,index:p.index,handle:myHandle});}}else if(p.type==="SIDELOAD_FILE_DONE"){const st=(window as any).__simSideloadIncoming;if(st?.meta?.id===p.id){const parts=st.chunks.map((chunk:string)=>{const raw=atob(chunk);const bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return bytes;});const blob=new Blob(parts,{type:st.meta.type||"application/octet-stream"});const localId=myId();void dbPut(localId,blob).then(()=>{const dl=ensureDownloads();saveFolders(foldersRef.current.map(f=>f.id===dl?{...f,files:[...(f.files||[]),{id:localId,name:st.meta.name,size:blob.size,type:blob.type,folderId:dl,addedAt:new Date().toISOString(),blobURL:""}]}:f));void sendPacket(from,{type:"SIDELOAD_FILE_DONE_ACK",id:p.id,handle:myHandle});}).catch((e:any)=>alert("Sideload save failed: "+(e?.message||e)));(window as any).__simSideloadIncoming=null;}}});listeners.push(b);}catch(e){console.log("Sideload Nearby setup",e);}}})();return()=>{mounted=false;listeners.forEach(x=>{try{x?.remove?.();}catch{}});};},[myHandle]);
  useEffect(()=>{if(mode!=="far")return;const ch=supabase.channel("sim-sideload-global").on("broadcast",{event:"sideload_packet"},({payload}:any)=>{if(!payload||payload.to!==myHandle)return;const from=payload.from;if(from)touchSide(from);if(payload.type==="SIDELOAD_UNPAIR"){let list:any[]=[];try{list=JSON.parse(localStorage.getItem("sim_sideload_sides")||"[]");}catch{}saveSides(list.filter(x=>x.handle!==from));clearSideAccess(from);}else if(payload.type==="SIDELOAD_PAIR_REQUEST")setPairRequests(prev=>[...prev.filter(x=>x.handle!==from),{handle:from,name:payload.name||from,pic:payload.pic||"",code:payload.code,incoming:true}]);else if(payload.type==="SIDELOAD_PAIR_ACCEPT"){upsertSide({handle:from,name:payload.name||from,pic:payload.pic||"",pairedAt:new Date().toISOString(),lastSeen:new Date().toISOString(),online:true,open:true});setPairRequests(prev=>prev.filter(x=>x.handle!==from));}else if(payload.type==="SIDELOAD_REQUEST_FOLDERS"){if(!isSideOpen(from))void sendPacket(from,{type:"SIDELOAD_LOCKED",handle:myHandle});else void sendMyFolderList(from);}else if(payload.type==="SIDELOAD_FOLDERS"&&browseFriend?.handle===from)setRemoteFolders(payload.folders||[]);else if(payload.type==="SIDELOAD_LOCKED"){if(browseFriend?.handle===from){setBrowseFriend(null);setRemoteFolders([]);setRemoteFolder(null);}alert("Locked by owner");}else if(payload.type==="SIDELOAD_FILE_REQUEST")void sendFileToPeer(from,payload.fileId,payload.transferId);else if(payload.type==="SIDELOAD_FILE_PAUSE"){transferControlRef.current[payload.id]="paused";setTransfers(prev=>prev.map(x=>x.id===payload.id?{...x,status:"Paused"}:x));}else if(payload.type==="SIDELOAD_FILE_RESUME"){transferControlRef.current[payload.id]="running";setTransfers(prev=>prev.map(x=>x.id===payload.id?{...x,status:"Running"}:x));}else if(payload.type==="SIDELOAD_FILE_CANCEL"){transferControlRef.current[payload.id]="cancelled";setTransfers(prev=>prev.map(x=>x.id===payload.id?{...x,status:"Cancelled"}:x));const st=(window as any).__simSideloadIncoming;if(st?.meta?.id===payload.id)(window as any).__simSideloadIncoming=null;}else if(payload.type==="SIDELOAD_CHUNK_ACK"){sideloadAckWaitersRef.current[payload.id+":"+payload.index]?.(true);}else if(payload.type==="SIDELOAD_FILE_DONE_ACK"){sideloadAckWaitersRef.current[payload.id+":DONE"]?.(true);}else if(payload.type==="SIDELOAD_FILE_META")if((window as any).__simSideloadIncoming?.meta?.id!==payload.id)(window as any).__simSideloadIncoming={meta:payload,chunks:[]};else if(payload.type==="SIDELOAD_FILE_CHUNK"){const st=(window as any).__simSideloadIncoming;if(st?.meta?.id===payload.id){st.chunks[payload.index]=payload.data;void sendPacket(from,{type:"SIDELOAD_CHUNK_ACK",id:payload.id,index:payload.index,handle:myHandle});}}else if(payload.type==="SIDELOAD_FILE_DONE"){const st=(window as any).__simSideloadIncoming;if(st?.meta?.id===payload.id){const parts=st.chunks.map((chunk:string)=>{const raw=atob(chunk);const bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return bytes;});const blob=new Blob(parts,{type:st.meta.type||"application/octet-stream"});const localId=myId();void dbPut(localId,blob).then(()=>{const dl=ensureDownloads();saveFolders(foldersRef.current.map(f=>f.id===dl?{...f,files:[...(f.files||[]),{id:localId,name:st.meta.name,size:blob.size,type:blob.type,folderId:dl,addedAt:new Date().toISOString(),blobURL:""}]}:f));void sendPacket(from,{type:"SIDELOAD_FILE_DONE_ACK",id:payload.id,handle:myHandle});}).catch((e:any)=>alert("Sideload save failed: "+(e?.message||e)));(window as any).__simSideloadIncoming=null;}}});channelRef.current=ch;ch.subscribe();return()=>{try{supabase.removeChannel(ch);}catch{}channelRef.current=null;};},[mode,myHandle,browseFriend?.handle,folders,sides]);
  const filteredFolders=folders.filter(f=>String(f.name).toLowerCase().includes(folderSearch.toLowerCase()));
  const selected=folders.find(f=>f.id===selectedFolder);
  const totalSize=(f:any)=>(f.files||[]).reduce((n:number,x:any)=>n+Number(x.size||0),0);
  const visibleRemoteFolders=remoteFolders.filter((f:any)=>!remoteFolder||f.id===remoteFolder.id);
  const sendRemoteFile=async(friend:any,file:any)=>{if(!isSideOpen(friend.handle)){alert("This friend is locked or unpaired. Download is blocked.");return;}const transferId=await beginTransfer(friend,file);const ok=await sendPacket(friend.handle,{type:"SIDELOAD_FILE_REQUEST",fileId:file.id,transferId,handle:myHandle});if(!ok){clearInterval(transferTimers.current[transferId]);setTransfers(prev=>prev.map(x=>x.id===transferId?{...x,status:"Failed"}:x));alert("Friend is offline or timed out. No file was downloaded.");}};
  const mySide={handle:myHandle,name:displayName||myHandle,pic:avatar};
  return <div style={{position:"fixed",inset:0,zIndex:100500,background:"#050505",color:"#fff",display:"flex",flexDirection:"column",fontFamily:"inherit"}}>
    <div style={{padding:"10px 12px",borderBottom:"1px solid #333",background:"#090909",flexShrink:0}}>
      <div style={{display:"flex",alignItems:"center",gap:8}}>
        <div style={{fontSize:25}}>➡️</div><div style={{flex:1}}><div style={{color:"#D4AF37",fontWeight:1000,fontSize:18,letterSpacing:1}}>SIDELOAD</div><div style={{fontSize:10,color:"#888"}}>Don't Download. Don't Upload. Just Sideload.</div></div>
        <img src={avatar||"/avatar.png"} style={{width:36,height:36,borderRadius:"50%",border:"1px solid #D4AF37",objectFit:"cover"}}/>
        <button onClick={onBack} style={{background:"#222",color:"#fff",border:"1px solid #555",borderRadius:18,padding:"8px 10px",fontWeight:900}}>← $tore</button>
      </div>
      <div style={{display:"flex",gap:6,marginTop:10}}>
        <button onClick={()=>setMode("nearby")} style={{flex:1,padding:7,borderRadius:20,border:"1px solid #D4AF37",background:mode==="nearby"?"#D4AF37":"#171717",color:mode==="nearby"?"#000":"#D4AF37",fontWeight:900,fontSize:11}}>NEARBY</button>
        <button onClick={()=>setMode("far")} style={{flex:1,padding:7,borderRadius:20,border:"1px solid #D4AF37",background:mode==="far"?"#D4AF37":"#171717",color:mode==="far"?"#000":"#D4AF37",fontWeight:900,fontSize:11}}>FAR • ONLINE</button>
        <span style={{fontSize:10,color:online?"#25D366":"#888",alignSelf:"center"}}>{online?"● ONLINE":"● OFFLINE"}</span>
      </div>
    </div>
    <div style={{display:"flex",gap:5,padding:"8px",borderBottom:"1px solid #222",flexShrink:0}}>
      {([{id:"home",label:"HOME · My Folders"},{id:"transfer",label:"TRANSFER"},{id:"sides",label:"SIDE LIST"}] as any[]).map(t=><button key={t.id} onClick={()=>{setTab(t.id);setBrowseFriend(null);setRemoteFolder(null);}} style={{flex:1,padding:"10px 4px",borderRadius:10,border:tab===t.id?"1px solid #D4AF37":"1px solid #333",background:tab===t.id?"#2a2208":"#111",color:tab===t.id?"#D4AF37":"#aaa",fontWeight:900,fontSize:10}}>{t.label}</button>)}
    </div>
    <div style={{flex:1,overflowY:"auto",padding:"12px 12px 90px"}}>
      {tab==="home"&&!browseFriend&&<>{selectedFolder&&selected?<><button onClick={()=>setSelectedFolder(null)} style={{background:"#222",color:"#fff",border:"1px solid #444",borderRadius:18,padding:"8px 12px",marginBottom:10}}>← My Folders</button><h3 style={{color:"#D4AF37",margin:"4px 0 10px"}}>📁 {selected.name}</h3>{(selected.files||[]).length===0?<div style={{color:"#888",textAlign:"center",padding:25}}>This folder is empty. Tap + to add files.</div>:(selected.files||[]).map((f:any)=><div key={f.id} style={{display:"flex",gap:8,alignItems:"center",padding:10,background:"#111",border:"1px solid #292929",borderRadius:10,marginBottom:7}}><span style={{fontSize:23}}>{fileIcon(f)}</span><div style={{flex:1,minWidth:0}}><div style={{fontWeight:800,overflow:"hidden",textOverflow:"ellipsis"}}>{f.name}</div><div style={{fontSize:10,color:"#888"}}>{bytesLabel(f.size)} · {f.type||"File"}</div></div><button onClick={()=>{if(String(f.type||"").startsWith("image/")||String(f.type||"").startsWith("audio/")||String(f.type||"").startsWith("video/"))void previewFile(f);else void downloadFile(f);}} style={{background:"#222",color:"#fff",border:"1px solid #444",borderRadius:8,padding:7}}>Open</button><button onClick={()=>void downloadFile(f)} style={{background:"#D4AF37",color:"#000",border:0,borderRadius:8,padding:7}}>⇢📥</button><button onClick={()=>void removeFile(f)} style={{background:"#222",color:"#f66",border:"1px solid #633",borderRadius:8,padding:7}}>✕</button></div>)}</>:<><input value={folderSearch} onChange={e=>setFolderSearch(e.target.value)} placeholder="🔍 Search My Folders..." style={{width:"100%",boxSizing:"border-box",padding:12,borderRadius:10,background:"#111",border:"1px solid #444",color:"#fff",marginBottom:10}}/>{filteredFolders.length===0?<div style={{textAlign:"center",padding:"36px 16px",background:"#111",borderRadius:14,color:"#aaa"}}><div style={{fontSize:40}}>📁</div><b>No folders yet bro</b><div style={{fontSize:12,marginTop:6}}>Tap + to create My Movies / My Music / School Stuff</div></div>:filteredFolders.map(f=><div key={f.id} style={{background:"#111",border:"1px solid #333",borderRadius:12,padding:12,marginBottom:9}}><div style={{display:"flex",gap:9,alignItems:"center"}}><span style={{fontSize:28}}>📁</span><div style={{flex:1}}><b>{f.name}</b><div style={{fontSize:10,color:"#888"}}>{(f.files||[]).length} files · {bytesLabel(totalSize(f))}</div></div><span style={{color:online?"#25D366":"#888",fontSize:11}}>● {online?"Online":"Offline"}</span><button onClick={()=>setSelectedFolder(f.id)} style={{background:"#D4AF37",color:"#000",border:0,borderRadius:8,padding:"8px 10px",fontWeight:900}}>Open</button></div><div style={{display:"flex",gap:6,marginTop:9,flexWrap:"wrap"}}><button onClick={()=>renameFolder(f)} style={{background:"#222",color:"#ddd",border:"1px solid #444",borderRadius:8,padding:"6px 9px",fontSize:10}}>Rename</button><button onClick={()=>{fileTargetRef.current=f.id;setSelectedFolder(f.id);fileInputRef.current?.click();}} style={{background:"#222",color:"#D4AF37",border:"1px solid #665522",borderRadius:8,padding:"6px 9px",fontSize:10}}>+ Add Files</button><button onClick={()=>void deleteFolder(f)} style={{background:"#222",color:"#f77",border:"1px solid #633",borderRadius:8,padding:"6px 9px",fontSize:10}}>Delete</button><button onClick={()=>{const who=sides.map(s=>`${s.handle}: ${((f.allowedHandles||[]).length===0?s.open:(f.allowedHandles||[]).includes(s.handle))?"ON":"OFF"}`).join("\\n");alert("Who can see "+f.name+"?\\n"+(who||"No paired friends yet. Add friends in Side List."));}} style={{background:"#222",color:"#ddd",border:"1px solid #444",borderRadius:8,padding:"6px 9px",fontSize:10}}>Who can see?</button></div>{sides.length>0&&<div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:8}}>{sides.map(s=>{const allowed=(f.allowedHandles||[]).length===0?s.open:(f.allowedHandles||[]).includes(s.handle);return <button key={s.handle} onClick={()=>toggleFolderPermission(f,s.handle)} style={{fontSize:9,borderRadius:20,padding:"5px 8px",border:0,background:allowed?"#145b2a":"#444",color:"#fff"}}>{s.handle} {allowed?"ON":"OFF"}</button>;})}</div>}</div>)}</>}</>}
      {tab==="home"&&browseFriend&&<><button onClick={()=>{setBrowseFriend(null);setRemoteFolder(null);}} style={{background:"#222",color:"#fff",border:"1px solid #444",borderRadius:18,padding:"8px 12px",marginBottom:10}}>← Side List</button><div style={{color:"#D4AF37",fontWeight:900,fontSize:16,marginBottom:10}}>{browseFriend.name||browseFriend.handle}'s Folders</div>{remoteFolder?<><button onClick={()=>setRemoteFolder(null)} style={{background:"#222",color:"#fff",border:"1px solid #444",borderRadius:18,padding:"7px 12px",marginBottom:8}}>← Folders</button>{(remoteFolder.files||[]).map((f:any)=><div key={f.id} style={{display:"flex",alignItems:"center",gap:8,padding:10,background:"#111",borderRadius:10,marginBottom:7}}><span>{fileIcon(f)}</span><div style={{flex:1}}><b>{f.name}</b><div style={{fontSize:10,color:"#888"}}>{bytesLabel(f.size)}</div></div><button onClick={()=>void sendRemoteFile(browseFriend,f)} style={{background:"#D4AF37",color:"#000",border:0,borderRadius:8,padding:8,fontWeight:900}}>➡️</button></div>)}</>:remoteFolders.length?<>{remoteFolders.map(f=><button key={f.id} onClick={()=>setRemoteFolder(f)} style={{display:"flex",width:"100%",padding:14,marginBottom:8,background:"#111",color:"#D4AF37",border:"1px solid #333",borderRadius:10,textAlign:"left",fontWeight:900}}>📁 {f.name} · {(f.files||[]).length} files</button>)}</>:<div style={{textAlign:"center",padding:24,color:"#888"}}>No folders shared yet.<button onClick={()=>void sendPacket(browseFriend.handle,{type:"SIDELOAD_REQUEST_FOLDERS",handle:myHandle})} style={{display:"block",margin:"12px auto",background:"#D4AF37",color:"#000",border:0,padding:"10px 18px",borderRadius:10,fontWeight:900}}>Request Folders</button></div>}</>}
      {tab==="transfer"&&<><h3 style={{color:"#D4AF37",marginTop:0}}>Current Transfers</h3>{transfers.length===0?<div style={{textAlign:"center",padding:24,color:"#888"}}>No transfers yet</div>:transfers.map(t=><div key={t.id} style={{background:"#111",border:"1px solid #333",borderRadius:12,padding:12,marginBottom:8}}><b>{t.fileName}</b><div style={{fontSize:10,color:"#888"}}>{t.direction==="Upload"?"Sending to":"Receiving from"} {t.friend} · {t.speed||0} KB/s · {t.progress}% · {t.status}</div><div style={{height:8,background:"#333",borderRadius:8,margin:"9px 0",overflow:"hidden"}}><div style={{width:t.progress+"%",height:"100%",background:"#25D366",transition:"width .18s"}}/></div><div style={{display:"flex",gap:8}}><button onClick={()=>pauseTransfer(t.id)} disabled={t.status==="Done"||t.status==="Cancelled"} style={{flex:1,background:"#222",color:"#fff",border:"1px solid #555",padding:8,borderRadius:8}}>{t.status==="Paused"?"Resume":"Pause"}</button><button onClick={()=>cancelTransfer(t.id)} disabled={t.status==="Done"||t.status==="Cancelled"} style={{flex:1,background:"#311",color:"#f88",border:"1px solid #633",padding:8,borderRadius:8}}>Cancel</button></div></div>)}<h3 style={{color:"#D4AF37"}}>History</h3>{history.length===0?<div style={{color:"#888"}}>No transfer history yet.</div>:history.map((h:any)=><div key={h.id+String(h.date)} style={{padding:9,background:"#111",borderRadius:8,marginBottom:6,fontSize:11}}>{h.file} · from {h.from} · {bytesLabel(h.size||0)}<div style={{color:h.status==="Done"?"#25D366":"#f88"}}>{h.status} · {new Date(h.date).toLocaleString()}</div></div>)}</>}
      {tab==="sides"&&<><h3 style={{color:"#D4AF37",marginTop:0}}>SIDE LIST · Pair Once</h3><div style={{background:"#111",border:"1px solid #333",borderRadius:10,padding:10,marginBottom:10,fontSize:11}}>Your handle: <b style={{color:"#D4AF37"}}>{myHandle}</b><br/>Your pair code: <b style={{color:"#D4AF37",fontSize:16,letterSpacing:2}}>{myPairCode}</b></div><button onClick={()=>void pairFriend()} disabled={scanBusy} style={{width:"100%",background:"#D4AF37",color:"#000",border:0,padding:13,borderRadius:11,fontWeight:900,marginBottom:12}}>{scanBusy?"Scanning nearby…":"+ Pair New Friend via Wi-Fi"}</button>{nearbyPeers.map((peer:any)=><div key={peer.deviceId||peer.handle} style={{display:"flex",alignItems:"center",gap:8,background:"#101010",border:"1px solid #333",borderRadius:9,padding:9,marginBottom:7}}><div style={{flex:1,fontSize:12}}><b>{peer.name||peer.handle}</b><div style={{color:"#25D366",fontSize:10}}>● Nearby device · {peer.handle}</div></div><button onClick={()=>void requestPair(peer)} style={{background:"#D4AF37",color:"#000",border:0,borderRadius:8,padding:"7px 10px",fontWeight:900}}>Pair</button></div>)}{pairRequests.map(r=><div key={r.handle} style={{background:"#151515",border:"1px solid #D4AF37",padding:10,borderRadius:10,marginBottom:8}}><b>{r.incoming?"Pair request from ":"Pair request to "}{r.handle}</b>{r.code&&<div style={{fontSize:11,color:"#aaa"}}>Code: {r.code}</div>}{r.incoming&&<button onClick={()=>acceptPair(r)} style={{background:"#25D366",color:"#000",border:0,borderRadius:8,padding:8,marginTop:7,fontWeight:900}}>Accept</button>}</div>)}{sides.length===0?<div style={{textAlign:"center",color:"#888",padding:24}}>No paired friends yet. Pair once to share folders.</div>:sides.map(s=><div key={s.handle} style={{display:"flex",gap:9,alignItems:"center",background:"#111",border:"1px solid #333",borderRadius:11,padding:10,marginBottom:8}}><img src={s.pic||"/avatar.png"} style={{width:42,height:42,borderRadius:"50%",objectFit:"cover"}}/><div style={{flex:1,minWidth:0}}><b>{s.name||s.handle}</b><div style={{fontSize:10,color:"#888"}}>{s.handle} · {s.online?"🟢 Online":"⚪ Offline"} · Last seen {s.lastSeen?new Date(s.lastSeen).toLocaleDateString():"—"}</div></div><button onClick={()=>toggleSide(s)} style={{background:s.open?"#16843b":"#555",color:"#fff",border:0,borderRadius:18,padding:"7px 10px",fontSize:10,fontWeight:900}}>{s.open?"OPEN":"LOCKED"}</button><button onClick={()=>void openFriendFolders(s)} style={{background:"#D4AF37",color:"#000",border:0,borderRadius:8,padding:8,fontWeight:900}}>Folders</button><button onClick={()=>unpair(s)} style={{background:"#222",color:"#f77",border:"1px solid #633",borderRadius:8,padding:7,fontSize:10}}>Unpair</button></div>)}</>}
    </div>
    {tab==="home"&&<button onClick={()=>{if(selectedFolder){fileTargetRef.current=selectedFolder;fileInputRef.current?.click();}else createFolder();}} style={{position:"absolute",right:18,bottom:20,width:58,height:58,borderRadius:"50%",background:"#D4AF37",color:"#000",border:0,fontSize:30,fontWeight:900,boxShadow:"0 4px 18px #000"}}>+</button>}
    <input ref={fileInputRef} type="file" multiple style={{display:"none"}} onChange={e=>{void addFiles(e.target.files,fileTargetRef.current);fileTargetRef.current=null;e.currentTarget.value="";}}/>
    {incomingPreview&&<div style={{position:"fixed",inset:0,zIndex:100600,background:"#000e",display:"flex",flexDirection:"column",justifyContent:"center",padding:18}}><button onClick={()=>{URL.revokeObjectURL(incomingPreview.url);setIncomingPreview(null);}} style={{alignSelf:"flex-end",background:"#222",color:"#fff",border:"1px solid #555",padding:"9px 14px",borderRadius:18}}>Close ✕</button>{String(incomingPreview.file.type).startsWith("image/")?<img src={incomingPreview.url} style={{maxWidth:"100%",maxHeight:"75vh",objectFit:"contain"}}/>:String(incomingPreview.file.type).startsWith("video/")?<video src={incomingPreview.url} controls playsInline style={{maxWidth:"100%",maxHeight:"75vh"}}/>:String(incomingPreview.file.type).startsWith("audio/")?<audio src={incomingPreview.url} controls style={{width:"100%"}}/>:<div style={{color:"#fff",textAlign:"center"}}>Preview unavailable for this file type. Use Download.</div>}</div>}
  </div>;
}


export default function FullApp(){
const [showSplash, setShowSplash] = useState(true);
const [authReady, setAuthReady] = useState(false);
const [loggedIn, setLoggedIn] = useState(false);
const [view, setView] = useState("accounts");
const [showNotes, setShowNotes] = useState(false);
const [email, setEmail] = useState("");
const [password, setPassword] = useState("");
const [worthPin, setWorthPin] = useState("");
const [worthPinConfirm, setWorthPinConfirm] = useState("");
const [worthPinInput, setWorthPinInput] = useState("");
const [confirmPinInput, setConfirmPinInput] = useState("");
const [kickPinInput, setKickPinInput] = useState("");
const [idNumberInput, setIdNumberInput] = useState("");

// ===== HOUSE LOCKS - FULL SET =====
const [phoneNumberInput, setPhoneNumberInput] = useState("");
const [lockSim, setLockSim] = useState(() => { try { return localStorage.getItem("sim_lock_sim") !== "0"; } catch { return true; } });
const [lockWorth, setLockWorth] = useState(() => { try { return localStorage.getItem("sim_lock_worth") === "1"; } catch { return false; } });
const [lockShop, setLockShop] = useState(() => { try { return localStorage.getItem("sim_lock_shop") === "1"; } catch { return false; } });
const [lockBanc, setLockBanc] = useState(() => { try { return localStorage.getItem("sim_lock_banc") !== "0"; } catch { return true; } });
const [lockSettings, setLockSettings] = useState(true); // ALWAYS TRUE - NEVER TURNS OFF
const [pinFails, setPinFails] = useState(0); // Strike counter 0,1,2,3 = OUT
const [unlockedRooms, setUnlockedRooms] = useState<string[]>([]); // Which rooms you already unlocked with PIN this session
const [showPinPrompt, setShowPinPrompt] = useState(false);
const [pinPromptRoom, setPinPromptRoom] = useState("");
  // ===== No.9 - SAVE TO PHONE STORAGE (APK + WEB) - FullApp copy =====
  const saveFileToPhone = async (blob:Blob, fileName:string) => {
    try {
      const Cap:any = (window as any).Capacitor;
      const FS = Cap?.Plugins?.Filesystem;
if (Cap?.isNativePlatform?.() && FS) {
  const base64 = await new Promise<string>((res, rej)=>{
    const r = new FileReader(); r.onload = ()=> res(String(r.result).split(",")[1]); r.onerror = rej; r.readAsDataURL(blob);
  });
  // DIRECT SAVE — no Share sheet, no browser
  // PDFs / txt go to Documents, images go to Pictures so Gallery sees them
  const isImage = /\.(png|jpg|jpeg|webp)$/i.test(fileName);
  const dir = isImage ? "PICTURES" : "DOCUMENTS";
  await FS.writeFile({ path: fileName, data: base64, directory: dir, recursive: true });
  alert("✅ Saved straight to phone!\n\n" + (isImage ? "Gallery > Pictures" : "Files > Documents") + " > " + fileName);
  return true;
}
    } catch(e){ console.log("phone save failed, web fallback", e); }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = fileName;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=> URL.revokeObjectURL(url), 1000);
    return false;
  };
const [pinInput, setPinInput] = useState("");
// ===== KEYS FOR EVERY DOOR - STEP 1 =====
const askPinForRoom = (room: string, isLocked: boolean) => {
  if (!isLocked) return true; // Door is OPEN, no key needed
  if (unlockedRooms.includes(room)) return true; // Already unlocked this session, no need to ask again
  setPinPromptRoom(room);
  setPinInput("");
  setShowPinPrompt(true);
  return false; // Stop - need key first
};
const hashPin = async (pin: string) => {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("sim-worth-" + pin));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
};
const checkPinAndUnlock = async () => {
  const { data: pinOk } = await supabase.rpc("verify_worth_pin", { p_pin_hash: await hashPin(pinInput) });
  if (pinOk) {
    setPinFails(0);
    setUnlockedRooms([...unlockedRooms, pinPromptRoom]);
    setShowPinPrompt(false);
    setPinInput("");
    // Now open the room you were trying to open
    if (pinPromptRoom === "privacy") setView("privacy");
if (pinPromptRoom === "$IM") setView("offers");
if (pinPromptRoom === "Worth") setView("feed");
if (pinPromptRoom === "$tore") setView("accounts");
if (pinPromptRoom === "Banc") setView("profile");
setPinPromptRoom("");
    return;
  }
  const newFails = pinFails + 1;
  setPinFails(newFails);
  if (newFails >= 3) {
    alert("❌ STRIKE 3! YOU OUT! Log in again with email + password.");
    setShowPinPrompt(false);
    setPinFails(0);
    setUnlockedRooms([]);
        await supabase.auth.signOut();
    setLoggedIn(false);
    return;
  }
  alert(`❌ Wrong PIN! Strike ${newFails}/3`);
};
const lockAllRoomsAgain = () => {
  setUnlockedRooms([]);
};
// ===== END KEYS =====
// ===== END HOUSE LOCKS =====
const [err, setErr] = useState("");
const [authMode, setAuthMode] = useState("login");
// FORGOT PASSWORD STATES
const [showForgot, setShowForgot] = useState(false);
const [forgotEmail, setForgotEmail] = useState("");
const [forgotWorthPin, setForgotWorthPin] = useState("");
const [forgotSent, setForgotSent] = useState(false);
const [forgotLoading, setForgotLoading] = useState(false);
const [showResetPassword, setShowResetPassword] = useState(false);
const [, setResetMode] = useState<"password" | "pin" | "both">("both");  
const [newPassword, setNewPassword] = useState("");
const [newPasswordConfirm, setNewPasswordConfirm] = useState("");
// BRO — FORGOT PIN TOO
const [showForgotPin, setShowForgotPin] = useState(false);
const [forgotPinEmail, setForgotPinEmail] = useState("");
const [forgotPinSent, setForgotPinSent] = useState(false);
const [forgotPinLoading, setForgotPinLoading] = useState(false);
const [showResetPin, setShowResetPin] = useState(false);
const [newWorthPin, setNewWorthPin] = useState("");
const [newWorthPinConfirm, setNewWorthPinConfirm] = useState("");
const [resetPinLoading, setResetPinLoading] = useState(false);
const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
const [showSoldConfirm, setShowSoldConfirm] = useState(false);
const [busy, setBusy] = useState<string|null>(null);
const DollarLoader = ()=>{
  const [n, setN] = useState(1);
  useEffect(()=>{ const t = setInterval(()=> setN((v)=> v >= 5 ? 1 : v + 1), 250); return ()=> clearInterval(t); },[]);
  return (<span style={{color:"#D4AF37", fontWeight:"900", letterSpacing:"2px"}}>{"$".repeat(n)}</span>);
};  
const [products, setProducts] = useState<Product[]>([]);
const [profiles, setProfiles] = useState<any[]>([]); const [authCreatedAt, setAuthCreatedAt] = useState<string>("");
const [feedProducts, setFeedProducts] = useState<Product[]>([]);
const [search, setSearch] = useState("");
const [imageZoom, setImageZoom] = useState(1);
const [imageCollapsed, setImageCollapsed] = useState(true);
const [imageRotate, setImageRotate] = useState(0);
const [worthSearch, setWorthSearch] = useState("");
const [supaStatus, setSupaStatus] = useState("—");
const [r2Files, setR2Files] = useState<any[]>([]);
const [r2Total, setR2Total] = useState(0);
const [r2Loading, setR2Loading] = useState(false);
const [globalR2, setGlobalR2] = useState(0);
const [globalSupa, setGlobalSupa] = useState(0);
const [globalCloudUsers, setGlobalCloudUsers] = useState(0);
const [wizardStep, setWizardStep] = useState(0);
 const loadGlobalStorage = async ()=>{
  // 1. Supabase truth: sum of all R2 users
  const { data: profs } = await supabase.from("profiles_public").select("*");
  const r2Used = (profs||[]).filter((p:any)=>p.storage_provider!=="cloudinary").reduce((s:any,p:any)=>s+Number(p.storage_used_bytes||0),0);
  const cloudUsers = (profs||[]).filter((p:any)=>p.storage_provider==="cloudinary").length;
  // 2. Supabase files truth
  const { data: prods } = await supabase.from("products").select("file_size,storage_provider").eq("storage_provider","r2");
  const { data: proofs } = await supabase.from("worth_proof").select("file_size,storage_provider").eq("storage_provider","r2");
  const supaTotal = (prods||[]).reduce((s:any,x:any)=>s+Number(x.file_size||0),0) + (proofs||[]).reduce((s:any,x:any)=>s+Number(x.file_size||0),0);
  setGlobalR2(r2Used); setGlobalSupa(supaTotal); setGlobalCloudUsers(cloudUsers);
  await loadR2Files(); // 3. R2 truth: r2Total from clever-endpoint
}; 
const myHandle = "@" + email.split("@")[0].toLowerCase().trim();
  // ===== BYO SSD - STATE - FIX SETTINGS WHITE SCREEN =====
const [myCloudName, setMyCloudName] = useState("");
const [myCloudPreset, setMyCloudPreset] = useState("im_upload");
const [myCloudSaving, setMyCloudSaving] = useState(false);
const [myStorageUsed, setMyStorageUsed] = useState(0);
const [mySSDLoaded, setMySSDLoaded] = useState(false);

const loadMySSD = async () => {
  if (!myHandle) return;
  try {
    const { data } = await supabase.from("profiles").select("cloudinary_cloud_name,cloudinary_preset,storage_used_bytes").eq("handle", myHandle).maybeSingle();
    if (data) {
      setMyCloudName(data.cloudinary_cloud_name || "");
      setMyCloudPreset(data.cloudinary_preset || "im_upload");
      setMyStorageUsed(Number(data.storage_used_bytes || 0));
    }
  } catch {}
  setMySSDLoaded(true);
};
useEffect(() => { if (myHandle) loadMySSD(); }, [myHandle]);

const saveMySSD = async () => {
  const cloud = myCloudName.trim().toLowerCase();
  const preset = myCloudPreset.trim() || "im_upload";
  if (!cloud) {
    const { error } = await supabase.from("profiles").update({ cloudinary_cloud_name: null, cloudinary_preset: "im_upload", storage_provider: "r2" }).eq("handle", myHandle);
    if (error) return alert("Save failed: " + error.message);
    alert("✅ $SD removed — back on 25MB default");
    return;
  }
  setMyCloudSaving(true);
  const { error } = await supabase.from("profiles").update({ cloudinary_cloud_name: cloud, cloudinary_preset: preset, storage_provider: "cloudinary" }).eq("handle", myHandle);
  setMyCloudSaving(false);
  if (error) return alert("Save failed: " + error.message);
  alert("✅ Your $SD plugged in: " + cloud);
};
const SUPABASE_PROJECT = "gmhtgfbfczgggcsldoky"; // from your clever-endpoint URL
const pingSupabase = async ()=>{
  if(!isAdmin){ alert("Admin only"); return; }
  setSupaStatus("Pinging...");
  const { error } = await supabase.from("products").select("id").limit(1);
  setSupaStatus(error ? "❌ PAUSED / DOWN — tap Resume below" : "✅ AWAKE — Supabase answered");
  if(error) alert("Supabase is paused bro — tap OPEN SUPABASE → Resume project");
};
const loadR2Files = async ()=>{
  if(!isAdmin){ alert("Admin only"); return; }
  setR2Loading(true);
  try{
    const { data:{session} } = await supabase.auth.getSession();
    const r = await fetch("https://gmhtgfbfczgggcsldoky.supabase.co/functions/v1/clever-endpoint", {method:"POST", headers:{"Content-Type":"application/json","Authorization":`Bearer ${session?.access_token}`}, body: JSON.stringify({action:"list"})});
    const j = await r.json();
    if(j.files){ setR2Files(j.files); setR2Total(j.totalBytes || 0); }
    else alert("R2 list failed: "+(j.error||"check Edge Function logs"));
  }catch(e:any){ alert("R2 list failed: "+e.message); }
  setR2Loading(false);
};
const deleteR2FileOnly = async (key:string)=>{
  if(!isAdmin){ alert("Admin only"); return; }
  if(!confirm("Delete this file from R2 forever?\n"+key)) return;
  const { data:{session} } = await supabase.auth.getSession();
  await fetch("https://gmhtgfbfczgggcsldoky.supabase.co/functions/v1/clever-endpoint", {method:"POST", headers:{"Content-Type":"application/json","Authorization":`Bearer ${session?.access_token}`}, body: JSON.stringify({action:"delete", key})});
  setR2Files(prev=>prev.filter((f:any)=>f.key!==key));
  alert("Deleted ✅ — if it was a product, delete the product in Banc too");
};
const [pendingFile, setPendingFile] = useState<any>(null);
const [pendingStatus, setPendingStatus] = useState("for_sale");
const confirmPostDraft = async ()=>{
  if(!modalInfo) return;
  const newStatusEarly = pendingStatus || "for_sale";
if(newStatusEarly==="not_for_sale" && !isAlreadyAsset && assetsCount >= 12){ alert("Assets full (12/12) — Delete OR Sell one"); return; }
  let publicUrl = modalInfo.img, key = modalInfo.drive_file_id;
  if(pendingFile){ const up = await uploadToR2(pendingFile); publicUrl = up.publicUrl; key = up.key; }
  const finalCity = cityDisplay || city || signupCity || "Sandton, Gauteng";
  const newStatus = pendingStatus || "for_sale";
  const newPrice = Number(modalInfo.price) || 0;
  if(String(modalInfo.id).startsWith("local_")){
    const { data, error } = await supabase.from("products").insert({ owner_email: email, img: publicUrl, price: newPrice, title: modalInfo.title, status: newStatus, drive_file_id: key, city: finalCity.split(",")[0].trim(), city_display: finalCity }).select().single();
    if(error){ alert("POST failed: " + error.message); return; }
    if(data) setProducts((prev:any)=>prev.map((p:any)=>p.id===modalInfo.id ? data : p));
  } else {
    const { error } = await supabase.from("products").update({ img: publicUrl, drive_file_id: key, status: newStatus, price: newPrice, title: modalInfo.title }).eq("id", modalInfo.id);
    if(error){ alert("POST failed: " + error.message); return; }
    setProducts((prev:any)=>prev.map((p:any)=>p.id===modalInfo.id ? {...p, img: publicUrl, status: newStatus, price: newPrice, title: modalInfo.title} : p));
  }
  setModalInfo((prev:any)=>prev ? {...prev, img: publicUrl, status: newStatus, price: newPrice, title: modalInfo.title} : prev);
  setPendingFile(null); setShowImageModal(false); loadFeed();
  if(newStatus==="not_for_sale") alert("Saved! In A$$ET$ 📦");
else if(newStatus==="pending") alert("Posted! Pending ⏳ — in $hop + For $ale");
else alert("Posted! In $hop + For $ale 💰");
};
  const confirmProfilePost = async () => {
  if(!modalInfo) return;
  const price = tempPrice ? parseFloat(tempPrice) : 0;
  const title = tempTitle || (modalInfo?.is_cover_post ? "Cover Photo" : (bio || "Profile Photo"));
  try {
    let finalUrl = modalImage;
    if(pendingFile){ const up = await uploadToR2(pendingFile); finalUrl = up.publicUrl; }
    const { data, error } = await supabase.from("products").insert({ img: finalUrl, price: price, title: title, owner_email: email, status: profileStatus === "searching" ? "searching" : profileStatus === "taken" ? "taken" : "free", is_profile_post: !!modalInfo?.is_profile_post, is_cover_post: !!modalInfo?.is_cover_post }).select().single();
    if(error) throw error;
    // ALSO to Page — Page only reads page_posts, not products
    try{ await supabase.from("page_posts").insert({ owner_handle: myHandle, author_handle: myHandle, text: title, image_url: finalUrl, status: "approved" }); }catch(e){ console.log("page_posts insert failed", e); }
    if(modalInfo?.is_cover_post){ if(!finalUrl || finalUrl.startsWith("blob:")){ alert("Cover upload failed — blob not saved, try again"); return; } setProfileCover(finalUrl); try { localStorage.setItem("sim_profile_cover", finalUrl); } catch {} const { error: coverErr } = await supabase.from("profiles").update({ cover_url: finalUrl }).eq("email", email); if(coverErr){ alert("Cover NOT saved: " + coverErr.message); return; } }
    else { setAvatarPreview(finalUrl); setBio(title); await syncProfile(email, totalWorth, finalUrl); }
    setPendingFile(null); setProfileDraftPic(""); setCoverDraftPic(""); setShowImageModal(false); loadFeed(); loadMyPage();
    alert("Posted ✓ — to Page");
  } catch(err:any){ alert("Post failed: " + err.message); }
};
const [worthAssetsOpen, setWorthAssetsOpen] = useState<string|null>(null);
const [marketSearch, setMarketSearch] = useState("");
const [searchTab, setSearchTab] = useState("");
const [storePage, setStorePage] = useState<string|null>(null);
const [showSideloadOpen, setShowSideloadOpen] = useState(false);
const [marketView, setMarketView] = useState("new"); // new or trending
const [bancTab, setBancTab] = useState("forSale"); // "forSale" | "worthhub"

    // ===== $IM BANC - 4 BLOCKS - REAL SUPABASE =====
  const [simBancBlock, setSimBancBlock] = useState<"hub"|"gold"|"silver"|"bronze"|"will"|"memory"|"assets"|"policy"|"shop"|"balance"|"statement">("hub");
useEffect(()=>{
  (window as any).__simBancBack=()=>{
    if(simBancBlock!=="hub"){setSimBancBlock("hub");return true;}
    return false;
  };
  return ()=>{delete (window as any).__simBancBack;};
},[simBancBlock]);
  const [bancOrder, setBancOrder] = useState<string[]>(["gold","silver","bronze","will","memory","assets","balance","statement"]);
const [circleOrder, setCircleOrder] = useState<string[]>(["family","friends","leaders","leading","myquads","joinedquads","supporters","page"]);
const [simOrder, setSimOrder] = useState<string[]>(["eyes","ears","bluetooth","invite","chat","games","sideload","yellow"]);
    const [storeOrder, setStoreOrder] = useState<string[]>(["buyers","sellers","shop","statement","forsale","worthhub","jobs","skills"]);
const [settingsOrder, setSettingsOrder] = useState<string[]>(["about","clout","privacy","blocked","tones","storage","bank","worth"]);
  const displayNameOf = (handle:string)=>{ const p=profiles.find((x:any)=>x.handle===handle); return p?.display_name || p?.name || handle; };
 // ===== 💼 JOB$ + 🛠️ $KILL$ - PUBLIC LIVE FEED - SUPABASE =====
const JOB_7DAYS = 7*24*60*60*1000;
const JOB_CATS = ["All","Accountant","Actor","Actress","Actuary","Admin","Administrator","Adviser","Agent","Agriculture","Air Hostess","Air Traffic Controller","Analyst","Animator","Architect","Artist","Assistant","Athlete","Attorney","Auditor","Author","Babysitter","Baker","Banker","Barber","Barista","Bartender","Beautician","Biologist","Blogger","Bookkeeper","Bricklayer","Builder","Butcher","Buyer","Carpenter","Cashier","CEO","Chef","Chemist","Cleaner","Clerk","Coach","Coder","Consultant","Construction","Content Creator","Cook","Courier","Counsellor","Creator","Customer Service","Dancer","Data Analyst","Dentist","Designer","Developer","Dietitian","Director","DJ","Doctor","Driver","Electrician","Engineer","Estate Agent","Event Planner","Farmer","Fashion Designer","Firefighter","Fisherman","Fitness Trainer","Florist","Foreman","Gardener","Graphic Designer","Hairdresser","Handyman","Health Worker","Helper","Housekeeper","HR","Influencer","Inspector","IT","Janitor","Journalist","Judge","Lab Technician","Landscaper","Lawyer","Lecturer","Librarian","Lifeguard","Makeup Artist","Manager","Manufacturer","Marketer","Mechanic","Midwife","Model","Music","Musician","Nanny","Nurse","Nutritionist","Office Worker","Operator","Optometrist","Painter","Paramedic","Pastor","Pharmacist","Photographer","Physiotherapist","Pilot","Plumber","Police","Politician","Porter","Principal","Producer","Professor","Programmer","Promoter","Psychologist","Public Relations","Receptionist","Repairman","Researcher","Retail","Sales","Scientist","Security","Secretary","Seller","Server","Singer","Social Worker","Soldier","Sportsman","Sportswoman","Student","Supervisor","Surgeon","Tailor","Teacher","Technician","Therapist","Tour Guide","Trader","Trainer","Translator","Truck Driver","Tutor","Undertaker","Vet","Waiter","Waitress","Warehouse Worker","Welder","Writer","Youtuber","Other"];
const SKILL_CATS = ["All","Accountant","Actor","Actress","Actuary","Admin","Administrator","Adviser","Agent","Agriculture","Air Hostess","Air Traffic Controller","Analyst","Animator","Architect","Artist","Assistant","Athlete","Attorney","Auditor","Author","Babysitter","Baker","Banker","Barber","Barista","Bartender","Beautician","Biologist","Blogger","Bookkeeper","Bricklayer","Builder","Butcher","Buyer","Carpenter","Cashier","CEO","Chef","Chemist","Cleaner","Clerk","Coach","Coder","Consultant","Construction","Content Creator","Cook","Courier","Counsellor","Creator","Customer Service","Dancer","Data Analyst","Dentist","Designer","Developer","Dietitian","Director","DJ","Doctor","Driver","Electrician","Engineer","Estate Agent","Event Planner","Farmer","Fashion Designer","Firefighter","Fisherman","Fitness Trainer","Florist","Foreman","Gardener","Graphic Designer","Hairdresser","Handyman","Health Worker","Helper","Housekeeper","HR","Influencer","Inspector","IT","Janitor","Journalist","Judge","Lab Technician","Landscaper","Lawyer","Lecturer","Librarian","Lifeguard","Makeup Artist","Manager","Manufacturer","Marketer","Mechanic","Midwife","Model","Music","Musician","Nanny","Nurse","Nutritionist","Office Worker","Operator","Optometrist","Painter","Paramedic","Pastor","Pharmacist","Photographer","Physiotherapist","Pilot","Plumber","Police","Politician","Porter","Principal","Producer","Professor","Programmer","Promoter","Psychologist","Public Relations","Receptionist","Repairman","Researcher","Retail","Sales","Scientist","Security","Secretary","Seller","Server","Singer","Social Worker","Soldier","Sportsman","Sportswoman","Student","Supervisor","Surgeon","Tailor","Teacher","Technician","Therapist","Tour Guide","Trader","Trainer","Translator","Truck Driver","Tutor","Undertaker","Vet","Waiter","Waitress","Warehouse Worker","Welder","Writer","Youtuber","Other"];
const [jobsList, setJobsList] = useState<any[]>([]);
const [skillsList, setSkillsList] = useState<any[]>([]);
const [jobLastByHandle, setJobLastByHandle] = useState<any>({});
const [jobSearch, setJobSearch] = useState("");
const [jobCat, setJobCat] = useState("All");
const [showJobForm, setShowJobForm] = useState(false);
const [jobForm, setJobForm] = useState({ company:"", location:"", position:"", category:"Admin", salary:"", requirements:"", email:"", phone:"", description:"", type:"Full-time" });
const jobSet = (k:string, v:string)=> setJobForm((p:any)=>({ ...p, [k]:v }));
const [skillSearch, setSkillSearch] = useState("");
const [skillCat, setSkillCat] = useState("All");
const [showSkillForm, setShowSkillForm] = useState(false);
const [editingSkillId, setEditingSkillId] = useState<string|null>(null);
const [skillForm, setSkillForm] = useState({ highestGrade:"", schoolPasses:"", college:"", university:"", degree:"", experienceYears:"", experience:"", certificates:"", location:"", licence:"No", category:"Admin", email:"", phone:"", about:"" });
const skillSet = (k:string, v:string)=> setSkillForm((p:any)=>({ ...p, [k]:v }));
const jobInput:any = { width:"100%", background:"#141414", border:"1px solid #333", color:"white", padding:"12px", borderRadius:"10px", marginBottom:"10px", boxSizing:"border-box", fontSize:"15px" };
const jobLabel:any = { fontSize:"11px", fontWeight:"900", color:"#D4AF37", marginBottom:"4px", letterSpacing:"1px" };
const loadJobsSkills = async ()=>{ try{ const now = Date.now(); const { data: j } = await supabase.from("sim_jobs").select("*").order("created_at", { ascending:false }); const liveJobs = (j||[]).filter((x:any)=> Number(x.expires_at||0) > now); setJobsList(liveJobs); const expired = (j||[]).filter((x:any)=> Number(x.expires_at||0) <= now); if(expired.length){ for(const e of expired){ await supabase.from("sim_jobs").delete().eq("id", e.id); } } const { data: s } = await supabase.from("sim_skills").select("*").order("created_at", { ascending:false }); setSkillsList(s||[]); const { data: last } = await supabase.from("sim_job_last").select("*"); const m:any = {}; (last||[]).forEach((r:any)=> m[r.handle] = Number(r.last_post_at||0)); setJobLastByHandle(m); }catch(e){ console.log("jobs load failed", e); } };
useEffect(()=>{ loadJobsSkills(); const t = setInterval(loadJobsSkills, 60000); return ()=> clearInterval(t); },[]);
useEffect(()=>{ if(storePage==="jobs" || storePage==="skills") loadJobsSkills(); },[storePage]);
const myJob = jobsList.find((j:any)=> j.handle === myHandle);
const myJobBlocked = !!myJob || (jobLastByHandle[myHandle] && Date.now() - Number(jobLastByHandle[myHandle]) < JOB_7DAYS);
const myJobWaitDays = jobLastByHandle[myHandle] ? Math.ceil((JOB_7DAYS - (Date.now() - Number(jobLastByHandle[myHandle]))) / (24*60*60*1000)) : 0;
const mySkill = skillsList.find((s:any)=> s.handle === myHandle);
const jobDaysLeft = (j:any)=> Math.max(0, Math.ceil((JOB_7DAYS - (Date.now() - Number(j.created_at||0))) / (24*60*60*1000)));
const postJob = async ()=>{ await loadJobsSkills(); if(myJobBlocked){ alert("⛔ You already listed a job this week.\n\n1 job per handle per 7 days.\nWait " + myJobWaitDays + " more day(s).\nNo edit after post."); return; } const f = jobForm; if(!f.company.trim() || !f.location.trim() || !f.position.trim() || !f.salary.trim() || !f.requirements.trim() || !f.email.trim()){ alert("⛔ Fill ALL boxes bro: Company, Location, Position, $alary, Requirements, Email."); return; } if(!/^\S+@\S+\.\S+$/.test(f.email.trim())){ alert("⛔ Email unavailable."); return; } const now = Date.now(); const item:any = { id:"job_" + now + "_" + Math.random().toString(36).slice(2,6), handle:myHandle, name: displayNameOf ? displayNameOf(myHandle) : myHandle, company:f.company.trim(), location:f.location.trim(), position:f.position.trim(), category:f.category, salary:f.salary.trim(), requirements:f.requirements.trim(), email:f.email.trim(), phone:f.phone.trim(), description:f.description.trim(), type:f.type, created_at:now, expires_at: now + JOB_7DAYS }; const { error } = await supabase.from("sim_jobs").insert(item); if(error){ alert("❌ Post failed: " + error.message); return; } await supabase.from("sim_job_last").upsert({ handle:myHandle, last_post_at: now }); setJobForm({ company:"", location:"", position:"", category:"Admin", salary:"", requirements:"", email:"", phone:"", description:"", type:"Full-time" }); setShowJobForm(false); await loadJobsSkills(); alert("✅ JOB posted LIVE!.\nExpires in 7 days.\nNO edit after post."); };
const deleteJob = async (id:string)=>{ if(!confirm("Delete your JOB post?\n\nYou cannot post again until your 7 days are up.")) return; await supabase.from("sim_jobs").delete().eq("id", id); await loadJobsSkills(); };
const startEditSkill = ()=>{ if(!mySkill) return; const s:any = mySkill; setSkillForm({ highestGrade: s.highest_grade || s.highestGrade || "", schoolPasses: s.school_passes || s.schoolPasses || "", college: s.college || "", university: s.university || "", degree: s.degree || "", experienceYears: s.experience_years || s.experienceYears || "", experience: s.experience || "", certificates: s.certificates || "", location: s.location || "", licence: s.licence || "No", category: s.category || "Admin", email: s.email || "", phone: s.phone || "", about: s.about || "" }); setEditingSkillId(s.id); setShowSkillForm(true); };
const postSkill = async ()=>{ await loadJobsSkills(); const f = skillForm; if(!f.highestGrade.trim() || !f.experience.trim() || !f.certificates.trim() || !f.location.trim() || !f.email.trim()){ alert("⛔ Fill ALL boxes: Highest Grade, Experience, Certificates, Location, Email."); return; } if(!/^\S+@\S+\.\S+$/.test(f.email.trim())){ alert("⛔ Email unavailable."); return; } if(editingSkillId){ const { error } = await supabase.from("sim_skills").update({ highest_grade:f.highestGrade.trim(), school_passes:f.schoolPasses.trim(), college:f.college.trim(), university:f.university.trim(), degree:f.degree.trim(), experience_years:f.experienceYears.trim(), experience:f.experience.trim(), certificates:f.certificates.trim(), location:f.location.trim(), licence:f.licence, category:f.category, email:f.email.trim(), phone:f.phone.trim(), about:f.about.trim() }).eq("id", editingSkillId).eq("handle", myHandle); if(error){ alert("❌ Edit failed: " + error.message); return; } setEditingSkillId(null); setSkillForm({ highestGrade:"", schoolPasses:"", college:"", university:"", degree:"", experienceYears:"", experience:"", certificates:"", location:"", licence:"No", category:"Admin", email:"", phone:"", about:"" }); setShowSkillForm(false); await loadJobsSkills(); alert("✅ $KILL$ EDITED."); return; } if(mySkill){ alert("⛔ You already listed your $KILL$.\n\nTap EDIT MY LI$TING to change it."); return; } const now = Date.now(); const item:any = { id:"skill_" + now + "_" + Math.random().toString(36).slice(2,6), handle:myHandle, name: displayNameOf ? displayNameOf(myHandle) : myHandle, highest_grade:f.highestGrade.trim(), school_passes:f.schoolPasses.trim(), college:f.college.trim(), university:f.university.trim(), degree:f.degree.trim(), experience_years:f.experienceYears.trim(), experience:f.experience.trim(), certificates:f.certificates.trim(), location:f.location.trim(), licence:f.licence, category:f.category, email:f.email.trim(), phone:f.phone.trim(), about:f.about.trim(), created_at:now }; const { error } = await supabase.from("sim_skills").insert(item); if(error){ alert("❌ Post failed: " + error.message); return; } setSkillForm({ highestGrade:"", schoolPasses:"", college:"", university:"", degree:"", experienceYears:"", experience:"", certificates:"", location:"", licence:"No", category:"Admin", email:"", phone:"", about:"" }); setShowSkillForm(false); await loadJobsSkills(); alert("✅ $KILL$ posted LIVE!."); };
const deleteSkill = async (id:string)=>{ if(!confirm("Delete your $KILL$ CV?.")) return; await supabase.from("sim_skills").delete().eq("id", id); await loadJobsSkills(); };
const skillShow = (s:any)=> ({ ...s, highestGrade: s.highest_grade || s.highestGrade, schoolPasses: s.school_passes || s.schoolPasses, experienceYears: s.experience_years || s.experienceYears });
const filteredJobs = jobsList.filter((j:any)=> (jobCat==="All" || j.category===jobCat) && (jobSearch==="" || [j.company,j.location,j.position,j.category,j.salary,j.requirements,j.email,j.handle,j.name,j.description].join(" ").toLowerCase().includes(jobSearch.toLowerCase())));
const filteredSkillsRaw = skillsList.filter((s:any)=> (skillCat==="All" || s.category===skillCat) && (skillSearch==="" || [s.highest_grade,s.school_passes,s.college,s.university,s.degree,s.experience,s.experience_years,s.certificates,s.location,s.licence,s.category,s.email,s.handle,s.name,s.about].join(" ").toLowerCase().includes(skillSearch.toLowerCase())));
const filteredSkills = filteredSkillsRaw.map(skillShow); 
const [spinKey, setSpinKey] = useState(0);
const rotateTimerRef = useRef<any>(null);
const rotateOnce = (which:"banc"|"circle"|"store"|"settings"|"sim", dir:1|-1)=>{ if(which==="sim") setSimOrder(prev=> dir===1 ? [prev[prev.length-1], ...prev.slice(0,-1)] : [...prev.slice(1), prev[0]]); else if(which==="banc") setBancOrder(prev=> dir===1 ? [prev[prev.length-1], ...prev.slice(0,-1)] : [...prev.slice(1), prev[0]]); else if(which==="store") setStoreOrder(prev=> dir===1 ? [prev[prev.length-1], ...prev.slice(0,-1)] : [...prev.slice(1), prev[0]]); else if(which==="settings") setSettingsOrder(prev=> dir===1 ? [prev[prev.length-1], ...prev.slice(0,-1)] : [...prev.slice(1), prev[0]]); else setCircleOrder(prev=> dir===1 ? [prev[prev.length-1], ...prev.slice(0,-1)] : [...prev.slice(1), prev[0]]); setSpinKey(k=>k+1); };
const startRotateHold = (which:"banc"|"circle"|"store"|"settings"|"sim", dir:1|-1)=>{ rotateOnce(which, dir); rotateTimerRef.current=setTimeout(()=>{ rotateTimerRef.current=setInterval(()=>rotateOnce(which, dir), 320); }, 450); };
const stopRotateHold = ()=>{ if(rotateTimerRef.current){ clearTimeout(rotateTimerRef.current); clearInterval(rotateTimerRef.current); rotateTimerRef.current=null; } };
const rotateBtnStyle:any = {width:"60px", height:"60px", borderRadius:"50%", fontSize:"26px", fontWeight:"900", cursor:"pointer", touchAction:"none", userSelect:"none", WebkitUserSelect:"none"};
const smoothGridStyle:any = {transition:"all 0.35s ease"};
  const [policyPlan, setPolicyPlan] = useState<"GOLD"|"SILVER"|"BRONZE">("GOLD");
  const [policyMembers, setPolicyMembers] = useState<any[]>([]);
  const [policyPayments, setPolicyPayments] = useState<any[]>([]);
  const [myPolicy, setMyPolicy] = useState<any>(null);
  const [shopRows, setShopRows] = useState<any[]>([]);
  const [willRows, setWillRows] = useState<any[]>([]);
  const [beneRows, setBeneRows] = useState<any[]>([]);
  const [policyName, setPolicyName] = useState("");
  const [policyId, setPolicyId] = useState("");
  const [policyPhone, setPolicyPhone] = useState("");
  const [policyAddress, setPolicyAddress] = useState("");
  const [correctionNote, setCorrectionNote] = useState("");
  const [willAsset, setWillAsset] = useState("");
  const [willToHandle, setWillToHandle] = useState("");
  const [willMessage, setWillMessage] = useState("");
  const [beneHandle, setBeneHandle] = useState("");
  const [beneName, setBeneName] = useState("");
  const [beneId, setBeneId] = useState("");
  const getLowestFreedNumber = (taken:number[], max:number) => { for(let i=1;i<=max;i++){ if(!taken.includes(i)) return i; } return null; };
  const loadBanc = async ()=>{
    const {data:m} = await supabase.from("sim_policy_members").select("*").order("member_number",{ascending:true});
    if(m) setPolicyMembers(m);
    const {data:p} = await supabase.from("sim_policy_payments").select("*").order("created_at",{ascending:false});
    if(p) setPolicyPayments(p);
    const {data:mine} = await supabase.from("sim_policy_members").select("*").eq("handle",myHandle).maybeSingle();
    if(mine) setMyPolicy(mine); else setMyPolicy(null);
    const {data:s} = await supabase.from("shop_statement").select("*").eq("seller_handle",myHandle).order("created_at",{ascending:false});
if(s){ const now = Date.now(); const live = s.filter((r:any)=>{ const exp = r.expires_at ? new Date(r.expires_at).getTime() : new Date(r.created_at).getTime() + 3*24*60*60*1000; return exp > now; }); const dead = s.filter((r:any)=>{ const exp = r.expires_at ? new Date(r.expires_at).getTime() : new Date(r.created_at).getTime() + 3*24*60*60*1000; return exp <= now; }); for(const d of dead){ await supabase.from("shop_statement").delete().eq("id", d.id); } setShopRows(live); }
    const {data:w} = await supabase.from("will_items").select("*").eq("owner_handle",myHandle).order("created_at",{ascending:false});
    if(w) setWillRows(w);
    const {data:b} = await supabase.from("sim_beneficiaries").select("*").eq("owner_handle",myHandle).order("sort_order",{ascending:true});
    if(b) setBeneRows(b);
  };
  useEffect(()=>{ if(myHandle) loadBanc(); },[myHandle]);
  const goldCount = policyMembers.filter((x:any)=>x.plan==="GOLD" && x.status==="active").length;
  const silverCount = policyMembers.filter((x:any)=>x.plan==="SILVER" && x.status==="active").length;
  const myApproved = policyPayments.filter((x:any)=>x.handle===myHandle && x.status==="approved");
  const policyBalance = myApproved.reduce((s:any,x:any)=>s + (x.amount||0), 0);
  const policyNumber = myPolicy ? myPolicy.member_number : 0;
  const goldSignupPay = policyPayments.find((x:any)=>x.handle===myHandle && x.plan==="GOLD" && x.payment_type==="signup");
const goldStatus = !goldSignupPay ? "none" : goldSignupPay.status==="approved" ? "approved" : goldSignupPay.status==="rejected" ? "rejected" : "pending";
const goldApproved = goldStatus==="approved";
const goldPending = goldStatus==="pending";
const bronzeCount = policyMembers.filter((x:any)=>x.plan==="BRONZE" && x.status==="active").length;
const silverSignupPay = policyPayments.find((x:any)=>x.handle===myHandle && x.plan==="SILVER" && x.payment_type==="signup");
const silverStatus = !silverSignupPay ? "none" : silverSignupPay.status==="approved" ? "approved" : silverSignupPay.status==="rejected" ? "rejected" : "pending";
const silverApproved = silverStatus==="approved";
const silverPending = silverStatus==="pending";
const bronzeSignupPay = policyPayments.find((x:any)=>x.handle===myHandle && x.plan==="BRONZE" && x.payment_type==="signup");
const bronzeStatus = !bronzeSignupPay ? "none" : bronzeSignupPay.status==="approved" ? "approved" : bronzeSignupPay.status==="rejected" ? "rejected" : "pending";
const bronzeApproved = bronzeStatus==="approved";
const bronzePending = bronzeStatus==="pending";
  const isAdmin = myHandle === "@drevanwyk1";
  // ===== V1 WORTH HUB — DRIVES + WALLET + SUBS =====
const [worthDrives, setWorthDrives] = useState<any[]>([]);
  const getDriveToken = (slot:number) => {
  const d = worthDrives.find((x:any)=>x.slot===slot) || worthDrives[0];
  return { drive: d, token: d?.provider_token || null };
};
// NEW: Get a FRESH Google token from the live Supabase session, not the stale DB token
const getFreshDriveToken = async (slot:number) => {
  const { data:{session} } = await supabase.auth.getSession();
  const fresh = session?.provider_token || null;
  const d = worthDrives.find((x:any)=>x.slot===slot) || worthDrives[0];
  if(fresh && d && fresh !== d.provider_token){
    await supabase.from("worth_drives").update({ provider_token: fresh }).eq("id", d.id);
    setWorthDrives((prev:any)=>prev.map((x:any)=>x.id===d.id ? {...x, provider_token: fresh} : x));
    return { drive: d, token: fresh };
  }
  return { drive: d, token: fresh || d?.provider_token || null };
};
// NEW: Any Drive call that gets 401 = token dead -> auto reconnect, don't make user figure it out
const driveFetch = async (url:string, opts:any, slot:number=1) => {
  let { drive, token } = await getFreshDriveToken(slot);
  let res = await fetch(url, { ...opts, headers:{ ...(opts?.headers||{}), Authorization:"Bearer "+token } });
  if(res.status===401){
    alert("Drive session expired — tap Allow once to reconnect, then try again");
    await connectDriveAuto(slot, email);
  }
  return res;
};
const [worthPages, setWorthPages] = useState<any[]>([]);
const [worthProof, setWorthProof] = useState<any[]>([]);
const [proofTitle, setProofTitle] = useState("");
const [proofFile, setProofFile] = useState<any>(null);
const [proofCat, setProofCat] = useState("Music");
const [proofType, setProofType] = useState("music");
const [storeWorthFolder, setStoreWorthFolder] = useState("All");
const [proofFree, setProofFree] = useState(false);
const [worthCounts, setWorthCounts] = useState<any>({});
const [productViewCount, setProductViewCount] = useState(0);
const [realNameInput, setRealNameInput] = useState("");
const [realNameHint, setRealNameHint] = useState("");
const [isRecordingVoice, setIsRecordingVoice] = useState(false);
const [voiceSecs, setVoiceSecs] = useState(0);
const [pendingVoice, setPendingVoice] = useState<{blob:Blob;url:string;secs:number}|null>(null);
const [voiceBusy, setVoiceBusy] = useState(false);
const voiceCancelRef = useRef(false);
const voiceRecorderRef = useRef<any>(null); const voiceChunksRef = useRef<any[]>([]); const voiceTargetRef = useRef<string>(""); const voiceTimerRef = useRef<any>(null); const voiceSecsRef = useRef(0);
const uploadVoiceToR2 = async (blob:Blob)=>{
  const file = new File([blob], "voice_"+Date.now()+".webm", {type:"audio/webm"});
  const { publicUrl, key } = await uploadToR2(file);
  return { id:key, url:publicUrl };
};
  
const addWorthView = async (worthId:string)=>{ if(!worthId || !myHandle) return; await supabase.from("worth_proof_views").upsert({ worth_id: worthId, viewer_handle: myHandle, viewer_email: email }, { onConflict:"worth_id,viewer_handle" }); };
const saveRealName = async ()=>{ const name=realNameInput.trim(); if(!name) return alert("Type your display name bro"); if(name.length<2 || name.length>40) return alert("Display name must be 2-40 characters"); if(!/^[A-Za-zÀ-ÿ0-9 $._'&-]+$/.test(name)) return alert("No emojis bro — letters, numbers, spaces, $ . _ ' & - only"); const {data:me}=await supabase.from("profiles").select("display_name_changed_at").eq("email", email).maybeSingle(); if(me?.display_name_changed_at){ const left=Math.ceil((7*24*60*60*1000-(Date.now()-new Date(me.display_name_changed_at).getTime()))/(24*60*60*1000)); if(left>0) return alert("You can change your display name again in "+left+" day(s)"); } const {error}=await supabase.from("profiles").update({ display_name:name, display_name_changed_at:new Date().toISOString() }).eq("email", email); if(error) return alert(error.message); setRealNameHint("Saved ✓ Next change in 7 days"); loadFeed(); };
const [walletTx, setWalletTx] = useState<any[]>([]);
const [bankName, setBankName] = useState(""); const [bankAccount, setBankAccount] = useState(""); const [bankHolder, setBankHolder] = useState(""); const [bankBranch, setBankBranch] = useState("");
const [stmtSearch, setStmtSearch] = useState(""); const [stmtFilter, setStmtFilter] = useState("all");
const [checkoutPage, setCheckoutPage] = useState<any>(null);
const loadWorthHub = async ()=>{
  const {data:d} = await supabase.from("worth_drives").select("*").eq("owner_handle", myHandle).order("slot",{ascending:true}); if(d) setWorthDrives(d);
  const {data:p} = await supabase.from("worth_pages").select("*").eq("owner_handle", myHandle).order("category",{ascending:true}); if(p) setWorthPages(p);
  // GLOBAL FEED: all public worth_proof + my own, newest first — feels like Supabase Storage
  const {data:pr} = await supabase.from("worth_proof").select("*").or(`is_public.eq.true,owner_handle.eq.${myHandle}`).order("created_at",{ascending:false}).limit(200); if(pr) setWorthProof(pr);
  const {data:w} = await supabase.from("wallet_transactions").select("*").eq("owner_handle", myHandle).order("created_at",{ascending:false}); if(w) setWalletTx(w);
  const {data:b} = await supabase.from("user_bank_accounts").select("*").eq("owner_handle", myHandle).maybeSingle(); if(b){ setBankName(b.bank_name||""); setBankAccount(b.account_number||""); setBankHolder(b.account_name||""); setBankBranch(b.branch_code||""); }
};
useEffect(()=>{ if(myHandle) loadWorthHub(); },[myHandle]);
  // LIVE FOR ALL USERS — worth_proof INSERT / UPDATE / DELETE pushes to every phone instantly
useEffect(()=>{
  const ch = supabase.channel("worth-live")
    .on("postgres_changes", {event:"INSERT", schema:"public", table:"worth_proof"}, (pl:any)=>{
      if(!pl.new) return;
      if(pl.new.is_public || pl.new.owner_handle===myHandle){
        setWorthProof((prev:any)=>[pl.new, ...prev.filter((x:any)=>x.id!==pl.new.id)]);
      }
    })
    .on("postgres_changes", {event:"UPDATE", schema:"public", table:"worth_proof"}, (pl:any)=>{
      if(!pl.new) return;
      setWorthProof((prev:any)=>prev.map((x:any)=>x.id===pl.new.id ? pl.new : x));
    })
    .on("postgres_changes", {event:"DELETE", schema:"public", table:"worth_proof"}, (pl:any)=>{
      if(!pl.old) return;
      setWorthProof((prev:any)=>prev.filter((x:any)=>x.id!==pl.old.id));
      if(nowPlaying?.id===pl.old.id) setNowPlaying(null);
    })
    .subscribe();
  return ()=>{ supabase.removeChannel(ch); };
},[myHandle]);
// WALLET MATH — auto, from ledger only
const walletBalance = walletTx.filter((t:any)=>t.type!=="platform_share").reduce((s:any,t:any)=> s + (t.type==="withdraw" ? -Number(t.amount_creator||0) : Number(t.amount_creator||0)), 0);
const walletLifetime = walletTx.filter((t:any)=>t.type!=="withdraw").reduce((s:any,t:any)=> s + Number(t.amount_creator||0), 0);
const walletMonth = walletTx.filter((t:any)=>{ const d=new Date(t.created_at); const n=new Date(); return t.type!=="withdraw" && d.getMonth()===n.getMonth() && d.getFullYear()===n.getFullYear(); }).reduce((s:any,t:any)=> s + Number(t.amount_creator||0), 0);
const [adminPlatformBalance, setAdminPlatformBalance] = useState(0);
useEffect(()=>{ if(!isAdmin) return; (async()=>{ const {data} = await supabase.from("wallet_transactions").select("amount_platform").eq("type","platform_share"); if(data) setAdminPlatformBalance(data.reduce((s:any,x:any)=>s+Number(x.amount_platform||0),0)); })(); },[isAdmin, walletTx]);
const filteredWallet = walletTx.filter((t:any)=>{ if(stmtFilter==="in" && t.type==="withdraw") return false; if(stmtFilter==="out" && t.type!=="withdraw") return false; if(stmtSearch && !((t.from_handle||"")+" "+(t.category||"")).toLowerCase().includes(stmtSearch.toLowerCase())) return false; return true; });
    // Step 9: Runs when Google sends user back after Allow
  const finishDriveConnect = async ()=>{
    const params = new URLSearchParams(window.location.search);
    const slot = Number(params.get("drive_slot"));
    if(!slot) return;
    if((window as any).__driveDone) return; (window as any).__driveDone = true;
    const { data:{session} } = await supabase.auth.getSession();
    const token = session?.provider_token;
    const refresh = (session as any)?.provider_refresh_token || null;
    if(!token){ alert("Google did not give Drive permission bro — tap Connect again and tap Allow"); return; }
    const handle = "@" + (session?.user?.email||"").split("@")[0].toLowerCase().trim();
    const myEmail = session?.user?.email || email;
    window.history.replaceState({}, "", window.location.pathname);
    // FIX: Reuse existing Worth Hub folder, don't create a new one every reconnect
    let folder:any = null;
    try {
      const search = await fetch("https://www.googleapis.com/drive/v3/files?q=" + encodeURIComponent("name='Worth Hub' and mimeType='application/vnd.google-apps.folder' and trashed=false") + "&fields=files(id,name)", { headers:{ Authorization:"Bearer "+token } });
      const found = await search.json();
      folder = found.files?.[0] || null;
    } catch(e) { folder = null; }
    if(!folder){
      const fr = await fetch("https://www.googleapis.com/drive/v3/files", { method:"POST", headers:{ Authorization:"Bearer "+token, "Content-Type":"application/json" }, body: JSON.stringify({ name:"Worth Hub", mimeType:"application/vnd.google-apps.folder" }) });
      folder = await fr.json();
    }
    if(!folder.id){ alert("Folder failed: "+JSON.stringify(folder)); return; }
    const qr = await fetch("https://www.googleapis.com/drive/v3/about?fields=storageQuota", { headers:{ Authorization:"Bearer "+token } });
    const q = await qr.json();
    const used = Number(q.storageQuota?.usage||0)/1024**3;
    const total = Number(q.storageQuota?.limit||15*1024**3)/1024**3;
    const { error } = await supabase.from("worth_drives").upsert({ owner_handle: handle, owner_email: myEmail, gmail: params.get("drive_gmail") || myEmail, drive_label: slot===1 ? "Drive 1 — Default" : "Drive "+slot, drive_id: folder.id, drive_folder_id: folder.id, slot, is_default: slot===1, provider_token: token, provider_refresh_token: refresh, permission: "read_write", quota_used_gb: used, quota_total_gb: total, quota_updated_at: new Date().toISOString(), status:"connected" }, { onConflict:"owner_handle,slot" });
    if(error){ alert(error.message); return; }
    alert("Drive "+slot+" connected ✅ — Worth Hub folder created + LIVE: "+used.toFixed(1)+"GB / "+total.toFixed(0)+"GB");
    loadWorthHub();
  };
useEffect(()=>{ finishDriveConnect(); },[]);
// Step 6: Signup Gmail = Drive 1. Settings Drive 2-6 = same flow, different slot.
const connectDriveAuto = async (slot:number, forcedGmail?:string)=>{
  const gmail = forcedGmail || (slot===1 ? email : prompt("Drive "+slot+" — type the OTHER Gmail for this Drive"));
  if(!gmail) return;
  const { error } = await supabase.auth.signInWithOAuth({ provider:"google", options:{ scopes:"https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email", queryParams:{ access_type:"offline", prompt: slot===1 ? "consent" : "select_account consent", login_hint: gmail.trim() }, redirectTo: window.location.origin+"?drive_slot="+slot+"&drive_gmail="+encodeURIComponent(gmail.trim()) } });
  if(error) alert(error.message);
};
// DRIVES — V1 paste, V2 OAuth
const connectDrive = async (slot:number)=>{ alert("Use + Connect Gmail Drive — Allow only. Paste mode is off, it creates fake drives."); };
const disconnectDrive = async (slot:number)=>{ if(slot===1 && !confirm("Drive 1 is Default bro. Replace it? This will delete it, then you must connect a new Drive 1.")) return; if(!confirm("Disconnect Drive "+slot+"? Files stay in YOUR Drive, we only delete the link.")) return; await supabase.from("worth_drives").delete().eq("owner_handle", myHandle).eq("slot", slot); loadWorthHub(); };
const saveBankAccount = async ()=>{ if(!bankName || !bankAccount || !bankHolder) return alert("Bank name + account + holder name needed bro"); const {error} = await supabase.from("user_bank_accounts").upsert({owner_handle:myHandle, bank_name:bankName, account_number:bankAccount, account_name:bankHolder, branch_code:bankBranch}); if(error) return alert(error.message); alert("Bank account saved ✅ — withdrawals will go here"); };
const saveWorthPrice = async (cat:string)=>{ const el:any = document.getElementById("price-"+cat); const price = parseFloat(el?.value||"0")||0; if(price<0) return alert("Price can't be negative bro"); const {error} = await supabase.from("worth_pages").upsert({owner_handle:myHandle, category:cat, title:cat, price, drive_slot:1, is_active:true}, {onConflict:"owner_handle,category"}); if(error) return alert(error.message); alert(cat+" = R"+price.toFixed(2)+" / month ✅ — you get 75%, Worth Hub gets 25%"); loadWorthHub(); };
// CHECKOUT + SPLIT — V1 Peach placeholder, V2 real Peach webhook
const openCheckout = (page:any, creatorHandle:string)=>{ setCheckoutPage({...page, creator_handle:creatorHandle}); };
const confirmPeachPayV1 = async ()=>{ if(!checkoutPage) return; const total = Number(checkoutPage.price||0); if(total<=0){ alert("This page is FREE bro — unlocked ✅"); setCheckoutPage(null); return; } const creatorShare = Math.round(total*0.75*100)/100; const platformShare = Math.round(total*0.25*100)/100; const ref = "PEACH-V1-"+Date.now(); // V2: real Peach ref from webhook
  const {error:e1} = await supabase.from("worth_subs").insert({fan_handle:myHandle, fan_email:email, creator_handle:checkoutPage.creator_handle, category:checkoutPage.category, price_paid:total, creator_share:creatorShare, platform_share:platformShare, status:"active", peach_ref:ref}); if(e1) return alert(e1.message);
  const {error:e2} = await supabase.from("wallet_transactions").insert([
    {owner_handle:checkoutPage.creator_handle, type:"sub_credit", amount_total:total, amount_creator:creatorShare, amount_platform:platformShare, from_handle:myHandle, category:checkoutPage.category, peach_ref:ref, status:"paid"},
    {owner_handle:"@worthhub", type:"platform_share", amount_total:total, amount_creator:0, amount_platform:platformShare, from_handle:myHandle, category:checkoutPage.category, peach_ref:ref, status:"paid"}
  ]); if(e2) return alert(e2.message);
  alert("Paid R"+total.toFixed(2)+" ✅ — Creator gets R"+creatorShare.toFixed(2)+" (75%), Worth Hub gets R"+platformShare.toFixed(2)+" (25%). Unlocked!"); setCheckoutPage(null); loadWorthHub(); };
const requestWithdraw = async ()=>{ const amt = parseFloat(prompt("Withdraw amount? Min R50. Balance: R"+walletBalance.toFixed(2))||"0")||0; if(amt<50) return alert("Min withdraw is R50 bro"); if(amt>walletBalance) return alert("Can't withdraw more than your Balance bro"); if(!bankAccount) return alert("Save your Bank Account in Settings first bro"); const {error} = await supabase.from("payout_requests").insert({owner_handle:myHandle, amount:amt, bank_name:bankName, bank_account:bankAccount, account_name:bankHolder, status:"pending"}); if(error) return alert(error.message); const {error:e2} = await supabase.from("wallet_transactions").insert({owner_handle:myHandle, type:"withdraw", amount_total:amt, amount_creator:amt, amount_platform:0, bank_label:bankName+" ****"+String(bankAccount).slice(-4), peach_ref:"PAYOUT-"+Date.now(), status:"pending"}); if(e2) return alert(e2.message); alert("Withdraw R"+amt.toFixed(2)+" requested ✅ — V1: payout request saved. V2: Supabase calls Peach to send it to "+bankName+" ****"+String(bankAccount).slice(-4)); loadWorthHub(); };
const downloadStatementPDF = ()=>{ const rows = filteredWallet.map((t:any)=>`${new Date(t.created_at).toLocaleDateString()} | ${t.type} | ${t.from_handle||""} | ${t.category||""} | ${t.type==="withdraw" ? "-" : "+"}R${Number(t.amount_creator||0).toFixed(2)}`).join("\n"); const blob = new Blob(["WORTH HUB $TATEMENT\n"+myHandle+"\nBalance: R"+walletBalance.toFixed(2)+"\n\n"+rows], {type:"text/plain"}); const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download="worthhub-statement.txt"; a.click(); alert("V1: Statement downloaded as .txt. V2: Real PDF with Peach refs."); };
// DRIVE GATE — if no drives, block app
const hasDrive = worthDrives.length>0;
const showDriveGate = false; // R2 ONLY - Drive skipped, no gate
  // ===== WORTH HUB PLAYER — STREAM FROM DRIVE, NEVER DOWNLOAD =====
const [nowPlaying, setNowPlaying] = useState<any>(null);
const [isPlaying, setIsPlaying] = useState(false);
const [playerPos, setPlayerPos] = useState(0);
const getDriveFileId = (link:string)=>{ if(!link) return ""; const m = link.match(/\/d\/([^\/]+)/) || link.match(/[?&]id=([^&]+)/); return m ? m[1] : link; };
const getDriveStreamUrl = (link:string)=>{ const id = getDriveFileId(link); return "https://drive.google.com/uc?export=download&id="+id; }; // V1: Drive direct stream. V2: Drive API temp URL with token
  const R2_PUBLIC_URL = "https://pub-b22beb3bbb4744aead28c5b9e50f382a.r2.dev";
const getLiveDriveUrl = (post:any)=>{
  if(post?.storage_provider === "r2" && post?.public_url) return post.public_url;
  if(post?.public_url && post.public_url.includes("r2.dev")) return post.public_url;
  if(post?.public_url) return post.public_url;
  const id = post?.drive_file_id || getDriveFileId(post?.drive_link || post?.stream_url || "");
  if(!id) return "";
  if(post?.file_type==="photo") return "https://drive.google.com/thumbnail?id="+id+"&sz=w1200";
  return "https://drive.google.com/file/d/"+id+"/preview";
};
const getDrivePreviewUrl = (link:string)=>{ const id = getDriveFileId(link); return "https://drive.google.com/file/d/"+id+"/preview"; };
const [worthSubsMine, setWorthSubsMine] = useState<any[]>([]);
const loadMySubs = async ()=>{ const {data} = await supabase.from("worth_subs").select("*").eq("fan_handle", myHandle).eq("status","active"); if(data) setWorthSubsMine(data); };
useEffect(()=>{ if(myHandle) loadMySubs(); },[myHandle]);
const isLockedPreview = (proof:any)=>{ if(!proof) return false; if(proof.owner_handle===myHandle) return false; const subs = Array.isArray(worthSubsMine) ? worthSubsMine : []; const sub = subs.find((s:any)=>s && s.creator_handle===proof.owner_handle && s.category===proof.category && s.status==="active"); return !sub && !proof.is_free; };
const openPlayer = (proof:any)=>{ setNowPlaying(proof); setPlayerPos(0); setIsPlaying(true); };
const closePlayer = ()=>{ setNowPlaying(null); setIsPlaying(false); setPlayerPos(0); };
const uploadProofFromPhone = async ()=>{
  if(!proofTitle.trim()) return alert("Type a title first");
if(!proofFile) return alert("Tap Pick from Phone first — No file picked yet");
  const type = proofFile.type.startsWith("video") ? "video" : proofFile.type.startsWith("audio") ? "music" : "photo";
  try{
    const up = await uploadToR2(proofFile);
const publicUrl = up.publicUrl;
const key = up.key;
    const { error } = await supabase.from("worth_proof").insert({
      owner_handle: myHandle, category: proofCat, title: proofTitle.trim(),
      drive_link: publicUrl, drive_file_id: key, drive_slot: 99,
      storage_provider: myCloudName.trim() ? "cloudinary" : "r2", price: 0, is_free: proofFree,
      file_type: type, mime_type: proofFile.type, file_size: proofFile.size,
      media_status: "ok", is_public: true, public_url: publicUrl
    });
    if(error) throw new Error("Supabase insert failed: " + error.message + " — check worth_proof columns + RLS");
    setProofTitle(""); setProofFile(null);
    await loadWorthHub();
    alert("Uploaded ✅ — now in Worth Hub");
  }catch(e:any){
    console.log("R2 failed", e);
    return alert("Upload failed — " + (e.message || "try again"));
  }
};
  // AUTO-DETECT: Owner only. If Drive file deleted OR changed, delete WHOLE post + reactions + comments from Supabase.
const deleteWorthPostCascade = async (proof:any)=>{
  if(!proof?.id) return;
  await supabase.from("worth_proof_reactions").delete().eq("proof_id", proof.id);
  await supabase.from("worth_proof_comments").delete().eq("proof_id", proof.id);
  await supabase.from("worth_proof").delete().eq("id", proof.id);
  setWorthProof((prev:any)=>prev.filter((x:any)=>x.id!==proof.id));
  if(nowPlaying?.id===proof.id) setNowPlaying(null);
};

const deleteProductCascade = async (product:any)=>{
  if(!product?.id) return;
  await supabase.from("product_reactions").delete().eq("product_id", product.id);
  await supabase.from("product_comments").delete().eq("product_id", product.id);
  await supabase.from("products").delete().eq("id", product.id);
  setProducts((prev:any)=>prev.filter((x:any)=>x.id!==product.id));
};

const checkMediaIntegrity = async (post:any, table:"worth_proof"|"products")=>{
  if(!post?.drive_file_id) return "ok";
  // Only owner can check their own Drive — viewer has no token
  if(post.owner_handle!==myHandle && !(post.owner_email===email && String(post.owner_email||"").includes("@") && String(post.owner_email||"").includes("."))) return "skip";
  const { data:{session} } = await supabase.auth.getSession();
  const token = session?.provider_token;
  if(!token) return "skip";
  try{
    const fr = await fetch("https://www.googleapis.com/drive/v3/files/"+post.drive_file_id+"?fields=id,md5Checksum,modifiedTime,size,version,trashed", { headers:{ Authorization:"Bearer "+token } });
    const cur = await fr.json();
    if(cur.error?.code===404 || cur.trashed===true){
      // DELETED in Drive → delete whole post + reactions + comments
      if(table==="worth_proof") await deleteWorthPostCascade(post);
      else await deleteProductCascade(post);
      alert("Deleted in Drive — whole post + reactions + comments removed ✅");
      return "deleted";
    }
    const changed = (post.drive_md5 && cur.md5Checksum && post.drive_md5!==cur.md5Checksum)
      || (post.drive_size && cur.size && Number(post.drive_size)!==Number(cur.size))
      || (post.drive_modified_time && cur.modifiedTime && post.drive_modified_time!==cur.modifiedTime);
    if(changed){
      // CHANGED in Drive → delete whole post + reactions + comments
      if(table==="worth_proof") await deleteWorthPostCascade(post);
      else await deleteProductCascade(post);
      alert("Photo changed in Drive — whole post + reactions + comments removed ✅");
      return "changed";
    }
    return "ok";
  }catch(e){ return "skip"; }
};

// Run check when OWNER opens app — checks their own posts only
useEffect(()=>{
  if(!myHandle) return;
  (async()=>{
    const { data:{session} } = await supabase.auth.getSession();
    if(!session?.provider_token) return;
    for(const p of worthProof.filter((x:any)=>x.owner_handle===myHandle)){
      await checkMediaIntegrity(p, "worth_proof");
    }
  })();
},[myHandle]);
const myPlanStatus = !myPolicy ? "none" : myPolicy.plan==="GOLD" ? goldStatus : myPolicy.plan==="SILVER" ? silverStatus : myPolicy.plan==="BRONZE" ? bronzeStatus : "none";
const myPlanApproved = myPlanStatus==="approved";
const myPlanPending = myPlanStatus==="pending";
const policyPage = !myPolicy ? "signup" : myPlanPending ? "pending" : myPlanApproved ? "statement" : "signup";
  
  const fmtDate = (d:any)=>{ if(!d) return "—"; const t=new Date(d); return t.toLocaleDateString("en-ZA",{day:"2-digit",month:"short",year:"numeric"}) + " • " + t.toLocaleTimeString("en-ZA",{hour:"2-digit",minute:"2-digit"}); };
const ageText = (d:any)=>{ if(!d) return ""; const ms=Date.now()-new Date(d).getTime(); const days=Math.floor(ms/86400000); if(days<1) return "Today"; if(days===1) return "1 day ago"; if(days<30) return days+" days ago"; if(days<365) return Math.floor(days/30)+" months ago"; return Math.floor(days/365)+" years ago"; };
  const shopTotal = shopRows.reduce((s:any,x:any)=>s + (x.amount||0), 0);
  const policyRef = policyName && policyId ? `SIMPOLICY ${policyName.toUpperCase()} ${policyId.slice(-4)}` : "";
  const signupPolicy = async (plan:string, amount:number)=>{
    if(!policyName.trim() || !policyId.trim()){ alert("Fill Name + ID first"); return; }
    const max = plan==="GOLD" ? 30 : plan==="SILVER" ? 60 : 90;
    const taken = policyMembers.filter((x:any)=>x.plan===plan && x.status==="active").map((x:any)=>x.member_number);
    const num = getLowestFreedNumber(taken, max);
    if(!num){ alert("No open spots in "+plan); return; }
    const ref = `SIMPOLICY ${policyName.toUpperCase()} ${policyId.slice(-4)}`;
    const {error} = await supabase.from("sim_policy_members").insert({handle:myHandle, real_name:policyName, id_number:policyId, phone:policyPhone, address:policyAddress, plan, member_number:num, status:"pending", reference:ref});
    if(error){ alert(error.message); return; }
    await supabase.from("sim_policy_payments").insert({handle:myHandle, plan, member_number:num, amount, payment_type:"signup", reference:ref, status:"pending"});
    alert("Signed up as #"+num+" - PENDING until Leah approves");
    loadBanc();
  };
  const payPolicy = async (amount:number, type:string)=>{
    if(!myPolicy){ alert("Sign up first bro"); return; }
    await supabase.from("sim_policy_payments").insert({handle:myHandle, plan:myPolicy.plan, member_number:myPolicy.member_number, amount, payment_type:type, reference:myPolicy.reference, status:"pending"});
    alert("R"+amount+" logged as PENDING. Pay via PayShap with ref: "+myPolicy.reference);
    loadBanc();
  };
  const changePlan = async (newPlan:string, amount:number, type:string)=>{
    if(!myPolicy) return;
    const max = newPlan==="GOLD" ? 30 : 60;
    const taken = policyMembers.filter((x:any)=>x.plan===newPlan && x.status==="active").map((x:any)=>x.member_number);
    const num = getLowestFreedNumber(taken, max);
    if(!num){ alert("No spots in "+newPlan); return; }
    await supabase.from("sim_policy_payments").insert({handle:myHandle, plan:newPlan, member_number:num, amount, payment_type:type, reference:myPolicy.reference, status:"pending"});
    alert("R"+amount+" "+type+" to "+newPlan+" #"+num+" - PENDING until Leah approves");
    loadBanc();
  };
  const approvePolicyPayment = async (pay:any)=>{
    if(myHandle!=="leah"){ alert("Leah only"); return; }
    await supabase.from("sim_policy_payments").update({status:"approved"}).eq("id",pay.id);
    if(pay.payment_type==="signup") await supabase.from("sim_policy_members").update({status:"active"}).eq("handle",pay.handle);
    if(pay.payment_type==="downgrade") await supabase.from("sim_policy_members").update({plan:"SILVER", member_number:pay.member_number}).eq("handle",pay.handle);
    if(pay.payment_type==="upgrade") await supabase.from("sim_policy_members").update({plan:"GOLD", member_number:pay.member_number}).eq("handle",pay.handle);
    loadBanc();
  };
  const rejectPolicyPayment = async (pay:any)=>{
    if(myHandle!=="leah"){ alert("Leah only"); return; }
    await supabase.from("sim_policy_payments").update({status:"rejected"}).eq("id",pay.id);
    loadBanc();
  };
  const addCorrection = async (pay:any)=>{
    if(!correctionNote.trim()) return;
    await supabase.from("sim_policy_payments").update({admin_note:correctionNote}).eq("id",pay.id);
    setCorrectionNote("");
    loadBanc();
  };
  const deleteShopRow = async (id:string)=>{
    if(!confirm("Delete this whole row? Total will drop.")) return;
    await supabase.from("shop_statement").delete().eq("id",id);
    loadBanc();
  };
  const setShopBuyer = async (row:any)=>{
    const h = prompt("Buyer handle - pick from people you follow, e.g. Dre Van Wyk", row.buyer_handle || "");
    if(h===null) return;
    const prof = profiles.find((p:any)=>p.handle===h);
    await supabase.from("shop_statement").update({buyer_handle:h, buyer_name:prof ? prof.name : h}).eq("id",row.id);
    loadBanc();
  };
  const addWillRow = async ()=>{
    if(!willAsset.trim() || !willToHandle.trim()){ alert("Pick asset + who gets it"); return; }
    const prof = profiles.find((p:any)=>p.handle===willToHandle);
    await supabase.from("will_items").insert({owner_handle:myHandle, asset_title:willAsset, asset_price:0, to_handle:willToHandle, to_name:prof ? prof.name : willToHandle, last_message:willMessage});
    setWillAsset(""); setWillToHandle(""); setWillMessage("");
    loadBanc();
  };
  const deleteWillRow = async (id:string)=>{
    await supabase.from("will_items").delete().eq("id",id);
    loadBanc();
  };
  const addBene = async ()=>{
    if(beneRows.length>=6){ alert("Max 6 beneficiaries"); return; }
    if(!beneHandle.trim()){ alert("Fill beneficiary handle"); return; }
    await supabase.from("sim_beneficiaries").insert({owner_handle:myHandle, sort_order:beneRows.length+1, handle:beneHandle, real_name:beneName, id_number:beneId});
    setBeneHandle(""); setBeneName(""); setBeneId("");
    loadBanc();
  };
  const deleteBene = async (id:string)=>{
    await supabase.from("sim_beneficiaries").delete().eq("id",id);
    loadBanc();
  };
const [showBancForSale, setShowBancForSale] = useState(false);
const [showBancPrivate, setShowBancPrivate] = useState(false);
const [selectedUser, setSelectedUser] = useState<any>(null);
const [selectedUserProducts, setSelectedUserProducts] = useState<Product[]>([]);
const [follows, setFollows] = useState<any[]>([]);
// ===== BLOCKED + SCAM REPORTS - LOCAL, NO SUPABASE TABLE NEEDED =====
const [blockedHandles, setBlockedHandles] = useState<string[]>(()=>{ try{ return JSON.parse(localStorage.getItem("sim_blocked")||"[]"); }catch{ return []; } });
const [scamReports, setScamReports] = useState<any[]>(()=>{ try{ return JSON.parse(localStorage.getItem("sim_scam_reports")||"[]"); }catch{ return []; } });
const [blockedTab, setBlockedTab] = useState<"blocked"|"reports">("blocked");
const [reportTarget, setReportTarget] = useState<any>(null);
const [reportReason, setReportReason] = useState("Scam / Fake item");
const [reportNote, setReportNote] = useState("");
const [reportItem, setReportItem] = useState("");

const saveBlocked = (list:string[])=>{ setBlockedHandles(list); localStorage.setItem("sim_blocked", JSON.stringify(list)); };
const saveReports = (list:any[])=>{ setScamReports(list); localStorage.setItem("sim_scam_reports", JSON.stringify(list)); };

const blockUser = (handle:string)=>{
  if(!handle || handle===myHandle) return;
  if(blockedHandles.includes(handle)) return alert("Already blocked.");
  if(!confirm("Block "+handle+"?\nThey can't message / offer you, and you won't see them.")) return;
  saveBlocked([...blockedHandles, handle]);
  // Auto-unfollow both ways so they drop off Sellers / Buyers
  setFollows((prev:any[])=>prev.filter((f:any)=>!(f.follower_handle===myHandle && f.following_handle===handle) && !(f.follower_handle===handle && f.following_handle===myHandle)));
  setBuyerFollows((prev:any[])=>prev.filter((f:any)=>!(f.follower_handle===myHandle && f.following_handle===handle) && !(f.follower_handle===handle && f.following_handle===myHandle)));
  alert("Blocked "+handle+" ✅");
};

const unblockUser = (handle:string)=>{
  saveBlocked(blockedHandles.filter((h:string)=>h!==handle));
};
const unreport = (handle:string, at?:string)=>{
  if(!confirm("Remove report for "+handle+"?\nThis also unblocks them.")) return;
  saveReports(scamReports.filter((r:any)=>!(r.handle===handle && (!at || r.at===at))));
  saveBlocked(blockedHandles.filter((h:string)=>h!==handle));
};

// Everyone blocked OR reported = hidden everywhere
const hiddenHandles = [...blockedHandles, ...scamReports.map((r:any)=>r.handle)];
const isHidden = (handle:string)=> hiddenHandles.includes(handle);
const submitReport = ()=>{
  if(!reportTarget) return;
  const r = { handle: reportTarget.handle, name: reportTarget.name || "", avatar: reportTarget.avatar || "", reason: reportReason, item: reportItem, note: reportNote, at: new Date().toISOString() };
  saveReports([r, ...scamReports]);
  // Reporting also blocks them - same as every app does
  if(!blockedHandles.includes(reportTarget.handle)){
    saveBlocked([...blockedHandles, reportTarget.handle]);
    setFollows((prev:any[])=>prev.filter((f:any)=>!(f.follower_handle===myHandle && f.following_handle===reportTarget.handle)));
    setBuyerFollows((prev:any[])=>prev.filter((f:any)=>!(f.follower_handle===myHandle && f.following_handle===reportTarget.handle)));
  }
  setReportTarget(null); setReportNote(""); setReportItem(""); setReportReason("Scam / Fake item");
  alert("Report sent ✅\n"+reportTarget.handle+" is blocked and saved in Scam Reports.");
};

// ONE SMALL BUTTON - USE ON EVERY PROFILE
const BlockReportBtn = ({u}:any)=>(
  <button onClick={(e:any)=>{ e.stopPropagation(); setReportTarget(u); }} title="Report / Block"
    style={{background:"#1a0000", color:"#ff4444", border:"1px solid #ff4444", width:"28px", height:"28px", borderRadius:"50%", fontSize:"13px", cursor:"pointer", flexShrink:0}}>🚩</button>
);
const [offers, setOffers] = useState<any[]>([]);
const [messages, setMessages] = useState<any[]>([]);
  const ensureMic = async ()=>{
  try{
    const SR = (window as any).Capacitor?.Plugins?.SpeechRecognition;
    if(SR){ try{ await SR.requestPermissions(); }catch{} }
  }catch{}
};
const toggleVoiceRecord = async ()=>{
  if(isRecordingVoice){ voiceRecorderRef.current?.stop(); clearInterval(voiceTimerRef.current); setIsRecordingVoice(false); return; }
  try{
    await ensureMic();
const stream = await navigator.mediaDevices.getUserMedia({audio:true});
    const mime = (window as any).MediaRecorder?.isTypeSupported?.("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : (window as any).MediaRecorder?.isTypeSupported?.("audio/mp4") ? "audio/mp4" : "";
    const rec = mime ? new MediaRecorder(stream, {mimeType:mime}) : new MediaRecorder(stream);
    const chunks:any[]=[];
    voiceRecorderRef.current = rec;
    rec.ondataavailable = (e:any)=>{ if(e.data.size>0) chunks.push(e.data); };
    rec.onstop = ()=>{
      const blob = new Blob(chunks, {type:rec.mimeType || "audio/webm"});
      const secs = voiceSecsRef.current;
      if(!voiceCancelRef.current) setPendingVoice({blob,url:URL.createObjectURL(blob),secs});
      voiceCancelRef.current=false;
      stream.getTracks().forEach((t:any)=>t.stop());
    };
    rec.start(250);
    setIsRecordingVoice(true);
    setVoiceSecs(0);
    voiceSecsRef.current = 0;
    voiceTimerRef.current = setInterval(()=>setVoiceSecs((s:number)=>{ voiceSecsRef.current = s+1; return s+1; }),1000);
  }catch{ alert("Allow Mic bro"); }
};
const discardPendingVoice = () => { if(pendingVoice?.url) URL.revokeObjectURL(pendingVoice.url); setPendingVoice(null); };
const sendPendingVoice = async () => {
  if(!pendingVoice || voiceBusy || !chatUser) return;
  setVoiceBusy(true);
  try {
    const up=await uploadVoiceToR2(pendingVoice.blob);
    const {error}=await supabase.from("messages").insert({from_handle:myHandle,to_handle:chatUser.handle,text:"",message_type:"voice",voice_url:up.url,voice_drive_file_id:up.id,voice_duration_sec:pendingVoice.secs});
    if(error) throw error;
    loadFeed(); discardPendingVoice();
  } catch(e:any) { alert(e?.message || "Voice note upload failed. Your preview is still here; retry Send."); }
  finally { setVoiceBusy(false); }
};
const stopVoiceComment = async (targetId:string)=>{ voiceRecorderRef.current?.stop(); clearInterval(voiceTimerRef.current); setIsRecordingVoice(false); };
const uploadVoiceComment = async (blob:Blob, targetId:string)=>{
  const secs = voiceSecsRef.current;
  const up = await uploadVoiceToR2(blob);
  await supabase.from("product_comments").insert({ product_id:targetId, commenter_handle:myHandle, commenter_email:email, text:"", comment_type:"voice", voice_url:up.url, voice_drive_file_id:up.id, voice_duration_sec:secs });
  loadFeed();
};
const uploadWorthVoiceComment = async (blob:Blob, worthId:string)=>{
  const secs = voiceSecsRef.current;
  const up = await uploadVoiceToR2(blob);
  await supabase.from("worth_proof_comments").insert({ proof_id:worthId, commenter_handle:myHandle, commenter_email:email, text:"", comment_type:"voice", voice_url:up.url, voice_drive_file_id:up.id, voice_duration_sec:secs });
};
const [avatarPreview, setAvatarPreview] = useState("/avatar.png");
const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
const [editingTitleId, setEditingTitleId] = useState<string | null>(null);
const [tempPrice, setTempPrice] = useState("");
const [tempTitle, setTempTitle] = useState("");
const avatarInputRef = useRef<HTMLInputElement>(null);
const productInputRef = useRef<HTMLInputElement>(null);
const chatImageRef = useRef<HTMLInputElement>(null);
const [activeProductId, setActiveProductId] = useState<string | null>(null);
const [showWorthBox, setShowWorthBox] = useState(false);
const [showAboutBox, setShowAboutBox] = useState(false);
const [personalPage, setPersonalPage] = useState<string | null>(null);
const [personalInfo, setPersonalInfo] = useState<any>({});
const [publicPersonalInfo, setPublicPersonalInfo] = useState<any>({});
const [showPublicAbout, setShowPublicAbout] = useState(false);
const [hideWorth, setHideWorth] = useState(false);
const [bio, setBio] = useState("Im Totally Worthed!");
const [about, setAbout] = useState("Entrepreneur");
const [skills, setSkills] = useState<string[]>(["Entrepreneur", "CEO", "Builder"]);
const [skillsInput, setSkillsInput] = useState("Entrepreneur, CEO, Builder");
const [editingBio, setEditingBio] = useState(false);
const [showPayMe, setShowPayMe] = useState(false);
const [showVisitMe, setShowVisitMe] = useState(false);
  // ===== ADDRESS BOOK - STEP 2 - Supabase live dates =====
const [showAddressBook, setShowAddressBook] = useState(false);
const [bookTab, setBookTab] = useState<"saved"|"recent">("recent");
const [savedList, setSavedList] = useState<any[]>([]);
const [recentList, setRecentList] = useState<any[]>([]);

const openBookAddress = (address:string) => {
  if(!address) return alert("No address found");
  const SIM_MAPS_PACKAGE = "app.organicmaps.web.debug";
  const q = encodeURIComponent(address);
  const intentUrl = `intent://maps?q=${q}#Intent;action=android.intent.action.VIEW;package=${SIM_MAPS_PACKAGE};scheme=geo;end`;
  let opened = false;
  const onHide = () => { opened = true; };
  document.addEventListener("visibilitychange", onHide, { once: true });
  window.addEventListener("blur", onHide, { once: true });
  window.location.href = intentUrl;
  setTimeout(()=>{
    document.removeEventListener("visibilitychange", onHide);
    window.removeEventListener("blur", onHide);
    if(!opened) alert("Please install $IM Maps first.");
  }, 1500);
};

const loadAddressBook = async () => {
  try{
    const me = myHandle || ("@" + (email||"").split("@")[0].toLowerCase().trim());
    const { data, error } = await supabase.from("sim_visits").select("*").eq("visitor_handle", me).order("created_at", { ascending:false });
    if(error) throw error;
    setSavedList((data||[]).filter((x:any)=>x.type==="saved"));
    setRecentList((data||[]).filter((x:any)=>x.type==="recent"));
  }catch(e:any){ console.log("loadAddressBook failed", e?.message||e); }
};

// THE MAIN ONE - tap Visit Me on THEIR public profile
const handlePublicVisitMe = async (person:any) => {
  const addr = (person?.location || "").trim();
  // If they didn't setup address in Settings - L3605 Visit Me Setup
  if(!addr){
    return alert(`No address found for ${person?.display_name || person?.handle || "this person"}.\n\nThey haven't setup their address in Settings > Visit Me Setup yet.`);
  }
  // 1. Auto-log to Supabase Recent FIRST - so police see it even if $IM Maps fails
  try{
    const me = myHandle || ("@" + (email||"").split("@")[0].toLowerCase().trim());
    const { data, error } = await supabase.from("sim_visits").insert({
      visitor_handle: me,
      visited_handle: person.handle,
      visited_name: person.display_name || person.name || person.handle,
      address: addr,
      type: "recent",
    }).select().single();
    if(!error && data) setRecentList((prev:any)=>[data, ...prev]);
  }catch(e:any){ console.log("log visit failed", e?.message||e); }
  // 2. Open THEIR address straight in $IM Maps - address text only, no lat/lng
  openBookAddress(addr);
};

const deleteVisit = async (id:string, which:string) => {
  const label = which==="saved" ? "Saved Address" : "Recently Visited - this is the record police would see if someone goes missing";
  if(!confirm(`Delete this ${label}?\n\nThis deletes it forever from Supabase.`)) return;
  try{
    const { error } = await supabase.from("sim_visits").delete().eq("id", id);
    if(error) throw error;
    if(which==="saved") setSavedList((prev:any)=>prev.filter((x:any)=>x.id!==id));
    else setRecentList((prev:any)=>prev.filter((x:any)=>x.id!==id));
  }catch(e:any){ alert("Delete failed: "+(e?.message||e)); }
};

const saveRecentToSaved = async (item:any) => {
  try{
    const me = myHandle || ("@" + (email||"").split("@")[0].toLowerCase().trim());
    const { data, error } = await supabase.from("sim_visits").insert({
      visitor_handle: me,
      visited_handle: item.visited_handle,
      visited_name: item.visited_name,
      address: item.address,
      type: "saved",
    }).select().single();
    if(error) throw error;
    if(data) setSavedList((prev:any)=>[data, ...prev]);
    alert("Saved to Addresses ✓");
  }catch(e:any){ alert("Save failed: "+(e?.message||e)); }
};
const [showIdPhone, setShowIdPhone] = useState(false);
const [showImageModal, setShowImageModal] = useState(false);
const [showCommentsFull, setShowCommentsFull] = useState(false);
const [showCalculator, setShowCalculator] = useState(false);
const [calcDisplay, setCalcDisplay] = useState("0");
const [zarRate, setZarRate] = useState(17.41); // $1 = R17.41, live from Supabase
// Load live rate from Supabase — change it there, app updates bro
useEffect(()=>{ (async()=>{
  const { data } = await supabase.from("app_settings").select("value").eq("key","zar_to_usd").single();
  if(data?.value) setZarRate(Number(data.value));
})(); },[]);  
const [convertedZAR, setConvertedZAR] = useState("");
const [cmCycle, setCmCycle] = useState(0);
const [modalImage, setModalImage] = useState("");
const [modalInfo, setModalInfo] = useState<any>(null);
const [reactions, setReactions] = useState<any[]>([]);
const [comments, setComments] = useState<any[]>([]);
const [commentReactions, setCommentReactions] = useState<any>({});
const [commentText, setCommentText] = useState("");
const [offerAmount, setOfferAmount] = useState("");
const [profileDraftPic, setProfileDraftPic] = useState("");
const [coverDraftPic, setCoverDraftPic] = useState("");
const [payMethod, setPayMethod] = useState("capitec");
const [payHandle, setPayHandle] = useState("");
const [payLink, setPayLink] = useState("");
const [userLocation, setUserLocation] = useState("");
const [userLat, setUserLat] = useState("");
const [userLng, setUserLng] = useState("");
const [streetAddress, setStreetAddress] = useState("");
const [suburb, setSuburb] = useState("");
const [city, setCity] = useState("");
const [cityDisplay, setCityDisplay] = useState("");
const [signupCity, setSignupCity] = useState("");
const SA_CITIES = ["Upington, Northern Cape","Addo, Eastern Cape","Adelaide, Eastern Cape","Alberton, Gauteng","Alexandra, Gauteng","Aliwal North, Eastern Cape","Alldays, Limpopo","Alrode, Gauteng","Amanzimtoti, KwaZulu-Natal","Amersfoort, Mpumalanga","Acornhoek, Mpumalanga","Akasia, Gauteng","Aldersgate, Western Cape","Alexander Bay, Northern Cape","Alexandria, Eastern Cape","Alphendale, Eastern Cape","Amahlathi, Eastern Cape","Amajuba, KwaZulu-Natal","Amatikulu, KwaZulu-Natal","Amsterdam, Mpumalanga","Anderbolt, Gauteng","Angus, Mpumalanga","Arcadia, Gauteng","Arcon Park, Gauteng","Ardmore, KwaZulu-Natal","Ashton, Western Cape","Atteridgeville, Gauteng","Augrabies, Northern Cape","Auckland Park, Gauteng","Baberton, Mpumalanga","Badplaas, Mpumalanga","Balfour, Mpumalanga","Ballito, KwaZulu-Natal","Barkly East, Eastern Cape","Barkly West, Northern Cape","Barrydale, Western Cape","Bathurst, Eastern Cape","Beaufort West, Western Cape","Bedford, Eastern Cape","Bedfordview, Gauteng","Bela-Bela, Limpopo","Benoni, Gauteng","Bergville, KwaZulu-Natal","Berlin, Eastern Cape","Bethal, Mpumalanga","Bethlehem, Free State","Bethulie, Free State","Betty's Bay, Western Cape","Beverley, Gauteng","Bisho, Eastern Cape","Bloemfontein, Free State","Bloemhof, North West","Bluff, KwaZulu-Natal","Boksburg, Gauteng","Boltonia, Gauteng","Bothaville, Free State","Botshabelo, Free State","Brakpan, Gauteng","Brandfort, Free State","Bredasdorp, Western Cape","Breede Valley, Western Cape","Brits, North West","Bronkhorstspruit, Gauteng","Brooklyn, Gauteng","Bryanston, Gauteng","Buffalo City, Eastern Cape","Bultfontein, Free State","Burgersdorp, Eastern Cape","Burgersfort, Limpopo","Butterworth, Eastern Cape","Caledon, Western Cape","Calvinia, Northern Cape","Camperdown, KwaZulu-Natal","Cape Town, Western Cape","Carletonville, Gauteng","Carnarvon, Northern Cape","Carolina, Mpumalanga","Cathcart, Eastern Cape","Cedarville, Eastern Cape","Centurion, Gauteng","Ceres, Western Cape","Chantelle, Gauteng","Chatsworth, KwaZulu-Natal","Christiana, North West","Citrusdal, Western Cape","Clarens, Free State","Claremont, Western Cape","Clocolan, Free State","Coega, Eastern Cape","Colesberg, Northern Cape","Coligny, North West","Constantia, Western Cape","Cradock, Eastern Cape","Cramond, KwaZulu-Natal","Cullinan, Gauteng","Cradock, Eastern Cape","Cullinan, Gauteng","Dainfern, Gauteng","Daleside, Gauteng","Dalpark, Gauteng","Dalview, Gauteng","Danville, Gauteng","Daveyton, Gauteng","De Aar, Northern Cape","De Doorns, Western Cape","Delareyville, North West","Delmas, Mpumalanga","Deneysville, Free State","Despatch, Eastern Cape","Devon, Gauteng","Dewetsdorp, Free State","Diepsloot, Gauteng","Dihlabeng, Free State","Dimbaza, Eastern Cape","Dinokeng, Gauteng","Doornfontein, Gauteng","Douglas, Northern Cape","Drakensberg, KwaZulu-Natal","Dullstroom, Mpumalanga","Dundee, KwaZulu-Natal","Durban, KwaZulu-Natal","Durbanville, Western Cape","Dwarsloop, Mpumalanga","East London, Eastern Cape","Edenvale, Gauteng","Ekurhuleni, Gauteng","Elarduspark, Gauteng","Elim, Western Cape","Elliot, Eastern Cape","Ellisras, Limpopo","Elsburg, Gauteng","Emalahleni, Mpumalanga","Empangeni, KwaZulu-Natal","Ermelo, Mpumalanga","Eshowe, KwaZulu-Natal","Estcourt, KwaZulu-Natal","Evaton, Gauteng","Ficksburg, Free State","Fish Hoek, Western Cape","Fochville, Gauteng","Fourways, Gauteng","Frankfort, Free State","Franschhoek, Western Cape","Fraserburg, Northern Cape","Ficksburg, Free State","Ga-Rankuwa, Gauteng","Gamtoos, Eastern Cape","Gansbaai, Western Cape","Garies, Northern Cape","Gauteng, Gauteng","George, Western Cape","Germiston, Gauteng","Giyani, Limpopo","Glencoe, KwaZulu-Natal","Glenvista, Gauteng","Golela, KwaZulu-Natal","Gonubie, Eastern Cape","Gordons Bay, Western Cape","Gqeberha, Eastern Cape","Graaff-Reinet, Eastern Cape","Grabouw, Western Cape","Grahamstown, Eastern Cape","Graskop, Mpumalanga","Greytown, KwaZulu-Natal","Greylingstad, Mpumalanga","Groblersdal, Limpopo","Groenheuwel, Western Cape","Groot Marico, North West","Hammanskraal, Gauteng","Hanover, Northern Cape","Harrismith, Free State","Hartenbos, Western Cape","Hartebeespoort, North West","Hazyview, Mpumalanga","Heidelberg, Gauteng","Henley on Klip, Gauteng","Hermanus, Western Cape","Hertzogville, Free State","Hibberdene, KwaZulu-Natal","Hilton, KwaZulu-Natal","Himeville, KwaZulu-Natal","Hluhluwe, KwaZulu-Natal","Hoedspruit, Limpopo","Hogsback, Eastern Cape","Hondeklip Bay, Northern Cape","Hopetown, Northern Cape","Howick, KwaZulu-Natal","Humansdorp, Eastern Cape","Humewood, Eastern Cape","Hurlingham, Gauteng","Hyde Park, Gauteng","Irene, Gauteng","Ixopo, KwaZulu-Natal","Jacobs, KwaZulu-Natal","Jagersfontein, Free State","Jan Kempdorp, Northern Cape","Jeffreys Bay, Eastern Cape","Johannesburg, Gauteng","Joubertina, Eastern Cape","Kalk Bay, Western Cape","Kareedouw, Eastern Cape","Kathu, Northern Cape","Katlehong, Gauteng","Katspruit, Free State","Kei Mouth, Eastern Cape","Kempton Park, Gauteng","Kenilworth, Western Cape","Kenton-on-Sea, Eastern Cape","Kestell, Free State","Khayelitsha, Western Cape","Kimberley, Northern Cape","King William's Town, Eastern Cape","Kirkwood, Eastern Cape","Klerksdorp, North West","Klipdrift, North West","Knysna, Western Cape","Kokstad, KwaZulu-Natal","Komatipoort, Mpumalanga","Komga, Eastern Cape","Koster, North West","Kraaifontein, Western Cape","Kriel, Mpumalanga","Kroonstad, Free State","Krugersdorp, Gauteng","Kruger National Park, Limpopo","Krygsman, Gauteng","Kuils River, Western Cape","Kuruman, Northern Cape","Kutlwanong, Free State","KwaDukuza, KwaZulu-Natal","KwaMashu, KwaZulu-Natal","KwaThema, Gauteng","KwaZulu-Natal, KwaZulu-Natal","Ladybrand, Free State","Lady Frere, Eastern Cape","Ladysmith, KwaZulu-Natal","Ladysmith, Western Cape","Laingsburg, Western Cape","Lambert's Bay, Western Cape","Langebaan, Western Cape","Lanseria, Gauteng","Laudium, Gauteng","Leandra, Mpumalanga","Lebowakgomo, Limpopo","Lenasia, Gauteng","Lephalale, Limpopo","Leslie, Mpumalanga","Lichtenburg, North West","Limpopo, Limpopo","Linden, Gauteng","Lindley, Free State","Lions River, KwaZulu-Natal","Lithuli, Free State","Little Falls, Gauteng","Lobatse, North West","Lochiel, Mpumalanga","Louis Trichardt, Limpopo","Lydenburg, Mpumalanga","Lynnwood, Gauteng","Machadodorp, Mpumalanga","Mafikeng, North West","Magaliesburg, Gauteng","Mahikeng, North West","Makhanda, Eastern Cape","Makopane, Limpopo","Malelane, Mpumalanga","Mamelodi, Gauteng","Mankwe, North West","Mankoeng, Limpopo","Manguzi, KwaZulu-Natal","Mankweng, Limpopo","Mantsopa, Free State","Maphumulo, KwaZulu-Natal","Marble Hall, Limpopo","Margate, KwaZulu-Natal","Marikana, North West","Maritzburg, KwaZulu-Natal","Marloth Park, Mpumalanga","Marquard, Free State","Mashishing, Mpumalanga","Matatiele, Eastern Cape","Matjhabeng, Free State","Matlosana, North West","Matsulu, Mpumalanga","Mbabane, Mpumalanga","Mbekweni, Western Cape","Mbombela, Mpumalanga","Melmoth, KwaZulu-Natal","Meyerton, Gauteng","Middelburg, Eastern Cape","Middelburg, Mpumalanga","Midrand, Gauteng","Mildenhall, Gauteng","Mithatha, Eastern Cape","Mitchells Plain, Western Cape","Mkuze, KwaZulu-Natal","Modimolle, Limpopo","Mogale City, Gauteng","Mogwase, North West","Mohlakeng, Gauteng","Mokopane, Limpopo","Molteno, Eastern Cape","Montagu, Western Cape","Mooi River, KwaZulu-Natal","Mookgophong, Limpopo","Moorreesburg, Western Cape","Morgenzon, Mpumalanga","Mossel Bay, Western Cape","Mossel Bay, Western Cape","Mothibistad, Northern Cape","Mothotlung, North West","Mount Ayliff, Eastern Cape","Mount Frere, Eastern Cape","Mpumalanga, Mpumalanga","Mthatha, Eastern Cape","Mtunzini, KwaZulu-Natal","Muden, KwaZulu-Natal","Munsieville, Gauteng","Musina, Limpopo","Mvoti, KwaZulu-Natal","Naboomspruit, Limpopo","Nelspruit, Mpumalanga","Newcastle, KwaZulu-Natal","Newlands, Western Cape","Nigel, Gauteng","Nkandla, KwaZulu-Natal","Nkangala, Mpumalanga","Nkomazi, Mpumalanga","Nongoma, KwaZulu-Natal","Noordheuwel, Gauteng","Noordhoek, Western Cape","Noupoort, Northern Cape","Nqutu, KwaZulu-Natal","Ntabankulu, Eastern Cape","Nuweiba, Western Cape","Nyanga, Western Cape","Odendaalsrus, Free State","Ogies, Mpumalanga","Ohrigstad, Limpopo","Okiep, Northern Cape","Olifantsfontein, Gauteng","Oliver Tambo, Eastern Cape","Ongwediva, Northern Cape","Oudtshoorn, Western Cape","Paarl, Western Cape","Parys, Free State","Paternoster, Western Cape","Patterson, Eastern Cape","Paul Roux, Free State","Pebble Rock, Gauteng","Peddie, Eastern Cape","Pelham, KwaZulu-Natal","Penge, Limpopo","Pering, Northern Cape","Petrusburg, Free State","Petrus Steyn, Free State","Phalaborwa, Limpopo","Phokeng, North West","Piet Retief, Mpumalanga","Pietermaritzburg, KwaZulu-Natal","Pietersburg, Limpopo","Piggs Peak, Mpumalanga","Piketberg, Western Cape","Pinegowrie, Gauteng","Pinetown, KwaZulu-Natal","Pirates, Gauteng","Plettenberg Bay, Western Cape","Polokwane, Limpopo","Pongola, KwaZulu-Natal","Port Alfred, Eastern Cape","Port Elizabeth, Eastern Cape","Port Shepstone, KwaZulu-Natal","Port St Johns, Eastern Cape","Porterville, Western Cape","Potchefstroom, North West","Pretoria, Gauteng","Prince Albert, Western Cape","Prieska, Northern Cape","Princess, Gauteng","Promosa, North West","Protem, Western Cape","Queenstown, Eastern Cape","Qumbu, Eastern Cape","Ramsgate, KwaZulu-Natal","Randburg, Gauteng","Randfontein, Gauteng","Rathbone, Gauteng","Ravenswood, Gauteng","Rawsonville, Western Cape","Rayton, Gauteng","Reitz, Free State","Rensburg, Free State","Richards Bay, KwaZulu-Natal","Richmond, KwaZulu-Natal","Richmond, Northern Cape","Richmond, Western Cape","Riebeek-Kasteel, Western Cape","Riebeek West, Western Cape","Rietbron, Eastern Cape","Rietfontein, Gauteng","Rietvlei, Mpumalanga","Riversdale, Western Cape","Robertson, Western Cape","Roodepoort, Gauteng","Rooiberg, Limpopo","Rooigrond, North West","Rooihuiskraal, Gauteng","Rooikraal, North West","Rosherville, Gauteng","Rosslyn, Gauteng","Rustenburg, North West","Rydal Vale, KwaZulu-Natal","Sabie, Mpumalanga","Saldanha, Western Cape","Sandton, Gauteng","Sasolburg, Free State","Scottsburgh, KwaZulu-Natal","Secunda, Mpumalanga","Sedgefield, Western Cape","Senekal, Free State","Seneweb, Free State","Seshego, Limpopo","Seymour, Eastern Cape","Shaka's Rock, KwaZulu-Natal","Sharpeville, Gauteng","Shepparton, KwaZulu-Natal","Sibasa, Limpopo","Sibongile, Gauteng","Sibuyile, Gauteng","Sillery, Western Cape","Silverton, Gauteng","Simondium, Western Cape","Sishen, Northern Cape","Siyabuswa, Mpumalanga","Siyathemba, Northern Cape","Somerset East, Eastern Cape","Somerset West, Western Cape","Soshanguve, Gauteng","Soweto, Gauteng","Springbok, Northern Cape","Springs, Gauteng","St Francis Bay, Eastern Cape","St Lucia, KwaZulu-Natal","Stanger, KwaZulu-Natal","Stellenbosch, Western Cape","Sterkspruit, Eastern Cape","Steynsburg, Eastern Cape","Still Bay, Western Cape","Stilfontein, North West","Stockport, Limpopo","Stompdrift, Western Cape","Strand, Western Cape","Struisbaai, Western Cape","Strydenburg, Northern Cape","Stutterheim, Eastern Cape","Sun City, North West","Sunnyridge, Gauteng","Sunninghill, Gauteng","Swartberg, Western Cape","Swartklip, North West","Swartkops, Eastern Cape","Swartland, Western Cape","Swellendam, Western Cape","Swinburne, Free State","Sydenham, Gauteng","Tarkastad, Eastern Cape","Tzaneen, Limpopo","Tembisa, Gauteng","Thaba Nchu, Free State","Thabazimbi, Limpopo","Thohoyandou, Limpopo","Thokoza, Gauteng","Thulamela, Limpopo","Tira, KwaZulu-Natal","Tongaat, KwaZulu-Natal","Touws River, Western Cape","Trafalgar, KwaZulu-Natal","Tsakane, Gauteng","Tshwane, Gauteng","Tsitsikamma, Eastern Cape","Tulbagh, Western Cape","Tweeling, Free State","Tweespruit, Free State","Tzaneen, Limpopo","Uitenhage, Eastern Cape","Ulundi, KwaZulu-Natal","Umdloti, KwaZulu-Natal","Umkomaas, KwaZulu-Natal","Umlazi, KwaZulu-Natal","Umzinto, KwaZulu-Natal","Underberg, KwaZulu-Natal","Utrecht, KwaZulu-Natal","Vaal, Gauteng","Vaalpark, Free State","Vaalwater, Limpopo","Valhalla, Gauteng","Valverd, KwaZulu-Natal","Vanderbijlpark, Gauteng","Vanrhynsdorp, Western Cape","Vanwyksvlei, Northern Cape","Ventersburg, Free State","Ventersdorp, North West","Vereeniging, Gauteng","Verulam, KwaZulu-Natal","Victoria West, Northern Cape","Villiers, Free State","Villiersdorp, Western Cape","Viloen, Gauteng","Vlakplaas, Gauteng","Vlakte, Western Cape","Vlakteplaas, Eastern Cape","Vleesbaai, Western Cape","Volksrust, Mpumalanga","Vosloorus, Gauteng","Vredendal, Western Cape","Vredefort, Free State","Vrede, Free State","Vredendal, Western Cape","Vryburg, North West","Vryheid, KwaZulu-Natal","Wadeville, Gauteng","Wakkerstroom, Mpumalanga","Warrenton, Northern Cape","Waterkloof, Gauteng","Waterfall, KwaZulu-Natal","Waterval Boven, Mpumalanga","Waterval Onder, Mpumalanga","Welkom, Free State","Wellington, Western Cape","Weltevredenpark, Gauteng","Wepener, Free State","Wesselsbron, Free State","Westonaria, Gauteng","Westville, KwaZulu-Natal","White River, Mpumalanga","Willowmore, Eastern Cape","Willowvale, Eastern Cape","Winburg, Free State","Witbank, Mpumalanga","Witpoortjie, Gauteng","Witzenberg, Western Cape","Wolmaranstad, North West","Worcester, Western Cape","Wynberg, Western Cape","Xhora, Eastern Cape","Ysterplaat, Western Cape","Zeerust, North West","Zebediela, Limpopo","Zithobeni, Gauteng","Zonderwater, Gauteng","Zwartkop, Gauteng","Zwavelpoort, Gauteng"];
const [myId, setMyId] = useState("");
const [chatUser, setChatUser] = useState<any>(null);
const [chatText, setChatText] = useState("");
const [showChat, setShowChat] = useState(false);
useEffect(()=>{if(!showChat&&pendingVoice){try{URL.revokeObjectURL(pendingVoice.url);}catch{}setPendingVoice(null);}},[showChat]);
  // ===== PHONE BACK BUTTON - ONE HANDLER ONLY, DON'T CLOSE APP, GO BACK IN APP =====
const viewRef = useRef(view);
viewRef.current = view;
const layerRef = useRef<any>({});
const navStack = useRef<string[]>(view === "feed" ? [] : ["feed", view]);
const isPopping = useRef(false);
const backPushedRef = useRef<any>({});
const isNativeBack = () => !!(window as any).Capacitor?.isNativePlatform?.();
useEffect(()=>{ if(isNativeBack()) return; if(showImageModal && !backPushedRef.current.modal){ backPushedRef.current.modal=true;try{window.history.pushState({sim:"modal"},"");}catch{} } if(!showImageModal)backPushedRef.current.modal=false; },[showImageModal]);
useEffect(()=>{ if(isNativeBack()) return; if(selectedUser && !backPushedRef.current.profile){backPushedRef.current.profile=true;try{window.history.pushState({sim:"profile"},"");}catch{}} if(!selectedUser)backPushedRef.current.profile=false; },[selectedUser]);
useEffect(()=>{ if(isNativeBack()) return; if(showChat && !backPushedRef.current.chat){backPushedRef.current.chat=true;try{window.history.pushState({sim:"chat"},"");}catch{}} if(!showChat)backPushedRef.current.chat=false; },[showChat]);
useEffect(()=>{ if(isNativeBack()) return; if(storePage && !backPushedRef.current.store){backPushedRef.current.store=true;try{window.history.pushState({sim:"store"},"");}catch{}} if(!storePage)backPushedRef.current.store=false; },[storePage]);
const goBackInApp = ()=>{
  const s=layerRef.current;
  // Close exactly one visible layer per press, ordered from highest z-index downward.
  if(s.nowPlaying){closePlayer();return true;}
  if(s.showSideloadOpen){const h=(window as any).__simSideloadBack;if(typeof h==="function"&&h())return true;setShowSideloadOpen(false);setStorePage(null);setSearchTab("");return true;}
  if(s.avInvite){setAvInvite(null);return true;}
  if(s.personalPage){setPersonalPage(null);return true;}
  if(s.showAddressBook){if(bookTab!=="recent"){setBookTab("recent");return true;}setShowAddressBook(false);return true;}
  if(s.reportTarget){setReportTarget(null);return true;}
  if(s.worthAssetsOpen){setWorthAssetsOpen(null);return true;}
  if(s.checkoutPage){setCheckoutPage(null);return true;}
  if(s.adExpiredChoiceId){setAdExpiredChoiceId(null);return true;}
  if(s.adPopupId){setAdPopupId(null);return true;}
  if(s.showDeleteConfirm){setShowDeleteConfirm(false);setDeleteTargetId(null);return true;}
  if(s.showSoldConfirm){setShowSoldConfirm(false);return true;}
  if(s.avMode){void avCleanup(true);return true;}
  if(s.showCalculator){setShowCalculator(false);return true;}
  if(s.showChat){
    if(isRecordingVoice){voiceCancelRef.current=true;try{voiceRecorderRef.current?.stop();}catch{}clearInterval(voiceTimerRef.current);setIsRecordingVoice(false);return true;}
    if(pendingVoice){discardPendingVoice();return true;}
    discardPendingVoice();setShowChat(false);setChatUser(null);return true;
  }
  if(s.showCommentsFull){setShowCommentsFull(false);return true;}
  if(s.showImageModal){setShowImageModal(false);setModalInfo(null);return true;}
  if(s.selectedQuadPost){setSelectedQuadPost(null);return true;}
  if(s.showNotes){const h=(window as any).__simNotesBack;if(typeof h==="function")h();else setShowNotes(false);return true;}
  if(s.showPinPrompt){setShowPinPrompt(false);setPinInput("");return true;}
  if(s.showInvite){setShowInvite(false);return true;}
  if(s.showPublicAbout){setShowPublicAbout(false);return true;}
  if(s.showAboutBox){setShowAboutBox(false);return true;}
  if(s.showWorthBox){setShowWorthBox(false);return true;}
  if(s.showIdPhone){setShowIdPhone(false);return true;}
  if(s.showForgot){setShowForgot(false);return true;}
  if(s.showForgotPin){setShowForgotPin(false);return true;}
  if(s.showResetPassword){setShowResetPassword(false);return true;}
  if(s.showResetPin){setShowResetPin(false);return true;}
  if(s.showJobForm){setShowJobForm(false);return true;}
  if(s.showSkillForm){setShowSkillForm(false);return true;}
  if(s.showCreateQuad){setShowCreateQuad(false);return true;}
  if(s.showRematchBet){setShowRematchBet(false);return true;}
  if(s.showAddPlayer){setShowAddPlayer(false);return true;}
  if(s.showResultAddPlayer){setShowResultAddPlayer(false);return true;}
  if(s.pendingLobbyGame){setPendingLobbyGame(null);return true;}
  if(s.gameResult){setGameResult(null);return true;}
  if(s.showSplash){setShowSplash(false);return true;}
  if(s.showBancForSale){setShowBancForSale(false);return true;}
  if(s.showBancPrivate){setShowBancPrivate(false);return true;}
  if(s.activeProductId){setActiveProductId(null);return true;}
  if(s.storePage){setStorePage(null);setSearchTab("");return true;}
  if(viewRef.current==="blocked" && blockedTab!=="blocked"){setBlockedTab("blocked");return true;}
  if(s.selectedUser){if(bancTab!=="forSale"){setBancTab("forSale");return true;}setSelectedUser(null);if(navStack.current.length>1&&navStack.current[navStack.current.length-1]==="profile")navStack.current.pop();return true;}
  if(viewRef.current==="simBanc"){const h=(window as any).__simBancBack;if(typeof h==="function"&&h())return true;}
  if(viewRef.current==="offers"){const h=(window as any).__simOffersBack;if(typeof h==="function"&&h())return true;}
  if(viewRef.current==="circle"){const h=(window as any).__simCircleBack;if(typeof h==="function"&&h())return true;}
  while(navStack.current.length>1){
    isPopping.current=true;
    navStack.current.pop();
    const prev=navStack.current[navStack.current.length-1];
    if(viewRef.current==="storage"&&prev==="privacy")continue;
    if(prev==="feed")navStack.current=[];
    setView(prev);
    return true;
  }
  if(viewRef.current!=="feed"){
    isPopping.current=true;
    navStack.current=[];
    setView("feed");
    return true;
  }
  return false;
};
// Track every view change in OUR OWN stack, not browser history
useEffect(()=>{
  if(isPopping.current){ isPopping.current = false; return; }
  const last = navStack.current[navStack.current.length - 1];
  if(last !== view) {
    if(view === "feed") navStack.current=[];
    else {
      if(navStack.current.length===0) navStack.current=["feed",view];
      else navStack.current.push(view);
      if(navStack.current.length>30) navStack.current=["feed",...navStack.current.slice(-29).filter((x:string)=>x!=="feed")];
    }
  }
},[view]);

// Catch ANDROID back button in APK
useEffect(()=>{
  const Cap:any = (window as any).Capacitor;
  if(!Cap?.isNativePlatform?.()) return;
  const AppPlugin = Cap?.Plugins?.App;
  if(!AppPlugin) return;
  let listener:any = null;
  let cancelled = false;
  try {
    const result:any = AppPlugin.addListener("backButton", ()=>{
      const handled = goBackInApp();
      if(!handled) AppPlugin.exitApp();
    });
    if(result && typeof result.then === "function"){
      result.then((l:any)=>{ if(cancelled){ try{ l?.remove?.(); }catch{} } else listener = l; }).catch(()=>{});
    } else {
      listener = result;
    }
  } catch(e){ console.log("Back button listener failed", e); }
  return ()=>{
    cancelled = true;
    try { listener?.remove?.(); } catch {}
    try { if(typeof listener === "function") listener(); } catch {}
  };
},[]);

// Catch WEB back button in browser / GitHub — ONE popstate listener only
useEffect(()=>{
  if((window as any).Capacitor?.isNativePlatform?.()) return;
  const onBack = ()=>{ goBackInApp(); };
  window.addEventListener("popstate", onBack);
  return ()=>window.removeEventListener("popstate", onBack);
},[]);
const [offersTab, setOffersTab] = useState("received");
const [simBlock, setSimBlock] = useState("hub");
const [yellowSearch, setYellowSearch] = useState("");
const [yellowCategory, setYellowCategory] = useState("All");
const [yellowSelected, setYellowSelected] = useState<any>(null);
const yellowDirectory = [
  {name:'Police Emergency (SAPS)',category:'Emergency',area:'National',number:'10111',detail:'SAPS 24-hour police emergency line'},
  {name:'Ambulance / Fire Emergency',category:'Emergency',area:'National',number:'10177',detail:'National ambulance and fire emergency'},
  {name:'Cellphone Emergency',category:'Emergency',area:'National',number:'112',detail:'Emergency number from a mobile phone'},
  {name:'SAPS Crime Stop',category:'Safety',area:'National',number:'0860010111',detail:'Anonymous crime tip-offs; 24/7'},
  {name:'Childline South Africa',category:'Health & Support',area:'National',number:'116',detail:'24-hour child counselling helpline'},
  {name:'Gender-Based Violence Command Centre',category:'Health & Support',area:'National',number:'0800428428',detail:'24-hour GBV support; *120*7867# also listed by government'},
  {name:'SASSA Grant Enquiries',category:'Government',area:'National',number:'0800601011',detail:'National SASSA grants hotline'},
  {name:'Department of Home Affairs',category:'Government',area:'National',number:'0800601190',detail:'National Home Affairs call centre'},
  {name:'SARS National Call Centre',category:'Government',area:'National',number:'0800007277',detail:'Tax, VAT, PAYE and customs enquiries'},
  {name:'Public Protector South Africa',category:'Government',area:'National',number:'0800112040',detail:'Public Protector government directory hotline'},
  {name:'SAQA Career Advice Helpline',category:'Education',area:'National',number:'0860111673',detail:'National career advice helpline'},
  {name:'National Crisis Line',category:'Health & Support',area:'National',number:'0861322322',detail:'National 24-hour counselling line'},
  {name:'Arrive Alive Call Centre',category:'Emergency',area:'National',number:'0861400800',detail:'Road safety call centre'},
  {name:'ER24 Emergency',category:'Emergency',area:'National',number:'084124',detail:'ER24 national emergency number'},
  {name:'Netcare 911',category:'Emergency',area:'National',number:'082911',detail:'Netcare 911 emergency number'},
  {name:'AA Roadside Assistance',category:'Transport',area:'National',number:'0861000234',detail:'AA emergency roadside assistance'},
  {name:'Presidential Hotline',category:'Government',area:'National',number:'17737',detail:'Unresolved government service-delivery complaints'},
  {name:'UIF Call Centre',category:'Government',area:'National',number:'0800030007',detail:'Unemployment Insurance Fund call centre'},
  {name:'COIDA / Compensation Fund',category:'Government',area:'National',number:'0800321322',detail:'Compensation Fund contact centre'},
  {name:'Eskom Customer Care',category:'Utilities',area:'National',number:'0860037566',detail:'Eskom national call centre'},
  {name:'Vodacom Customer Care',category:'Networks',area:'National',number:'082135',detail:'Vodacom customer care'},
  {name:'Cell C Customer Care',category:'Networks',area:'National',number:'135',detail:'From Cell C line; 084 135 from other networks'},
  {name:'MTN Customer Care',category:'Networks',area:'National',number:'135',detail:'MTN official contact: dial 135 from an MTN line; 083135 from other networks.'},
  {name:'Telkom Customer Care',category:'Networks',area:'National',number:'10210',detail:'Telkom official fixed-line support; mobile support 081180.'},
  {name:'FNB Customer Care',category:'Banks',area:'National',number:'0875759408',detail:'FNB contact centre'},
  {name:'Standard Bank Call Centre',category:'Banks',area:'National',number:'0860123000',detail:'Personal client call centre'},
  {name:'ABSA General Enquiries',category:'Banks',area:'National',number:'0860008600',detail:'Absa personal banking general enquiries'},
  {name:'Nedbank Contact Centre',category:'Banks',area:'National',number:'0800555111',detail:'Nedbank 24/7 contact centre'},
  {name:'ICASA Contact Centre',category:'Government',area:'National',number:'0125683000',detail:'Consumer complaints and communications regulator'},
  {name:'Legal Aid SA Advice Line',category:'Legal',area:'National',number:'0800110110',detail:'Legal Aid South Africa toll-free advice line'},
  {name:'SAPS Upington',category:'Emergency',area:'Upington',number:'0543373452',detail:'Official SAPS station number supplied for this directory.'},
  {name:'SAPS Rosedale',category:'Emergency',area:'Upington',number:'0543370126',detail:'Official SAPS station number; secondary 0543370132.'},
  {name:'Dawid Kruiper Municipality Switchboard',category:'Municipality',area:'Upington',number:'0543387000',detail:'Municipality switchboard.'},
  {name:'Dawid Kruiper Water / Sewerage Faults',category:'Municipality',area:'Upington',number:'0543387000',detail:'Municipality switchboard; request fault logging.'},
  {name:'Dawid Kruiper Electricity Faults',category:'Municipality',area:'Upington',number:'0543387000',detail:'Municipality switchboard; request fault logging.'},
  {name:'Ambulance Upington',category:'Emergency',area:'Upington',number:'10177',detail:'National ambulance emergency line; local dispatch number not verified'},
  {name:'Paballelo SAPS',category:'Emergency',area:'Upington',number:'0543385452',detail:'Official SAPS station number supplied for this directory.'},
  {name:'Paballelo Clinic',category:'Health',area:'Upington',number:'0543313467',detail:'Latest public listing (Lingelethu Clinic/Pabalello), may change. Alt: 0543325911 (Cylex listing).'},
  {name:'Rosedale Clinic',category:'Health',area:'Upington',number:'0543393844',detail:'Latest public listing (Sarah Strauss Clinic, Rosedale), may change.'},
  {name:'Louisvale Clinic',category:'Health',area:'Upington',number:'0543340281',detail:'Latest public listing (Medpages/NGO Finder), may change.'},
  {name:'Harry Surtie Hospital Upington',category:'Health',area:'Upington',number:'0543329000',detail:'Official hospital contact supplied for this directory.'},
  {name:'Gordonia Hospital',category:'Health',area:'Upington',number:'0543370600',detail:'Latest public listing for ZF Mgcawu District Health Office at the former Gordonia Hospital site, may change.'},
  {name:'SASSA Upington Office',category:'Government',area:'Upington',number:'0800601011',detail:'SASSA official national grants enquiry line; ask for Upington office.'},
  {name:'Home Affairs Upington Office',category:'Government',area:'Upington',number:'0543375700',detail:'Upington office contact number supplied for this directory.'},
  {name:'Upington Magistrate Court',category:'Legal',area:'Upington',number:'0543375300',detail:'Department of Justice official court contact.'},
  {name:'ZF Mgcawu District Municipality',category:'Municipality',area:'Upington',number:'0543372800',detail:'Municipality contact number supplied for this directory.'},
  {name:'Keimoes SAPS',category:'Emergency',area:'Keimoes',number:'0543328217',detail:'Latest official SAPS station listing, may change. Alt: 0544616600 (SAPS Info Gov listing).'},
  {name:'Keimoes Municipality / Local Authority',category:'Municipality',area:'Keimoes',number:'0544616700',detail:'Kai !Garib Municipality switchboard.'},
  {name:'Keimoes Clinic / Hospital',category:'Health',area:'Keimoes',number:'0544616413',detail:'National Department of Health facility listing: Keimoes.'},
  {name:'Kakamas SAPS',category:'Emergency',area:'Kakamas',number:'0544316800',detail:'Official SAPS station number supplied for this directory.'},
  {name:'Kakamas Municipality / Local Authority',category:'Municipality',area:'Kakamas',number:'0544316300',detail:'Kai !Garib Municipality Kakamas office.'},
  {name:'Kenhardt SAPS',category:'Emergency',area:'Kenhardt',number:'0543328323',detail:'Official SAPS station number supplied for this directory.'},
  {name:'Kenhardt Municipality / Local Authority',category:'Municipality',area:'Kenhardt',number:'0544616700',detail:'Kai !Garib Municipality switchboard.'},
  {name:'Groblershoop SAPS',category:'Emergency',area:'Groblershoop',number:'0548339300',detail:'SAPS official station directory.'},
  {name:'Groblershoop Municipality / Local Authority',category:'Municipality',area:'Groblershoop',number:'0548339500',detail:'!Kheis Municipality switchboard.'},
  {name:'Groblershoop Clinic / Hospital',category:'Health',area:'Groblershoop',number:'0548330231',detail:'National Department of Health facility listing: Groblershoop.'},
  {name:'Augrabies SAPS',category:'Emergency',area:'Augrabies',number:'0544510391',detail:'Official SAPS station number supplied for this directory.'},
  {name:'Augrabies Municipality / Local Authority',category:'Municipality',area:'Augrabies',number:'0544616700',detail:'Kai !Garib Municipality switchboard.'},
  {name:'Kanoneiland SAPS',category:'Emergency',area:'Kanoneiland',number:'0544911206',detail:'Verified against official SAPS station directory.'},
  {name:'Kanoneiland Municipality / Local Authority',category:'Municipality',area:'Kanoneiland',number:'0544616700',detail:'Kai !Garib Municipality switchboard.'},
  {name:'Riemvasmaak SAPS',category:'Emergency',area:'Riemvasmaak',number:'0543328243',detail:'SAPS Northern Cape provincial station directory.'},
  {name:'Pofadder SAPS',category:'Emergency',area:'Pofadder',number:'0549331126',detail:'Official SAPS station number supplied for this directory.'},
  {name:'Khâi-ma Local Municipality (Pofadder)',category:'Municipality',area:'Pofadder',number:'0549331000',detail:'Latest public listing for Khâi-ma Local Municipality switchboard, may change. Alt: 0549330040.'},
  {name:'Pofadder Clinic / Hospital',category:'Health',area:'Pofadder',number:'0549310098',detail:'National Department of Health facility listing: Pofadder CHC.'},
  {name:'Springbok SAPS',category:'Emergency',area:'Springbok',number:'0277189120',detail:'Official SAPS station number; secondary 0277189124.'},
  {name:'Nama Khoi Local Municipality (Springbok)',category:'Municipality',area:'Springbok',number:'0277188100',detail:'Latest public listing for Nama Khoi Local Municipality switchboard, may change.'},
  {name:'Springbok Clinic / Hospital',category:'Health',area:'Springbok',number:'0277122018',detail:'Springbok Hospital contact supplied for this directory.'},
  {name:'Calvinia SAPS',category:'Emergency',area:'Calvinia',number:'0273418600',detail:'Official SAPS station number supplied for this directory.'},
  {name:'Hantam Local Municipality (Calvinia)',category:'Municipality',area:'Calvinia',number:'0273418500',detail:'Latest official Hantam Local Municipality switchboard, may change.'},
  {name:'Calvinia Clinic / Hospital',category:'Health',area:'Calvinia',number:'0273411868',detail:'National Department of Health facility listing: Calvinia facility.'},
  {name:'Brandvlei SAPS',category:'Emergency',area:'Brandvlei',number:'0546030007',detail:'SAPS official station directory.'},
  {name:'Hantam Local Municipality (Brandvlei)',category:'Municipality',area:'Brandvlei',number:'0546038400',detail:'Latest official Hantam Municipality Brandvlei office listing, may change.'},
  {name:'Williston SAPS',category:'Emergency',area:'Williston',number:'0533913373',detail:'SAPS official station directory.'},
  {name:'Karoo Hoogland Local Municipality (Williston)',category:'Municipality',area:'Williston',number:'0532850998',detail:'Latest official Karoo Hoogland Municipality contact page, may change. Alt: 0533913003 (Medpages listing).'},
  {name:'Carnarvon SAPS',category:'Emergency',area:'Carnarvon',number:'0533823009',detail:'SAPS official station directory.'},
  {name:'Kareeberg Local Municipality (Carnarvon)',category:'Municipality',area:'Carnarvon',number:'0533823012',detail:'Latest official Kareeberg Local Municipality switchboard, may change.'},
  {name:'Van Wyksvlei SAPS',category:'Emergency',area:'Van Wyksvlei',number:'0533833033',detail:'SAPS official station directory.'},
  {name:'Postmasburg SAPS',category:'Emergency',area:'Postmasburg',number:'0533139300',detail:'SAPS official station directory.'},
  {name:'Postmasburg Municipality / Local Authority',category:'Municipality',area:'Postmasburg',number:'0533137300',detail:'Tsantsabane Municipality switchboard.'},
  {name:'Kathu SAPS',category:'Emergency',area:'Kathu',number:'0537239119',detail:'Official SAPS station number supplied for this directory.'},
  {name:'Kathu Clinic / Hospital',category:'Health',area:'Kathu',number:'0871582740',detail:'Latest Lenmed Kathu Private Hospital public listing (hospital used; clinic number not found), may change. Alt: 0871582700.'},
  {name:'Kuruman SAPS',category:'Emergency',area:'Kuruman',number:'0537129800',detail:'Official SAPS station number supplied for this directory.'},
  {name:'Kuruman Clinic / Hospital',category:'Health',area:'Kuruman',number:'0537128100',detail:'Latest public listing for Kuruman Provincial Hospital, may change.'},
  {name:'Olifantshoek SAPS',category:'Emergency',area:'Olifantshoek',number:'0533312303',detail:'SAPS official station directory.'},
  {name:'Danielskuil Clinic / Hospital',category:'Health',area:'Danielskuil',number:'0533840934',detail:'Latest public listing for Danielskuil CHC, may change. Alt: 0533840930.'},
  {name:'Kimberley SAPS',category:'Emergency',area:'Kimberley',number:'0538385500',detail:'SAPS official station directory.'},
  {name:'Kimberley Municipality / Local Authority',category:'Municipality',area:'Kimberley',number:'0538306111',detail:'Sol Plaatje Municipality switchboard.'},
  {name:'Kimberley Fire Services',category:'Emergency',area:'Kimberley',number:'0538324211',detail:'Kimberley Fire Services contact supplied for this directory.'},
  {name:'Northern Cape High Court',category:'Legal',area:'Kimberley',number:'0534923500',detail:'South African Government official court directory.'},
  {name:'Robert Mangaliso Sobukwe Hospital',category:'Health',area:'Kimberley',number:'0538029111',detail:'Latest public listing for Robert Mangaliso Sobukwe Hospital, may change. Alt: 0538022148 (switchboard listing).'},
  {name:'Corruption Hotline',category:'Government',area:'National',number:'0800601011',detail:'Government fraud hotline listed by South African Government.'},
  {name:'National Health System Ethics Line',category:'Health & Support',area:'National',number:'0800201414',detail:'Official national contact number'},
  {name:'Women Abuse Helpline',category:'Health & Support',area:'National',number:'0800150150',detail:'Official national contact number'},
  {name:'National Human Trafficking Helpline',category:'Health & Support',area:'National',number:'0800222777',detail:'Official national contact number'},
  {name:'National AIDS Helpline',category:'Health & Support',area:'National',number:'0800012322',detail:'Official national contact number'},
  {name:'National Traffic Call Centre',category:'Transport',area:'National',number:'0861400800',detail:'Official national contact number'},
  {name:'SASSA National',category:'Government',area:'National',number:'0800601011',detail:'National grants hotline'},
  {name:'Home Affairs National',category:'Government',area:'National',number:'0800601190',detail:'National call centre'},
  {name:'SARS',category:'Government',area:'National',number:'0800007277',detail:'National call centre'},
  {name:'UIF',category:'Government',area:'National',number:'0800030007',detail:'UIF call centre'},
  {name:'COIDA Compensation Fund',category:'Government',area:'National',number:'0800321322',detail:'Compensation Fund call centre'},
  {name:'Eskom',category:'Utilities',area:'National',number:'0860037566',detail:'National call centre'},
  {name:'Capitec Bank',category:'Banks',area:'National',number:'0860102043',detail:'Capitec official personal banking client-care number.'},
  {name:'MTN',category:'Networks',area:'National',number:'135',detail:'MTN official contact: dial 135 from an MTN line; 083135 from other networks.'},
  {name:'Telkom',category:'Networks',area:'National',number:'10210',detail:'Telkom official fixed-line support; mobile support 081180.'},
  {name:'Vodacom',category:'Networks',area:'National',number:'082135',detail:'Customer care'},
  {name:'Cell C',category:'Networks',area:'National',number:'135',detail:'From a Cell C line'},
  {name:'Clicks Upington',category:'Stores',area:'Upington',number:'0543312644',detail:'Clicks official Upington store listing.'},
  {name:'Cashbuild Upington',category:'Stores',area:'Upington',number:'0543321121',detail:'Cashbuild official Upington store locator.'}
];
const yellowCategories = ["All",...Array.from(new Set(yellowDirectory.map((x:any)=>x.category)))];
const yellowFiltered = yellowDirectory.filter((x:any)=>(yellowCategory==="All"||x.category===yellowCategory) && (yellowSearch===""||[x.name,x.category,x.area,x.number,x.detail].join(" ").toLowerCase().includes(yellowSearch.toLowerCase())));
  const [showInvite, setShowInvite] = useState(false);
useEffect(()=>{
  (window as any).__simOffersBack=()=>{
    if(yellowSelected){setYellowSelected(null);return true;}
    if(showInvite){setShowInvite(false);return true;}
    if(simBlock!=="hub"){setSimBlock("hub");return true;}
    return false;
  };
  return ()=>{delete (window as any).__simOffersBack;};
},[simBlock,yellowSelected,showInvite]);
  // ===== No.2 - WHATSAPP INVITE + APK LINK PLACEHOLDER =====
  const APK_DOWNLOAD_LINK = "YOUR_APK_LINK_HERE"; // <-- PASTE YOUR APK LINK HERE LATER, e.g. https://drive.google.com/...
  const [inviteSelected, setInviteSelected] = useState<string[]>([]);
  // ===== EYE$ / EAR$ REALTIME WEBRTC ROOMS =====
  type AVMember = { handle:string; stream:MediaStream; isMe?:boolean; speaking?:boolean };
  const [avMode,setAvMode] = useState<"eyes"|"ears"|null>(null);
  const [avRoomId,setAvRoomId] = useState("");
  const [avMembers,setAvMembers] = useState<AVMember[]>([]);
  const [avStatus,setAvStatus] = useState("idle");
  const [avInvite,setAvInvite] = useState<any>(null);
  const [avInviteSearch,setAvInviteSearch] = useState("");
  const [avShowAdd,setAvShowAdd] = useState(false);
  const [avCctv,setAvCctv] = useState(false);
  const [avSpeakerMic,setAvSpeakerMic] = useState(false);
  const [avMuted,setAvMuted] = useState(false);
  const [avCameraFacing,setAvCameraFacing] = useState<"user"|"environment">("user");
  const avChannelRef = useRef<any>(null);
  const avInviteChannelRef = useRef<any>(null);
  const avPeersRef = useRef<Record<string,RTCPeerConnection>>({});
  const avPendingIceRef = useRef<Record<string,RTCIceCandidateInit[]>>({});
  const avLocalStreamRef = useRef<MediaStream|null>(null);
  const avRoomMembersRef = useRef<string[]>([]);
  const avModeRef = useRef<"eyes"|"ears"|null>(null);
  const avRoomIdRef = useRef("");
  const avWakeLockRef = useRef<any>(null);
  const avAudioContextRef = useRef<AudioContext|null>(null);
  const avHostHandleRef = useRef("");
  const avCctvRef = useRef(false);
  const avAnalyserTimersRef = useRef<any[]>([]);
  const avSendRef = useRef<(payload:any)=>void>(()=>{});
  const avClosePeer = (handle:string)=>{ const pc=avPeersRef.current[handle]; if(pc){try{pc.onicecandidate=null;pc.ontrack=null;pc.close();}catch{} delete avPeersRef.current[handle];} };
  const avCleanup = async (broadcast=true)=>{
    if(broadcast && avChannelRef.current){try{avChannelRef.current.send({type:"broadcast",event:"signal",payload:{type:"leave",handle:myHandle}});}catch{}}
    Object.keys(avPeersRef.current).forEach(avClosePeer);
    if(avLocalStreamRef.current){avLocalStreamRef.current.getTracks().forEach(t=>{try{t.stop();}catch{}});avLocalStreamRef.current=null;}
    if(avChannelRef.current){try{await supabase.removeChannel(avChannelRef.current);}catch{} avChannelRef.current=null;}
    if(avWakeLockRef.current){try{await avWakeLockRef.current.release();}catch{} avWakeLockRef.current=null;}
    if(avAudioContextRef.current){try{await avAudioContextRef.current.close();}catch{} avAudioContextRef.current=null;}
    avAnalyserTimersRef.current.forEach(t=>clearInterval(t));avAnalyserTimersRef.current=[];
    avRoomMembersRef.current=[];avRoomIdRef.current="";avModeRef.current=null;avPendingIceRef.current={};
    setAvMembers([]);setAvMode(null);setAvRoomId("");setAvStatus("idle");setAvCctv(false);avCctvRef.current=false;setAvSpeakerMic(false);setAvMuted(false);setAvShowAdd(false);
  };
  const avFlushIce = async(handle:string,pc:RTCPeerConnection)=>{const queued=avPendingIceRef.current[handle]||[];delete avPendingIceRef.current[handle];for(const candidate of queued){try{await pc.addIceCandidate(new RTCIceCandidate(candidate));}catch(e){console.warn("Queued ICE",e);}}};
  const avCreatePeer = (handle:string, channel:any, stream:MediaStream)=>{
    if(!handle || handle===myHandle || avPeersRef.current[handle]) return avPeersRef.current[handle];
    const turnUrl=process.env.NEXT_PUBLIC_TURN_URL;const iceServers:any[]=[{urls:"stun:stun.l.google.com:19302"},{urls:"stun:stun1.l.google.com:19302"}];if(turnUrl){iceServers.push({urls:turnUrl.split(",").map((u:string)=>u.trim()),username:process.env.NEXT_PUBLIC_TURN_USERNAME,credential:process.env.NEXT_PUBLIC_TURN_CREDENTIAL});}const pc=new RTCPeerConnection({iceServers});
    avPeersRef.current[handle]=pc;
    stream.getTracks().forEach(track=>pc.addTrack(track,stream));
    pc.onicecandidate=(event)=>{if(event.candidate)channel.send({type:"broadcast",event:"signal",payload:{type:"ice",from:myHandle,to:handle,candidate:event.candidate.toJSON()}}).catch(()=>{});};
    pc.ontrack=(event)=>{const remote=event.streams?.[0];if(remote)setAvMembers(prev=>{const next=prev.some(x=>x.handle===handle)?prev.map(x=>x.handle===handle?{...x,stream:remote}:x):[...prev,{handle,stream:remote}];return [...next].sort((a,b)=>a.handle===avHostHandleRef.current?-1:b.handle===avHostHandleRef.current?1:0);});};
    pc.onconnectionstatechange=()=>{if(pc.connectionState==="connected")setAvStatus("connected");else if(pc.connectionState==="failed"||pc.connectionState==="disconnected")setAvStatus("connecting...");};
    return pc;
  };
  const avStartRoom = async (mode:"eyes"|"ears",roomId?:string,cctv=false)=>{
    if(avModeRef.current)return;
    if(!navigator.mediaDevices?.getUserMedia){alert("Camera/microphone access is not available in this browser. Use HTTPS and allow permissions.");return;}
    const id=roomId||`${encodeURIComponent(myHandle)}~${Date.now()}-${Math.random().toString(36).slice(2,9)}`;
    avHostHandleRef.current=roomId?decodeURIComponent(roomId.split("~")[0]||myHandle):myHandle;
    try{
      setAvStatus("connecting...");
      const constraints:MediaStreamConstraints=mode==="eyes"?(cctv&&!!roomId?{audio:{echoCancellation:true,noiseSuppression:true}}:{video:{facingMode:avCameraFacing},audio:{echoCancellation:true,noiseSuppression:true}}):{audio:{echoCancellation:true,noiseSuppression:true}};
      const stream=await navigator.mediaDevices.getUserMedia(constraints);
      avLocalStreamRef.current=stream;avModeRef.current=mode;avRoomIdRef.current=id;avCctvRef.current=cctv;setAvMode(mode);setAvRoomId(id);setAvCctv(cctv);setAvMembers([{handle:myHandle,stream,isMe:true}]);
      if(cctv && "wakeLock" in navigator){try{avWakeLockRef.current=await (navigator as any).wakeLock.request("screen");}catch{}}
      const channel=supabase.channel(`${mode}-${id}`,{config:{broadcast:{self:false},presence:{key:myHandle}}});avChannelRef.current=channel;
      channel.on("broadcast",{event:"signal"},async({payload}:any)=>{
        if(!payload)return;
        if(payload.type==="join" && payload.handle!==myHandle){
          const roster=Array.from(new Set([...avRoomMembersRef.current,payload.handle]));
          if(roster.length>(avCctvRef.current?2:6)){channel.send({type:"broadcast",event:"signal",payload:{type:"full",to:payload.handle}}).catch(()=>{});return;}
          avRoomMembersRef.current=roster;
          const pc=avCreatePeer(payload.handle,channel,stream);if(!pc)return;
          try{const offer=await pc.createOffer();await pc.setLocalDescription(offer);await channel.send({type:"broadcast",event:"signal",payload:{type:"offer",from:myHandle,to:payload.handle,sdp:pc.localDescription}});}catch(e){console.warn("WebRTC offer",e);}
        }else if(payload.type==="offer"&&payload.to===myHandle){
          const pc=avCreatePeer(payload.from,channel,stream);if(!pc)return;
          try{await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));await avFlushIce(payload.from,pc);const answer=await pc.createAnswer();await pc.setLocalDescription(answer);await channel.send({type:"broadcast",event:"signal",payload:{type:"answer",from:myHandle,to:payload.from,sdp:pc.localDescription}});}catch(e){console.warn("WebRTC answer",e);}
        }else if(payload.type==="answer"&&payload.to===myHandle){const pc=avPeersRef.current[payload.from];if(pc)try{await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));await avFlushIce(payload.from,pc);}catch(e){console.warn("WebRTC set answer",e);}}
        else if(payload.type==="ice"&&payload.to===myHandle&&payload.candidate){const pc=avPeersRef.current[payload.from];if(pc?.remoteDescription)try{await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));}catch(e){console.warn("WebRTC ICE",e);}else{avPendingIceRef.current[payload.from]=[...(avPendingIceRef.current[payload.from]||[]),payload.candidate];}}
        else if(payload.type==="leave"&&payload.handle){avClosePeer(payload.handle);avRoomMembersRef.current=avRoomMembersRef.current.filter(h=>h!==payload.handle);setAvMembers(prev=>prev.filter(x=>x.handle!==payload.handle));}
        else if(payload.type==="full"&&payload.to===myHandle){alert("This room already has 6 members.");void avCleanup(false);}
      });
      channel.subscribe(async(status:string)=>{if(status==="SUBSCRIBED"){
        const pres=channel.presenceState?.()||{};const existing=Object.keys(pres).filter(h=>h!==myHandle);
        if(existing.length>=(avCctvRef.current?2:6)){alert(cctv?"This CCTV room already has 2 members.":"This room already has 6 members.");void avCleanup(false);return;}
        avRoomMembersRef.current=[myHandle,...existing];
        await channel.track({handle:myHandle,joined_at:Date.now()});
        await channel.send({type:"broadcast",event:"signal",payload:{type:"join",handle:myHandle}});
        setAvStatus("connecting...");
      }else if(status==="CHANNEL_ERROR"||status==="TIMED_OUT")setAvStatus("connecting...");});
    }catch(e:any){console.error("EYE$/EAR$ media start failed",e);alert(e?.name==="NotAllowedError"?"Camera/microphone permission denied. Allow access in browser settings and try again.":"Could not start camera/microphone: "+(e?.message||"unknown error"));await avCleanup(false);}
  };
  const avInviteMember = async(handle:string)=>{
    if(!avMode||!avRoomId||!handle||handle===myHandle)return;
    try{const ch=supabase.channel(`invite-${handle}`,{config:{broadcast:{self:false}}});await ch.subscribe(async(status:string)=>{if(status==="SUBSCRIBED"){await ch.send({type:"broadcast",event:"invite",payload:{type:avMode+"-invite",from:myHandle,roomId:avRoomId,cctv:avCctv}});await supabase.removeChannel(ch);}});setAvShowAdd(false);setAvInviteSearch("");}catch(e){console.error("AV invite",e);alert("Invite could not be sent.");}
  };
  const avEndCall = ()=>{void avCleanup(true);};
  const avToggleMute = ()=>{const next=!avMuted;setAvMuted(next);avLocalStreamRef.current?.getAudioTracks().forEach(t=>t.enabled=!next);};
  const avFlipCamera = async()=>{if(!avLocalStreamRef.current||avMode!=="eyes")return;const next=avCameraFacing==="user"?"environment":"user";try{const fresh=await navigator.mediaDevices.getUserMedia({video:{facingMode:next}});const track=fresh.getVideoTracks()[0];const old=avLocalStreamRef.current.getVideoTracks()[0];Object.values(avPeersRef.current).forEach(pc=>{const sender=pc.getSenders().find(x=>x.track?.kind==="video");if(sender)void sender.replaceTrack(track);});if(old){avLocalStreamRef.current.removeTrack(old);old.stop();}avLocalStreamRef.current.addTrack(track);fresh.getAudioTracks().forEach(t=>t.stop());setAvCameraFacing(next);setAvMembers(prev=>prev.map(x=>x.isMe?{...x,stream:avLocalStreamRef.current!}:x));}catch(e){console.warn("Camera flip",e);}};
  useEffect(()=>{
    if(!loggedIn||!myHandle||myHandle==="@")return;
    const ch=supabase.channel(`invite-${myHandle}`,{config:{broadcast:{self:false}}});avInviteChannelRef.current=ch;
    ch.on("broadcast",{event:"invite"},({payload}:any)=>{if(payload?.from&&payload?.roomId&&(payload.type==="eyes-invite"||payload.type==="ears-invite"))setAvInvite(payload);});
    ch.subscribe();return()=>{if(avInviteChannelRef.current){supabase.removeChannel(avInviteChannelRef.current);avInviteChannelRef.current=null;}};
  },[loggedIn,myHandle]);
  useEffect(()=>{
    if(avMode!=="ears"||!avMembers.length)return;
    let ctx:AudioContext|null=null;const timers:any[]=[];
    try{ctx=new AudioContext();avMembers.filter(m=>!m.isMe).forEach(m=>{try{const source=ctx!.createMediaStreamSource(m.stream);const analyser=ctx!.createAnalyser();analyser.fftSize=256;source.connect(analyser);const data=new Uint8Array(analyser.frequencyBinCount);const timer=setInterval(()=>{analyser.getByteFrequencyData(data);const avg=data.reduce((a,b)=>a+b,0)/Math.max(1,data.length);setAvMembers(prev=>prev.map(x=>x.handle===m.handle?{...x,speaking:avg>12}:x));},180);timers.push(timer);}catch{}});}catch{}
    return()=>{timers.forEach(t=>clearInterval(t));if(ctx)void ctx.close().catch(()=>{});};
  },[avMode,avMembers.map(m=>m.handle+":"+m.stream.id).join("|")]);
  useEffect(()=>()=>{void avCleanup(false);},[]);
  const avCandidates=profiles.filter((p:any)=>p.handle&&p.handle!==myHandle&&String(p.handle).toLowerCase().includes(avInviteSearch.toLowerCase())).slice(0,30);
  const avPlayOwnAudio = (el:any)=>{if(el&&avSpeakerMic&&avLocalStreamRef.current){el.srcObject=avLocalStreamRef.current;el.muted=false;const audioEl=el as any;if(typeof audioEl.setSinkId==="function"){void audioEl.setSinkId("default").catch(()=>{});}void el.play().catch(()=>{});}else if(el){el.pause?.();el.srcObject=null;}};
  const toggleInvitePick = (h:string) => setInviteSelected((prev:any)=> prev.includes(h) ? prev.filter((x:any)=>x!==h) : [...prev, h]);
  const getInviteText = () => `Yo Fam! 🔥 Join me on $IM Worth! — buy, sell & chat, no data needed!\n\nDownload the app here:\n${APK_DOWNLOAD_LINK}\n\nMy handle: ${myHandle} — follow me when you're in! 🤑`;
  const sendWhatsAppInvites = () => {
    if (APK_DOWNLOAD_LINK === "YOUR_APK_LINK_HERE") { if(!confirm("⚠️ APK link is still a placeholder — send invite anyway?")) return; }
    // WhatsApp rule: wa.me/?text= opens WhatsApp share picker, YOU pick the contacts there (multi-pick).
    // The checkboxes below are your pick-list so you know who you meant to invite.
    window.open(`https://wa.me/?text=${encodeURIComponent(getInviteText())}`, "_blank");
  };
const [notifFilter, setNotifFilter] = useState("all");
// ===== CENTRAL NOTIFICATION SOUND SETTINGS =====
const [notifSoundOn, setNotifSoundOn] = useState(()=> typeof window==="undefined" ? true : !isNotificationSoundMuted());
const toggleNotificationSound = () => {
  const nextOn = !notifSoundOn;
  setNotifSoundOn(nextOn);
  setNotificationSoundMuted(!nextOn);
};

const [nowTick, setNowTick] = useState(Date.now());
const [adPopupId, setAdPopupId] = useState<string | null>(null);
const [adHours, setAdHours] = useState(24);
const [adExpiredChoiceId, setAdExpiredChoiceId] = useState<string | null>(null);
useEffect(()=>{ const t = setInterval(()=> setNowTick(Date.now()), 1000); return ()=> clearInterval(t); },[]);
const getAdExpiry = (p:any): number | null => { if(!p) return null; const fromMap = readAdMap()[String(p.id)]; const raw = p.ad_expires_at || p.adExpiresAt || fromMap; if(!raw) return null; const ms = new Date(raw).getTime(); return isNaN(ms) ? null : ms; };
const isAdExpired = (p:any): boolean => { const exp = getAdExpiry(p); return exp !== null && nowTick >= exp; };
const formatAdLeft = (p:any): string => { const exp = getAdExpiry(p); if(exp===null) return "No timer"; const diff = exp - nowTick; if(diff<=0) return "EXPIRED"; const d = Math.floor(diff/86400000); const h = Math.floor((diff%86400000)/3600000); const m = Math.floor((diff%3600000)/60000); const s = Math.floor((diff%60000)/1000); if(d>0) return `${d}d ${h}h ${m}m ${s}s left`; return `${h}h ${m}m ${s}s left`; };
const confirmAdTimer = async ()=>{ if(!adPopupId) return; if(String(adPopupId).startsWith("local_")){ const expISO = new Date(Date.now() + adHours*3600000).toISOString(); const m = readAdMap(); m[String(adPopupId)] = expISO; saveAdMap(m); setProducts(prev=> prev.map(p=> p.id===adPopupId ? {...p, adExpiresAt: expISO, ad_expires_at: expISO} : p)); setPendingStatus("for_sale"); setAdPopupId(null); return; } const expISO = new Date(Date.now() + adHours*3600000).toISOString(); const m = readAdMap(); m[String(adPopupId)] = expISO; saveAdMap(m); setProducts(prev=> prev.map(p=> p.id===adPopupId ? {...p, adExpiresAt: expISO, ad_expires_at: expISO} : p)); setFeedProducts(prev=> prev.map(p=> p.id===adPopupId ? {...p, adExpiresAt: expISO, ad_expires_at: expISO} : p)); setAdPopupId(null); const { error } = await supabase.from("products").update({ ad_expires_at: expISO, status: "for_sale" }).eq("id", adPopupId); if(error){ alert("Timer saved on this phone only — run the SQL for ad_expires_at bro: " + error.message); } loadFeed(); };

const repostExpiredAd = (id:string)=>{ setAdExpiredChoiceId(null); setAdHours(24); setAdPopupId(id); };
const deleteExpiredAd = async (id:string)=>{ if(!confirm("Delete this expired ad bro?")) return; const m = readAdMap(); delete m[String(id)]; saveAdMap(m); setProducts(prev=> prev.filter(p=> p.id!==id)); setFeedProducts(prev=> prev.filter(p=> p.id!==id)); setAdExpiredChoiceId(null); await supabase.from("products").delete().eq("id", id); loadFeed(); };
const [modalEditingTitle, setModalEditingTitle] = useState(false);
const [modalEditingPrice, setModalEditingPrice] = useState(false);
const [profileStatus, setProfileStatus] = useState("free");
const [isLightMode, setIsLightMode] = useState(false);
const [isLiveRefreshing, setIsLiveRefreshing] = useState(false);
const [isOfflineMode, setIsOfflineMode] = useState(false);
const [isMarketRefreshing, setIsMarketRefreshing] = useState(false);
const [isBluetoothScanning, setIsBluetoothScanning] = useState(false);
const [isBluetoothEnabled, setIsBluetoothEnabled] = useState(false);
const [nearbyUsers, setNearbyUsers] = useState<any[]>([]);
const [bluetoothDevices, setBluetoothDevices] = useState<any[]>([]);
const [offlineQueue, setOfflineQueue] = useState<any[]>([]);

const totalWorth = products.reduce((s,p)=> s + Number(p.price), 0); // R — products.price is now Rand
const totalWorthUSD = totalWorth / Number(zarRate || 17.41); // $ — live conversion

  const [leaderFollows, setLeaderFollows] = useState<any[]>([]);
const [partyOpenMap, setPartyOpenMap] = useState<any>({});
const getClout = (handle:string, key:string) => {
  const row = partyOpenMap[handle];
  // New format: full row object from Supabase
  if(row && typeof row === "object"){
    if(key === "party_open") return !!row.party_open;
    if(row[key] !== undefined && row[key] !== null) return !!row[key];
    return true;
  }
  // Old format: just true/false for party_open
  if(key === "party_open") return !!row;
  if(typeof window === "undefined") return true;
  try {
    const saved = JSON.parse(localStorage.getItem("sim_clout_" + handle) || "{}");
    if(saved[key] !== undefined) return saved[key];
  } catch {}
  return true;
};
const [, setCloutTick] = useState(0);
  // HOUSE OPEN → Make ALL my Drive files ready + live for followers, like Supabase.
const prepareHouseForFollowers = async ()=>{
  const { drive, token } = getDriveToken(1);
  if(!drive || !token) return alert("Connect Drive 1 first bro — tap Connect Drive, Allow, then OPEN HOUSE again");
  alert("Opening House… making your Private files live for followers…");
  const { data: proof } = await supabase.from("worth_proof").select("id,drive_file_id").eq("owner_handle", myHandle);
  const { data: prods } = await supabase.from("products").select("id,drive_file_id").eq("owner_email", email);
  const allFiles = [...(proof||[]), ...(prods||[])].filter((x:any)=>x.drive_file_id);
  for(const f of allFiles){
    try{
      await fetch("https://www.googleapis.com/drive/v3/files/"+f.drive_file_id+"/permissions", { method:"POST", headers:{ Authorization:"Bearer "+token, "Content-Type":"application/json" }, body: JSON.stringify({ type:"anyone", role:"reader" }) });
    }catch(e){}
  }
  if(proof?.length) await supabase.from("worth_proof").update({ is_public: true }).eq("owner_handle", myHandle);
  if(prods?.length) await supabase.from("products").update({ is_public: true }).eq("owner_email", email);
};
const toggleClout = async (key:string) => {
  const next = !getClout(myHandle, key);
  // ONLY for House Open: prepare Drive BEFORE flipping toggle, so followers never hit 403 / blank
  if(key==="party_open" && next===true){
    await prepareHouseForFollowers();
  }
  // Optimistic update so button flips instantly
  setPartyOpenMap((m:any)=>({...m, [myHandle]: {...(typeof m[myHandle] === "object" ? m[myHandle] : {}), [key]: next}}));
  // Save to Supabase so EVERYONE sees it, not just your phone
  await supabase.from("clout_settings").upsert({handle: myHandle, [key]: next});
  // Keep local backup too
  try {
    const saved = JSON.parse(localStorage.getItem("sim_clout_" + myHandle) || "{}");
    saved[key] = next;
    localStorage.setItem("sim_clout_" + myHandle, JSON.stringify(saved));
  } catch {}
  setCloutTick((t:number)=>t+1);
  if(key==="party_open" && next===true) alert("🎉 HOUSE OPEN — Live for your Followers");
  if(key==="party_open" && next===false) alert("🔒 HOUSE CLOSED — Private for Everyone");
};
  useEffect(()=>{
  const ch = supabase.channel("party-live").on("postgres_changes", {event:"*", schema:"public", table:"clout_settings"}, (p:any)=>{
    const r = p.new || p.old;
    if(!r || !r.handle) return;
    setPartyOpenMap((m:any)=>({...m, [r.handle]: r}));
  }).subscribe();
  return ()=>{ supabase.removeChannel(ch); };
},[]);
      useEffect(()=>{
    const ch = supabase.channel("follows-live")
    .on("postgres_changes", {event:"*", schema:"public", table:"buyer_follows"}, ()=> loadFeed())
    .on("postgres_changes", {event:"*", schema:"public", table:"follows"}, ()=> loadFeed())
    .on("postgres_changes", {event:"*", schema:"public", table:"leader_follows"}, ()=> loadFeed())
    .on("postgres_changes", {event:"*", schema:"public", table:"circle_invites"}, ()=> loadFeed())
    .on("postgres_changes", {event:"INSERT", schema:"public", table:"sqat_notifications", filter:`member_handle=eq.${myHandle}`}, (p:any)=>{ if(p.new){
       setQuadNotifs((prev:any[])=>[p.new, ...prev]);
       const soundEvent={...p.new, source:"supabase-realtime", eventType:"INSERT", table:"sqat_notifications", soundEventId:p.new.id};
       if(shouldPlaySound(soundEvent)) void playNotificationSound("circle",{id:p.new.id,body:"New activity in your circle"});
     } })
    .on("postgres_changes", {event:"INSERT", schema:"public", table:"sqat_posts"}, ()=>{ if(openQuad) openQuadGroup(openQuad); loadQuads(); })
      .on("postgres_changes", {event:"INSERT", schema:"public", table:"sim_policy_payments"}, (pl:any)=>{ if(myHandle !== "@drevanwyk1") return; alert("💰 NEW PAYMENT TO APPROVE: " + pl.new.handle + " R" + pl.new.amount); loadAdminPending(); })
.on("postgres_changes", {event:"INSERT", schema:"public", table:"sim_policy_members"}, (pl:any)=>{ if(myHandle !== "@drevanwyk1") return; alert("📝 NEW SIGNUP TO APPROVE: " + pl.new.handle + " " + pl.new.plan); loadAdminPending(); })
    .subscribe();
    return ()=>{ supabase.removeChannel(ch); };
  },[myHandle]);

  // Keep the latest product cache without reconnecting the Realtime channel on every feed refresh.
  const notificationProductCache = useRef({feedProducts,products});
  notificationProductCache.current = {feedProducts,products};

  // All audible notification events are handled here, and only from Realtime INSERT payloads.
  useEffect(()=>{
    if(!myHandle) return;
    const dispatch = (row:any, table:string, type:any, recipient:boolean) => {
      if(!row || !recipient) return;
      const event={...row, source:"supabase-realtime", eventType:"INSERT", table, soundEventId:row.id};
      if(shouldPlaySound(event)) void playNotificationSound(type,{id:row.id,body:row.text || row.title || undefined});
    };
    const channel=supabase.channel("notification-sound-events")
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"notifications"},(p:any)=>{
        const r=p.new||{};
        const target=r.to_handle||r.recipient_handle||r.user_handle||r.handle||r.member_handle;
        const rawType=String(r.type||"notification").toLowerCase();
        const knownTypes=["circle","game_invite","game_turn","game_start","game_win","offer","reaction","follower","comment","message","system","notification"];
        const soundType=knownTypes.includes(rawType)?rawType:"notification";
        dispatch(r,"notifications",soundType,target===myHandle);
      })
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"circle_invites"},(p:any)=>{
        const r=p.new||{};
        dispatch(r,"circle_invites","circle",r.to_handle===myHandle && r.from_handle!==myHandle);
      })
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"game_invites"},(p:any)=>{
        const r=p.new||{};
        dispatch(r,"game_invites","game_invite",r.to_handle===myHandle && r.from_handle!==myHandle);
      })
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"game_moves"},(p:any)=>{
        const r=p.new||{};
        const moveActor=r.actor||r.handle||"";
        const won=(r.winner_handle===myHandle || r.winner===myHandle || (String(r.status||"").toLowerCase()==="won" && moveActor!==myHandle));
        if(won) dispatch({...r,actor:moveActor,handle:moveActor},"game_moves","game_win",true);
        else dispatch({...r,actor:moveActor,handle:moveActor},"game_moves","game_turn",r.turn_handle===myHandle && moveActor!==myHandle);
      })
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"games"},(p:any)=>{
        const r=p.new||{};
        const players=Array.isArray(r.players)?r.players:[];
        const isMyGame=players.includes(myHandle) && r.created_by!==myHandle;
        const won=String(r.status||"").toLowerCase()==="won" && (r.winner_handle===myHandle || r.winner===myHandle);
        if(won) dispatch(r,"games","game_win",true);
        else if(isMyGame && String(r.status||"").toLowerCase()==="playing") dispatch(r,"games","game_start",true);
      })
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"offers"},(p:any)=>{
        const r=p.new||{};
        dispatch(r,"offers","offer",r.to_handle===myHandle && r.from_handle!==myHandle);
      })
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"messages"},(p:any)=>{
        const r=p.new||{};
        dispatch(r,"messages","message",r.to_handle===myHandle && r.from_handle!==myHandle);
      })
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"follows"},(p:any)=>{
        const r=p.new||{};
        dispatch(r,"follows","follower",r.following_handle===myHandle && r.follower_handle!==myHandle);
      })
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"buyer_follows"},(p:any)=>{
        const r=p.new||{};
        dispatch(r,"buyer_follows","follower",r.following_handle===myHandle && r.follower_handle!==myHandle);
      })
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"leader_follows"},(p:any)=>{
        const r=p.new||{};
        dispatch(r,"leader_follows","follower",r.following_handle===myHandle && r.follower_handle!==myHandle);
      })
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"product_reactions"},async(p:any)=>{
        const r=p.new||{};
        if(r.reactor_handle===myHandle) return;
        let isMine=r.owner_handle===myHandle || r.to_handle===myHandle;
        if(!isMine && r.product_id){
          const product=notificationProductCache.current.feedProducts.find((x:any)=>x.id===r.product_id) || notificationProductCache.current.products.find((x:any)=>x.id===r.product_id);
          const owner=String(product?.owner_email||"").split("@")[0].toLowerCase();
          isMine=owner.length>0 && "@"+owner===myHandle;
        }
        dispatch(r,"product_reactions","reaction",isMine);
      })
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"product_comments"},async(p:any)=>{
        const r=p.new||{};
        if(r.commenter_handle===myHandle) return;
        let isMine=r.owner_handle===myHandle || r.to_handle===myHandle;
        if(!isMine && r.product_id){
          const product=notificationProductCache.current.feedProducts.find((x:any)=>x.id===r.product_id) || notificationProductCache.current.products.find((x:any)=>x.id===r.product_id);
          const owner=String(product?.owner_email||"").split("@")[0].toLowerCase();
          isMine=owner.length>0 && "@"+owner===myHandle;
        }
        dispatch(r,"product_comments","comment",isMine);
      })
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"sqat_comments"},async(p:any)=>{
        const r=p.new||{};
        if(r.author_handle===myHandle) return;
        let isMine=r.owner_handle===myHandle || r.to_handle===myHandle || r.member_handle===myHandle;
        if(!isMine && r.sqat_post_id){
          const {data:post}=await supabase.from("sqat_posts").select("author_handle").eq("id",r.sqat_post_id).maybeSingle();
          isMine=post?.author_handle===myHandle;
        }
        dispatch(r,"sqat_comments","comment",isMine);
      })
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"sqat_post_reactions"},async(p:any)=>{
        const r=p.new||{};
        if(r.member_handle===myHandle || !r.sqat_post_id) return;
        const {data:post}=await supabase.from("sqat_posts").select("author_handle").eq("id",r.sqat_post_id).maybeSingle();
        dispatch(r,"sqat_post_reactions","reaction",post?.author_handle===myHandle);
      })
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"sqat_comment_reactions"},async(p:any)=>{
        const r=p.new||{};
        if(r.member_handle===myHandle || !r.sqat_comment_id) return;
        const {data:comment}=await supabase.from("sqat_comments").select("author_handle").eq("id",r.sqat_comment_id).maybeSingle();
        dispatch(r,"sqat_comment_reactions","reaction",comment?.author_handle===myHandle);
      })
      .subscribe();
    return ()=>{ supabase.removeChannel(channel); };
  },[myHandle]);

    // ===== $QUAT$ NOTIFICATIONS =====
  const [adminPendingMembers, setAdminPendingMembers] = useState<any[]>([]);
const [adminPendingPayments, setAdminPendingPayments] = useState<any[]>([]);
  const [quadNotifs, setQuadNotifs] = useState<any[]>([]);
  const loadQuadNotifs = async ()=>{ const {data}=await supabase.from("sqat_notifications").select("*").eq("member_handle",myHandle).eq("is_read",false).order("created_at",{ascending:false}); if(data) setQuadNotifs(data); };
  useEffect(()=>{ if(myHandle) loadQuadNotifs(); },[myHandle]);
  const notifyQuadMembers = async (sqatId:string, postId:string, actor:string, preview:string)=>{ const {data:members}=await supabase.from("sqat_members").select("member_handle").eq("sqat_id",sqatId).eq("status","approved"); if(!members) return; const rows=members.filter((m:any)=>m.member_handle!==actor).map((m:any)=>({sqat_id:sqatId, sqat_post_id:postId, actor_handle:actor, member_handle:m.member_handle, type:"new_post", title:preview.slice(0,80)})); if(rows.length===0) return; await supabase.from("sqat_notifications").insert(rows); };
  const markQuadNotifsRead = async (sqatId:string)=>{ await supabase.from("sqat_notifications").update({is_read:true}).eq("sqat_id",sqatId).eq("member_handle",myHandle).eq("is_read",false); setQuadNotifs((prev:any[])=>prev.filter((n:any)=>n.sqat_id!==sqatId)); };
  const openQuadFromNotif = async (sqatId:string, postId?:string)=>{ await markQuadNotifsRead(sqatId); setView("circle"); setCircleTab("quads"); const g=quads.find((x:any)=>x.id===sqatId); if(g){ await openQuadGroup(g); if(postId){ const p=quadPosts.find((x:any)=>x.id===postId) || (await supabase.from("sqat_posts").select("*").eq("id",postId).single()).data; if(p) openQuadPostViewer(p); } } };
const allNotifs = [
  ...quadNotifs.map((n:any)=>({id:"sqat-"+n.id, type:"squat", text:`${n.actor_handle} posted in ${quads.find((q:any)=>q.id===n.sqat_id)?.name || "$QUAT$"}: ${(n.title||"New post").slice(0,60)}`, time:n.created_at, handle:n.actor_handle, icon:"💬", sqat_id:n.sqat_id, sqat_post_id:n.sqat_post_id})),
  ...follows.filter((f:any)=>f.following_handle===myHandle).map((f:any)=>({id:"fol-"+f.id, type:"follow", text:`${f.follower_handle} started following you`, time:f.created_at, handle:f.follower_handle, icon:"👤"})),
      ...leaderFollows.filter((f:any)=>f.follower_handle===myHandle).map((f:any)=>({id:"party-"+f.id, type:"party", text: getClout(f.following_handle,"party_open") ? `${f.following_handle} house is OPEN — Private unlocked` : `${f.following_handle} ended the party — Private locked for now`, time:f.created_at, handle:f.following_handle, icon:"🎉"})),
  ...offers.filter((o:any)=>o.to_handle===myHandle).map((o:any)=>({id:"off-"+o.id, type:"offer", text:`${o.from_handle} offered R${o.amount} on your item`, time:o.created_at, handle:o.from_handle, icon:"💰"})),
  ...messages.filter((m:any)=>m.to_handle===myHandle).map((m:any)=>({id:"msg-"+m.id, type:"message", text:`${m.from_handle}: ${(m.text||"sent a message").slice(0,60)}`, time:m.created_at, handle:m.from_handle, icon:"💬"})),
];
const shownNotifs = [...allNotifs].sort((a:any,b:any)=> new Date(b.time||0).getTime() - new Date(a.time||0).getTime()).filter((n:any)=> notifFilter==="all" || n.type===notifFilter);
const notifCount = allNotifs.length;
  // ===== No.7 - PRIVATE ASSETS - ONE-WAY FOLLOW RULE =====
// I follow you = YOUR Private unlocks for ME
// My Private does NOT unlock for you - you gotta follow me back
const isPrivateStatus = (s:string) => s==="not_for_sale" || s==="draft";
const canViewPrivate = (ownerHandle:string) => {
  if(!ownerHandle || ownerHandle===myHandle) return true;
  const isFollowerOfLeader = leaderFollows.some((f:any) => f.follower_handle===myHandle && f.following_handle===ownerHandle);
  if(!isFollowerOfLeader) return false;
  return getClout(ownerHandle, "party_open");
};
const splitAssets = (list:any[]) => ({
  forSale: list.filter((p:any)=> !p.is_profile_post && !p.is_cover_post && (p.status==="for_sale" || p.status==="pending" || !p.status)),
  privateAssets: list.filter((p:any)=> isPrivateStatus(p.status)),
});
  const assetsCount = products.filter((p:any)=>p.status==="not_for_sale").length;
const isAlreadyAsset = modalInfo?.status==="not_for_sale";
const assetsFull = !isAlreadyAsset && assetsCount >= 12;
  // ===== PROFILE WORTH HUB — sticky player + folders + share + buy =====
const [hubPlaying, setHubPlaying] = useState<any>(null);
const [hubFolder, setHubFolder] = useState<string>("All");
const [hubCollapsed, setHubCollapsed] = useState(true);
const [hubRotate, setHubRotate] = useState(0);
const hubProof = (worthProof||[]).filter((p:any)=>p.owner_handle===selectedUser?.handle);
const hubFolders = ["All", ...Array.from(new Set(hubProof.map((p:any)=>p.category||"Music")))];
const hubShown = hubFolder==="All" ? hubProof : hubProof.filter((p:any)=>(p.category||"Music")===hubFolder);
const hubCurrent = hubPlaying || hubShown[0] || null;
const playHub = (p:any)=>{ setHubPlaying(p); if(p) addWorthView(p.id); };
const buyHubTrack = (p:any)=>{ const pg={category:p.category, price:worthPages.find((x:any)=>x.category===p.category)?.price||0, creator_handle:p.owner_handle}; openCheckout(pg, p.owner_handle); };
const shareWorth = async (p:any)=>{
  const link = window.location.origin + "/?worth=" + p.id + "&handle=" + encodeURIComponent(p.owner_handle);
  const text = (displayNameOf(p.owner_handle) || p.owner_handle) + " — " + p.title + " | IM WORTH";
  if((navigator as any).share){ try{ await (navigator as any).share({title:text, text:text, url:link}); return; }catch(e){} }
  window.open("https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(link) + "&quote=" + encodeURIComponent(text), "_blank");
};
const theme = {
  bg: isLightMode ? "#f5f5f0" : "black",
  cardBg: isLightMode ? "white" : "#111",
  cardBorder: isLightMode ? "#ddd" : "#2a2a2a",
  text: isLightMode ? "black" : "white",
  subText: isLightMode ? "#666" : "#888",
  inputBg: isLightMode ? "#f0f0f0" : "#111",
  navBg: isLightMode ? "white" : "black",
  navBorder: "#0a84ff"
};
// SHAREit MODE - FIXED BUILD - NO MODULE NEEDED
// ===== REAL BT CHAT - OFFLINE ONLY - NO SUPABASE, NO WIFI =====
// HONEST RULE: BLE scan only hears devices that ADVERTISE (earbuds, watches, speakers).
// A phone with just BT ON does NOT advertise, so 2 phones will NOT find each other by scan alone.
// Fix below: 1) App now ASKS for permission in-code, 2) Scan works for real advertisers,
// 3) NEW: Manual Add — type their @handle, chat offline anyway, messages queue + sync later.


// ===== NEARBY CHAT - REPLACES OLD BLE, SAME UI / SAME LOGIC =====
const getNearby = () => (window as any).Capacitor?.Plugins?.NearbyChat || null;

const handleBluetoothToggle = async () => {
  const NC = getNearby();
  if (isBluetoothEnabled) {
    setIsBluetoothEnabled(false); setIsOfflineMode(false);
    setNearbyUsers([]); setBluetoothDevices([]); setIsBluetoothScanning(false);
    try { if (NC) await NC.stop(); } catch {}
    return;
  }
  if (!NC) {
    // Web / old APK fallback - manual mode still works
    setIsBluetoothEnabled(true); setIsOfflineMode(true);
    return alert("Offline mode ON 📡\n\nUse + ADD PERSON BY HANDLE below to chat offline — messages queue + sync later.");
  }
  try {
    // Listen for real nearby $IM users
    await NC.addListener("onPeerFound", (e:any)=>{
      const u = { deviceId: e.endpointId, handle: e.handle, name: e.handle, avatar: "/avatar.png", paired: false, rssi: -50, isRealBLE: true, isManual: false };
      setNearbyUsers((prev:any)=> [...prev.filter((x:any)=>x.deviceId!==u.deviceId), u]);
      setBluetoothDevices((prev:any)=> [...prev.filter((x:any)=>x.deviceId!==u.deviceId), u]);
    });
    await NC.addListener("onConnected", (e:any)=>{
      setNearbyUsers((prev:any)=> prev.map((u:any)=> u.deviceId===e.endpointId ? {...u, paired:true} : u));
    });
    await NC.addListener("onMessage", (e:any)=>{
      // Incoming offline message - show in chat + queue for Supabase sync later
      const incoming = { from_handle: e.fromHandle, to_handle: myHandle, text: e.text, created_at: new Date().toISOString(), isOffline: true };
      setMessages((prev:any)=> [...prev, incoming]);
    });
    await NC.start({ handle: myHandle || email || "user" });
    setIsBluetoothEnabled(true); setIsOfflineMode(true); setIsBluetoothScanning(true);
    setTimeout(()=> setIsBluetoothScanning(false), 8000);
  } catch(e:any){
    alert("Nearby needs: Location ON + Nearby devices Allow\n\nSettings > Apps > SIM Worth > Permissions > Nearby devices + Location = Allow");
  }
};

const handleRealBluetoothScan = handleBluetoothToggle;

const handleBluetoothPair = async (user:any) => {
  const NC = getNearby();
  if (NC && user.deviceId && !String(user.deviceId).startsWith("manual-")) {
    try { await NC.connect({ endpointId: user.deviceId }); } catch {}
  }
  // Same as before - ask handle, open chat
  const claimed = prompt("Real device found: " + (user.name || "Unknown") + "\nWhat is their @handle? e.g. @drevanwyk");
  const finalUser = { ...user, handle: claimed ? (claimed.startsWith("@") ? claimed : "@" + claimed) : user.name, paired: true };
  setNearbyUsers((prev:any) => prev.map((u:any) => u.deviceId === user.deviceId ? finalUser : u));
  setBluetoothDevices((prev:any) => [...prev.filter((d:any) => d.deviceId !== user.deviceId), finalUser]);
  setChatUser(finalUser); setShowChat(true); setIsOfflineMode(true);
};
// MANUAL - NO SCAN NEEDED, WORKS PHONE-TO-PHONE TODAY
const handleAddManualBTUser = () => {
  const handle = prompt("Type their @handle - e.g. @56bluntmusic");
  if(!handle) return;
  const clean = handle.startsWith("@") ? handle : "@" + handle;
  const manual:any = { deviceId: "manual-" + clean, handle: clean, name: clean, avatar: "/avatar.png", paired: true, rssi: -50, isRealBLE: false, isManual: true };
  setNearbyUsers((prev:any)=> [...prev.filter((d:any)=>d.handle !== clean), manual]);
  setBluetoothDevices((prev:any)=> [...prev.filter((d:any)=>d.handle !== clean), manual]);
  setChatUser(manual); setShowChat(true); setIsOfflineMode(true);
};
const handleBluetoothChat = (user:any) => {
  if (!user.paired) return alert("Tap Pair first - real BLE connect");
  setChatUser(user);
  setShowChat(true);
  setIsOfflineMode(true);
};

const handleLogout = async ()=>{ if(!confirm("Confirm Logout")) return; await supabase.auth.signOut(); setLoggedIn(false); setEmail(""); setPassword(""); setView("accounts"); };

const loadFeed = async ()=>{
  setIsMarketRefreshing(true);
  setIsLiveRefreshing(true);
  try{
    let { data: profs } = await supabase.from("profiles_public").select("*").order("net_worth", {ascending:false}).limit(100);
    // ALSO fetch ME, even if not top 100
const { data: myProf } = await supabase.from("profiles").select("*").eq("email", email).maybeSingle();
if(myProf && myProf.cover_url){ setProfileCover(myProf.cover_url); try{ localStorage.setItem("sim_profile_cover", myProf.cover_url); }catch{} }
    if(myProf && !profs?.find((p:any)=>p.handle===myProf.handle)) profs = [...(profs||[]), myProf];
        if(profs) setProfiles(profs.map((p:any)=>({ id: p.id, email: p.email || p.handle, handle: p.handle, created_at: p.created_at || null, name: p.display_name || p.handle?.replace('@',''), display_name: p.display_name || p.handle?.replace('@',''), search_text: p.search_text || "", display_name_changed_at: p.display_name_changed_at || null, avatar: p.avatar_url || p.avatar || "/avatar.png", avatar_url: p.avatar_url || p.avatar || "/avatar.png", total_worth: p.net_worth || p.total_worth || 0, bio: p.bio || "", about: p.about || "", skills: p.skills || "", location: p.location || p.city_display || "", latitude: p.latitude ?? null, longitude: p.longitude ?? null, pay_method: p.pay_method || "", pay_handle: p.pay_handle || "", pay_link: p.pay_link || "", profile_status: p.profile_status || "free", cover_url: p.cover_url || "", cover_key: p.cover_key || "", circle_covers: p.circle_covers || {}, quad_covers: p.quad_covers || {}, net_worth: p.net_worth || p.total_worth || 0 })));
    const { data: allProd } = await supabase.from("products").select("*").order("created_at",{ascending:false}).limit(100);
if(allProd) setFeedProducts(allProd.filter((p:any)=> p.owner_email===email || p.status==="for_sale" || p.status==="pending" || p.status==="not_for_sale" || p.status==="draft").map((p:any)=>({id:p.id, img:p.img, price:p.price, oldPrice:p.old_price, owner_email:p.owner_email, owner_handle:p.user_handle || ("@" + String(p.owner_email||"").split("@")[0].toLowerCase()), title:p.title || "My Item", status: p.status || "for_sale", views: p.views || 0, likes: p.likes || 0, ad_expires_at:p.ad_expires_at, adExpiresAt:p.ad_expires_at})));
    const { data: fl } = await supabase.from("follows").select("*"); if(fl) setFollows(fl);
const { data: bf } = await supabase.from("buyer_follows").select("*"); if(bf) setBuyerFollows(bf);
    const { data: lf } = await supabase.from("leader_follows").select("*"); if(lf) setLeaderFollows(lf);
        const { data: cs } = await supabase.from("clout_settings").select("*"); if(cs) { const m:any={}; cs.forEach((r:any)=>{ m[r.handle]=r; }); setPartyOpenMap(m); }
    const { data: ci } = await supabase.from("circle_invites").select("*"); if(ci) setCircleInvites(ci);
    const { data: of } = await supabase.from("offers").select("*").order("created_at",{ascending:false}); if(of) setOffers(of);
    const { data: ms } = await supabase.from("messages").select("*").order("created_at",{ascending:true}).limit(500); 
    if(ms){
      setMessages(ms);
      const queue = localStorage.getItem("bt_offline_queue");
      if(queue){
        const pending = JSON.parse(queue);
        for(const q of pending){
          await supabase.from("messages").insert({ from_handle: q.from_handle, to_handle: q.to_handle, text: q.text + " [via BT 📡]" });
        }
        localStorage.removeItem("bt_offline_queue");
        setOfflineQueue([]);
        alert(`✅ Synced ${pending.length} BT offline messages to cloud!`);
      }
    }
    await syncOfflineGames();
  }catch(e){ console.log(e); }
  setTimeout(()=>{ setIsMarketRefreshing(false); setIsLiveRefreshing(false); }, 900);
};

useEffect(()=>{
  let cancelled = false;
  const start = Date.now();
  // SAFETY - fires NO MATTER WHAT, even if Supabase hangs on weak signal
  const safetyTimer = setTimeout(()=>{
    if(!cancelled){ setAuthReady(true); setShowSplash(false); }
  }, 3000);
        const checkSession = async ()=>{
    try{
      const sessionPromise = supabase.auth.getSession();
      const timeoutPromise = new Promise((res)=> setTimeout(()=> res({ data: { session: null } }), 3000));
      const { data }: any = await Promise.race([sessionPromise, timeoutPromise]);
      if(cancelled) return;
      // BRO — recovery link? DO NOT auto-login, show ONLY the box they asked for
      const hash = window.location.hash || "";
      const isRecovery = hash.includes("type=recovery") || hash.includes("type=invite");
      if(data.session?.user?.email_confirmed_at){
        const em = data.session.user.email!;
        setEmail(em); setMyId(data.session.user.id);
        if(isRecovery){
          const mode = (localStorage.getItem("worth_reset_mode") as any) || "both";
          setResetMode(mode);
          setShowResetPassword(mode === "password" || mode === "both");
          setShowResetPin(mode === "pin" || mode === "both");
          setLoggedIn(false);
          setAuthReady(true); setShowSplash(false);
          return;
        }
        setLoggedIn(true); loadMyData(em);
      } else {
        setLoggedIn(false); setEmail("");
        supabase.auth.signOut().catch(()=>{}); // DON'T await - can hang
      }
    }catch(e){ if(!cancelled) setLoggedIn(false); }
    loadFeed();
    const wait = Math.max(0, 1500 - (Date.now() - start));
    setTimeout(()=>{
      if(!cancelled){ setAuthReady(true); setShowSplash(false); }
    }, wait);
  };
  // BRO — Supabase fires this when recovery link opens
  supabase.auth.onAuthStateChange((event, session)=>{
    if(event === "PASSWORD_RECOVERY"){
      const mode = (localStorage.getItem("worth_reset_mode") as any) || "both";
      setResetMode(mode);
      setShowResetPassword(mode === "password" || mode === "both");
      setShowResetPin(mode === "pin" || mode === "both");
      setLoggedIn(false);
      if(session?.user?.email) setEmail(session.user.email);
    }
  });
  checkSession();
  const channel = supabase.channel('live-messages')
  .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, ()=>{ loadFeed(); })
  .on('postgres_changes', { event: '*', schema: 'public', table: 'offers' }, ()=>{ loadFeed(); })
  .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, (payload)=>{
    if(payload.eventType==='UPDATE'){
      const u = payload.new;
      setProducts(prev=> prev.map(p=> p.id===u.id ? {...p, title:u.title, status:u.status, price:u.price} : p));
      setFeedProducts(prev=> prev.map(p=> p.id===u.id ? {...p, title:u.title, status:u.status, price:u.price} : p));
      setSelectedUserProducts(prev=> prev.map(p=> p.id===u.id ? {...p, title:u.title, status:u.status, price:u.price} : p));
    }
    if(payload.eventType==='INSERT'){
      loadFeed();
    }
  }).subscribe();
    return ()=>{ cancelled = true; clearTimeout(safetyTimer); supabase.removeChannel(channel); };
},[]);

const loadMyData = async (em:string)=>{
  await loadPersonalInfo(em);
  const { data } = await supabase.from("products").select("*").eq("owner_email", em).order("created_at",{ascending:false});
  if(data) setProducts(data.map((p:any)=>({id:p.id, img:p.img, price:p.price, oldPrice:p.old_price, owner_email:p.owner_email, owner_handle:p.user_handle || ("@" + String(p.owner_email||"").split("@")[0].toLowerCase()), title:p.title || "My Item", status: p.status || "for_sale"})));
  const handle = "@" + em.split("@")[0].toLowerCase().trim();
  const { data: prof } = await supabase.from("profiles").select("*").eq("handle", handle).maybeSingle();
  if(prof?.created_at) setAuthCreatedAt(prof.created_at);
  else { const { data: authData } = await supabase.auth.getUser(); if(authData.user?.created_at) setAuthCreatedAt(authData.user.created_at); }
    if(prof){ if(prof.avatar_url) setAvatarPreview(prof.avatar_url); if(prof.bio) setBio(prof.bio); if(prof.about) setAbout(prof.about); if(prof.skills){ setSkillsInput(prof.skills); setSkills(prof.skills.split(",").map((s:string)=>s.trim()).filter(Boolean)); } if(prof.pay_method) setPayMethod(prof.pay_method); if(prof.pay_handle) setPayHandle(prof.pay_handle); if(prof.pay_link) setPayLink(prof.pay_link); if(prof.location) { setUserLocation(prof.location); const parts = prof.location.split(','); if(parts.length >= 2){ setStreetAddress(parts[0].trim()); setSuburb(parts[1].trim()); if(parts[2]) setCity(parts[2].trim()); } } if(prof.latitude) setUserLat(prof.latitude.toString()); if(prof.longitude) setUserLng(prof.longitude.toString()); if(prof.id_number) setIdNumberInput(prof.id_number); if(prof.phone_number) setPhoneNumberInput(prof.phone_number); if(prof.profile_status) setProfileStatus(prof.profile_status); }
};

const loadPublicUser = async (user:any)=>{
  setSelectedUser(user);
  setPublicPersonalInfo({});
  setBancTab("forSale");
  const { data: fresh } = await supabase.from("profiles_public").select("*").eq("handle", user.handle).maybeSingle();
  if(fresh) setSelectedUser((prev:any)=>({...prev, ...fresh, bio: fresh.bio || "", about: fresh.about || "", skills: fresh.skills || "", location: fresh.location || fresh.city_display || "", latitude: fresh.latitude ?? null, longitude: fresh.longitude ?? null, pay_link: fresh.pay_link || "", pay_handle: fresh.pay_handle || "", profile_status: fresh.profile_status || "free", cover_url: fresh.cover_url || "", cover_key: fresh.cover_key || "", avatar_url: fresh.avatar_url || fresh.avatar || "/avatar.png", avatar: fresh.avatar_url || fresh.avatar || "/avatar.png", display_name: fresh.display_name || fresh.display_name || fresh.handle?.replace("@",""), name: fresh.name || fresh.display_name || fresh.handle?.replace("@",""), net_worth: fresh.net_worth ?? fresh.total_worth ?? 0}));
  setPublicPersonalInfo({});
  const ownHandle = "@" + String(email || "").split("@")[0].toLowerCase().trim();
  const isSelf = String(user?.handle || fresh?.handle || "").toLowerCase() === ownHandle.toLowerCase();
  const possibleEmail = String(fresh?.email || user?.email || "").trim().toLowerCase();
  const targetEmail = possibleEmail.includes("@") ? possibleEmail : "";
  if(isSelf){
    setPublicPersonalInfo(personalInfo);
  } else if(targetEmail){
    const { data: publicData, error: publicError } = await supabase.rpc("get_public_personal_info", { p_email: targetEmail });
    if(publicError) console.log("Public personal info RPC failed", publicError);
    else setPublicPersonalInfo(publicData && typeof publicData === "object" ? publicData : {});
  }
  const { data: handleProducts } = await supabase.from("products").select("*").eq("user_handle", user.handle).order("created_at",{ascending:false});
  let data = handleProducts;
  if((!data || data.length===0) && targetEmail){ const fallback = await supabase.from("products").select("*").eq("owner_email", targetEmail).order("created_at",{ascending:false}); data = fallback.data; }
  loadUserPage(user.handle);
  if(data){
    const all = data.map((p:any)=>({id:p.id, img:p.img, price:p.price, oldPrice:p.old_price, owner_email:p.owner_email, owner_handle:p.user_handle || ("@" + String(p.owner_email||"").split("@")[0].toLowerCase()), title:p.title || "My Item", status: p.status || "for_sale", is_profile_post: p.is_profile_post, is_cover_post: p.is_cover_post}));
    const unlocked = isSelf || canViewPrivate(user.handle);
    setSelectedUserProducts(unlocked ? all : all.filter((p:any)=> !isPrivateStatus(p.status)));
  }
  setView("publicProfile");
};

const syncProfile = async (em:string, worth:number, av:string, pin?:string, authIdOverride?:string)=>{
   if(!em || !em.includes("@")) return; const { data: { user } } = await supabase.auth.getUser(); const myAuthId = authIdOverride || user?.id || null; const handle = "@" + em.split("@")[0].toLowerCase().trim(); if(handle === "@" || handle.length < 3) return; const fullAddr = streetAddress && suburb ? `${streetAddress}, ${suburb}, ${city}` : userLocation; const pinHash = pin ? await hashPin(pin) : undefined; const { data: existing } = await supabase.from("profiles").select("id").eq("handle", handle).maybeSingle(); if(pinHash && myAuthId){
  await supabase.from("worth_pins").upsert({ user_id: myAuthId, pin_hash: pinHash });
} if(existing){
     
       const updateData:any = { avatar_url: av, net_worth: worth, email: em, bio: bio, about: about, skills: skillsInput, pay_method: payMethod, pay_handle: payHandle, pay_link: payLink, location: fullAddr, latitude: userLat ? parseFloat(userLat) : null, longitude: userLng ? parseFloat(userLng) : null, profile_status: profileStatus, user_id: myAuthId }; 
    
    await supabase.from("profiles").update(updateData).eq("id", existing.id); 
  } else { 
        await supabase.from("profiles").insert({ handle: handle, display_name: em.split("@")[0], avatar_url: av, net_worth: worth, email: em, bio: bio, about: about, pay_method: payMethod, pay_handle: payHandle, pay_link: payLink, location: fullAddr, latitude: userLat ? parseFloat(userLat) : null, longitude: userLng ? parseFloat(userLng) : null, profile_status: profileStatus, failed_attempts: 0, user_id: myAuthId });  
  }
};
const loadPersonalInfo = async (em:string)=>{
  const ownerEmail = String(em || "").trim().toLowerCase();
  if(!ownerEmail) return;
  const { data, error } = await supabase.from("personal_info").select("data").eq("email", ownerEmail).maybeSingle();
  if(error){ console.log("Personal info load failed", error); return; }
  setPersonalInfo(data?.data && typeof data.data === "object" ? data.data : {});
};
const savePersonalInfo = async (next:any)=>{
  const ownerEmail = String(email || "").trim().toLowerCase();
  if(!ownerEmail) return;
  setPersonalInfo(next);
  const { error } = await supabase.from("personal_info").upsert(
    { email: ownerEmail, data: next, updated_at: new Date().toISOString() },
    { onConflict:"email" }
  );
  if(error) showSafeError("Personal info save failed", error);
};
const getPersonalField = (key:string, field:any, source:any=personalInfo)=>{
  const saved = source?.[key];
  return {
    value: saved && typeof saved === "object" && "value" in saved ? saved.value : (saved ?? (field.multi ? [] : "")),
    privacy: field.forcePrivate ? "private" : (saved?.privacy || field.privacy || "private")
  };
};
const updatePersonalField = async (key:string, field:any, value:any, privacy?:string)=>{
  const current = getPersonalField(key, field);
  const next = { ...personalInfo, [key]: {
    value,
    privacy: field.forcePrivate ? "private" : (privacy || current.privacy)
  }};
  await savePersonalInfo(next);
};
const setPersonalPagePrivacy = async (page:string, privacy:string)=>{
  const next:any = { ...personalInfo };
  (PERSONAL_FIELDS[page] || []).forEach((field:any)=>{
    const current = getPersonalField(field.key, field);
    next[field.key] = { value:current.value, privacy:field.forcePrivate ? "private" : privacy };
  });
  await savePersonalInfo(next);
};
const isPersonalAdult = ()=>{
  const dob = personalInfo?.date_of_birth?.value || "";
  if(!dob) return true;
  const birth = new Date(`${dob}T00:00:00`);
  if(Number.isNaN(birth.getTime())) return true;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const beforeBirthday = today.getMonth() < birth.getMonth() || (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate());
  if(beforeBirthday) age--;
  return age >= 18;
};
const getPublicPersonalChips = (source:any)=>{
  const chips:any[] = [];
  Object.values(PERSONAL_FIELDS).flat().forEach((field:any)=>{
    if(field.adult && !isPersonalAdult()) return;
    const saved = getPersonalField(field.key, field, source);
    if(saved.privacy !== "public" || !saved.value) return;
    const values = Array.isArray(saved.value) ? saved.value : [saved.value];
    values.filter(Boolean).forEach((value:any)=>chips.push({key:field.key + String(value), text:`${field.label.split(" ")[0]} ${value}`}));
  });
  return chips;
};
const saveBio = async ()=>{
  const fullAddr = streetAddress && suburb ? `${streetAddress}, ${suburb}, ${city}` : userLocation;
  const handle = "@" + email.split("@")[0].toLowerCase().trim();
  const { error } = await supabase.from("profiles").update({ bio: bio, about: about, skills: skillsInput, pay_method: payMethod, pay_handle: payHandle, pay_link: payLink, location: fullAddr, latitude: userLat ? parseFloat(userLat) : null, longitude: userLng ? parseFloat(userLng) : null, profile_status: profileStatus }).eq("handle", handle);
  if(error){ showSafeError("Save failed. Try again.", error); return; }
  setEditingBio(false); loadFeed(); alert("Profile Saved Successfully ✓");
};
const handleForgotPassword = async ()=>{
  if(!forgotEmail.includes("@")){ setErr("Enter valid email"); return; }
  if(!forgotWorthPin || forgotWorthPin.length !== 4){ setErr("Enter your 4-digit WORTH PIN to reset"); return; }

  try{
    const wantedHandle = "@" + forgotEmail.split("@")[0].toLowerCase().trim();
    const { data: pinOk } = await supabase.rpc("verify_worth_pin_by_handle", { p_handle: wantedHandle, p_pin_hash: await hashPin(forgotWorthPin) });
if(!pinOk){
      setErr("❌ Wrong WORTH PIN - can't reset without it.");
      setForgotLoading(false);
      return;
    }
    // BRO — remember: user asked PASSWORD only, so only show password box later
    localStorage.setItem("worth_reset_mode", "password");
    const { error } = await supabase.auth.resetPasswordForEmail(forgotEmail.trim().toLowerCase(), {
      redirectTo: window.location.origin
    });
    if(error) throw error;
    setForgotSent(true);
  }catch(e:any){
    setErr("Something went wrong. Please try again.");
console.log("[SIM-WORTH-ERROR]", e);
  }
  setForgotLoading(false);
};
const doLogin = async ()=>{
  setErr(""); 
  if(!email.includes("@") || password.length < 6){ setErr("Valid email + 6 chars password"); return; }
  
  // NEW: WORTH PIN validation for signup only
  if(authMode==="signup"){
    if(!worthPin || worthPin.length !== 4 || !/^\d{4}$/.test(worthPin)){
      setErr("WORTH PIN must be 4 digits e.g. 1994");
      return;
    }
    if(worthPin !== worthPinConfirm){
      setErr("WORTH PINs don't match - type same 4 digits twice");
      return;
    }
  }

  try {
    if(authMode==="signup"){
      // 1. Check if handle already exists in profiles table
      const wantedHandle = "@" + email.split("@")[0].toLowerCase().trim();
      const { data: handleFree } = await supabase.rpc("handle_available", { p_handle: wantedHandle });
      if(handleFree === false){
        setErr("❌ Handle unavailable - pick different email or Login");
        return;
      }

      const { data, error } = await supabase.auth.signUp({ 
        email: email.trim().toLowerCase(), 
        password: password, 
        options: { data: { handle: wantedHandle } } 
      });
      
      if(error) throw error;
      
      // FIX: Check if identities empty = duplicate email
      if(data.user && data.user.identities && data.user.identities.length === 0){
        setErr("❌ Not available - if this email already signed up. Check inbox for verification or LOGIN");
        setAuthMode("login");
        return;
      }
      if(!data.session){ 
        setErr("✅ Verification email sent! Check your inbox & spam to confirm, then LOGIN."); 
        setAuthMode("login"); 
        return; 
      }
       
      // NEW: Save worth_pin_hash + init failed_attempts
      await syncProfile(email, 0, avatarPreview, worthPin); 
setLoggedIn(true); 
await loadMyData(email); 
await loadWorthHub();
const { data: existingDrives2 } = await supabase.from("worth_drives").select("slot").eq("owner_handle", wantedHandle);
if(!existingDrives2 || existingDrives2.length===0){ setTimeout(()=> connectDriveAuto(1, email), 600); }
await loadFeed();
    } else {
            // LOGIN with 5min lockout check — REAL TIME from DB
      const wantedHandle = "@" + email.split("@")[0].toLowerCase().trim();
      const { data: lockoutUntil } = await supabase.rpc("login_lockout_until", { p_handle: wantedHandle });
      if(lockoutUntil && new Date(lockoutUntil) > new Date()){
        const secsLeft = Math.ceil((new Date(lockoutUntil).getTime() - Date.now())/1000);
        const minsLeft = Math.ceil(secsLeft/60);
        setErr(`⏳ Too many tries. Try again in ${minsLeft} min (${secsLeft}s)`);
        return;
      }
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: password });
      if(error){
        const { data: fails } = await supabase.rpc("record_failed_login", { p_handle: wantedHandle });
        if(fails >= 5) throw new Error("5 attempts failed - 5 min lock!");
        throw error;
      }
      // Reset on success
      await supabase.rpc("reset_login_lockout");

      if(!data.user?.email_confirmed_at){ setErr("⚠️ Email not verified. Check inbox & spam."); await supabase.auth.signOut(); return; }
             
            setMyId(data.user.id);
      setLoggedIn(true);
    }
  } catch(e:any){
    if(e.message.toLowerCase().includes("Not Available")){
      setErr("❌if Handdle exist - Try to Login");
      setAuthMode("login");
    } else {
       setErr(e?.message || "Something went wrong. Please try again.");
console.log("[SIM-WORTH-ERROR]", e);
    }
  }

  // AFTER login bro — feed can crash, login stays logged in
  loadMyData(email).catch(()=>{});
  loadWorthHub().catch(()=>{});
  loadFeed().catch(()=>{});
};
    const doResetPassword = async ()=>{
  setErr("");
  if(!newPassword || newPassword.length < 6){ setErr("New password must be 6+ chars"); return; }
  if(newPassword !== newPasswordConfirm){ setErr("Passwords don't match - type same twice"); return; }
  try{
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if(error) throw error;
    window.history.replaceState({}, "", window.location.pathname);
    const handle = "@" + email.split("@")[0].toLowerCase().trim();
    await supabase.rpc("reset_login_lockout");
    setShowResetPassword(false);
    setNewPassword(""); setNewPasswordConfirm("");
    localStorage.removeItem("worth_reset_mode");
    setErr("✅ Password changed! Now LOGIN with your new password.");
    setAuthMode("login");
    await supabase.auth.signOut();
  }catch(e:any){
    setErr(e?.message || "Something went wrong. Please try again.");
  }
};

// BRO — FORGOT PIN: no old PIN needed, email link proves you own email
const doForgotPin = async ()=>{
  setErr("");
  if(!forgotPinEmail.includes("@")){ setErr("Enter valid email"); return; }
  setForgotPinLoading(true);
  try{
    const em = forgotPinEmail.trim().toLowerCase();
    const handle = "@" + em.split("@")[0].toLowerCase().trim();
    // BRO — audit row, so you can see who reset PIN — this table DOES have handle
    await supabase.from("worth_pin_reset_requests").insert({ handle: handle, email: em });
    // BRO — remember: user asked PIN only, so only show PIN box later
    localStorage.setItem("worth_reset_mode", "pin");
    const { error } = await supabase.auth.resetPasswordForEmail(em, {
      redirectTo: window.location.origin
    });
    if(error) throw error;
    setForgotPinSent(true);
  }catch(e:any){
    setErr(e?.message || "Something went wrong. Please try again.");
  }
  setForgotPinLoading(false);
};

// BRO — RESET PIN: runs INSIDE recovery session, no old PIN needed
const doResetPin = async ()=>{
  setErr("");
  if(!newWorthPin || newWorthPin.length !== 4 || !/^\d{4}$/.test(newWorthPin)){ setErr("WORTH PIN must be 4 digits e.g. 1994"); return; }
  if(newWorthPin !== newWorthPinConfirm){ setErr("WORTH PINs don't match - type same 4 digits twice"); return; }
  setResetPinLoading(true);
  try{
    // BRO — get REAL Auth id from session, don't trust myId (it can be null in recovery)
    const { data: userData } = await supabase.auth.getUser();
    const realUserId = userData?.user?.id || myId;
    if(!realUserId){ setErr("Session expired - tap the email link again"); setResetPinLoading(false); return; }
    const pinHash = await hashPin(newWorthPin);
    // BRO — FIX: worth_pins has NO handle column, ONLY user_id is UNIQUE — DO NOT send handle
    const { error } = await supabase.from("worth_pins").upsert({
      user_id: realUserId,
      pin_hash: pinHash,
      failed_attempts: 0,
      lockout_until: null,
      updated_at: new Date().toISOString()
    }, { onConflict: "user_id" });
    if(error) throw error;
    // BRO — mark audit as used
    await supabase.from("worth_pin_reset_requests").update({ used_at: new Date().toISOString() }).eq("email", email.trim().toLowerCase()).is("used_at", null);
    setShowResetPin(false);
    setNewWorthPin(""); setNewWorthPinConfirm("");
    localStorage.removeItem("worth_reset_mode");
    setErr("✅ WORTH PIN changed! Now LOGIN with new password + new PIN.");
    setAuthMode("login");
    window.history.replaceState({}, "", window.location.pathname);
    await supabase.auth.signOut();
  }catch(e:any){
    setErr(e?.message || "Something went wrong. Please try again.");
  }
  setResetPinLoading(false);
};
  const compressForUpload = async (file:any)=>{
  if(!file?.type?.startsWith("image/") || file.type==="image/gif") return file;
  try{
    const bmp = await createImageBitmap(file);
    const maxSide = 1280;
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * scale));
    const h = Math.max(1, Math.round(bmp.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    if(!ctx) return file;
    ctx.drawImage(bmp, 0, 0, w, h);
    const blob:any = await new Promise((res)=>canvas.toBlob(res, "image/webp", 0.8));
    if(!blob) return file;
    if(blob.size >= file.size) return file;
    const base = (file.name || "photo").replace(/\.[^.]+$/, "");
    return new File([blob], base + ".webp", {type:"image/webp"});
  }catch{ return file; }
};
    const uploadToDefaultR2 = async (file:any)=>{
  if(file?.type?.startsWith("video/") && file.size > 1*1024*1024) throw new Error("Video too big — keep it under 1MB");
  if(file?.type?.startsWith("audio/") && file.size > 1*1024*1024) throw new Error("Audio too big — keep it under 1MB");
  file = await compressForUpload(file);
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if(!token) throw new Error("Not logged in — log in again");
  const presign = await fetch("https://gmhtgfbfczgggcsldoky.supabase.co/functions/v1/clever-endpoint", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
   body: JSON.stringify({ fileName: file.name, contentType: file.type || "application/octet-stream", owner_handle: myHandle, fileSize: file.size })
  });
  const j:any = await presign.json().catch(()=>({}));
  if(!presign.ok) throw new Error("Presign failed (" + presign.status + "): " + (j.error || j.message || JSON.stringify(j)));
  const { publicUrl, uploadUrl, key } = j;
  if(!uploadUrl || !publicUrl) throw new Error("Presign returned no URL — check EFl. Got: " + JSON.stringify(j));
  const up = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": file.type || "application/octet-stream" }, body: file });
  if(!up.ok) throw new Error("R2 PUT failed (" + up.status + ") — check R2 CORS + bucket name");
  return { publicUrl, key };
};
  // ===== STORAGE ROUTER - DEFAULT R2 25MB, OPTIONAL BYO CLOUDINARY =====
const uploadToTheirCloudinary = async (file:any) => {
  file = await compressForUpload(file);
  const cloud = myCloudName.trim();
  const preset = myCloudPreset.trim() || "im_upload";
  const form = new FormData();
  form.append("file", file);
  form.append("upload_preset", preset);
  form.append("folder", "sim-worth");
  const type = (file.type?.startsWith("video/") || file.type?.startsWith("audio/") || /\.(webm|mp3|m4a|ogg|wav|mp4|mov)$/i.test(file.name||"")) ? "video" : "image";
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/${type}/upload`, { method: "POST", body: form });
  const j:any = await res.json().catch(()=>({}));
  if (!res.ok) throw new Error("Cloudinary failed: " + (j.error?.message || res.status));
  return { publicUrl: j.secure_url, key: j.public_id };
};

const uploadToR2 = async (file:any) => {
  if (!mySSDLoaded) return await uploadToDefaultR2(file);
  if (myCloudName.trim()) return await uploadToTheirCloudinary(file);
  const size = file?.size || 0;
  if (myStorageUsed + size > 25*1024*1024) throw new Error("25MB default full — plug in your SSD in Settings → Storage to keep posting");
  const up = await uploadToDefaultR2(file);
  const next = myStorageUsed + size;
  setMyStorageUsed(next);
  await supabase.from("profiles").update({ storage_used_bytes: next }).eq("handle", myHandle);
  return up;
};
const handleAvatarChange = async (e:any)=>{
  const file = e.target.files?.[0]; if(!file) return;
  const localUrl = URL.createObjectURL(file);
  setPendingFile(file); setProfileDraftPic(localUrl);
  setModalImage(localUrl);
  setModalInfo({ id: null, img: localUrl, price: 0, title: bio || "Profile Photo", owner_email: email, isMine: true, status: "draft", is_profile_post: true, profile_status: profileStatus });
  setTempPrice(""); setTempTitle(bio || ""); setShowImageModal(true); setImageCollapsed(true); setImageZoom(1); setImageRotate(0);
};
const handleProductImageChange = async (e:any)=>{
  const file = e.target.files?.[0]; if(!file || !activeProductId) return;
    if(await isProductLockedInDB(activeProductId)){ alert("🔒 Pic locked"); e.target.value=""; return; }
  setPendingFile(file);
  const localUrl = URL.createObjectURL(file);
  setProducts(prev => prev.map(p=> p.id===activeProductId ? {...p, img: localUrl} : p));
  if(modalInfo) setModalImage(localUrl);
  // NO uploadToR2 here. NO Supabase update here. Only on POST.
};



const handleChatImage = async (e:any)=>{
  const file = e.target.files?.[0]; if(!file || !chatUser) return;
  try{
    const { publicUrl, key } = await uploadToR2(file);
    await supabase.from("messages").insert({ from_handle: myHandle, to_handle: chatUser.handle, image_url: publicUrl, image_drive_file_id: key, text: "📷 Image" });
  }catch(err:any){ alert("Image failed: "+err); }
};

const addProduct = async ()=>{
  const newId = "local_"+Date.now().toString();
  const newItem:Product = { id: newId, img:"", price:0, oldPrice:0, title:"My Item", status:"draft" };
  setProducts([newItem, ...products]);
  setPendingFile(null); setPendingStatus("for_sale");
  setActiveProductId(newId);
  openImageModal("", {id:newId, img:"", price:0, title:"My Item", owner_email:email, isMine:true, status:"draft"});
  productInputRef.current?.click();
};

const setProductStatusDirect = async (id:string, newStatus:string)=>{
  setProducts(prev => prev.map(p=> p.id===id ? {...p, status:newStatus} : p));
  setSelectedUserProducts(prev => prev.map(p=> p.id===id ? {...p, status:newStatus} : p));
  if(modalInfo && modalInfo.id===id) setModalInfo({...modalInfo, status: newStatus});
  const { error } = await supabase.from("products").update({ status: newStatus }).eq("id", id);
  if(error){ showSafeError("Couldn't update item. Try again.", error); }
  loadFeed();
};

const setProductStatus = async (id:string, newStatus:string)=>{
  // No.3 - If tapping $ELL and this item has NO timer yet, open slider first
    if(newStatus==="for_sale" && !getAdExpiry(products.find((p:any)=>p.id===id) || feedProducts.find((p:any)=>p.id===id))){
    setAdHours(24);
    setAdPopupId(id);
    return;
  }
  // Otherwise just do normal $ELL / $TOP / UNLI$T
  await setProductStatusDirect(id, newStatus);
};

const setProfileStatusDirect = async (newStatus:string)=>{
  setProfileStatus(newStatus);
  const { error } = await supabase.from("profiles").update({ profile_status: newStatus }).eq("handle", myHandle);
  if(error){ showSafeError("Couldn't update profile. Try again.", error); }
  loadFeed();
};

const deleteOffer = async (offerId:string)=>{ if(!confirm("Delete this offer bro?")) return; setOffers(prev => prev.filter(o=> o.id!==offerId)); await supabase.from("offers").delete().eq("id", offerId); };
const deleteChat = async (otherHandle:string)=>{ if(!confirm(`Delete ALL messages with ${otherHandle}?`)) return; setMessages(prev => prev.filter(m=> !((m.from_handle===myHandle && m.to_handle===otherHandle) || (m.from_handle===otherHandle && m.to_handle===myHandle)))); await supabase.from("messages").delete().or(`and(from_handle.eq.${myHandle},to_handle.eq.${otherHandle}),and(from_handle.eq.${otherHandle},to_handle.eq.${myHandle})`); };
const deleteMessage = async (msgId:string)=>{ if(!confirm("Delete this message?")) return; setMessages(prev => prev.filter(m=> m.id!==msgId)); await supabase.from("messages").delete().eq("id", msgId); };
const isProductLockedInDB = async (id:string)=>{
  if(modalInfo?.id===id && isLocked) return true;
  const [r,c,o] = await Promise.all([
    supabase.from("product_reactions").select("id",{count:"exact",head:true}).eq("product_id",id),
    supabase.from("product_comments").select("id",{count:"exact",head:true}).eq("product_id",id),
    supabase.from("offers").select("id",{count:"exact",head:true}).eq("product_id",id),
  ]);
  return (r.count||0) > 0 || (c.count||0) > 0 || (o.count||0) > 0;
};
const updatePrice = async (id:string, overridePrice?:number)=>{ if(await isProductLockedInDB(id)){ alert("🔒 Price locked."); setEditingPriceId(null); setModalEditingPrice(false); return; } const num = overridePrice ?? parseFloat(tempPrice); if(isNaN(num)) { setEditingPriceId(null); setModalEditingPrice(false); return; } setProducts(prev => prev.map(p=> p.id===id ? {...p, price:num} : p)); await supabase.from("products").update({ price: num }).eq("id", id); setEditingPriceId(null); setModalEditingPrice(false); if(modalInfo && modalInfo.id===id) setModalInfo({...modalInfo, price:num}); loadFeed(); };

const updateTitle = async (id:string)=>{
   if(await isProductLockedInDB(id)){ alert("🔒 Description locked"); setModalEditingTitle(false); setEditingTitleId(null); return; } 
  if(!tempTitle.trim()) { setEditingTitleId(null); setModalEditingTitle(false); return; }
  setProducts(prev => prev.map(p=> p.id===id ? {...p, title:tempTitle} : p));
  setSelectedUserProducts(prev => prev.map(p=> p.id===id ? {...p, title:tempTitle} : p));
  await supabase.from("products").update({ title: tempTitle }).eq("id", id);
  setEditingTitleId(null); setModalEditingTitle(false); loadFeed();
  if(modalInfo && modalInfo.id===id) setModalInfo({...modalInfo, title: tempTitle});
};

const handleFollow = async (targetHandle:string)=>{
  const { data: existingDB } = await supabase.from("follows").select("*").eq("follower_handle", myHandle).eq("following_handle", targetHandle).maybeSingle();
  if(existingDB){
    setFollows(prev => prev.filter(f=> f.id !== existingDB.id));
    const { error } = await supabase.from("follows").delete().eq("id", existingDB.id);
    if(error){ setFollows(prev => [...prev, existingDB]); }
    else {
      if(selectedUser && selectedUser.handle===targetHandle){
        setSelectedUserProducts((prev:any[]) => prev.filter((p:any)=> !isPrivateStatus(p.status)));
        setBancTab("forSale");
      }
    }
  } else {
    const { data, error } = await supabase.from("follows").upsert({ follower_handle: myHandle, following_handle: targetHandle }, { onConflict: 'follower_handle,following_handle' }).select().single();
    if(error){ showSafeError("Couldn't follow. Try again.", error); }
    else if(data){
      setFollows(prev => [...prev.filter(f=> !(f.follower_handle===myHandle && f.following_handle===targetHandle)), data]);
      if(selectedUser && selectedUser.handle===targetHandle){
        const { data: prodData } = await supabase.from("products").select("*").eq("user_handle", selectedUser.handle).order("created_at",{ascending:false});
        if(prodData){ const showPrivate = getClout(targetHandle,"party_open"); setSelectedUserProducts(prodData.filter((p:any)=> !isPrivateStatus(p.status) || showPrivate).map((p:any)=>({id:p.id, img:p.img, price:p.price, oldPrice:p.old_price, owner_email:p.owner_email, owner_handle:p.user_handle || ("@" + String(p.owner_email||"").split("@")[0].toLowerCase()), title:p.title || "My Item", status:p.status || "for_sale"}))); }
      }
    }
  }
};
// ===== Follow Buyer — does NOT unlock Private =====
// Follow Leader + Party ON = unlocks Private
// Follow Buyer / Follow $eller = does NOT unlock Private
const [buyerFollows, setBuyerFollows] = useState<any[]>([]);
const toggleFollowBuyer = async (targetHandle:string)=>{
  const { data: existingDB } = await supabase.from("buyer_follows").select("*").eq("follower_handle", myHandle).eq("following_handle", targetHandle).maybeSingle();
  if(existingDB){
    setBuyerFollows(prev => prev.filter(f=> f.id !== existingDB.id));
    const { error } = await supabase.from("buyer_follows").delete().eq("id", existingDB.id);
    if(error) setBuyerFollows(prev => [...prev, existingDB]);
  } else {
    const { data, error } = await supabase.from("buyer_follows").upsert({ follower_handle: myHandle, following_handle: targetHandle }, { onConflict: 'follower_handle,following_handle' }).select().single();
    if(error){ showSafeError("Couldn't follow. Try again.", error); }
    else if(data){ setBuyerFollows(prev => [...prev.filter(f=> !(f.follower_handle===myHandle && f.following_handle===targetHandle)), data]); }
  }
};
 // ===== Follow Leader — NEW, separate from Seller/Buyer =====

 const toggleFollowLeader = async (targetHandle:string)=>{
  const { data: existingDB } = await supabase.from("leader_follows").select("*").eq("follower_handle", myHandle).eq("following_handle", targetHandle).maybeSingle();
  if(existingDB){
    setLeaderFollows(prev => prev.filter(f=> f.id !== existingDB.id));
    const { error } = await supabase.from("leader_follows").delete().eq("id", existingDB.id);
    if(error) setLeaderFollows(prev => [...prev, existingDB]);
  } else {
    const { data, error } = await supabase.from("leader_follows").upsert({ follower_handle: myHandle, following_handle: targetHandle }, { onConflict: 'follower_handle,following_handle' }).select().single();
    if(error){ showSafeError("Couldn't follow. Try again.", error); }
    else if(data){ setLeaderFollows(prev => [...prev.filter(f=> !(f.follower_handle===myHandle && f.following_handle===targetHandle)), data]); }
  }
};
const placeOffer = async ()=>{
  if(!modalInfo?.id){ alert("Offer on their Page post, not on the circle — open the profile post on their Page"); return; }
  if(modalInfo?.status==="pending"){ alert("⏳ PENDING — waiting on a buyer"); return; }
  if(modalInfo?.status==="not_for_sale"){ alert("💎 NOT FOR SALE"); return; }
  if(!offerAmount || !modalInfo) return; const amount = parseFloat(offerAmount); if(isNaN(amount)){ alert("Enter valid amount"); return; } const toHandle = modalInfo.owner_handle || selectedUser?.handle || feedProducts.find(p=> p.id===modalInfo.id)?.owner_email; await supabase.from("offers").insert({ product_id: modalInfo.id, from_handle: myHandle, to_handle: toHandle, amount: amount, message: `Offer for ${modalInfo.title || 'item'}` }); alert(`Offer $${amount} sent to ${toHandle} ✓`); setOfferAmount(""); setShowImageModal(false); loadFeed();
};

const sendChatMessage = async ()=>{
  if(!chatText.trim() || !chatUser) return;
  const msg = chatText; setChatText("");
  const isBT = isOfflineMode || isBluetoothEnabled;
  setMessages(prev => [...prev, { id: Date.now().toString(), from_handle: myHandle, to_handle: chatUser.handle, text: msg, created_at: new Date().toISOString(), is_bt: isBT }]);
    // ===== SEND VIA NEARBY FIRST IF OFFLINE =====
  const NCsend = getNearby();
  if(isBT && NCsend && chatUser?.deviceId && !String(chatUser.deviceId).startsWith("manual-")){
    try { await NCsend.send({ endpointId: chatUser.deviceId, text: msg }); } catch {}
  }
  if(isBT){
    const queue = JSON.parse(localStorage.getItem("bt_offline_queue") || "[]");
    queue.push({ from_handle: myHandle, to_handle: chatUser.handle, text: msg, time: new Date().toISOString(), is_bt: true });
    localStorage.setItem("bt_offline_queue", JSON.stringify(queue));
    setOfflineQueue(queue);
    // ALSO save to bt_offline_chats for Inbox
    const allChats = JSON.parse(localStorage.getItem("bt_offline_chats") || "{}");
    if(!allChats[chatUser.handle]) allChats[chatUser.handle]=[];
    allChats[chatUser.handle].push({from_handle: myHandle, to_handle: chatUser.handle, text: msg, created_at: new Date().toISOString()});
    localStorage.setItem("bt_offline_chats", JSON.stringify(allChats));
  }else{
    await supabase.from("messages").insert({ from_handle: myHandle, to_handle: chatUser.handle, text: msg });
  }
};

const openImageModal = async (img:string, info:any=null)=>{
    // No.7 - Private modal guard - pending stays visible, Private needs follow
  if(info?.id && isPrivateStatus(info.status) && !(info.owner_handle===myHandle || (info.owner_email===email && String(info.owner_email||"").includes("@") && String(info.owner_email||"").includes("."))) && !info.isMine){
    const ownerH = info.owner_handle || info.handle;
    if(!canViewPrivate(ownerH)){ alert("Private item — follow @" + (ownerH||"").replace("@","") + " to unlock 🔒"); return; }
  }
  if(info?.id && !(info?.owner_handle===myHandle || (info?.owner_email===email && String(info?.owner_email||"").includes("@") && String(info?.owner_email||"").includes(".")))){
    try{
      const { data: existing } = await supabase.from("product_views").select("id").eq("product_id", info.id).eq("viewer_handle", myHandle).maybeSingle();
      if(!existing){
        await supabase.from("product_views").insert({ product_id: info.id, viewer_handle: myHandle, viewer_email: email });
        
      }
    }catch(e){}
  }
  if(info?.id){
    const { data: r } = await supabase.from("product_reactions").select("*").eq("product_id", info.id);
    if(r) setReactions(r);
    const { data: c } = await supabase.from("product_comments").select("*").eq("product_id", info.id).order("created_at", {ascending:true});
    if(c) setComments(c);
  } else {
    setReactions([]); setComments([]);
  }
  setModalImage(img); setModalInfo(info); setShowImageModal(true); setOfferAmount(""); setModalEditingTitle(false); setTempTitle(info?.title || ""); setImageZoom(1); setImageCollapsed(true); if(info?.status==="for_sale" || info?.status==="pending" || info?.status==="not_for_sale") setPendingStatus(info.status);
};
const handleReaction = async (type: 'like'|'love'|'dislike')=>{
  if(!modalInfo?.id) return;
  const existing = reactions.find((r:any)=> r.reactor_handle===myHandle);
  if(existing){
    if(existing.type===type){
      await supabase.from("product_reactions").delete().eq("id", existing.id);
      setReactions(reactions.filter((r:any)=> r.id!==existing.id));
    } else {
      await supabase.from("product_reactions").update({type}).eq("id", existing.id);
      setReactions(reactions.map((r:any)=> r.id===existing.id ? {...r, type} : r));
    }
  } else {
    const { data } = await supabase.from("product_reactions").insert({ product_id: modalInfo.id, reactor_handle: myHandle, reactor_email: email, type }).select().single();
    if(data) setReactions([...reactions, data]);
  }
};
const handleAddComment = async ()=>{
  if(!commentText.trim() || !modalInfo?.id) return;
  const { data } = await supabase.from("product_comments").insert({ product_id: modalInfo.id, commenter_handle: myHandle, commenter_email: email, text: commentText.trim() }).select().single();
  if(data){ setComments([...comments, data]); setCommentText(""); }
};
  // Voice comment for Shop / Worth - Drive holds file, Supabase holds live row
const startVoiceComment = async (targetId:string)=>{
  if(!targetId) return;
  if(isRecordingVoice){ stopVoiceComment(targetId); return; }
  try{
    const stream = await navigator.mediaDevices.getUserMedia({ audio:true });
    const mime = (window as any).MediaRecorder?.isTypeSupported?.("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : (window as any).MediaRecorder?.isTypeSupported?.("audio/mp4") ? "audio/mp4" : "";
    const rec = mime ? new MediaRecorder(stream, {mimeType:mime}) : new MediaRecorder(stream);
    const chunks:any[]=[];
    voiceRecorderRef.current = rec; voiceChunksRef.current = chunks; voiceTargetRef.current = targetId;
    rec.ondataavailable = (e:any)=>{ if(e.data.size>0) chunks.push(e.data); };
    rec.onstop = async ()=>{ const blob = new Blob(chunks, {type:"audio/webm"}); await uploadVoiceComment(blob, targetId); stream.getTracks().forEach((t:any)=>t.stop()); };
    rec.start(250);
    setIsRecordingVoice(true);
    setVoiceSecs(0);
    voiceSecsRef.current = 0;
    voiceTimerRef.current = setInterval(()=>setVoiceSecs((s:number)=>{ voiceSecsRef.current = s+1; return s+1; }),1000);
  }catch{ alert("Allow Mic bro: Settings > Apps > SIM Worth > Microphone = Allow"); }
};
const startWorthVoiceComment = async (worthId:string)=>{
  if(!worthId) return;
  if(isRecordingVoice){ stopVoiceComment(worthId); return; }
  try{
    const stream = await navigator.mediaDevices.getUserMedia({ audio:true });
    const mime = (window as any).MediaRecorder?.isTypeSupported?.("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : (window as any).MediaRecorder?.isTypeSupported?.("audio/mp4") ? "audio/mp4" : "";
    const rec = mime ? new MediaRecorder(stream, {mimeType:mime}) : new MediaRecorder(stream);
    const chunks:any[]=[];
    voiceRecorderRef.current = rec; voiceChunksRef.current = chunks; voiceTargetRef.current = worthId;
    rec.ondataavailable = (e:any)=>{ if(e.data.size>0) chunks.push(e.data); };
    rec.onstop = async ()=>{ const blob = new Blob(chunks, {type:"audio/webm"}); await uploadWorthVoiceComment(blob, worthId); stream.getTracks().forEach((t:any)=>t.stop()); };
    rec.start(250);
    setIsRecordingVoice(true);
    setVoiceSecs(0);
    voiceSecsRef.current = 0;
    voiceTimerRef.current = setInterval(()=>setVoiceSecs((s:number)=>{ voiceSecsRef.current = s+1; return s+1; }),1000);
  }catch{ alert("Allow Mic: in Settings"); }
};
  const handleCommentReaction = (commentId:string, emoji:string)=>{
  setCommentReactions((prev:any)=>{
    const mine = prev[commentId]?.mine;
    const counts = { ...(prev[commentId]?.counts || { "💪":0, "🖕":0, "❤️":0, "😂":0 }) };
    if(mine===emoji){
      counts[emoji] = Math.max(0, (counts[emoji]||0)-1);
      const next = { ...prev, [commentId]: { counts, mine: null } };
      localStorage.setItem("bt_comment_reactions", JSON.stringify(next));
      return next;
    }
    if(mine) counts[mine] = Math.max(0, (counts[mine]||0)-1);
    counts[emoji] = (counts[emoji]||0)+1;
    const next = { ...prev, [commentId]: { counts, mine: emoji } };
    localStorage.setItem("bt_comment_reactions", JSON.stringify(next));
    return next;
  });
};
const savePhoto = async ()=>{
  try{
    const response = await fetch(modalImage, {mode:"cors"});
    if(!response.ok) throw new Error("fetch failed");
    const blob = await response.blob();
    const isNative = (window as any).Capacitor?.isNativePlatform?.();
    const ok = await saveFileToPhone(blob, `SIM_Worth_${Date.now()}.jpg`);
    if(isNative && !ok){ window.open(modalImage, "_blank"); alert("Tap ••• → Download in the browser bro — APK blocked the direct save"); return; }
    if(!isNative) alert("✅ Saved to phone! 📥");
  }catch{
    window.open(modalImage, "_blank");
  }
};

const handleRenameProduct = async (product:any) => {
   if(await isProductLockedInDB(product.id)){ alert("🔒 Description locked"); return; } 
  const newTitle = prompt("Rename product:", product.title);
  if(!newTitle || !newTitle.trim()) return;
  const tempTitle = newTitle.trim();
  
  // 1. Instant UI for YOU (optimistic)
  setProducts(prev => prev.map(p=> p.id===product.id ? {...p, title: tempTitle} : p));
  setFeedProducts(prev => prev.map(p=> p.id===product.id ? {...p, title: tempTitle} : p));
  setSelectedUserProducts(prev => prev.map(p=> p.id===product.id ? {...p, title: tempTitle} : p));
  
  // 2. Save to Supabase + Live for EVERYONE
  const { error } = await supabase.from("products").update({ title: tempTitle }).eq("id", product.id);
  if(error) showSafeError("Couldn't rename. Try again.", error);
};
const handleRenamePrice = async (product:any)=>{
  if(await isProductLockedInDB(product.id)){ alert("🔒 Price locked"); return; }
  const raw = prompt("New price:", String(product.price ?? ""));
  if(raw===null || raw.trim()==="") return;
  const num = parseFloat(raw); if(isNaN(num)) return alert("Enter a number");
    await updatePrice(product.id, num);
};

  const myFollowingHandles = follows.filter((f:any)=> f.follower_handle===myHandle).map((f:any)=> f.following_handle);
const filteredProfiles = (()=> {
  const q = search.toLowerCase().trim();
  if(!q){
    // Buyers = ONLY You + People YOU personally follow - different for each user!
        return profiles.filter((p:any)=> !isHidden(p.handle) && (p.handle===myHandle || myFollowingHandles.includes(p.handle)));
  } else {
    // Searching: Show ALL matching users temporarily - they don't stay unless you Follow
                return profiles.filter((p:any)=> !isHidden(p.handle) && (((p.handle||"").toLowerCase().includes(q) || (p.display_name||"").toLowerCase().includes(q) || (p.name||"").toLowerCase().includes(q) || (p.email||"").toLowerCase().includes(q) || (p.search_text||"").toLowerCase().includes(q))));
  }
})();
const myFollowers = follows.filter(f=> f.following_handle===myHandle).length;
const myFollowersHandles = follows.filter((f:any)=> f.following_handle===myHandle).map((f:any)=> f.follower_handle);
const myFollowersProfiles = profiles.filter((p:any)=> myFollowersHandles.includes(p.handle) && !isHidden(p.handle));
const myFollowingProfiles = profiles.filter((p:any)=> myFollowingHandles.includes(p.handle) && !isHidden(p.handle));

const myBuyerFollowHandles = buyerFollows.filter((f:any)=> f.follower_handle===myHandle).map((f:any)=> f.following_handle);
const myBuyerFollowProfiles = profiles.filter((p:any)=> myBuyerFollowHandles.includes(p.handle) && !isHidden(p.handle));
const [circleTab, setCircleTab] = useState<"hub"|"games"|"leaders"|"leading"|"friends"|"family"|"myquads"|"joinedquads"|"supporters"|"page"|"quads">("hub");
  // ===== GAME$ — local state only; online money operations use trusted Supabase RPCs =====
  const [gameMode, setGameMode] = useState<"online"|"offline"|"local">("online");
  const [gameTab, setGameTab] = useState<"ludo"|"chess"|"checkers"|"poker"|"dominoes"|"morris">("ludo");
  const [showGameLobby, setShowGameLobby] = useState(true);
  const [gameInvites, setGameInvites] = useState<any[]>([]);
  const [activeGame, setActiveGame] = useState<any>(null);
  const [gameResult, setGameResult] = useState<any>(null);
  const [payoutPending,setPayoutPending]=useState(false);
  const [payoutRetrying,setPayoutRetrying]=useState(false);
  const payoutSettledRef=useRef<string|null>(null);
  const [rematchVotes, setRematchVotes] = useState<any>({});
  const [rematchBetInput, setRematchBetInput] = useState("0");
  const [showRematchBet, setShowRematchBet] = useState(false);
  const [opponentLeft, setOpponentLeft] = useState(false);
  const [showAddPlayer, setShowAddPlayer] = useState(false);
  const [addPlayerHandle, setAddPlayerHandle] = useState("");
  const [specialGameInvites, setSpecialGameInvites] = useState<any>({});
  const [processedSpecialGameInvites, setProcessedSpecialGameInvites] = useState<string[]>([]);
  const [pendingRematchInvite, setPendingRematchInvite] = useState<any>(null);
  const [showResultAddPlayer, setShowResultAddPlayer] = useState(false);
  const [pendingLobbyGame, setPendingLobbyGame] = useState<any>(null);
  const [gamePlayers, setGamePlayers] = useState<string[]>([]);
  const [gameBet, setGameBet] = useState("0");
  const [localLudoPlayerCount,setLocalLudoPlayerCount]=useState(2);
  const [gamePot, setGamePot] = useState(0);
  const [gameTurn, setGameTurn] = useState("");
  const [gameDice, setGameDice] = useState<number|null>(null);
  const [gameDiceRolling, setGameDiceRolling] = useState(false);
  const [diceAnim, setDiceAnim] = useState<"idle"|"rolling"|"showing"|"docked">("idle");
  const [diceRoller, setDiceRoller] = useState("");
  const ludoDiceIntervalRef = useRef<any>(null);
  const ludoDiceTimeoutsRef = useRef<any[]>([]);
  const [gameBoard, setGameBoard] = useState<any>(null);
  const [gameLog, setGameLog] = useState<string[]>([]);
  const [gameOfflineQueue, setGameOfflineQueue] = useState<any[]>([]);
  const [gameInviteHandles, setGameInviteHandles] = useState<string[]>([]);
  const [gameSelectedPiece, setGameSelectedPiece] = useState<number|null>(null);
  const syncedDice = gameDice ?? gameBoard?.lastRoll ?? null;
  const ludoPassPendingRef = useRef<string|null>(null);
  const ludoMoveRollbackRef=useRef<any>(null);
  const [pokerPending, setPokerPending] = useState<any|null>(null);
  const [pokerDrawArmed, setPokerDrawArmed] = useState(false);
  const [pokerPendingSource, setPokerPendingSource] = useState<"deck"|"faceup"|null>(null);
  const [pokerReplaceMode, setPokerReplaceMode] = useState(false);
  const [pokerFlipped, setPokerFlipped] = useState(false);
  const [pokerDeckLocal, setPokerDeckLocal] = useState<any[]|null>(null);
  const [pokerDiscardsLocal, setPokerDiscardsLocal] = useState<any[]|null>(null);
  const [dominoSelected, setDominoSelected] = useState<number|null>(null);
  const [dominoPending, setDominoPending] = useState<any|null>(null);
  const [dominoPendingSource, setDominoPendingSource] = useState<"boneyard"|null>(null);
  const [dominoDrawArmed, setDominoDrawArmed] = useState(false);
  const [dominoReplaceMode, setDominoReplaceMode] = useState(false);
  const [dominoBoneyardLocal, setDominoBoneyardLocal] = useState<any[]|null>(null);
  const [dominoDrawnTileKey, setDominoDrawnTileKey] = useState("");
  const [gameLastSeen, setGameLastSeen] = useState<any>({});
  const [gameSettleVotes, setGameSettleVotes] = useState<string[]>([]);
  useEffect(()=>{try{setGameOfflineQueue(JSON.parse(localStorage.getItem("game_offline_queue")||"[]"));}catch{}},[]);
  const [gameChannel, setGameChannel] = useState<any>(null);
   const isLocalGame = activeGame?.game_mode === "local";
   const actingHandle = isLocalGame ? gameTurn : myHandle;
   const displayGamePlayer = (handle:string) => isLocalGame ? ((activeGame?.players||[]).indexOf(handle)>=0?`Player ${(activeGame?.players||[]).indexOf(handle)+1}`:handle) : handle;
  const gameIntegrityErrorRef = useRef<string>("");

  const [quadCovers, setQuadCovers] = useState<any>(() => {
  try { return JSON.parse(localStorage.getItem("sim_quad_covers") || "{}"); }
  catch { return {}; }
});
const quadCoverFor = (id: string) => quadCovers["quad_" + id] || "";
  // ===== STEP 1 — PROFILE COVER SWAP — BOTTOM ↔ TOP =====
const [coverSwapped, setCoverSwapped] = useState(false);
const [profileCover, setProfileCover] = useState<string>(() => {
  try { return localStorage.getItem("sim_profile_cover") || ""; } catch { return ""; }
});
const [profileCoverKey, setProfileCoverKey] = useState<string>(() => {
  try { return localStorage.getItem("sim_profile_cover_key") || ""; } catch { return ""; }
});
const coverTouchY = useRef<number | null>(null);

const onCoverTouchStart = (e: any) => {
  coverTouchY.current = e.touches?.[0]?.clientY ?? null;
};
const onCoverTouchEnd = (e: any) => {
  if (coverTouchY.current === null) return;
  const endY = e.changedTouches?.[0]?.clientY ?? coverTouchY.current;
  const dy = endY - coverTouchY.current;
  coverTouchY.current = null;
  if (dy < -40) setCoverSwapped((v) => !v);
};

const deleteOldR2Cover = async (key: string) => {
  if (!key) return;
  if (myCloudName.trim()) return;
  try {
    const { data: { session } } = await supabase.auth.getSession();
    await fetch("https://gmhtgfbfczgggcsldoky.supabase.co/functions/v1/clever-endpoint", { method: "POST", headers: { "Content-Type": "application/json", "Authorization": `Bearer ${session?.access_token}` }, body: JSON.stringify({ action: "delete", key }) });
  } catch {}
};

const changeProfileCover = async () => {
  const input = document.createElement("input");
  input.type = "file"; input.accept = "image/*";
  input.onchange = async (e: any) => {
    const f = e.target.files?.[0]; if (!f) return;
    const localUrl = URL.createObjectURL(f);
    setPendingFile(f); setCoverDraftPic(localUrl);
    setModalImage(localUrl);
    setModalInfo({ id: null, img: localUrl, price: 0, title: "Cover Photo", owner_email: email, isMine: true, status: "draft", is_cover_post: true, profile_status: profileStatus });
    setTempPrice(""); setTempTitle("Cover Photo"); setShowImageModal(true); setImageCollapsed(true); setImageZoom(1); setImageRotate(0);
  };
  input.click();
};

const ProfileCoverBlock = () => (
  <div onTouchStart={onCoverTouchStart} onTouchEnd={onCoverTouchEnd} onClick={changeProfileCover} style={{ width: "100%", height: "100%", position: "relative", overflow: "hidden", background: "black", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
    {profileCover ? (<img src={profileCover} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center", display: "block" }} alt="cover" />) : (<div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#888", fontSize: "12px", fontWeight: "900", textAlign: "center", padding: "12px" }}>📷 Change cover photo</div>)}
  </div>
);

useEffect(() => {
  const me = profiles.find((p: any) => p.handle === myHandle);
  if (!me) return;
  if (me?.cover_url && me.cover_url !== profileCover) { setProfileCover(me.cover_url); setProfileCoverKey(me.cover_key || ""); }
  if (me?.circle_covers) setCircleCover(me.circle_covers);
  if (me?.quad_covers) setQuadCovers(me.quad_covers);
}, [profiles]);
const [circleCover, setCircleCover] = useState<any>({});
useEffect(()=>{ try{ const saved = window.localStorage.getItem("sim_circle_covers"); if(saved) setCircleCover(JSON.parse(saved)); }catch{} },[]);
  // ===== PHONE BACK BUTTON — Back closes layer, NOT app =====

const changeCircleCover = (tab:string)=>{
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.style.display = "none";
  document.body.appendChild(input);
  input.onchange = async (e:any)=>{
    const f = e.target.files?.[0];
    input.remove();
    if(!f) return;
    try{
      const { publicUrl } = await uploadToR2(f);
const next = {...circleCover};
next[tab] = publicUrl;
setCircleCover(next);
try{ window.localStorage.setItem("sim_circle_covers", JSON.stringify(next)); }catch{}
await supabase.from("profiles").update({ circle_covers: next }).eq("handle", myHandle);
    }catch(err:any){ alert("Cover failed: " + err.message); }
  };
  input.click();
};
const changeQuadCover = (id:string)=>{
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.style.display = "none";
  document.body.appendChild(input);
  input.onchange = async (e:any)=>{
    const f = e.target.files?.[0];
    input.remove();
    if(!f) return;
    try{
      const { publicUrl } = await uploadToR2(f);
const next = {...quadCovers};
next["quad_"+id] = publicUrl;
setQuadCovers(next);
try{ window.localStorage.setItem("sim_quad_covers", JSON.stringify(next)); }catch{}
await supabase.from("profiles").update({ quad_covers: next }).eq("handle", myHandle);
    }catch(err:any){ alert("Cover failed: " + err.message); }
  };
  input.click();
};
const [circleInvites, setCircleInvites] = useState<any[]>([]);
const [pagePosts, setPagePosts] = useState<any[]>([]);
const [selectedUserPagePosts, setSelectedUserPagePosts] = useState<any[]>([]);
const [pageText, setPageText] = useState("");
const [pageImage, setPageImage] = useState("");
const loadMyPage = async ()=>{ const {data} = await supabase.from("page_posts").select("*").eq("owner_handle", myHandle).order("created_at",{ascending:false}); if(data) setPagePosts(data); };
const loadUserPage = async (owner:string)=>{ const {data} = await supabase.from("page_posts").select("*").eq("owner_handle", owner).order("created_at",{ascending:false}); if(data) setSelectedUserPagePosts(data); };
const postToMyPage = async ()=>{ if(!pageText.trim() && !pageImage.trim()) return; const {error} = await supabase.from("page_posts").insert({owner_handle:myHandle, author_handle:myHandle, text:pageText.trim(), image_url:pageImage.trim() || null, status:"approved"}); if(error) return alert(error.message); setPageText(""); setPageImage(""); loadMyPage(); };
const postToWall = async (owner:string)=>{ if(!pageText.trim()) return; const {error} = await supabase.from("page_posts").insert({owner_handle:owner, author_handle:myHandle, text:pageText.trim(), image_url:null, status:"pending"}); if(error) return alert(error.message); setPageText(""); alert("Posted on their wall — waiting for them to approve"); loadUserPage(owner); };
const approveWallPost = async (id:string)=>{ await supabase.from("page_posts").update({status:"approved"}).eq("id", id); loadMyPage(); };
const deletePagePost = async (id:string)=>{ if(!confirm("Delete this Page post?")) return; await supabase.from("page_posts").delete().eq("id", id); loadMyPage(); };
useEffect(()=>{ if(myHandle) loadMyPage(); },[myHandle]);
const myLeadingHandles = leaderFollows.filter((f:any)=> f.following_handle===myHandle).map((f:any)=> f.follower_handle);
const myLeadingProfiles = profiles.filter((p:any)=> myLeadingHandles.includes(p.handle) && !isHidden(p.handle));
const mySupporterHandles = Array.from(new Set([...follows.filter((f:any)=> f.following_handle===myHandle).map((f:any)=> f.follower_handle), ...buyerFollows.filter((f:any)=> f.following_handle===myHandle).map((f:any)=> f.follower_handle)]));
const mySupporterProfiles = profiles.filter((p:any)=> mySupporterHandles.includes(p.handle) && p.handle!==myHandle && !isHidden(p.handle));
const myLeaderFollowHandles = leaderFollows.filter((f:any)=> f.follower_handle===myHandle).map((f:any)=> f.following_handle);
const myLeaderFollowProfiles = profiles.filter((p:any)=> myLeaderFollowHandles.includes(p.handle) && !isHidden(p.handle));
const circleFriendsAccepted = Array.from(new Set(circleInvites.filter((x:any)=> x.kind==="friend" && x.status==="accepted" && (x.from_handle===myHandle || x.to_handle===myHandle)).map((x:any)=> x.from_handle===myHandle ? x.to_handle : x.from_handle)));
const circleFamilyAccepted = Array.from(new Set(circleInvites.filter((x:any)=> x.kind==="family" && x.status==="accepted" && (x.from_handle===myHandle || x.to_handle===myHandle)).map((x:any)=> x.from_handle===myHandle ? x.to_handle : x.from_handle)));
const circleFriendsIncoming = circleInvites.filter((x:any)=> x.kind==="friend" && x.status==="pending" && x.to_handle===myHandle);
const circleFriendsOutgoing = circleInvites.filter((x:any)=> x.kind==="friend" && x.status==="pending" && x.from_handle===myHandle);
const circleFamilyIncoming = circleInvites.filter((x:any)=> x.kind==="family" && x.status==="pending" && x.to_handle===myHandle);
const circleFamilyOutgoing = circleInvites.filter((x:any)=> x.kind==="family" && x.status==="pending" && x.from_handle===myHandle);
const sendCircleInvite = async (rawHandle:string, kind:string)=>{ const clean = rawHandle.trim().toLowerCase().startsWith("@") ? rawHandle.trim().toLowerCase() : "@"+rawHandle.trim().toLowerCase(); if(clean===myHandle) return alert("That's you"); const { data: existingDB } = await supabase.from("circle_invites").select("*").eq("kind", kind).or(`and(from_handle.eq.${myHandle},to_handle.eq.${clean}),and(from_handle.eq.${clean},to_handle.eq.${myHandle})`).maybeSingle(); if(existingDB) return alert(existingDB.status==="accepted" ? "Already connected" : "Already invited - waiting for Accept"); const temp = {id: Date.now().toString(), from_handle: myHandle, to_handle: clean, kind, status: "pending"}; setCircleInvites(prev=>[...prev, temp]); const {data, error} = await supabase.from("circle_invites").upsert({from_handle: myHandle, to_handle: clean, kind, status: "pending"}, {onConflict: 'from_handle,to_handle,kind'}).select().single(); if(error){ setCircleInvites(prev=>prev.filter((x:any)=>x.id!==temp.id)); alert("Invite failed. Try again."); } else if(data) setCircleInvites(prev=>prev.map((x:any)=> x.id===temp.id ? data : x)); else alert("Invite sent to "+clean+" ⏳ They must Accept"); };
const respondCircleInvite = async (id:any, status:string)=>{ setCircleInvites(prev=>prev.map((x:any)=> x.id===id ? {...x, status} : x)); const {error} = await supabase.from("circle_invites").update({status}).eq("id", id); if(error) alert("Failed. Try again."); };
// ===== GAME$ ENGINE — LUDO / CHESS / CHECKERS =====
// ONLINE DEPENDENCIES: game_invites, games, game_bets, game_moves tables and trusted RPCs:
// game_create_and_lock_bets, game_roll_dice, game_apply_move, game_settle_pot,
// game_refund_bets, game_forfeit_player, game_sync_offline_event. These must validate auth,
// turn ownership, balances, winner and all-player offline settlement server-side.
const gameDbErrorText=(label:string,error:any)=>{
  const code=error?.code ? ` (code: ${error.code})` : "";
  const message=error?.message || String(error||"Unknown Supabase error");
  if(error?.code==="42P01") return `${label}: ${message}${code}. The referenced table does not exist.`;
  return `${label}: ${message}${code}`;
};
const GAME_TRACK:any[] = [
  [6,1],[6,2],[6,3],[6,4],[6,5],
  [5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],[0,8],
  [1,8],[2,8],[3,8],[4,8],[5,8],[6,8],
  [6,9],[6,10],[6,11],[6,12],[6,13],[6,14],[7,14],
  [8,13],[8,12],[8,11],[8,10],[8,9],[9,8],[10,8],[11,8],[12,8],[13,8],[14,8],
  [14,7],[14,6],[13,6],[12,6],[11,6],[10,6],[9,6],
  [8,5],[8,4],[8,3],[8,2],[8,1],[8,0],[7,0],[6,0]
];
const GAME_COLORS:any = {red:"#ff4444",green:"#00cc66",yellow:"#ffd700",blue:"#3399ff"};
const getLudoPlayerColor=(index:number,playerCount:number)=>{
  const order=playerCount===2?["red","yellow"]:playerCount===3?["red","green","yellow"]:["red","green","yellow","blue"];
  return order[index]||"red";
};
const getLudoPlayerColorMap=(players:string[])=>Object.fromEntries(players.map((handle:string,index:number)=>[handle,getLudoPlayerColor(index,players.length)]));
const gameMetal=(kind:string)=>kind==="gold"?"radial-gradient(circle at 30% 24%,#FFF8DC 0%,#FFD700 38%,#D4AF37 72%,#8B6914 100%)":"radial-gradient(circle at 30% 24%,#FFFFFF 0%,#E8E8E8 38%,#C0C0C0 72%,#808080 100%)";
const renderGameCoin=(kind:string, size="92%", king=false, selected=false, color?:string)=> (
  <div style={{width:size,height:size,borderRadius:"50%",boxSizing:"border-box",padding:"5%",display:"flex",alignItems:"center",justifyContent:"center",background:color?`radial-gradient(circle at 30% 24%,#fff 0%,${color} 48%,#333 100%)`:gameMetal(kind),border:`2px solid ${kind==="gold"?"#8B6914":"#666"}`,backgroundImage:`repeating-conic-gradient(from 0deg,${kind==="gold"?"#FFF1A8":"#FFFFFF"} 0deg 4deg,${kind==="gold"?"#B8860B":"#777"} 4deg 8deg),${color?`radial-gradient(circle at 30% 24%,#fff 0%,${color} 48%,#333 100%)`:gameMetal(kind)}`,boxShadow:`0 2px 4px #000b,inset 0 2px 3px #fff9,inset 0 -3px 5px #0008${selected?",0 0 0 3px #FFD700,0 0 12px #FFD700":""}`,outline:king&&kind==="gold"?"2px solid #FFD700":undefined,outlineOffset:king&&kind==="gold"?"-5px":undefined,transform:selected?"scale(1.08)":"scale(1)",position:"relative",flexShrink:0}}>
    <div style={{width:"78%",height:"78%",borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",position:"relative",background:color?`radial-gradient(circle at 30% 24%,#fff 0%,${color} 55%,#222 100%)`:gameMetal(kind),border:`1px solid ${kind==="gold"?"#FFF0A0":"#fff"}`,boxShadow:"inset 0 2px 5px #fff9,inset 0 -3px 5px #0006"}}>
      <span style={{fontSize:"clamp(14px,6vw,32px)",lineHeight:1,fontWeight:900,color:kind==="gold"?"#392600":"#252525",textShadow:"1px 1px 0 #fff7,-1px -1px 1px #0005"}}>{kind==="gold"?"₿":"$"}</span>
      {king&&<span style={{position:"absolute",top:kind==="gold"?"-25%":"-18%",left:kind==="gold"?"50%":undefined,right:kind==="gold"?undefined:"-12%",transform:kind==="gold"?"translateX(-50%)":undefined,fontSize:"clamp(9px,2.6vw,15px)",filter:"drop-shadow(0 1px 1px #000)"}}>👑</span>}
    </div>
    <div style={{position:"absolute",top:"8%",left:"13%",width:"34%",height:"17%",borderRadius:"50%",background:"#fff9",filter:"blur(2px)",transform:"rotate(-28deg)"}}/>
  </div>
);
const renderChessMetalPiece=(piece:string, selected=false, checked=false)=>{
  if(!piece)return null;
  const gold=piece===piece.toUpperCase(),fill=gold?"url(#chessGold)":"url(#chessSilver)",kind=piece.toLowerCase();
  const common={fill,stroke:"#00000055",strokeWidth:1.5,strokeLinejoin:"round" as const};
  return <svg viewBox="0 0 100 100" width="94%" height="94%" style={{overflow:"visible",filter:`drop-shadow(0 2px 2px #000b)${selected?" drop-shadow(0 0 7px #FFD700)":""}${checked?" drop-shadow(0 0 8px #f00)":""}`,transform:selected?"translateY(-4px) scale(1.1)":"none"}}>
    <defs><linearGradient id="chessGold" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#FFF8DC"/><stop offset=".38" stopColor="#FFD700"/><stop offset=".75" stopColor="#D4AF37"/><stop offset="1" stopColor="#8B6914"/></linearGradient><linearGradient id="chessSilver" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff"/><stop offset=".4" stopColor="#E8E8E8"/><stop offset=".75" stopColor="#C0C0C0"/><stop offset="1" stopColor="#808080"/></linearGradient></defs>
    {kind==="p"?<><circle cx="50" cy="24" r="12" {...common}/><path d="M39 39 Q50 32 61 39 L67 72 L33 72 Z" {...common}/></>:kind==="r"?<><path d="M31 18 H42 V29 H48 V18 H58 V29 H68 V18 H77 V42 H68 L73 72 H27 L32 42 H23 V18 Z" {...common}/></>:kind==="n"?<><path d="M27 72 L30 52 Q24 39 37 29 L34 18 Q49 19 59 31 Q75 36 73 58 L68 72 Z" {...common}/><circle cx="54" cy="35" r="2.5" fill="#222"/></>:kind==="b"?<><circle cx="50" cy="20" r="8" {...common}/><path d="M50 29 Q24 47 37 62 L29 72 H71 L63 62 Q76 47 50 29 Z" {...common}/><path d="M43 40 L57 53" stroke="#fff9" strokeWidth="4"/></>:kind==="q"?<><path d="M25 29 L37 40 L50 20 L63 40 L75 29 L68 70 H32 Z" {...common}/><circle cx="25" cy="24" r="5" {...common}/><circle cx="50" cy="14" r="5" {...common}/><circle cx="75" cy="24" r="5" {...common}/></>:<><path d="M45 12 H55 V27 H68 V37 H55 V48 H70 L75 72 H25 L30 48 H45 V37 H32 V27 H45 Z" {...common}/></>}
    <path d="M24 73 H76 L82 84 H18 Z" {...common}/><text x="50" y="82" textAnchor="middle" fontSize="12" fontWeight="900" fill={gold?"#3b2900":"#333"}>$</text>
  </svg>;
};
const gameActionStyle:any={background:"#D4AF37",color:"#171000",border:0,borderRadius:8,padding:"9px 10px",fontWeight:900,fontSize:11,flex:"1 1 28%",minWidth:0};
const renderPips=(n:number,small=false)=>{const patterns:any={0:[],1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};const dot=small?5:7;return <div style={{width:"100%",height:"100%",display:"grid",gridTemplateColumns:"repeat(3,1fr)",gridTemplateRows:"repeat(3,1fr)",gap:1,padding:2,boxSizing:"border-box",justifyItems:"center",alignItems:"center"}}>{Array.from({length:9},(_,i)=><i key={i} style={{width:dot,height:dot,maxWidth:"85%",maxHeight:"85%",borderRadius:"50%",background:(patterns[n]||[]).includes(i)?"#000000":"transparent"}}/>)}</div>;};
const dominoHalf=(n:number,small=false)=> <div style={{flex:1,minWidth:0,minHeight:0,display:"flex",alignItems:"center",justifyContent:"center",background:"#FFFFFF"}}>{renderPips(n,small)}</div>;
const gameBalance = Number((profiles.find((p:any)=>p.handle===myHandle)?.net_worth ?? profiles.find((p:any)=>p.handle===myHandle)?.total_worth) || 0);
const gameMaxPlayers = ["ludo","poker","dominoes"].includes(gameTab) ? 4 : 2;
const gameInvitesAccepted = gameInvites.filter((x:any)=>x.status==="accepted" && x.from_handle===myHandle).map((x:any)=>x.to_handle);
const gameInvitesPending = gameInvites.filter((x:any)=>x.from_handle===myHandle && x.status==="pending");
const gameName = ({ludo:"LUDO",chess:"CHESS",checkers:"CHECKERS",poker:"5-CARD POKER",dominoes:"DOMINOES",morris:"3 MEN\u2019S MORRIS"} as any)[gameTab] || "GAME";
const makeGameBoard = (type:string)=> {
  if(type==="ludo") return {pieces:{red:[-1,-1,-1,-1],green:[-1,-1,-1,-1],yellow:[-1,-1,-1,-1],blue:[-1,-1,-1,-1]}, turnIndex:0, colors:["red","green","yellow","blue"], placements:[], winner:null};
  if(type==="chess") return {squares:[["r","n","b","q","k","b","n","r"],Array(8).fill("p"),...Array.from({length:4},()=>Array(8).fill("")),Array(8).fill("P"),["R","N","B","Q","K","B","N","R"]],turn:"w",castling:{K:true,Q:true,k:true,q:true},enPassant:null,winner:null,selected:null,legal:[]};
  if(type==="poker") return {kind:"poker",phase:"draw",deck:[],discards:[],hands:{},turn:null,status:{}};
  if(type==="dominoes") return {kind:"dominoes",hands:{},boneyard:[],chain:[],leftEnd:null,rightEnd:null,passes:0,starter:null,firstMove:true,lastMove:"",status:{},winner:null};
  if(type==="morris") return {kind:"morris",squares:Array(9).fill(null),phase:"place",placed:{p1:0,p2:0},selected:null,markerPos:3,roundNumber:1,roundWinner:null,roundStarter:null,winner:null};
  return {squares:Array.from({length:8},(_,r)=>Array.from({length:8},(_,c)=>r<3 && (r+c)%2===1 ? "b" : r>4 && (r+c)%2===1 ? "r" : "")),turn:"r",selected:null,legal:[],winner:null};
};
// Cryptographically secure Fisher-Yates. No Math.random fallback and no predictable seed.
const cryptoRandomInt=(maxExclusive:number)=>{
  if(!Number.isInteger(maxExclusive)||maxExclusive<1) throw new Error("Invalid secure random range");
  if(typeof crypto==="undefined"||typeof crypto.getRandomValues!=="function") throw new Error("Secure crypto.getRandomValues is unavailable; game deal blocked.");
  const range=0x100000000,limit=range-(range%maxExclusive),v=new Uint32Array(1);
  do{crypto.getRandomValues(v);}while(v[0]>=limit);
  return v[0]%maxExclusive;
};
const cryptoShuffle=(arr:any[])=>{const a=arr.slice();for(let i=a.length-1;i>0;i--){const j=cryptoRandomInt(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;};
const pokerDeck=()=>cryptoShuffle(["♠","♥","♦","♣"].flatMap(s=>Array.from({length:13},(_,i)=>({r:i+2,s}))));
const pokerCardKey=(c:any)=>`${c?.s}:${c?.r}`;
const validatePokerBoard=(board:any,players:string[])=>{
  const suits=["♠","♥","♦","♣"],expected=new Set(suits.flatMap(s=>Array.from({length:13},(_,i)=>`${s}:${i+2}`))),seen=new Set<string>(),zones:any[]=[];
  if(!board||!board.hands||!Array.isArray(board.deck)||!Array.isArray(board.discards))return {ok:false,message:"Poker integrity: missing hands/deck/discards."};
  if(board.phase!=="draw"&&board.phase!=="showdown")return {ok:false,message:"Poker integrity: phase must remain draw or showdown."};
  for(const h of players){if(!Array.isArray(board.hands[h])||board.hands[h].length!==5)return {ok:false,message:`Poker integrity: ${h} must hold exactly 5 cards.`};}
  Object.values(board.hands).forEach((hand:any)=>{if(Array.isArray(hand))zones.push(...hand);});
  zones.push(...board.deck,...board.discards);
  for(const c of zones){if(!c||!suits.includes(c.s)||!Number.isInteger(c.r)||c.r<2||c.r>14)return {ok:false,message:"Poker integrity: invalid card found."};const key=pokerCardKey(c);if(seen.has(key))return {ok:false,message:`Poker integrity: duplicate card ${key}.`};seen.add(key);}
  if(zones.length!==52||seen.size!==52||[...expected].some(k=>!seen.has(k)))return {ok:false,message:`Poker integrity failed: ${zones.length}/52 cards accounted for.`};
  return {ok:true,message:""};
};
const dominoTileKey=(t:any)=>{const a=Number(t?.a),b=Number(t?.b);return `${Math.min(a,b)}|${Math.max(a,b)}`;};
const validateDominoBoard=(board:any,players:string[])=>{
  if(!board||!board.hands||!Array.isArray(board.boneyard)||!Array.isArray(board.chain))return {ok:false,message:"Domino integrity: missing hands/boneyard/chain."};
  for(const h of players)if(!Array.isArray(board.hands[h]))return {ok:false,message:`Domino integrity: missing hand for ${h}.`};
  const expected=new Set<string>();for(let a=0;a<=6;a++)for(let b=a;b<=6;b++)expected.add(`${a}|${b}`);
  const zones:any[]=[];Object.values(board.hands).forEach((hand:any)=>{if(Array.isArray(hand))zones.push(...hand);});zones.push(...board.chain,...board.boneyard);
  const seen=new Set<string>();for(const t of zones){if(!t||!Number.isInteger(Number(t.a))||!Number.isInteger(Number(t.b))||t.a<0||t.a>6||t.b<0||t.b>6)return {ok:false,message:"Domino integrity: invalid tile found."};const key=dominoTileKey(t);if(seen.has(key))return {ok:false,message:`Domino integrity: duplicate tile [${key}].`};seen.add(key);}
  if(zones.length!==28||seen.size!==28||[...expected].some(k=>!seen.has(k)))return {ok:false,message:`Domino integrity failed: ${zones.length}/28 tiles accounted for.`};
  return {ok:true,message:""};
};
const validateCardGameBoard=(type:string,board:any,players:string[])=>type==="poker"?validatePokerBoard(board,players):type==="dominoes"?validateDominoBoard(board,players):{ok:true,message:""};
const pokerCardLabel=(r:number)=>({14:"A",13:"K",12:"Q",11:"J",10:"10"} as any)[r]||String(r);
const evaluatePokerHand=(hand:any[])=>{
  const cards=(hand||[]).slice().sort((a:any,b:any)=>b.r-a.r),ranks=cards.map((c:any)=>Number(c.r));
  const counts:any={};ranks.forEach((r:number)=>counts[r]=(counts[r]||0)+1);
  const groups=Object.keys(counts).map(Number).sort((a,b)=>counts[b]-counts[a]||b-a);
  const flush=cards.every((c:any)=>c.s===cards[0]?.s);
  const unique=[...new Set(ranks)].sort((a:number,b:number)=>b-a);
  let straightHigh=0;
  if(unique.length===5&&unique[0]-unique[4]===4)straightHigh=unique[0];
  else if(unique.join(",")==="14,5,4,3,2")straightHigh=5;
  let category=0,values:number[]=[],name="High Card";
  if(flush&&straightHigh){category=8;values=[straightHigh];name="Straight Flush";}
  else if(counts[groups[0]]===4){category=7;values=[groups[0],groups[1]];name="Four of a Kind";}
  else if(counts[groups[0]]===3&&counts[groups[1]]===2){category=6;values=[groups[0],groups[1]];name="Full House";}
  else if(flush){category=5;values=ranks;name="Flush";}
  else if(straightHigh){category=4;values=[straightHigh];name="Straight";}
  else if(counts[groups[0]]===3){category=3;values=[groups[0],...groups.slice(1).sort((a,b)=>b-a)];name="Three of a Kind";}
  else if(counts[groups[0]]===2&&counts[groups[1]]===2){category=2;values=[Math.max(groups[0],groups[1]),Math.min(groups[0],groups[1]),groups.find((r:number)=>counts[r]===1)||0];name="Two Pair";}
  else if(counts[groups[0]]===2){category=1;values=[groups[0],...groups.filter((r:number)=>r!==groups[0]).sort((a,b)=>b-a)];name="One Pair";}
  else values=ranks;
  return {category,values,name};
};
const compareHands=(a:any,b:any)=>{
  const ar=Number(a?.category)||0,br=Number(b?.category)||0;
  if(ar!==br)return ar-br;
  const av=a?.values||[],bv=b?.values||[];
  for(let i=0;i<Math.max(av.length,bv.length);i++){const d=Number(av[i]||0)-Number(bv[i]||0);if(d)return d;}
  return 0;
};
const makePokerDeal=(players:string[])=>{const deck=pokerDeck(),hands:any={};players.forEach(h=>hands[h]=deck.splice(0,5));const board={kind:"poker",phase:"draw",deck,discards:[],hands,turn:players[0],status:Object.fromEntries(players.map(h=>[h,"Draw"]))};const check=validatePokerBoard(board,players);if(!check.ok)throw new Error(check.message);return board;};
const makeDominoDeal=(players:string[])=>{
  // Complete double-six set: 0|0 through 6|6, exactly 28 unique tiles.
  const tiles=cryptoShuffle(Array.from({length:7},(_,a)=>Array.from({length:7-a},(_,i)=>({a,b:a+i}))).flat());
  const hands:any={};players.forEach(h=>hands[h]=tiles.splice(0,7));
  // Guarantee the opening double-six is in a dealt hand without changing any hand/boneyard counts.
  const sixIndex=tiles.findIndex((t:any)=>t.a===6&&t.b===6);
  if(sixIndex>=0){const seat=cryptoRandomInt(players.length),handIndex=cryptoRandomInt(7),replacement=hands[players[seat]][handIndex];hands[players[seat]][handIndex]={a:6,b:6};tiles[sixIndex]=replacement;}
  let starter=players[0],startTile:any=null;
  for(const n of [6,5,4,3,2,1,0]){for(const h of players){const t=hands[h].find((x:any)=>x.a===n&&x.b===n);if(t){starter=h;startTile=t;break;}}if(startTile)break;}
  if(!startTile){let best=-1;for(const h of players)for(const t of hands[h])if(t.a+t.b>best){best=t.a+t.b;starter=h;startTile=t;}}
  const board={kind:"dominoes",hands,boneyard:tiles,chain:[],leftEnd:null,rightEnd:null,passes:0,starter,firstMove:true,drawnThisTurn:false,lastMove:"",status:Object.fromEntries(players.map(h=>[h,"Playing"])),winner:null,openingTile:{a:6,b:6}};
  const check=validateDominoBoard(board,players);if(!check.ok)throw new Error(check.message);return board;
};
const pokerNext=(players:string[],from:string,eligible:string[])=>{const i=players.indexOf(from);for(let n=1;n<=players.length;n++){const h=players[(i+n)%players.length];if(eligible.includes(h))return h;}return eligible[0]||from;};
const addGameLog = (message:string)=>setGameLog((prev:any)=>[...prev.slice(-39), message]);
const currentCardGameCheck=activeGame?.type==="poker"||activeGame?.type==="dominoes"?validateCardGameBoard(activeGame.type,gameBoard,activeGame.players||[]):{ok:true,message:""};
useEffect(()=>{
  if(activeGame&&["poker","dominoes"].includes(activeGame.type)&&!currentCardGameCheck.ok){
    const key=`${activeGame.id}:${currentCardGameCheck.message}`;
    if(gameIntegrityErrorRef.current!==key){gameIntegrityErrorRef.current=key;console.error("[GAME CARD INTEGRITY BLOCKED]",currentCardGameCheck.message);setGameLog((prev:any)=>[...prev.slice(-39),currentCardGameCheck.message]);}
  }else gameIntegrityErrorRef.current="";
},[activeGame?.id,activeGame?.type,currentCardGameCheck.ok,currentCardGameCheck.message]);
const gameSendOffline = async (payload:any, playersOverride?:string[])=>{
  const packet = JSON.stringify(payload);
  if(payload.type!=="GAME_PING"){
    const queue = JSON.parse(localStorage.getItem("game_offline_queue") || "[]");
    queue.push({...payload, from_handle:myHandle, queued_at:new Date().toISOString()});
    localStorage.setItem("game_offline_queue", JSON.stringify(queue));
    setGameOfflineQueue(queue);
  }
  const NC = getNearby();
  for(const player of (playersOverride || activeGame?.players || [])){
    if(player===myHandle) continue;
    const device = nearbyUsers.find((u:any)=>u.handle===player && u.paired && u.deviceId && !String(u.deviceId).startsWith("manual-"));
    if(NC && device?.deviceId){ try{ await NC.send({endpointId:device.deviceId,text:packet}); }catch(e){ console.log("GAME nearby send",e); } }
  }
};
const syncOfflineGames = async ()=>{
  const queue=JSON.parse(localStorage.getItem("game_offline_queue")||"[]");
  if(!queue.length)return;
  const remaining:any[]=[];
  for(const event of queue){
    const {data,error}=await supabase.rpc("game_sync_offline_event",{p_event:event});
    if(error || data===null || data===undefined || data===false || data?.settled===false) remaining.push(event);
    else if(event.type==="GAME_SETTLEMENT_PENDING" || event.type==="GAME_DRAW_REFUND"){
      const locks=JSON.parse(localStorage.getItem("game_offline_bets")||"{}");delete locks[event.gameId];localStorage.setItem("game_offline_bets",JSON.stringify(locks));
    }
  }
  localStorage.setItem("game_offline_queue",JSON.stringify(remaining));
  setGameOfflineQueue(remaining);
};
const loadGameInvites = async ()=>{
  const local = JSON.parse(localStorage.getItem("game_invites_offline") || "[]");
  try{
    const {data,error} = await supabase.from("game_invites").select("*").or(`from_handle.eq.${myHandle},to_handle.eq.${myHandle}`).order("created_at",{ascending:false});
    if(!error && data) setGameInvites([...data,...local.filter((x:any)=>!data.some((d:any)=>d.id===x.id))]);
    else setGameInvites(local);
  }catch{ setGameInvites(local); }
};
useEffect(()=>{ if(myHandle&&gameMode!=="local") loadGameInvites(); },[myHandle,gameMode]);
useEffect(()=>{if(gameMode==="local"&&["poker","dominoes"].includes(gameTab))setGameMode("online");},[gameMode,gameTab]);

const pollIncomingGame = async ()=>{
  if(!myHandle || activeGame?.status==="playing" || gameMode!=="online")return;
  const {data,error}=await supabase.from("games").select("*").contains("players",[myHandle]).eq("status","playing").order("created_at",{ascending:false}).limit(1).maybeSingle();
  if(!error&&data&&data.id!==activeGame?.id){
    const normalized={...data,type:data.type||data.game_type,game_type:data.game_type||data.type};
    setPendingLobbyGame(normalized);
  }
};
useEffect(()=>{
  if(!myHandle)return;
  const t=setInterval(()=>{if(simBlock==="games"&&gameMode==="online"){loadGameInvites();pollIncomingGame();}},5000);
  return ()=>clearInterval(t);
},[myHandle,circleTab,simBlock,gameMode,activeGame?.id]);
const sendGameUserSignal = async (handle:string,event:string,payload:any)=>{
  if(!handle)return;
  const ch=supabase.channel(`game-user-${handle}`);
  try{
    await new Promise<void>((resolve,reject)=>{
      ch.subscribe((status:string)=>{
        if(status==="SUBSCRIBED")resolve();
        else if(status==="CHANNEL_ERROR"||status==="TIMED_OUT"||status==="CLOSED")reject(new Error(`User channel ${status}`));
      });
    });
    const result=await ch.send({type:"broadcast",event,payload});
    if(result!=="ok")throw new Error(`Broadcast status: ${result}`);
  }catch(e){console.error("[GAME USER SIGNAL]",e);}
  try{await supabase.removeChannel(ch);}catch{}
};
const createSpecialGameInvite = async (raw:string,kind:"rematch"|"ludo_add",game:any,bet:number)=>{
  const clean=raw.trim().toLowerCase().startsWith("@")?raw.trim().toLowerCase():"@"+raw.trim().toLowerCase();
  if(!raw.trim()||clean===myHandle)return alert("Enter another player's @handle.");
  if((game.players||[]).includes(clean))return alert("Player is already in this game.");
  if((game.players||[]).length>=4)return alert("Game is full - 4 max.");
  if(gameInvites.some((x:any)=>x.from_handle===myHandle&&x.to_handle===clean&&x.status!=="declined"))return alert("Already invited bro");
  const mode=game.game_mode||gameMode;
  const row:any={game_type:kind==="ludo_add"?"ludo":(game.type||game.game_type||"ludo"),game_mode:mode,from_handle:myHandle,to_handle:clean,bet:Number(bet)||0,status:"pending"};
  if(mode==="online"){
    const {data,error}=await supabase.from("game_invites").insert(row).select().single();
    if(error||!data)return alert(gameDbErrorText("Invite failed",error||{message:"No invite returned"}));
    Object.assign(row,data);
  }else{
    row.id="gi_"+Date.now()+"_"+clean;row.created_at=new Date().toISOString();
    const local=JSON.parse(localStorage.getItem("game_invites_offline")||"[]");local.push(row);localStorage.setItem("game_invites_offline",JSON.stringify(local));
    const NC=getNearby();const peer=nearbyUsers.find((u:any)=>u.handle===clean&&u.paired&&u.deviceId&&!String(u.deviceId).startsWith("manual-"));
    if(NC&&peer?.deviceId)try{await NC.send({endpointId:peer.deviceId,text:JSON.stringify({type:"GAME_INVITE",invite:row})});}catch{}
  }
  setGameInvites((prev:any)=>[row,...prev.filter((x:any)=>x.id!==row.id)]);
  setSpecialGameInvites((prev:any)=>({...prev,[row.id]:{kind,gameId:game.id,bet:Number(bet)||0,handle:clean}}));
  const signal={invite:row,kind,gameId:game.id,game:{...game},result:gameResult||null};
  if(mode==="online")await sendGameUserSignal(clean,"game_special_invite",signal);
  else{
    const NC=getNearby();const peer=nearbyUsers.find((u:any)=>u.handle===clean&&u.paired&&u.deviceId&&!String(u.deviceId).startsWith("manual-"));
    if(NC&&peer?.deviceId)try{await NC.send({endpointId:peer.deviceId,text:JSON.stringify({type:"GAME_SPECIAL_INVITE",...signal})});}catch{}
  }
  alert(`Invite sent to ${clean} ⏳`);
};
const inviteLudoPlayer=async(raw:string)=>{
  if(!activeGame||activeGame.type!=="ludo"||activeGame.status!=="playing")return;
  if((activeGame.game_mode||gameMode)!=="online")return alert("The supplied game_add_player RPC requires an accepted Online Ludo invite.");
  if(activeGame.host_handle!==myHandle)return alert("Only the host can add a Ludo player.");
  if((activeGame.players||[]).length>=4)return alert("Game is full - 4 max.");
  await createSpecialGameInvite(raw,"ludo_add",activeGame,Number(activeGame.bets?.[0]?.amount)||0);
};
const sendGameInvite = async (raw:string)=>{
  const clean = raw.trim().toLowerCase().startsWith("@") ? raw.trim().toLowerCase() : "@"+raw.trim().toLowerCase();
  if(!raw.trim() || clean===myHandle) return;
  if(gamePlayers.includes(clean) || gameInvites.some((x:any)=>x.from_handle===myHandle && x.to_handle===clean && x.status!=="declined")) return alert("Already invited bro");
  const activeOutgoingCount=gameInvites.filter((x:any)=>x.from_handle===myHandle&&x.status!=="declined").length;
  if(1 + activeOutgoingCount >= gameMaxPlayers) return alert(["ludo","poker","dominoes"].includes(gameTab) ? `${gameTab} max 4 bro` : gameTab==="chess" ? "Chess max 2 bro" : gameTab==="morris" ? "Morris max 2 bro" : "Checkers max 2 bro");
  const row:any={id:"gi_"+Date.now()+"_"+clean,game_type:gameTab,game_mode:gameMode,from_handle:myHandle,to_handle:clean,bet:Number(gameBet)||0,status:"pending",created_at:new Date().toISOString()};
  if(gameMode==="online"){
    const {data,error}=await supabase.from("game_invites").insert({game_type:row.game_type,game_mode:row.game_mode,from_handle:row.from_handle,to_handle:row.to_handle,bet:row.bet,status:"pending"}).select().single();
    if(error) return alert(gameDbErrorText("Online invite failed",error));
    if(data) row.id=data.id;
    else return alert("Online invite failed: Supabase returned no invite row (no error code).");
  }else{
    const local=JSON.parse(localStorage.getItem("game_invites_offline")||"[]"); local.push(row); localStorage.setItem("game_invites_offline",JSON.stringify(local));
    const NC=getNearby();const peer=nearbyUsers.find((u:any)=>u.handle===clean&&u.paired&&u.deviceId&&!String(u.deviceId).startsWith("manual-"));
    if(NC&&peer?.deviceId){try{await NC.send({endpointId:peer.deviceId,text:JSON.stringify({type:"GAME_INVITE",invite:row})});}catch{}}
  }
  setGameInvites((prev:any)=>[...prev,row]); setGameInviteHandles((prev:any)=>[...prev,clean]);
};
const respondGameInvite = async (inv:any,status:string)=>{
  const next={...inv,status};
  setGameInvites((prev:any)=>prev.map((x:any)=>x.id===inv.id?next:x));
  if(inv.game_mode==="online"){
    const {error}=await supabase.from("game_invites").update({status}).eq("id",inv.id);
    if(error) alert("Invite response failed: "+error.message);
  }else{
    const local=JSON.parse(localStorage.getItem("game_invites_offline")||"[]"); localStorage.setItem("game_invites_offline",JSON.stringify(local.map((x:any)=>x.id===inv.id?next:x)));
    const NC=getNearby();const peer=nearbyUsers.find((u:any)=>u.handle===inv.from_handle&&u.paired&&u.deviceId&&!String(u.deviceId).startsWith("manual-"));
    if(NC&&peer?.deviceId){try{await NC.send({endpointId:peer.deviceId,text:JSON.stringify({type:"GAME_INVITE_RESPONSE",invite:next})});}catch{}}
  }
  if(status==="accepted"){
    addGameLog(`${inv.from_handle} accepted the ${String(inv.game_type).toUpperCase()} invite ✓`);
    if(pendingRematchInvite && pendingRematchInvite.invite?.id===inv.id){
      const meta=pendingRematchInvite;
      const players=Array.from(new Set([...(meta.game?.players||[]),myHandle]));
      const g={...meta.game,players,status:"finished"};
      const r={...(meta.result||{}),players,gameId:meta.gameId||meta.game?.id};
      setActiveGame(g);setGameResult(r);setGameBoard(g.board_state);setGamePlayers(players);setGamePot(Number(g.pot)||0);setGameMode(g.game_mode||"online");setGameTab(g.type||g.game_type||"ludo");setShowGameLobby(false);setPendingRematchInvite(null);
    }
  }
};
const getGameInviteText = (inv:any)=>`${inv.from_handle} wants you to join ${String(inv.game_type).toUpperCase()} with them — Accept / Decline`;
const clearConsumedGameInvites = async (players:string[], gameType:string, bet:number)=>{
  const participantHandles=Array.from(new Set((players||[]).filter(Boolean)));
  try{
    if(participantHandles.length>1){
      const {error}=await supabase.from("game_invites").delete()
        .in("from_handle",participantHandles).in("to_handle",participantHandles)
        .eq("game_type",gameType).eq("bet",bet).in("status",["pending","accepted"]);
      if(error) console.error("[GAME INVITE CLEANUP]",error);
    }
  }catch(e){console.error("[GAME INVITE CLEANUP]",e);}
  try{
    const local=JSON.parse(localStorage.getItem("game_invites_offline")||"[]");
    const remaining=local.filter((inv:any)=>!(
      participantHandles.includes(inv.from_handle)&&participantHandles.includes(inv.to_handle)&&
      inv.game_type===gameType&&Number(inv.bet||0)===Number(bet)&&["pending","accepted"].includes(inv.status)
    ));
    localStorage.setItem("game_invites_offline",JSON.stringify(remaining));
  }catch(e){console.log("Offline game invite cleanup failed",e);}
  setGameInvites([]);
};
const cancelGameInvite = async (inv:any)=>{
  try{
    if(inv.game_mode==="online" && !String(inv.id).startsWith("gi_")){
      const {error}=await supabase.from("game_invites").delete().eq("id",inv.id);
      if(error) return alert("Cancel invite failed: "+error.message);
    }else{
      const local=JSON.parse(localStorage.getItem("game_invites_offline")||"[]");
      localStorage.setItem("game_invites_offline",JSON.stringify(local.filter((x:any)=>x.id!==inv.id)));
    }
    setGameInvites((prev:any)=>prev.filter((x:any)=>x.id!==inv.id));
  }catch(e:any){alert("Cancel invite failed: "+(e?.message||String(e)));}
};
const clearAllOutgoingGameInvites = async ()=>{
  const outgoing=gameInvites.filter((x:any)=>x.from_handle===myHandle);
  for(const inv of outgoing) await cancelGameInvite(inv);
  setGameInvites((prev:any)=>prev.filter((x:any)=>x.from_handle!==myHandle));
};
const startGame = async ()=>{
  if(activeGame && activeGame.status==="playing") return alert("Game already running bro");
  try{
    const localMode=gameMode==="local";
    if(localMode&&!["ludo","chess","checkers","morris"].includes(gameTab))return alert("One-phone OFFLINE mode is only available for Chess, Checkers, Morris and Ludo.");
    const bet=localMode?0:Number(gameBet);
    if(!Number.isFinite(bet)||bet<0)return alert("Enter a valid bet bro");
    const players=localMode?(gameTab==="ludo"?Array.from({length:localLudoPlayerCount},(_,i)=>i===0?myHandle:"@player"+(i+1)):[myHandle,"@player2"]):[myHandle,...gameInvitesAccepted].slice(0,gameMaxPlayers);
    if(!localMode&&players.length<2)return alert("Invite at least one player bro");
    if(!localMode&&players.length>gameMaxPlayers)return alert(["ludo","poker","dominoes"].includes(gameTab)?`${gameTab} max 4 bro`:gameTab==="chess"?"Chess max 2 bro":gameTab==="morris"?"Morris max 2 bro":"Checkers max 2 bro");
    if(!localMode&&bet>gameBalance)return alert("Bet is higher than your $IM Worth balance bro");
    if(!localMode&&gameInvites.some((x:any)=>x.from_handle===myHandle&&x.status==="pending"))return alert("Wait for every invited player to Accept or Decline bro");
    const id="game_"+Date.now().toString(36)+"_"+Math.floor(Math.random()*1e6).toString(36)+"_"+myHandle.replace(/[^a-z0-9]/gi,"").slice(0,8);
    const pot=localMode?0:bet*players.length;
    let initialBoard:any;
    try{initialBoard=gameTab==="poker"?makePokerDeal(players):gameTab==="dominoes"?makeDominoDeal(players):makeGameBoard(gameTab);if(gameTab==="morris")initialBoard.roundStarter=players[0];}
    catch(e:any){console.error("Secure game deal failed",e);return alert(e?.message||"Secure shuffle unavailable bro — game deal blocked.");}
    const initialCheck=validateCardGameBoard(gameTab,initialBoard,players);
    if(!initialCheck.ok){console.error(initialCheck.message);return alert(initialCheck.message);}
    let game:any={id,type:gameTab,game_mode:gameMode,players,player_colors:getLudoPlayerColorMap(players),bets:players.map((handle:string)=>({handle,amount:bet,locked:gameMode==="offline"})),pot,turn_handle:players[0],board_state:initialBoard,status:"playing",host_handle:myHandle,winner_handle:null,created_at:new Date().toISOString()};
    if(localMode){
      if(gameTab==="ludo")game.player_colors=getLudoPlayerColorMap(players);
    }else if(gameMode==="online"){
      const {data,error}=await supabase.rpc("game_create_and_lock_bets",{p_game_id:id,p_game_type:gameTab,p_players:players,p_bet:bet,p_game_mode:"online",p_initial_board:game.board_state});
      if(error)return alert(gameDbErrorText("START GAME failed",error));
      if(!data)return alert("START GAME failed: game_create_and_lock_bets returned no game row (no error code). No balance was changed.");
      game={...game,...(Array.isArray(data)?data[0]:data),id};
      if(gameTab==="ludo")game.player_colors=getLudoPlayerColorMap(players);
      const serverBoardCheck=validateCardGameBoard(game.type,game.board_state,game.players||players);
      if(!serverBoardCheck.ok){console.error("Server returned invalid initial card game board",serverBoardCheck.message);return alert(serverBoardCheck.message+" Game start blocked.");}
    }else{
      if(gameTab==="ludo")game.player_colors=getLudoPlayerColorMap(players);
      const locks=JSON.parse(localStorage.getItem("game_offline_bets")||"{}");
      locks[id]={game_id:id,players,bet,pot,locked:true,confirmed:[myHandle],created_at:game.created_at};
      localStorage.setItem("game_offline_bets",JSON.stringify(locks));
      const q=JSON.parse(localStorage.getItem("game_offline_queue")||"[]");
      q.push({type:"GAME_START",game,from_handle:myHandle,queued_at:new Date().toISOString()});
      localStorage.setItem("game_offline_queue",JSON.stringify(q));setGameOfflineQueue(q);
    }
    if(!localMode)await clearConsumedGameInvites(players,gameTab,bet);
    clearPokerPending();setPokerFlipped(false);setDominoSelected(null);clearDominoPending();setDominoDrawnTileKey("");
    payoutSettledRef.current=null;setPayoutPending(false);setPayoutRetrying(false);
    setActiveGame(game);setGamePlayers(players);setGamePot(pot);setGameTurn(game.turn_handle);setGameBoard(game.board_state);setGameDice(null);setGameDiceRolling(false);setDiceAnim("idle");
    setGameLastSeen(Object.fromEntries(players.map((h:string)=>[h,Date.now()])));
    setGameLog([`${gameName} started • ${players.length} players${localMode?" • ONE PHONE • NO BETS":` • Pot $${pot.toFixed(2)}`}`]);
    setShowGameLobby(false);
    if(gameMode==="offline"){
      const NC=getNearby();if(NC){try{await NC.start({handle:myHandle});}catch{}}
      const packet=JSON.stringify({type:"GAME_START",game});
      for(const player of players.filter((h:string)=>h!==myHandle)){
        const peer=nearbyUsers.find((u:any)=>u.handle===player&&u.paired&&u.deviceId&&!String(u.deviceId).startsWith("manual-"));
        if(NC&&peer?.deviceId){try{await NC.send({endpointId:peer.deviceId,text:packet});}catch{}}
      }
    }
  }catch(e:any){console.error("Start Game failed",e);alert("Start Game failed: "+(e?.message||String(e)));}
};
const publishGameState = async (next:any, log:string):Promise<boolean>=>{
  if(activeGame?.game_mode==="local"){
    const nextBoard=next.board_state||gameBoard;
    const updated={...activeGame,...next,board_state:nextBoard,turn_handle:next.turn_handle||gameTurn,updated_at:new Date().toISOString()};
    setGameBoard(nextBoard);setActiveGame(updated);if(next.turn_handle!==undefined)setGameTurn(next.turn_handle);
    if(next.log)addGameLog(next.log);if(log)addGameLog(log);
    ludoMoveRollbackRef.current=null;
    return true;
  }
  const cardGame=!!activeGame&&["poker","dominoes"].includes(activeGame.type);
  const nextBoard=next.board_state||gameBoard;
  if(cardGame){
    const check=validateCardGameBoard(activeGame.type,nextBoard,activeGame.players||[]);
    if(!check.ok){console.error("[GAME PUBLISH BLOCKED]",check.message);addGameLog(check.message);alert(check.message+" Move blocked.");return false;}
    const updated={...activeGame,...next,board_state:nextBoard,turn_handle:next.turn_handle||gameTurn,updated_at:new Date().toISOString()};
    if(gameMode==="online"){
      const {error}=await supabase.rpc("game_apply_move",{p_game_id:updated.id,p_actor:myHandle,p_board_state:updated.board_state,p_turn_handle:updated.turn_handle,p_move:next.last_move||{}});
      if(error){console.error("Secure game move rejected",error);alert("Move not accepted by server: "+error.message);return false;}
      try{await gameChannel?.send({type:"broadcast",event:"game_move",payload:{board:updated.board_state,turn_handle:updated.turn_handle,log,handle:myHandle}});}catch{}
    }else await gameSendOffline({type:"GAME_MOVE",gameId:updated.id,board:updated.board_state,turn_handle:updated.turn_handle,log,handle:myHandle});
    setActiveGame(updated);setGameBoard(updated.board_state);setGameTurn(updated.turn_handle);addGameLog(log);return true;
  }
  // Chess updates locally first, then confirms the move with the server.
  const updated={...activeGame,...next,board_state:nextBoard,turn_handle:next.turn_handle||gameTurn,updated_at:new Date().toISOString()};
  if(activeGame?.type==="chess"){
    setActiveGame(updated);setGameBoard(updated.board_state);setGameTurn(updated.turn_handle);addGameLog(log);
    if(gameMode==="online"){
      const {error}=await supabase.rpc("game_apply_move",{p_game_id:updated.id,p_actor:myHandle,p_board_state:updated.board_state,p_turn_handle:updated.turn_handle,p_move:next.last_move||{}});
      if(error){console.error("Secure chess move rejected",error);alert("Move not accepted by server: "+error.message);setGameBoard(gameBoard);return false;}
      try{await gameChannel?.send({type:"broadcast",event:"game_move",payload:{board:updated.board_state,turn_handle:updated.turn_handle,log,handle:myHandle}});}catch{}
    }else{
      await gameSendOffline({type:"GAME_MOVE",gameId:updated.id,board:updated.board_state,turn_handle:updated.turn_handle,log,handle:myHandle});
    }
    return true;
  }
  // Keep the existing publish behaviour for Ludo and Checkers, but roll Ludo back atomically on server rejection.
  const ludoSnapshot=activeGame?.type==="ludo"?(ludoMoveRollbackRef.current||{board:activeGame.board_state||gameBoard,turn:activeGame.turn_handle||gameTurn,dice:gameDice,selected:gameSelectedPiece}):null;
  setActiveGame(updated);setGameBoard(updated.board_state);setGameTurn(updated.turn_handle);addGameLog(log);
  if(gameMode==="online"){
    let moveError:any=null;
    try{
      const response=await supabase.rpc("game_apply_move",{p_game_id:updated.id,p_actor:myHandle,p_board_state:updated.board_state,p_turn_handle:updated.turn_handle,p_move:next.last_move||{}});
      moveError=response.error;
    }catch(e:any){moveError=e;}
    if(moveError){
      if(ludoSnapshot){setGameBoard(ludoSnapshot.board);setGameTurn(ludoSnapshot.turn);setGameDice(ludoSnapshot.dice);setGameSelectedPiece(ludoSnapshot.selected);setActiveGame((prev:any)=>prev?({...prev,board_state:ludoSnapshot.board,turn_handle:ludoSnapshot.turn}):prev);ludoMoveRollbackRef.current=null;}
      console.error("Secure game move rejected",moveError);alert("Move not accepted by server: "+(moveError.message||String(moveError)));return false;
    }
    ludoMoveRollbackRef.current=null;
    try{await gameChannel?.send({type:"broadcast",event:"game_move",payload:{board:updated.board_state,turn_handle:updated.turn_handle,log,handle:myHandle}});}catch{}
  }else{
    ludoMoveRollbackRef.current=null;
    await gameSendOffline({type:"GAME_MOVE",gameId:updated.id,board:updated.board_state,turn_handle:updated.turn_handle,log,handle:myHandle});
  }
  return true;
};
const clearPokerPending=()=>{
  setPokerPending(null);setPokerPendingSource(null);setPokerDrawArmed(false);setPokerReplaceMode(false);setPokerDeckLocal(null);setPokerDiscardsLocal(null);
};
const pokerLeave=()=>{
  if(pokerPending===null)return;
  setPokerPending(null);setPokerPendingSource(null);setPokerReplaceMode(false);setPokerDrawArmed(false);setPokerDeckLocal(null);setPokerDiscardsLocal(null);
};
const pokerTakeDeck=()=>{
  if(pokerPending!==null)return alert("Decide on this card first bro - PA$$ or DRAW");
  if(gameTurn!==myHandle)return alert("Wait for your turn bro");
  const deck=Array.isArray(gameBoard?.deck)?gameBoard.deck.slice():[];
  if(!deck.length)return alert("The face-down deck is empty bro");
  const card=deck.pop();setPokerDeckLocal(deck);setPokerPending(card);setPokerPendingSource("deck");setPokerDrawArmed(false);setPokerReplaceMode(false);
};
const pokerTakeFaceup=()=>{
  if(pokerPending!==null)return alert("Decide first bro - PA$$ or DRAW");
  if(gameTurn!==myHandle)return alert("Wait for your turn bro");
  const discards=Array.isArray(gameBoard?.discards)?gameBoard.discards.slice():[];
  if(!discards.length)return alert("No face-up card bro");
  const card=discards.pop();setPokerDiscardsLocal(discards);setPokerPending(card);setPokerPendingSource("faceup");setPokerDrawArmed(false);setPokerReplaceMode(false);
};
const pokerPass=async()=>{
  if(activeGame?.status!=="playing"||gameTurn!==myHandle||!activeGame||activeGame.type!=="poker"||pokerPending===null||!pokerDrawArmed||!pokerReplaceMode)return;
  const hadPending=true;
  const players=activeGame.players||[],next=pokerNext(players,myHandle,players);
  const b=JSON.parse(JSON.stringify(gameBoard));
  if(hadPending){
    if(pokerPendingSource==="deck")b.deck=(pokerDeckLocal||[]).slice();
    if(pokerPendingSource==="faceup")b.discards=(pokerDiscardsLocal||[]).slice();
    b.discards.push(pokerPending);
  }
  b.phase="draw";b.turn=next;
  const integrity=validatePokerBoard(b,players);if(!integrity.ok)return alert(integrity.message);
  const ok=await publishGameState({board_state:b,turn_handle:next,last_move:{action:"pass",revealed:hadPending}},hadPending?`${myHandle} passed a card face-up`:`${myHandle} passed`);
  if(!ok)return;
  clearPokerPending();
  if(b.deck.length===0){
    b.phase="showdown";
    const live=(activeGame.players||[]).filter((h:string)=>!(b.folded||[]).includes(h));
    const ranked=live.map((h:string)=>({handle:h,...evaluatePokerHand(b.hands[h])}));
    ranked.sort((x:any,y:any)=>compareHands(y,x));
    if(!ranked.length){addGameLog("Poker showdown: no live players.");return;}
    b.results=ranked;
    const top=ranked.filter((x:any)=>compareHands(x,ranked[0])===0);
    const showdownOk=await publishGameState({board_state:b,turn_handle:gameTurn,last_move:{action:"showdown"}},`Showdown: ${ranked.map((x:any)=>`${x.handle}: ${x.name}`).join(" | ")}`);
    if(!showdownOk)return;
    if(top.length===1)await finishGame(top[0].handle,"poker-showdown",b);
    else if(top.length>1)addGameLog(`Exact poker tie - ${top.map((x:any)=>x.handle).join(", ")}`);
  }
};
const pokerDraw=()=>{
  if(activeGame?.status!=="playing"||gameTurn!==myHandle)return;
  if(pokerPending===null)return alert("Tap the face-down pile or face-up pile first bro");
  setPokerReplaceMode(true);setPokerDrawArmed(true);
};
const pokerSwapCard=async(index:number)=>{
  if(activeGame?.status!=="playing"||!pokerReplaceMode||!pokerDrawArmed||pokerPending===null||gameTurn!==myHandle||!activeGame||activeGame.type!=="poker")return;
  const b=JSON.parse(JSON.stringify(gameBoard)),hand=b.hands?.[myHandle]||[];
  if(index<0||index>=hand.length||hand.length!==5)return;
  if(pokerPendingSource==="deck")b.deck=(pokerDeckLocal||[]).slice();
  if(pokerPendingSource==="faceup")b.discards=(pokerDiscardsLocal||[]).slice();
  const old=hand[index];hand[index]=pokerPending;b.discards.push(old);b.phase="draw";
  const next=pokerNext(activeGame.players||[],myHandle,activeGame.players||[]);b.turn=next;
  const integrity=validatePokerBoard(b,activeGame.players||[]);if(!integrity.ok)return alert(integrity.message);
  const ok=await publishGameState({board_state:b,turn_handle:next,last_move:{action:"draw_swap",index}},`${myHandle} replaced card ${index+1} • turn passed`);
  if(!ok)return;
  clearPokerPending();
  if(b.deck.length===0){
    b.phase="showdown";
    const live=(activeGame.players||[]).filter((h:string)=>!(b.folded||[]).includes(h));
    const ranked=live.map((h:string)=>({handle:h,...evaluatePokerHand(b.hands[h])}));
    ranked.sort((x:any,y:any)=>compareHands(y,x));
    if(!ranked.length){addGameLog("Poker showdown: no live players.");return;}
    b.results=ranked;
    const top=ranked.filter((x:any)=>compareHands(x,ranked[0])===0);
    const showdownOk=await publishGameState({board_state:b,turn_handle:gameTurn,last_move:{action:"showdown"}},`Showdown: ${ranked.map((x:any)=>`${x.handle}: ${x.name}`).join(" | ")}`);
    if(!showdownOk)return;
    if(top.length===1)await finishGame(top[0].handle,"poker-showdown",b);
    else if(top.length>1)addGameLog(`Exact poker tie - ${top.map((x:any)=>x.handle).join(", ")}`);
  }
};
const dominoPlayable=(tile:any,side:string,b:any)=>{
  if(!tile)return false;if(b.firstMove)return tile.a===6&&tile.b===6;
  return side==="left"?(tile.a===b.leftEnd||tile.b===b.leftEnd):(tile.a===b.rightEnd||tile.b===b.rightEnd);
};
const clearDominoPending=()=>{setDominoPending(null);setDominoPendingSource(null);setDominoDrawArmed(false);setDominoReplaceMode(false);setDominoBoneyardLocal(null);setDominoSelected(null);};
const dominoDraw=()=>{
  if(!activeGame||activeGame.status!=="playing"||activeGame.type!=="dominoes"||gameTurn!==myHandle)return;
  if(dominoPending!==null)return alert("Decide on this tile first bro — DRAW or LEAVE.");
  const yard=Array.isArray(gameBoard?.boneyard)?gameBoard.boneyard.slice():[];
  if(!yard.length)return alert("Boneyard empty bro.");
  const tile=yard.pop();if(!tile)return;
  setDominoBoneyardLocal(yard);setDominoPending(tile);setDominoPendingSource("boneyard");setDominoDrawArmed(false);setDominoReplaceMode(false);setDominoSelected(null);
};
const dominoLeave=()=>{
  if(dominoPending===null)return;
  // The board was never published with the tile removed, so clearing local state returns it to its original pile.
  setDominoPending(null);setDominoPendingSource(null);setDominoDrawArmed(false);setDominoReplaceMode(false);setDominoBoneyardLocal(null);setDominoSelected(null);
};
const dominoArmDraw=()=>{
  if(!activeGame||activeGame.status!=="playing"||gameTurn!==myHandle||dominoPending===null)return;
  setDominoDrawArmed(true);setDominoReplaceMode(true);
};
const dominoMove=async(side:string)=>{
  if(!activeGame||activeGame.status!=="playing"||activeGame.type!=="dominoes"||gameTurn!==myHandle)return;
  const integrity=validateDominoBoard(gameBoard,activeGame.players||[]);if(!integrity.ok){console.error(integrity.message);addGameLog(integrity.message);return;}
  const b=JSON.parse(JSON.stringify(gameBoard)),hand=b.hands[myHandle]||[];
  let tile:any=null,fromHand=false,handIndex=-1;
  if(b.firstMove&&dominoPending===null&&dominoSelected!==null){handIndex=dominoSelected;tile=hand[handIndex];fromHand=true;}
  else {if(dominoPending===null||!dominoDrawArmed||!dominoReplaceMode)return;tile=dominoPending;}
  if(!tile)return;
  if(b.firstMove){if(tile.a!==6||tile.b!==6)return alert("Play the Double Six bro.");}
  else if(!dominoPlayable(tile,side,b))return alert(side==="left"?"Does not match top tail bro":"Does not match bottom tail bro");
  if(fromHand)hand.splice(handIndex,1);
  else if(dominoPendingSource==="boneyard")b.boneyard=(dominoBoneyardLocal||[]).slice();
  if(b.firstMove){b.chain=[{...tile,side:"centre",vertical:false,flip:false,horizontal:true}];b.leftEnd=6;b.rightEnd=6;b.firstMove=false;}
  else if(side==="left"){
    const match=b.leftEnd,far=tile.a===match?tile.b:tile.a;
    b.chain.unshift({...tile,side:"left",vertical:true,horizontal:false,flip:tile.a===match});b.leftEnd=far;
  }else{
    const match=b.rightEnd,far=tile.a===match?tile.b:tile.a;
    b.chain.push({...tile,side:"right",vertical:true,horizontal:false,flip:tile.b===match});b.rightEnd=far;
  }
  b.passes=0;b.drawnThisTurn=false;b.status[myHandle]="Playing";b.lastMove=`${myHandle} played [${tile.a}|${tile.b}] on ${b.chain.length===1?"CENTRE":side==="left"?"TOP TAIL":"BOTTOM TAIL"} • Top ${b.leftEnd} • Bottom ${b.rightEnd}`;
  const next=pokerNext(activeGame.players,myHandle,activeGame.players);
  const ok=await publishGameState({board_state:b,turn_handle:next,last_move:{action:"domino-play",tile,side}},b.lastMove);if(!ok)return;
  clearDominoPending();setDominoDrawnTileKey("");
  if(hand.length===0)await finishGame(myHandle,"domino-out");
};
const finishGame = async (winner:string,reason:string,boardOverride?:any)=>{
  if(!activeGame||activeGame.status!=="playing")return;
  const finishedGame=activeGame;
  const finalBoard=boardOverride||gameBoard||finishedGame.board_state;
  const pot=finishedGame.game_mode==="local"?0:Number(finishedGame.pot||gamePot||0);
  let payoutFailed=false;
  if(finishedGame.game_mode==="local"){
    const ended={...finishedGame,board_state:finalBoard,status:"finished",winner_handle:winner,finish_reason:reason,pot:0};
    const placements=finalBoard?.placements||[];
    const result={winner,pot:0,reason,gameType:finishedGame.type||finishedGame.game_type,bet:0,players:[...(finishedGame.players||[])],gameId:finishedGame.id,placements};
    setActiveGame(ended);setGameBoard(finalBoard);setGameResult(result);setGameTurn("");setRematchVotes({});setShowRematchBet(false);setOpponentLeft(false);setPayoutPending(false);
    addGameLog(`${displayGamePlayer(winner)} WON • LOCAL GAME`);
    return;
  }
  if(finishedGame.game_mode==="online"&&pot>0&&payoutSettledRef.current!==String(finishedGame.id)&&payoutSettledRef.current!=="pending:"+String(finishedGame.id)){
    payoutSettledRef.current="pending:"+String(finishedGame.id);
    try{
      const {error}=await supabase.rpc("game_settle_pot",{p_game_id:finishedGame.id,p_winner_handle:winner,p_reason:reason});
      if(error){payoutFailed=true;payoutSettledRef.current=null;console.error("Payout pending",error);}
      else payoutSettledRef.current=String(finishedGame.id);
    }catch(e){payoutFailed=true;payoutSettledRef.current=null;console.error("Payout pending",e);}
  }else if(finishedGame.game_mode==="online"&&pot>0&&payoutSettledRef.current==="pending:"+String(finishedGame.id)){
    payoutFailed=true;
  }else if(finishedGame.game_mode==="offline"&&pot>0){
    const q=JSON.parse(localStorage.getItem("game_offline_queue")||"[]");
    if(!q.some((x:any)=>x.type==="GAME_SETTLEMENT_PENDING"&&String(x.gameId)===String(finishedGame.id))){
      q.push({type:"GAME_SETTLEMENT_PENDING",gameId:finishedGame.id,winner,pot,players:finishedGame.players,reason,confirmed:[myHandle],created_at:new Date().toISOString()});
      localStorage.setItem("game_offline_queue",JSON.stringify(q));setGameOfflineQueue(q);
    }
    const NC=getNearby();const packet=JSON.stringify({type:"GAME_SETTLEMENT_PENDING",gameId:finishedGame.id,winner,pot,players:finishedGame.players,reason});
    for(const player of (finishedGame.players||[]).filter((h:string)=>h!==myHandle)){const peer=nearbyUsers.find((u:any)=>u.handle===player&&u.paired&&u.deviceId&&!String(u.deviceId).startsWith("manual-"));if(NC&&peer?.deviceId){try{await NC.send({endpointId:peer.deviceId,text:packet});}catch{}}}
  }
  try{await clearConsumedGameInvites(finishedGame.players||[],finishedGame.type||finishedGame.game_type,Number(finishedGame.bets?.[0]?.amount??gameBet));}catch(e){console.error("Invite cleanup after finish failed",e);}
  const ended={...finishedGame,board_state:finalBoard,status:"finished",winner_handle:winner,finish_reason:reason,payout_pending:payoutFailed};
  const result={winner,pot,reason,gameType:finishedGame.type||finishedGame.game_type,bet:Number(finishedGame.bets?.[0]?.amount??gameBet)||0,players:[...(finishedGame.players||[])],gameId:finishedGame.id,placements:finalBoard?.placements||[],payoutPending:payoutFailed};
  const packet={type:"GAME_FINISHED",gameId:finishedGame.id,game:ended,result,handle:myHandle};
  const otherPlayers=(finishedGame.players||[]).filter((h:string)=>h!==myHandle);
  if(finishedGame.game_mode==="online"){
    try{await gameChannel?.send({type:"broadcast",event:"game_finished",payload:{game:ended,result}});}catch{}
    for(const player of otherPlayers){try{await sendGameUserSignal(player,"game_finished",{game:ended,result,gameId:finishedGame.id});}catch{}}
  }else await gameSendOffline({type:"GAME_FINISHED",gameId:finishedGame.id,game:ended,result,handle:myHandle},otherPlayers);
  setActiveGame(ended);setGameBoard(finalBoard);setGameResult(result);setGameTurn("");setRematchVotes({});setRematchBetInput(String(result.bet));setShowRematchBet(false);setOpponentLeft(false);setPayoutPending(payoutFailed);
  addGameLog(payoutFailed?`🏆 ${winner} WINS • Payout pending`:`🏆 ${winner} WINS $${pot.toFixed(2)} • ${finishedGame.game_mode==="online"?"Paid to $IM Worth ✓":"📡 IOU — pending confirmation"}`);
};
const retryGamePayout=async()=>{
  if(!activeGame||activeGame.status!=="finished"||!gameResult||!payoutPending||payoutRetrying)return;
  if(payoutSettledRef.current===String(activeGame.id)){setPayoutPending(false);return;}
  setPayoutRetrying(true);
  payoutSettledRef.current="pending:"+String(activeGame.id);
  try{
    const {error}=await supabase.rpc("game_settle_pot",{p_game_id:activeGame.id,p_winner_handle:gameResult.winner,p_reason:gameResult.reason||"ludo"});
    if(error){payoutSettledRef.current=null;alert("Payout still pending: "+(error.message||String(error)));}
    else{payoutSettledRef.current=String(activeGame.id);setPayoutPending(false);setActiveGame((prev:any)=>prev?({...prev,payout_pending:false}):prev);setGameResult((prev:any)=>prev?({...prev,payoutPending:false}):prev);addGameLog("Payout confirmed ✓");}
  }catch(e:any){payoutSettledRef.current=null;alert("Payout still pending: "+(e?.message||String(e)));}
  finally{setPayoutRetrying(false);}
};
const startRematchGame = async (players:string[],bet:number)=>{
  if(!activeGame||!gameResult||!Array.isArray(players)||players.length<2)return;
  const type=gameResult.gameType||activeGame.type;
  const id="rematch_"+String(activeGame.id)+"_"+Number(bet).toFixed(2).replace(".","_");
  const pot=bet*players.length;
  let board:any;
  try{board=type==="poker"?makePokerDeal(players):type==="dominoes"?makeDominoDeal(players):makeGameBoard(type);if(type==="morris")board.roundStarter=players[0];}
  catch(e:any){return alert(e?.message||"Could not create a fresh rematch board.");}
  const game:any={id,type,game_type:type,game_mode:activeGame.game_mode||gameMode,players,player_colors:type==="ludo"?{...(activeGame.player_colors||getLudoPlayerColorMap(players))}:getLudoPlayerColorMap(players),bets:players.map((handle:string)=>({handle,amount:bet,locked:(activeGame.game_mode||gameMode)==="offline"})),pot,turn_handle:type==="dominoes"?board.starter:players[0],board_state:board,status:"playing",host_handle:myHandle,winner_handle:null,created_at:new Date().toISOString()};
  if((activeGame.game_mode||gameMode)==="online"){
    const {data,error}=await supabase.rpc("game_create_and_lock_bets",{p_game_id:id,p_game_type:type,p_players:players,p_bet:bet,p_game_mode:"online",p_initial_board:board});
    if(error||!data){
      const {data:existing}=await supabase.from("games").select("*").eq("id",id).maybeSingle();
      if(!existing)return alert(gameDbErrorText("REMATCH start failed",error||{message:"No game returned"}));
      Object.assign(game,existing,{id});
    }else Object.assign(game,(Array.isArray(data)?data[0]:data),{id});
    if(type==="ludo")game.player_colors={...(activeGame.player_colors||getLudoPlayerColorMap(players))};
  }else{
    if(type==="ludo")game.player_colors={...(activeGame.player_colors||getLudoPlayerColorMap(players))};
    const locks=JSON.parse(localStorage.getItem("game_offline_bets")||"{}");locks[id]={game_id:id,players,bet,pot,locked:true,confirmed:[myHandle],created_at:game.created_at};localStorage.setItem("game_offline_bets",JSON.stringify(locks));
  }
  payoutSettledRef.current=null;setPayoutPending(false);setPayoutRetrying(false);
  setGameResult(null);setRematchVotes({});setShowRematchBet(false);setOpponentLeft(false);
  setActiveGame(game);setGameBoard(game.board_state);setGamePlayers(players);setGamePot(pot);setGameTurn(game.turn_handle);setGameTab(type);setGameMode(game.game_mode);setGameDice(null);setGameDiceRolling(false);setDiceAnim("idle");setGameSelectedPiece(null);ludoPassPendingRef.current=null;ludoMoveRollbackRef.current=null;clearLudoDiceAnimation();clearPokerPending();setPokerFlipped(false);setDominoSelected(null);clearDominoPending();setDominoDrawnTileKey("");setShowGameLobby(false);
  if(game.game_mode==="offline")await gameSendOffline({type:"GAME_START",game},players);
  else try{await gameChannel?.send({type:"broadcast",event:"game_state",payload:{game}});}catch{}
};
const castRematchVote = async (bet:number)=>{
  if(!gameResult||!activeGame||activeGame.game_mode==="local")return;
  if(!Number.isFinite(bet)||bet<0)return alert("Enter a valid rematch bet.");
  const vote={type:"GAME_REMATCH_VOTE",gameId:activeGame.id,handle:myHandle,bet};
  const next={...rematchVotes,[myHandle]:bet};setRematchVotes(next);
  if((activeGame.game_mode||gameMode)==="online")try{await gameChannel?.send({type:"broadcast",event:"game_rematch_vote",payload:vote});}catch{}
  else await gameSendOffline(vote,gameResult.players||activeGame.players||[]);
  const players=gameResult.players||activeGame.players||[];
  const all=players.length>0&&players.every((h:string)=>Number.isFinite(Number(next[h])));
  const bets=players.map((h:string)=>Number(next[h]));
  if(all&&bets.every((b:number)=>b===bets[0]))await startRematchGame(players,bets[0]);
};
const receiveRematchVote = async (payload:any)=>{
  if(!payload||payload.gameId!==activeGame?.id||!gameResult)return;
  const next={...rematchVotes,[payload.handle]:Number(payload.bet)};setRematchVotes(next);
  const players=gameResult.players||activeGame.players||[];
  if(players.length>0&&players.every((h:string)=>Number.isFinite(Number(next[h])))){
    const bets=players.map((h:string)=>Number(next[h]));
    if(bets.every((b:number)=>b===bets[0]))await startRematchGame(players,bets[0]);
  }
};
const replayFinishedGame=async()=>{
  if(!activeGame||activeGame.status!=="finished"||!gameResult)return;
  const players=[...(gameResult.players||activeGame.players||[])];
  if(activeGame.game_mode==="local"){
    const board=makeGameBoard("ludo");
    board.placements=[];
    const fresh={...activeGame,id:"local_replay_"+Date.now(),type:activeGame.type||"ludo",game_type:activeGame.type||"ludo",players,player_colors:{...(activeGame.player_colors||getLudoPlayerColorMap(players))},board_state:board,turn_handle:players[0],status:"playing",winner_handle:null,finish_reason:null,pot:0,bets:[]};
    setGameResult(null);setPayoutPending(false);setPayoutRetrying(false);payoutSettledRef.current=null;setActiveGame(fresh);setGameBoard(board);setGamePlayers(players);setGamePot(0);setGameTurn(players[0]);setGameDice(null);setGameDiceRolling(false);setDiceAnim("idle");setGameSelectedPiece(null);setRematchVotes({});setGameLog(["LUDO replay started • same players • same colours • LOCAL • NO BETS"]);setShowGameLobby(false);ludoPassPendingRef.current=null;ludoMoveRollbackRef.current=null;clearLudoDiceAnimation();
    return;
  }
  const bet=Number(gameResult.bet)||0;
  await castRematchVote(bet);
};
const leaveFinishedGame = async ()=>{
  if(!activeGame||activeGame.status!=="finished")return;
  if(activeGame.game_mode==="local"){
    clearLudoDiceAnimation();setGameResult(null);setPayoutPending(false);setPayoutRetrying(false);setActiveGame(null);setGameBoard(null);setGameTurn("");setGamePlayers([]);setGamePot(0);setShowGameLobby(true);setGameDice(null);setGameSelectedPiece(null);setGameLog([]);setRematchVotes({});setOpponentLeft(false);return;
  }
  const packet={type:"GAME_RESULT_LEFT",gameId:activeGame.id,handle:myHandle};
  if((activeGame.game_mode||gameMode)==="online")try{await gameChannel?.send({type:"broadcast",event:"game_result_left",payload:packet});}catch{}
  else await gameSendOffline(packet,activeGame.players||[]);
  setGameResult(null);setPayoutPending(false);setPayoutRetrying(false);setActiveGame(null);setGameBoard(null);setGameTurn("");setGamePlayers([]);setShowGameLobby(true);setGameDice(null);setGameSelectedPiece(null);clearPokerPending();setPokerFlipped(false);setDominoSelected(null);setGameLog([]);setRematchVotes({});setOpponentLeft(false);setGameInvites(prev=>prev.filter((inv:any)=>inv.game_id!==activeGame.id));
};
// ===== THREE MEN'S MORRIS — three pieces per player, line-only sliding =====
const MORRIS_LINES:number[][]=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const MORRIS_LINKS:number[][]=[[0,1],[1,2],[3,4],[4,5],[6,7],[7,8],[0,3],[3,6],[1,4],[4,7],[2,5],[5,8],[0,4],[4,8],[2,4],[4,6]];
const morrisRoundWinner=(squares:any[],players:string[])=>players.find((h:string)=>MORRIS_LINES.some(line=>line.every((i:number)=>squares[i]===h)))||null;
const morrisBoardIntegrity=(board:any,players:string[])=>{
  if(!board||!Array.isArray(board.squares)||board.squares.length!==9||!board.placed||!players||players.length!==2)return {ok:false,message:"Morris board state is incomplete."};
  const counts=players.map((h:string)=>board.squares.filter((x:any)=>x===h).length);
  const placed=[Number(board.placed.p1),Number(board.placed.p2)];
  if(counts.some((n:number)=>n>3)||placed.some((n:number)=>!Number.isInteger(n)||n<0||n>3)||counts.some((n:number,i:number)=>n!==placed[i]))return {ok:false,message:"Morris integrity failed: each player must have exactly three pieces including pieces still to place."};
  if(!["place","slide","finished"].includes(board.phase)||!Number.isInteger(Number(board.markerPos))||Number(board.markerPos)<1||Number(board.markerPos)>5)return {ok:false,message:"Morris board phase or tug marker is invalid."};
  if(board.phase==="slide"&&(placed[0]!==3||placed[1]!==3))return {ok:false,message:"Morris cannot slide until both players have placed three pieces."};
  if(board.squares.some((x:any)=>x!==null&&x!==undefined&&!players.includes(x)))return {ok:false,message:"Morris board contains an unknown piece."};
  return {ok:true,message:""};
};
const morrisConnected=(a:number,b:number)=>MORRIS_LINKS.some(([x,y])=>(x===a&&y===b)||(x===b&&y===a));
const morrisAwardRound=async(winner:string,wonBoard:any)=>{
  if(!activeGame||activeGame.status!=="playing"||activeGame.type!=="morris")return;
  const players=activeGame.players||[],p0=players[0],p1=players[1];
  if(!p0||!p1)return;
  const marker=Math.max(1,Math.min(5,Number(wonBoard.markerPos??3)+(winner===p0?-1:1)));
  const finalWinner=marker===1?p0:marker===5?p1:null;
  if(finalWinner){
    const finalBoard={...wonBoard,markerPos:marker,roundWinner:winner,selected:null,phase:"finished",winner:finalWinner};
    const ok=await publishGameState({board_state:finalBoard,turn_handle:gameTurn,last_move:{action:"morris-final-round",roundWinner:winner,markerPos:marker}},`${winner} won round ${wonBoard.roundNumber||1} — $ reached circle ${marker}`);
    if(ok)await finishGame(finalWinner,"morris-tug-war",finalBoard);
    return;
  }
  const previousStarter=wonBoard.roundStarter||p0;
  const nextStarter=previousStarter===p0?p1:p0;
  const nextBoard={
    ...wonBoard,kind:"morris",squares:Array(9).fill(null),phase:"place",
    placed:{p1:0,p2:0},selected:null,markerPos:marker,
    roundNumber:Number(wonBoard.roundNumber||1)+1,roundWinner:null,
    roundStarter:nextStarter,winner:null
  };
  await publishGameState({board_state:nextBoard,turn_handle:nextStarter,last_move:{action:"morris-round-won",roundWinner:winner,markerPos:marker,roundStarter:nextStarter}},`${winner} won round ${wonBoard.roundNumber||1} — dollar marker moves to ${marker}; round ${nextBoard.roundNumber} starts`);
};
const morrisTapPoint=async(index:number)=>{
  if(!activeGame||activeGame.type!=="morris"||activeGame.status!=="playing"||gameTurn!==actingHandle)return;
  if(!Number.isInteger(index)||index<0||index>8)return;
  const players=activeGame.players||[];
  if(players.length!==2||!players.includes(actingHandle))return;
  const integrity=morrisBoardIntegrity(gameBoard,players);if(!integrity.ok){console.error("[MORRIS MOVE BLOCKED]",integrity.message);return;}
  const b=JSON.parse(JSON.stringify(gameBoard||{}));
  if(!Array.isArray(b.squares)||b.squares.length!==9)return;
  const ownKey=players[0]===actingHandle?"p1":"p2";
  if(b.phase==="place"){
    if(b.squares[index]!==null&&b.squares[index]!==undefined)return;
    if(Number(b.placed?.[ownKey]||0)>=3)return;
    b.squares[index]=actingHandle;
    b.placed={...(b.placed||{}),[ownKey]:Number(b.placed?.[ownKey]||0)+1};
    b.selected=null;
    const afterPlace=morrisBoardIntegrity(b,players);if(!afterPlace.ok){console.error("[MORRIS MOVE BLOCKED]",afterPlace.message);return;}
    const winner=morrisRoundWinner(b.squares,players);
    if(winner){await morrisAwardRound(winner,b);return;}
    if(Number(b.placed?.p1||0)>=3&&Number(b.placed?.p2||0)>=3)b.phase="slide";
  }else if(b.phase==="slide"){
    const selected=Number.isInteger(b.selected)?Number(b.selected):null;
    if(selected===null){
      if(b.squares[index]!==actingHandle)return;
      b.selected=index;
      setGameBoard(b);
      setActiveGame((prev:any)=>prev?{...prev,board_state:b}:prev);
      return;
    }
    if(b.squares[index]===actingHandle){
      b.selected=index;setGameBoard(b);setActiveGame((prev:any)=>prev?{...prev,board_state:b}:prev);return;
    }
    if(b.squares[index]!==null&&b.squares[index]!==undefined)return;
    if(!morrisConnected(selected,index))return alert("Move along a line bro");
    if(b.squares[selected]!==actingHandle)return;
    b.squares[selected]=null;b.squares[index]=actingHandle;b.selected=null;
    const afterSlide=morrisBoardIntegrity(b,players);if(!afterSlide.ok){console.error("[MORRIS MOVE BLOCKED]",afterSlide.message);return;}
    const winner=morrisRoundWinner(b.squares,players);
    if(winner){await morrisAwardRound(winner,b);return;}
  }else return;
  const next=pokerNext(players,actingHandle,players);
  await publishGameState({board_state:b,turn_handle:next,last_move:{action:b.phase==="place"?"morris-place":"morris-slide",point:index,squares:b.squares,phase:b.phase}},`${actingHandle} ${b.phase==="place"?"placed":"moved"} a Morris piece`);
};
const quitGame = async (gameOverride:any=null)=>{
  const gameToQuit=gameOverride||activeGame;
  if(gameToQuit?.status==="finished"){await leaveFinishedGame();return;}
  if(!gameToQuit)return;
  const mode=gameToQuit.game_mode||gameMode;
  if(!confirm(mode==="local"?"Quit this local game? No money or balances will change.":"Quit = Lose + lose your bet bro?"))return;
  const players=Array.isArray(gameToQuit.players)?gameToQuit.players:[];
  const others=players.filter((h:string)=>h!==myHandle);
  if(mode==="local"){
    if(gameToQuit.type==="ludo"){
      const players=gameToQuit.players||[];
      const quitter=gameTurn||players[0];
      let board=ludoPlacementBoard(gameBoard||gameToQuit.board_state||{},players,quitter,true);
      const unfinished=players.filter((h:string)=>!ludoIsFinished(h,board));
      setGameDice(null);setGameSelectedPiece(null);clearLudoDiceAnimation();
      if(unfinished.length<=1){
        board=ludoFinishBoard(board,players);
        const winner=board.placements?.find((p:any)=>Number(p.place)===1)?.handle||unfinished[0]||players[0];
        setGameBoard(board);await finishGame(winner,"forfeit",board);return;
      }
      const next=ludoNextUnfinished(quitter,players,board);
      setGameBoard(board);setGameTurn(next);setActiveGame((prev:any)=>prev?({...prev,board_state:board,turn_handle:next}):prev);addGameLog(`${displayGamePlayer(quitter)} forfeited • placed ${board.placements.find((p:any)=>p.handle===quitter)?.place}`);
      return;
    }
    clearLudoDiceAnimation();setActiveGame(null);setGameBoard(null);setGameTurn("");setGamePlayers([]);setGamePot(0);setGameResult(null);setGameDice(null);setGameDiceRolling(false);setDiceAnim("idle");setGameSelectedPiece(null);clearPokerPending();clearDominoPending();setDominoSelected(null);setGameLog([]);setShowGameLobby(true);setRematchVotes({});setOpponentLeft(false);return;
  }
  if(mode==="online"){
    try{
      const {error}=await supabase.rpc("game_forfeit_player",{
        p_game_id:gameToQuit.id,p_player:myHandle,p_reason:"quit"
      });
      if(error){
        const message=error.message||String(error);
        console.error("[GAME QUIT RPC]",{message,code:error.code,error});
        alert(gameDbErrorText("QUIT failed",error)+" - Tap OK to Force Quit locally");
      }
    }catch(e:any){
      const message=e?.message||String(e);
      console.error("[GAME QUIT RPC EXCEPTION]",{message,code:e?.code,error:e});
      alert("QUIT failed: "+message+(e?.code?` (code: ${e.code})`:"")+" - Tap OK to Force Quit locally");
    }
  }
  const quitPacket={type:"GAME_QUIT",gameId:gameToQuit.id,handle:myHandle,players,others,winner:others.length===1?others[0]:null,loser:myHandle,gameType:gameToQuit.type||gameToQuit.game_type};
  try{
    if(gameChannel && gameToQuit.id===activeGame?.id){
      await gameChannel.send({type:"broadcast",event:"game_quit",payload:quitPacket});
    }else if(mode==="online"&&gameToQuit.id){
      const quitChannel=supabase.channel("game-"+gameToQuit.id);
      try{
        await new Promise<void>((resolve)=>{quitChannel.subscribe((status:string)=>{if(status==="SUBSCRIBED"||status==="CHANNEL_ERROR"||status==="TIMED_OUT"||status==="CLOSED")resolve();});});
        await quitChannel.send({type:"broadcast",event:"game_quit",payload:quitPacket});
      }finally{try{await supabase.removeChannel(quitChannel);}catch{}}
    }
  }catch(e){console.log("GAME_QUIT broadcast failed",e);}
  try{await gameSendOffline(quitPacket,players);}catch(e){console.log("GAME_QUIT offline send failed",e);}
  // Remove all pending/accepted invitations involving the quitter, even when the RPC was force-quit locally.
  try{
    const {error}=await supabase.from("game_invites").delete()
      .or(`from_handle.eq.${myHandle},to_handle.eq.${myHandle}`)
      .in("status",["pending","accepted"]);
    if(error) console.error("[GAME QUIT INVITE CLEANUP]",error);
  }catch(e){console.error("[GAME QUIT INVITE CLEANUP]",e);}
  try{
    const local=JSON.parse(localStorage.getItem("game_invites_offline")||"[]");
    localStorage.setItem("game_invites_offline",JSON.stringify(local.filter((inv:any)=>inv.from_handle!==myHandle&&inv.to_handle!==myHandle)));
  }catch(e){console.log("Offline quit invite cleanup failed",e);}
  setGameInvites([]);
  // Online forfeit RPC settles the pot. Never call finishGame here.
  setActiveGame(null);
  setGameBoard(null);
  setGameTurn("");
  setGamePlayers([]);
  setShowGameLobby(true);
  setGameLog(["You quit - bet lost"]);
  setGameDice(null);
  setGameSelectedPiece(null);
  clearPokerPending();
  setDominoSelected(null);
  setPendingLobbyGame(null);
};
const clearLudoDiceAnimation=()=>{
  if(ludoDiceIntervalRef.current) clearInterval(ludoDiceIntervalRef.current);
  ludoDiceIntervalRef.current=null;
  ludoDiceTimeoutsRef.current.forEach((t:any)=>clearTimeout(t));
  ludoDiceTimeoutsRef.current=[];
};
const showLudoDiceAnimation=(value:number,handle:string)=>{
  clearLudoDiceAnimation();
  const roller=handle||"Player";
  const syncBothDice=(face:number)=>{
    setGameDice(face);
    setGameBoard((prev:any)=>prev?({...prev,lastRoll:face,lastRollHandle:roller}):prev);
    setActiveGame((prev:any)=>prev?({...prev,board_state:{...(prev.board_state||{}),lastRoll:face,lastRollHandle:roller}}):prev);
  };
  setDiceRoller(roller);setDiceAnim("rolling");setGameDiceRolling(true);
  syncBothDice(1);
  ludoDiceIntervalRef.current=setInterval(()=>syncBothDice(1+Math.floor(Math.random()*6)),80);
  const settle=setTimeout(()=>{
    if(ludoDiceIntervalRef.current)clearInterval(ludoDiceIntervalRef.current);
    ludoDiceIntervalRef.current=null;
    syncBothDice(value);
    setGameDiceRolling(false);
    setDiceAnim("showing");
    const dock=setTimeout(()=>setDiceAnim("docked"),1200);
    ludoDiceTimeoutsRef.current.push(dock);
  },600);
  ludoDiceTimeoutsRef.current.push(settle);
};
useEffect(()=>()=>clearLudoDiceAnimation(),[]);
const rollGameDice = async ()=>{
  if(!activeGame || gameTurn!==actingHandle || gameDiceRolling || (activeGame.type==="ludo"&&(gameDice!==null||ludoIsFinished(actingHandle,gameBoard)))) return;
  setGameDiceRolling(true);
  let value=0;
  if(gameMode==="local"){
    value=1+Math.floor(Math.random()*6);
  }else if(gameMode==="online"){
    const {data,error}=await supabase.rpc("game_roll_dice",{p_game_id:activeGame.id,p_actor:myHandle});
    if(error || !data){setGameDiceRolling(false);return alert("Server dice unavailable — install secure game_roll_dice RPC. No local roll was used.");}
    value=Number(data.value||data.dice);
  }else{
    if(activeGame.host_handle!==myHandle){setGameDiceRolling(false);await gameSendOffline({type:"GAME_DICE_REQUEST",gameId:activeGame.id,handle:myHandle});return;}
    const limit=Math.floor(0x100000000/6)*6;let rollValue=0;do{const bytes=new Uint32Array(1);crypto.getRandomValues(bytes);rollValue=bytes[0];}while(rollValue>=limit);value=(rollValue%6)+1;
    await gameSendOffline({type:"GAME_DICE",gameId:activeGame.id,value,handle:myHandle});
  }
  setGameDice(value);setGameDiceRolling(false);
  if(activeGame.type==="ludo"){
    ludoPassPendingRef.current=null;
    const updatedBoard={...gameBoard,lastRoll:value,lastRollHandle:actingHandle};
    setGameBoard(updatedBoard);
    setActiveGame((prev:any)=>prev?({...prev,board_state:updatedBoard}):prev);
    showLudoDiceAnimation(value,isLocalGame?displayGamePlayer(actingHandle):actingHandle);
    const color=getMyLudoColor();
    if(!canAnyChipMove(color,value,updatedBoard)){
      addGameLog(value===6?"No legal chip move":"Need a 6 to get out bro - turn passes");
      setTimeout(()=>{void passLudoTurn("No chip can move with "+value+" • turn passed",updatedBoard,value);},650);
    }
  }
  addGameLog(`${isLocalGame?displayGamePlayer(actingHandle):myHandle} rolled ${value}`);
  if(gameMode==="online")try{await gameChannel?.send({type:"broadcast",event:"game_dice",payload:{gameId:activeGame.id,value,handle:myHandle}});}catch{}
};
const ludoDiceGlyph=(n:number|null|undefined)=>({1:"⚀",2:"⚁",3:"⚂",4:"⚃",5:"⚄",6:"⚅"} as any)[Number(n)]||"🎲";
const ludoDicePips=(n:number|null|undefined,dotSize=14)=>{
  const layouts:any={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
  const active=layouts[Number(n)]||[];
  return <div style={{width:"100%",height:"100%",display:"grid",gridTemplateColumns:"repeat(3,1fr)",gridTemplateRows:"repeat(3,1fr)",gap:2,padding:7,boxSizing:"border-box"}}>{Array.from({length:9},(_,i)=><span key={i} style={{width:dotSize,height:dotSize,maxWidth:"100%",maxHeight:"100%",borderRadius:"50%",background:active.includes(i)?"#111":"transparent",justifySelf:"center",alignSelf:"center"}}/>)}</div>;
};
const getMyLudoColor=()=>{const players=activeGame?.players||[];const handle=activeGame?.game_mode==="local"?gameTurn:myHandle;const index=players.indexOf(handle);const assigned=getLudoPlayerColor(Math.max(0,index),players.length);return activeGame?.player_colors?.[handle]||assigned||"red";};
const ludoPlacements=(board:any=gameBoard)=>Array.isArray(board?.placements)?board.placements:[];
const ludoIsFinished=(handle:string,board:any=gameBoard)=>ludoPlacements(board).some((p:any)=>p?.handle===handle);
const ludoNextUnfinished=(fromHandle:string,players:string[]=activeGame?.players||[],board:any=gameBoard)=>{
  if(!players.length)return fromHandle;
  const start=Math.max(0,players.indexOf(fromHandle));
  for(let step=1;step<=players.length;step++){
    const candidate=players[(start+step)%players.length];
    if(!ludoIsFinished(candidate,board))return candidate;
  }
  return "";
};
const ludoPlacementBoard=(board:any,players:string[],handle:string,forfeit=false)=>{
  const placements=[...ludoPlacements(board)];
  if(!placements.some((p:any)=>p.handle===handle)){
    const used=placements.map((p:any)=>Number(p.place));
    const ranks=Array.from({length:players.length},(_,i)=>i+1).filter((n:number)=>!used.includes(n));
    const place=forfeit?(ranks[ranks.length-1]||players.length):(ranks[0]||placements.length+1);
    placements.push({handle,color:activeGame?.player_colors?.[handle]||getLudoPlayerColor(Math.max(0,players.indexOf(handle)),players.length),place});
  }
  return {...board,placements};
};
const ludoFinishBoard=(board:any,players:string[])=>{
  let next={...board,placements:[...ludoPlacements(board)]};
  const unfinished=players.filter((h:string)=>!ludoIsFinished(h,next));
  if(unfinished.length===1)next=ludoPlacementBoard(next,players,unfinished[0]);
  const used=next.placements.map((p:any)=>Number(p.place));
  players.forEach((h:string)=>{
    if(!ludoIsFinished(h,next)){
      const free=Array.from({length:players.length},(_,i)=>i+1).find((n:number)=>!used.includes(n));
      if(free){next=ludoPlacementBoard(next,players,h);used.push(free);}
    }
  });
  return {...next,placements:[...next.placements].sort((a:any,b:any)=>Number(a.place)-Number(b.place))};
};
const canAnyChipMove=(color:string,dice:number,board:any=gameBoard,handle:string=actingHandle)=>{
  if(handle&&ludoIsFinished(handle,board))return false;
  const positions=board?.pieces?.[color]||[-1,-1,-1,-1];
  return positions.some((pos:number)=>pos===-1?dice===6:(pos>=0&&pos<57&&pos+dice<=57));
};
const passLudoTurn=async(reason:string,freshBoard:any=gameBoard,rollValue:number|null=gameDice)=>{
  if(!activeGame||activeGame.status!=="playing"||activeGame.type!=="ludo"||ludoIsFinished(actingHandle,freshBoard))return;
  const players=activeGame.players||[];
  const board={...(freshBoard||{}),placements:ludoPlacements(freshBoard),lastRoll:rollValue??freshBoard?.lastRoll??null,lastRollHandle:freshBoard?.lastRollHandle??actingHandle};
  const next=ludoNextUnfinished(actingHandle,players,board);
  if(!next)return;
  const passKey=`${activeGame.id}:${actingHandle}:${rollValue??freshBoard?.lastRoll??"none"}`;
  if(ludoPassPendingRef.current===passKey)return;
  ludoPassPendingRef.current=passKey;
  ludoMoveRollbackRef.current={board:freshBoard||gameBoard,turn:gameTurn,dice:rollValue??gameDice,selected:gameSelectedPiece};
  setGameDice(null);setGameSelectedPiece(null);setGameBoard(board);setGameTurn(next);
  setActiveGame((prev:any)=>prev?({...prev,board_state:board,turn_handle:next}):prev);
  const published=await publishGameState({board_state:board,turn_handle:next,last_move:{action:"ludo-pass",reason}},reason);
  if(!published)ludoPassPendingRef.current=null;
};
const ludoMovePiece = async (pieceNo:number)=>{
  if(!activeGame||activeGame.status!=="playing"||activeGame.type!=="ludo"||gameTurn!==actingHandle||gameDice===null||diceAnim==="rolling"||gameDiceRolling||ludoIsFinished(actingHandle,gameBoard))return;
  ludoMoveRollbackRef.current={board:gameBoard,turn:gameTurn,dice:gameDice,selected:gameSelectedPiece};
  const colors=gameBoard.colors||["red","green","yellow","blue"];
  const color=getMyLudoColor();
  const pieces={...(gameBoard.pieces||{})};const list=[...(pieces[color]||[-1,-1,-1,-1])];
  if(pieceNo<1||pieceNo>4)return;
  const pos=list[pieceNo-1],roll=gameDice;
  if(pos===-1&&roll!==6)return alert("Need a 6 to get out bro");
  const target=pos===-1?0:pos+roll;
  if(target>57)return alert("Need exact number bro");
  for(let step=pos===-1?0:pos+1;step<=target;step++){
    list[pieceNo-1]=step;pieces[color]=[...list];
    setGameBoard({...gameBoard,pieces:{...pieces},placements:ludoPlacements(gameBoard),lastRoll:roll,lastRollHandle:actingHandle});
    await new Promise(res=>setTimeout(res,120));
  }
  let captured=false;
  if(target<52){
    const global=(target+(colors.indexOf(color)*13))%52;
    const safe=[0,8,13,21,26,34,39,47];
    if(!safe.includes(global)){
      for(const other of colors.filter((c:string)=>c!==color)){
        const arr=[...(pieces[other]||[])];
        arr.forEach((v:number,i:number)=>{if(v>=0&&v<52&&(v+(colors.indexOf(other)*13))%52===global){arr[i]=-1;captured=true;}});
        pieces[other]=arr;
      }
    }
  }
  let board={...gameBoard,pieces,placements:ludoPlacements(gameBoard),lastRoll:roll,lastRollHandle:actingHandle};
  const won=list.every((x:number)=>x>=57);
  if(won)board=ludoPlacementBoard(board,activeGame.players||[],actingHandle);
  setGameSelectedPiece(null);setGameDice(null);setGameBoard(board);
  if(won){
    const players=activeGame.players||[];
    if(ludoPlacements(board).length>=Math.max(1,players.length-1)){
      board=ludoFinishBoard(board,players);
      const placements=board.placements||[];
      board={...board,winner:placements.find((p:any)=>Number(p.place)===1)?.handle||actingHandle};
      setGameBoard(board);
      const published=await publishGameState({board_state:board,last_move:{piece:pieceNo,dice:roll,placements}},`${actingHandle} finished all four chips`);
      if(published)await finishGame(board.winner,"ludo",board);
      return;
    }
    const next=ludoNextUnfinished(actingHandle,players,board);
    await publishGameState({board_state:board,turn_handle:next,last_move:{piece:pieceNo,dice:roll,placements:ludoPlacements(board)}},`${actingHandle} finished all four chips • place ${ludoPlacements(board).length}`);
    return;
  }
  const nextTurn=(roll===6||captured)?actingHandle:ludoNextUnfinished(actingHandle,activeGame.players||[],board);
  await publishGameState({board_state:board,turn_handle:nextTurn,last_move:{piece:pieceNo,dice:roll,captured}},`${actingHandle} moved ${color} ${pieceNo}${captured?" • captured a chip":""}${roll===6?" • rolled 6, roll again":""}`);
};
const onLudoChipTap=(color:string,pieceIndex:number)=>{
  if(!activeGame||activeGame.status!=="playing"||gameTurn!==actingHandle||color!==getMyLudoColor()||ludoIsFinished(actingHandle,gameBoard))return;
  if(diceAnim==="rolling"||gameDiceRolling)return;
  if(gameDice===null)return alert("Roll dice first bro");
  const selected=pieceIndex+1;
  const positions=gameBoard?.pieces?.[color]||[-1,-1,-1,-1];
  const pos=positions[pieceIndex];
  if(pos===-1&&gameDice!==6){setGameSelectedPiece(null);return alert("Need a 6 to get out bro - turn passes");}
  const target=pos===-1?0:pos+gameDice;
  if(target>57){setGameSelectedPiece(null);return alert("Need exact number bro");}
  if(gameSelectedPiece===selected){void ludoMovePiece(selected);return;}
  setGameSelectedPiece(selected);
};
const chessFindKing=(board:any,color:string)=>{for(let r=0;r<8;r++)for(let c=0;c<8;c++)if(board[r][c]===(color==="w"?"K":"k"))return [r,c];return null;};
const chessAttacked=(board:any,r:number,c:number,by:string)=>{
  const sign=by==="w"?1:-1;
  for(const [dr,dc] of [[sign,1],[sign,-1]]){const rr=r+dr,cc=c+dc;if(rr>=0&&rr<8&&cc>=0&&cc<8&&board[rr][cc]===(by==="w"?"P":"p"))return true;}
  for(const [dr,dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]){const rr=r+dr,cc=c+dc;if(rr>=0&&rr<8&&cc>=0&&cc<8&&board[rr][cc]===(by==="w"?"N":"n"))return true;}
  for(const [dr,dc] of [[-1,-1],[-1,1],[1,-1],[1,1],[-1,0],[1,0],[0,-1],[0,1]]){for(let k=1;k<8;k++){const rr=r+dr*k,cc=c+dc*k;if(rr<0||rr>=8||cc<0||cc>=8)break;const p=board[rr][cc];if(p){
    const isAttacker = (by==="w" ? p===p.toUpperCase() : p===p.toLowerCase());
    if(!isAttacker) break;
    const lower=p.toLowerCase();
    const isBishop = lower==="b", isRook = lower==="r", isQueen = lower==="q";
    const isKing = lower==="k";
    if((k===1&&isKing)||(isBishop&&dr!==0&&dc!==0)||(isRook&&(dr===0||dc===0))||(isQueen)) return true;
    break;}}}
  return false;
};
const chessInCheck=(board:any,color:string)=>{const k=chessFindKing(board,color);return !!k&&chessAttacked(board,k[0],k[1],color==="w"?"b":"w");};
const chessPseudo=(state:any,r:number,c:number)=>{
  const b=state.squares,p=b[r][c],white=p===p.toUpperCase(),color=white?"w":"b",enemy=white?"b":"w",moves:any[]=[];
  const add=(rr:number,cc:number)=>{if(rr<0||rr>7||cc<0||cc>7)return false;const q=b[rr][cc];if(!q){moves.push([rr,cc]);return true;}if(q.toLowerCase()==="k")return false;if((q===q.toUpperCase()?"w":"b")!==color)moves.push([rr,cc]);return false;};
  const ray=(dirs:any[])=>dirs.forEach(([dr,dc])=>{for(let n=1;n<8;n++){const rr=r+dr*n,cc=c+dc*n;if(rr<0||rr>7||cc<0||cc>7)break;if(!add(rr,cc))break;}});
  if(p.toLowerCase()==="p"){const d=white?-1:1,start=white?6:1;if(r+d>=0&&r+d<8&&!b[r+d][c]){moves.push([r+d,c]);if(r===start&&!b[r+2*d][c])moves.push([r+2*d,c]);}for(const dc of [-1,1]){const rr=r+d,cc=c+dc;if(rr>=0&&rr<8&&cc>=0&&cc<8&&b[rr][cc]&&(b[rr][cc]===b[rr][cc].toUpperCase()?"w":"b")!==color)moves.push([rr,cc]);if(state.enPassant&&state.enPassant[0]===rr&&state.enPassant[1]===cc)moves.push([rr,cc]);}}
  else if(p.toLowerCase()==="n"){for(const [dr,dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]])add(r+dr,c+dc);}
  else if(p.toLowerCase()==="b")ray([[-1,-1],[-1,1],[1,-1],[1,1]]);
  else if(p.toLowerCase()==="r")ray([[-1,0],[1,0],[0,-1],[0,1]]);
  else if(p.toLowerCase()==="q")ray([[-1,-1],[-1,1],[1,-1],[1,1],[-1,0],[1,0],[0,-1],[0,1]]);
  else if(p.toLowerCase()==="k"){for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++)if(dr||dc)add(r+dr,c+dc);
    const row=white?7:0,rights=state.castling||{};if(r===row&&c===4&&!chessInCheck(b,color)){
      if(rights[white?"K":"k"]&&b[row][7]===(white?"R":"r")&&!b[row][5]&&!b[row][6]&&!chessAttacked(b,row,5,enemy)&&!chessAttacked(b,row,6,enemy))moves.push([row,6]);
      if(rights[white?"Q":"q"]&&b[row][0]===(white?"R":"r")&&!b[row][1]&&!b[row][2]&&!b[row][3]&&!chessAttacked(b,row,3,enemy)&&!chessAttacked(b,row,2,enemy))moves.push([row,2]);
    }}
  return moves;
};
const chessLegal=(state:any,r:number,c:number)=>{
  const p=state.squares[r][c];if(!p)return[];const color=p===p.toUpperCase()?"w":"b";
  return chessPseudo(state,r,c).filter(([rr,cc]:any)=>{const b=state.squares.map((row:any)=>row.slice());b[rr][cc]=p;b[r][c]="";if(p.toLowerCase()==="p"&&state.enPassant&&rr===state.enPassant[0]&&cc===state.enPassant[1]&&!state.squares[rr][cc])b[color==="w"?rr+1:rr-1][cc]="";return !chessInCheck(b,color);});
};
const chessTapSquare=async(r:number,c:number)=>{
  if(!activeGame||activeGame.status!=="playing"||gameTurn!==actingHandle)return;
  const state={...gameBoard,squares:gameBoard.squares.map((row:any)=>row.slice())};
  if(state.selected){const [sr,sc]=state.selected;if(state.legal.some((m:any)=>m[0]===r&&m[1]===c)){
    const p=state.squares[sr][sc],color=p===p.toUpperCase()?"w":"b",rights={...state.castling};
    if(p==="K"){rights.K=false;rights.Q=false;}if(p==="k"){rights.k=false;rights.q=false;}
    if(p==="R"&&sr===7&&sc===0)rights.Q=false;if(p==="R"&&sr===7&&sc===7)rights.K=false;if(p==="r"&&sr===0&&sc===0)rights.q=false;if(p==="r"&&sr===0&&sc===7)rights.k=false;
    if(p.toLowerCase()==="k"&&Math.abs(c-sc)===2){if(c===6){state.squares[sr][5]=state.squares[sr][7];state.squares[sr][7]="";}else{state.squares[sr][3]=state.squares[sr][0];state.squares[sr][0]="";}}
    if(p.toLowerCase()==="p"&&state.enPassant&&r===state.enPassant[0]&&c===state.enPassant[1]&&!state.squares[r][c])state.squares[color==="w"?r+1:r-1][c]="";
    state.squares[r][c]=(p==="P"&&r===0)?"Q":(p==="p"&&r===7)?"q":p;state.squares[sr][sc]="";
    state.enPassant=p.toLowerCase()==="p"&&Math.abs(r-sr)===2?[(r+sr)/2,c]:null;state.castling=rights;state.selected=null;state.legal=[];
    const nextColor=color==="w"?"b":"w";state.turn=nextColor;
    const nextHandle=activeGame.players[color==="w"?1:0]||activeGame.players[0];
    const all=[];for(let rr=0;rr<8;rr++)for(let cc=0;cc<8;cc++){const q=state.squares[rr][cc];if(q&&(q===q.toUpperCase()?"w":"b")===nextColor&&chessLegal(state,rr,cc).length)all.push(q);}
    if(chessInCheck(state.squares,nextColor)&&all.length===0){setGameBoard(state);await finishGame(actingHandle,"checkmate");return;}
    if(chessInCheck(state.squares,nextColor))addGameLog(nextColor==="w"?"White is in CHECK":"Black is in CHECK");
    if(!chessInCheck(state.squares,nextColor)&&all.length===0){setGameBoard(state);addGameLog("Stalemate — draw. Bets must be refunded by the settlement RPC.");if(gameMode==="online"){const {error}=await supabase.rpc("game_refund_bets",{p_game_id:activeGame.id});if(error)alert("Draw refund requires secure game_refund_bets RPC.");}else if(gameMode==="offline"){const q=JSON.parse(localStorage.getItem("game_offline_queue")||"[]");q.push({type:"GAME_DRAW_REFUND",gameId:activeGame.id,players:activeGame.players,from_handle:myHandle,confirmed:[myHandle]});localStorage.setItem("game_offline_queue",JSON.stringify(q));setGameOfflineQueue(q);const NC=getNearby();const packet=JSON.stringify({type:"GAME_DRAW_REFUND",gameId:activeGame.id,players:activeGame.players,from_handle:myHandle});for(const h of activeGame.players||[]){if(h===myHandle)continue;const peer=nearbyUsers.find((u:any)=>u.handle===h&&u.paired&&u.deviceId&&!String(u.deviceId).startsWith("manual-"));if(NC&&peer?.deviceId){try{await NC.send({endpointId:peer.deviceId,text:packet});}catch{}}}}setActiveGame({...activeGame,status:"draw"});return;}
    await publishGameState({board_state:state,turn_handle:nextHandle,last_move:{from:[sr,sc],to:[r,c]}},`${actingHandle} moved ${p} ${sr+1},${sc+1} → ${r+1},${c+1}`);
    return;
  }}
  const piece=state.squares[r][c],color=piece&&piece===piece.toUpperCase()?"w":"b",myColor=activeGame.players[0]===actingHandle?"w":"b";
  if(piece&&color===myColor){state.selected=[r,c];state.legal=chessLegal(state,r,c);setGameBoard(state);}
  else{state.selected=null;state.legal=[];setGameBoard(state);}
};
const checkersTapSquare=async(r:number,c:number)=>{
  if(!activeGame||activeGame.status!=="playing"||gameTurn!==actingHandle)return;
  const state={...gameBoard,squares:gameBoard.squares.map((row:any)=>row.slice())};
  if(state.selected){const [sr,sc]=state.selected,from=state.squares[sr][sc];if(state.legal.some((m:any)=>m[0]===r&&m[1]===c)){
    const dr=r-sr,dc=c-sc;state.squares[r][c]=from;state.squares[sr][sc]="";if(Math.abs(dr)===2)state.squares[sr+dr/2][sc+dc/2]="";
    if(from==="r"&&r===0)state.squares[r][c]="R";if(from==="b"&&r===7)state.squares[r][c]="B";
    const more=checkersMovesFor(state,r,c,true).filter((m:any)=>m[2]);if(Math.abs(dr)===2&&more.length){state.selected=[r,c];state.legal=more;setGameBoard(state);addGameLog("Double jump — continue bro");return;}
    state.selected=null;state.legal=[];const next=activeGame.players[activeGame.players.indexOf(actingHandle)===0?1:0];const enemy=next===activeGame.players[0]?"r":"b";
    const enemyPieces=state.squares.flatMap((row:any,rr:number)=>row.map((v:string,cc:number)=>({v,rr,cc}))).filter((x:any)=>x.v&&x.v.toLowerCase()===enemy);
    if(!enemyPieces.length){setGameBoard(state);await finishGame(actingHandle,"checkers-capture");return;}
    const enemyCanMove=enemyPieces.some((x:any)=>checkersMovesFor(state,x.rr,x.cc,false).length>0);
    if(!enemyCanMove){setGameBoard(state);await finishGame(actingHandle,"checkers-no-legal-moves");return;}
    await publishGameState({board_state:state,turn_handle:next,last_move:{from:[sr,sc],to:[r,c]}},`${actingHandle} moved Checkers`);
    return;
  }}
  if(state.selected&&state.legal.some((m:any)=>m[2]))return;
  const piece=state.squares[r][c],myColor=activeGame.players[0]===actingHandle?"r":"b";
  if(piece&&piece.toLowerCase()===myColor){const moves=checkersMovesFor(state,r,c,false);const anyJump=state.squares.some((row:any,rr:number)=>row.some((v:string,cc:number)=>v&&v.toLowerCase()===myColor&&checkersMovesFor(state,rr,cc,false).some((m:any)=>m[2])));
    state.selected=[r,c];state.legal=anyJump?moves.filter((m:any)=>m[2]):moves;setGameBoard(state);}
};
const checkersMovesFor=(state:any,r:number,c:number,continuing=false)=>{
  const b=state.squares,p=b[r][c],color=p.toLowerCase(),dirs=p===p.toUpperCase()?[-1,1]:color==="r"?[-1]:[1],moves:any[]=[];
  for(const dr of dirs)for(const dc of [-1,1]){const rr=r+dr,cc=c+dc;if(rr<0||rr>7||cc<0||cc>7)continue;if(!b[rr][cc])moves.push([rr,cc,false]);else if(b[rr][cc].toLowerCase()!==color){const r2=r+2*dr,c2=c+2*dc;if(r2>=0&&r2<8&&c2>=0&&c2<8&&!b[r2][c2])moves.push([r2,c2,true]);}}
  return moves;
};
const confirmOfflineSettlement = async (item:any)=>{
  if(!confirm(`Settle WIRELE$$ game? Winner ${item.winner} gets $${Number(item.pot||0).toFixed(2)}? This only settles after every player confirms online.`))return;
  const q=JSON.parse(localStorage.getItem("game_offline_queue")||"[]");
  const updated=q.map((x:any)=>x.gameId===item.gameId&&x.type==="GAME_SETTLEMENT_PENDING"?{...x,confirmed:Array.from(new Set([...(x.confirmed||[]),myHandle]))}:x);
  localStorage.setItem("game_offline_queue",JSON.stringify(updated));setGameOfflineQueue(updated);
  await syncOfflineGames();
};
const handleGameIncomingPacket=(payload:any)=>{
  if(!payload)return;
  if(payload.type==="GAME_INVITE"&&payload.invite){setGameInvites((prev:any)=>[payload.invite,...prev.filter((x:any)=>x.id!==payload.invite.id)]);return;}
  if(payload.type==="GAME_INVITE_RESPONSE"&&payload.invite){setGameInvites((prev:any)=>prev.map((x:any)=>x.id===payload.invite.id?payload.invite:x));return;}
  if(payload.type==="GAME_SPECIAL_INVITE"&&payload.invite){setPendingRematchInvite(payload);return;}
  if(payload.type==="GAME_REMATCH_ROSTER"&&payload.gameId===activeGame?.id){setActiveGame(payload.game);setGameResult(payload.result);setGamePlayers(payload.game.players||[]);return;}
  if(payload.type==="GAME_FINISHED"||payload.event==="game_finished"){
    const finished=payload.game;const incomingId=payload.gameId||finished?.id;
    if(!finished||incomingId!==activeGame?.id&&finished.id!==activeGame?.id)return;
    const result=payload.result||{winner:finished.winner_handle,pot:finished.pot,reason:finished.finish_reason,gameType:finished.type||finished.game_type,bet:Number(finished.bets?.[0]?.amount)||0,players:finished.players||[],gameId:finished.id};
    if(["poker","dominoes"].includes(String(finished.type||finished.game_type))){const check=validateCardGameBoard(finished.type||finished.game_type,finished.board_state,finished.players||[]);if(!check.ok){console.error("Rejected invalid finished card-game board",check.message);return;}}
    setActiveGame(finished);setGameBoard(finished.board_state);setGameResult(result);setPayoutPending(!!(result.payoutPending||finished.payout_pending));setPayoutRetrying(false);setGameTurn("");setGamePlayers(finished.players||[]);setGamePot(Number(finished.pot)||0);
    clearPokerPending();setPokerFlipped(false);clearDominoPending();setGameDice(null);setGameSelectedPiece(null);setRematchVotes({});setOpponentLeft(false);
    addGameLog(`${result.winner} WON • Pot $${Number(result.pot||finished.pot||0).toFixed(2)} • ${result.reason||finished.finish_reason||"finished"}`);
    return;
  }
  if(payload.type==="GAME_REMATCH_VOTE"){void receiveRematchVote(payload);return;}
  if(payload.type==="GAME_RESULT_LEFT"&&payload.gameId===activeGame?.id){setOpponentLeft(true);addGameLog(`${payload.handle} left the finished game`);return;}
  if(payload.type==="GAME_START"&&payload.game){const check=validateCardGameBoard(payload.game.type,payload.game.board_state,payload.game.players||[]);if(!check.ok){console.error("Rejected invalid incoming game start",check.message);addGameLog(check.message);return;}setActiveGame(payload.game);setGameMode(payload.game.game_mode||"offline");setGameTab(payload.game.type||"ludo");setGameBoard(payload.game.board_state);setGameDice(null);setGameDiceRolling(false);setDiceAnim("idle");ludoPassPendingRef.current=null;clearPokerPending();setPokerFlipped(false);clearDominoPending();setGamePlayers(payload.game.players);setGamePot(payload.game.pot);setGameTurn(payload.game.turn_handle);setShowGameLobby(false);setGameLastSeen(Object.fromEntries((payload.game.players||[]).map((h:string)=>[h,Date.now()])));const locks=JSON.parse(localStorage.getItem("game_offline_bets")||"{}");locks[payload.game.id]={game_id:payload.game.id,players:payload.game.players,bet:Number(payload.game.bets?.[0]?.amount)||0,pot:payload.game.pot,locked:true,confirmed:[myHandle],created_at:payload.game.created_at};localStorage.setItem("game_offline_bets",JSON.stringify(locks));const q=JSON.parse(localStorage.getItem("game_offline_queue")||"[]");q.push({type:"GAME_START",game:payload.game,from_handle:payload.game.host_handle,queued_at:new Date().toISOString()});localStorage.setItem("game_offline_queue",JSON.stringify(q));setGameOfflineQueue(q);return;}
  if(payload.gameId!==activeGame?.id)return;
  if((payload.type==="GAME_MOVE"||payload.type==="GAME_ANIM")&&payload.board){const incomingCheck=validateCardGameBoard(activeGame?.type,payload.board,activeGame?.players||[]);if(!incomingCheck.ok){console.error("Rejected invalid incoming game board",incomingCheck.message);addGameLog(incomingCheck.message);return;}setGameBoard(payload.board);setGameTurn(payload.turn_handle||"");if(payload.type==="GAME_MOVE"&&activeGame?.type==="poker"&&payload.handle!==myHandle)clearPokerPending();if(activeGame?.type==="dominoes")clearDominoPending();if(payload.type==="GAME_MOVE"){if(activeGame?.type==="ludo")setGameDice(null);addGameLog(payload.log||"Move received");}}
  if(payload.type==="GAME_DICE"){const value=Number(payload.value);ludoPassPendingRef.current=null;setGameDice(value);if(activeGame?.type==="ludo"){const updated={...gameBoard,lastRoll:value,lastRollHandle:payload.handle||"Host"};setGameBoard(updated);showLudoDiceAnimation(value,payload.handle||"Host");if(gameTurn===myHandle&&!canAnyChipMove(getMyLudoColor(),value,updated)){addGameLog("Need a 6 to get out bro - turn passes");setTimeout(()=>{void passLudoTurn("No chip can move with "+value+" • turn passed",updated,value);},650);}}addGameLog(`Host rolled ${payload.value}`);}
  if(payload.type==="GAME_DICE_REQUEST"&&activeGame?.host_handle===myHandle&&gameTurn===payload.handle){
    const limit=Math.floor(0x100000000/6)*6;let n=0;do{const bytes=new Uint32Array(1);crypto.getRandomValues(bytes);n=bytes[0];}while(n>=limit);
    const value=(n%6)+1;setGameDice(value);if(activeGame?.type==="ludo"){const updated={...gameBoard,lastRoll:value,lastRollHandle:payload.handle};setGameBoard(updated);showLudoDiceAnimation(value,payload.handle);if(payload.handle===myHandle&&!canAnyChipMove(getMyLudoColor(),value,updated)){addGameLog("Need a 6 to get out bro - turn passes");setTimeout(()=>{void passLudoTurn("No chip can move with "+value+" • turn passed",updated,value);},650);}}addGameLog(`${payload.handle} rolled ${value} (host crypto)`);gameSendOffline({type:"GAME_DICE",gameId:activeGame.id,value,handle:myHandle});
  }
  if(payload.type==="GAME_PING")setGameLastSeen((prev:any)=>({...prev,[payload.handle]:Date.now()}));
  if(payload.type==="GAME_QUIT"){
    addGameLog(`${payload.handle} quit — AUTO-LOSE`);
    if(activeGame.type==="ludo"){
      const players=activeGame.players||[];
      let board=ludoPlacementBoard(gameBoard||activeGame.board_state||{},players,payload.handle,true);
      const unfinished=players.filter((h:string)=>!ludoIsFinished(h,board));
      if(unfinished.length<=1){
        board=ludoFinishBoard(board,players);
        const winner=board.placements?.find((p:any)=>Number(p.place)===1)?.handle||unfinished[0]||myHandle;
        const ended={...activeGame,board_state:board,status:"finished",winner_handle:winner,finish_reason:"forfeit"};
        const result={winner,pot:Number(activeGame.pot||gamePot||0),reason:"forfeit",gameType:"ludo",bet:Number(activeGame.bets?.[0]?.amount)||0,players,gameId:activeGame.id,placements:board.placements||[]};
        setActiveGame(ended);setGameBoard(board);setGamePlayers(players);setGameTurn("");setGameResult(result);setPayoutPending(false);setOpponentLeft(false);
      }else{
        const nextTurn=activeGame.turn_handle===payload.handle?ludoNextUnfinished(payload.handle,players,board):(ludoIsFinished(activeGame.turn_handle,board)?ludoNextUnfinished(activeGame.turn_handle,players,board):activeGame.turn_handle);
        const next={...activeGame,board_state:board,turn_handle:nextTurn,host_handle:activeGame.host_handle===payload.handle?(nextTurn||unfinished[0]):activeGame.host_handle};
        setActiveGame(next);setGameBoard(board);setGamePlayers(players);setGameTurn(nextTurn||"");
      }
    }else{
      const remaining=(activeGame.players||[]).filter((h:string)=>h!==payload.handle);
      if(remaining.length<=1){
        const winner=remaining[0]||myHandle;
        const ended={...activeGame,players:remaining,status:"finished",winner_handle:winner,finish_reason:"quit"};
        setActiveGame(ended);setGamePlayers(remaining);setGameTurn("");setGameResult({winner,pot:Number(activeGame.pot||gamePot||0),reason:"quit",gameType:activeGame.type,bet:Number(activeGame.bets?.[0]?.amount)||0,players:activeGame.players||[],gameId:activeGame.id});setOpponentLeft(false);
      }else{
        const currentTurn=activeGame.turn_handle===payload.handle?remaining[0]:activeGame.turn_handle;
        const next={...activeGame,players:remaining,host_handle:activeGame.host_handle===payload.handle?remaining[0]:activeGame.host_handle,turn_handle:currentTurn};
        setActiveGame(next);setGamePlayers(remaining);setGameTurn(currentTurn||"");
      }
    }
  }
  if(payload.type==="GAME_SETTLEMENT_PENDING"){
    const q=JSON.parse(localStorage.getItem("game_offline_queue")||"[]");q.push({...payload,type:"GAME_SETTLEMENT_PENDING",confirmed:[myHandle],received:true});localStorage.setItem("game_offline_queue",JSON.stringify(q));setGameOfflineQueue(q);
    if(activeGame){const ended={...activeGame,status:"finished",winner_handle:payload.winner,finish_reason:payload.reason};setActiveGame(ended);setGameResult({winner:payload.winner,pot:Number(payload.pot||0),reason:payload.reason,gameType:activeGame.type,bet:Number(activeGame.bets?.[0]?.amount)||0,players:activeGame.players||[],gameId:activeGame.id});setRematchBetInput(String(Number(activeGame.bets?.[0]?.amount)||0));addGameLog(`🏆 ${payload.winner} WINS $${Number(payload.pot||0).toFixed(2)} • 📡 IOU pending`);}
  }
  if(payload.type==="GAME_DRAW_REFUND"){if(activeGame){setActiveGame({...activeGame,status:"draw"});addGameLog("Stalemate — offline bets marked for refund after confirmation.");}}
};

useEffect(()=>{
  if(gameMode!=="offline"||activeGame?.game_mode==="local")return;
  const NC=getNearby();if(!NC)return;
  let listener:any;
  (async()=>{try{listener=await NC.addListener("onMessage",(e:any)=>{try{const packet=JSON.parse(e.text||"{}");handleGameIncomingPacket(packet);}catch{}});}catch{}})();
  return ()=>{try{listener?.remove?.();}catch{}};
},[gameMode,activeGame?.id]);
useEffect(()=>{
  if(gameMode==="online"&&(activeGame?.status==="playing"||activeGame?.status==="finished")&&activeGame.game_mode==="online"){
    const ch=supabase.channel("game-"+activeGame.id).on("broadcast",{event:"game_anim"},({payload}:any)=>{if(payload?.board){const check=validateCardGameBoard(activeGame.type,payload.board,activeGame.players||[]);if(!check.ok){console.error(check.message);addGameLog(check.message);return;}setGameBoard(payload.board);if(activeGame.type==="dominoes")clearDominoPending();}}).on("broadcast",{event:"game_dice"},({payload}:any)=>{if(payload?.value){const value=Number(payload.value);setGameDice(value);if(activeGame.type==="ludo"){setGameBoard((prev:any)=>({...prev,lastRoll:value,lastRollHandle:payload.handle||"Player"}));showLudoDiceAnimation(value,payload.handle||"Player");}addGameLog(`${payload.handle||"Player"} rolled ${payload.value}`);}}).on("broadcast",{event:"game_ping"},({payload}:any)=>{if(payload?.handle)setGameLastSeen((prev:any)=>({...prev,[payload.handle]:Date.now()}));}).on("broadcast",{event:"game_finished"},({payload}:any)=>{handleGameIncomingPacket({...payload,type:"GAME_FINISHED"});}).on("broadcast",{event:"game_state"},({payload}:any)=>{if(payload?.game){const check=validateCardGameBoard(payload.game.type,payload.game.board_state,payload.game.players||[]);if(!check.ok){console.error(check.message);addGameLog(check.message);return;}setActiveGame(payload.game);setGameBoard(payload.game.board_state);clearPokerPending();setPokerFlipped(false);clearDominoPending();if(payload.game.type==="ludo"){setGameDice(null);setGameDiceRolling(false);setDiceAnim(payload.game.board_state?.lastRoll?"docked":"idle");}setGameTurn(payload.game.turn_handle);if(payload.game.status==="finished"){const result=payload.result||{winner:payload.game.winner_handle,pot:payload.game.pot,reason:payload.game.finish_reason,gameType:payload.game.type,bet:Number(payload.game.bets?.[0]?.amount)||0,players:payload.game.players,gameId:payload.game.id};setGameResult(result);setPayoutPending(!!(result.payoutPending||payload.game.payout_pending));setPayoutRetrying(false);setRematchVotes({});setOpponentLeft(false);}}}).on("broadcast",{event:"game_rematch_vote"},({payload}:any)=>{void receiveRematchVote(payload);}).on("broadcast",{event:"game_result_left"},({payload}:any)=>{if(payload?.gameId===activeGame.id){setOpponentLeft(true);addGameLog(`${payload.handle} left the finished game`);}}).on("broadcast",{event:"game_quit"},({payload}:any)=>{if(payload?.gameId===activeGame.id)handleGameIncomingPacket({...payload,type:"GAME_QUIT"});}).on("broadcast",{event:"game_move"},({payload}:any)=>{if(payload?.board){const check=validateCardGameBoard(activeGame.type,payload.board,activeGame.players||[]);if(!check.ok){console.error(check.message);addGameLog(check.message);return;}setGameBoard(payload.board);setGameTurn(payload.turn_handle);if(activeGame.type==="poker"&&payload.handle!==myHandle)clearPokerPending();if(activeGame.type==="dominoes")clearDominoPending();if(activeGame.type==="ludo")setGameDice(null);addGameLog(payload.log||"Move received");}}).subscribe();
    setGameChannel(ch);
    return ()=>{try{supabase.removeChannel(ch);}catch{}};
  }
},[activeGame?.id,activeGame?.status,gameMode]);

useEffect(()=>{
  if(!myHandle||gameMode==="local")return;
  const ch=supabase.channel(`game-user-${myHandle}`)
    .on("broadcast",{event:"game_finished"},({payload}:any)=>{handleGameIncomingPacket({...payload,type:"GAME_FINISHED"});})
    .on("broadcast",{event:"game_special_invite"},({payload}:any)=>{
      if(payload?.invite)setPendingRematchInvite(payload);
    })
    .on("broadcast",{event:"game_special_roster"},({payload}:any)=>{
      if(payload?.game&&payload?.result){setActiveGame(payload.game);setGameResult(payload.result);setGamePlayers(payload.game.players||[]);setGameBoard(payload.game.board_state);}
    })
    .on("broadcast",{event:"game_added"},({payload}:any)=>{
      const g=payload?.game;if(!g)return;
      setActiveGame(g);setGameMode(g.game_mode||"online");setGameTab(g.type||g.game_type||"ludo");setGameBoard(g.board_state);setGamePlayers(g.players||[]);setGamePot(Number(g.pot)||0);setGameTurn(g.turn_handle||"");setShowGameLobby(false);setGameResult(null);
    })
    .subscribe();
  return ()=>{try{supabase.removeChannel(ch);}catch{}};
},[myHandle,gameMode]);
useEffect(()=>{
  if(!activeGame||!specialGameInvites||!gameInvites.length)return;
  const process=async()=>{
    for(const [inviteId,meta] of Object.entries(specialGameInvites) as any[]){
      if(processedSpecialGameInvites.includes(inviteId))continue;
      const inv=gameInvites.find((x:any)=>String(x.id)===String(inviteId));
      if(!inv||inv.status!=="accepted")continue;
      setProcessedSpecialGameInvites(prev=>[...prev,inviteId]);
      if(meta.kind==="rematch"&&gameResult&&activeGame.id===meta.gameId){
        const players=Array.from(new Set([...(gameResult.players||activeGame.players||[]),meta.handle]));
        const nextGame={...activeGame,players};
        const nextResult={...gameResult,players};
        setActiveGame(nextGame);setGameResult(nextResult);setGamePlayers(players);
        if((activeGame.game_mode||gameMode)==="online"){
          try{await gameChannel?.send({type:"broadcast",event:"game_state",payload:{game:nextGame,result:nextResult}});}catch{}
          await sendGameUserSignal(meta.handle,"game_special_roster",{game:nextGame,result:nextResult});
        }else await gameSendOffline({type:"GAME_REMATCH_ROSTER",gameId:activeGame.id,game:nextGame,result:nextResult},players);
      }
      if(meta.kind==="ludo_add"&&activeGame.type==="ludo"&&activeGame.id===meta.gameId){
        if((activeGame.players||[]).length>=4){alert("Ludo is full - invite was accepted too late.");continue;}
        const {data,error}=await supabase.rpc("game_add_player",{p_game_id:String(activeGame.id),p_new_player:String(meta.handle),p_bet:Number(meta.bet)||0});
        if(error||!data?.ok){alert(gameDbErrorText("Could not add Ludo player",error||{message:"RPC did not confirm success"}));continue;}
        const {data:updated,error:fetchError}=await supabase.from("games").select("*").eq("id",activeGame.id).single();
        if(fetchError||!updated){alert(gameDbErrorText("Player was added but game refresh failed",fetchError||{message:"No updated game row"}));continue;}
        const normalized={...updated,type:updated.type||updated.game_type,game_type:updated.game_type||updated.type};
        const existingPlayers=activeGame.players||[];
        const existingColors={...(activeGame.player_colors||getLudoPlayerColorMap(existingPlayers))};
        const returnedColors={...(normalized.player_colors||{})};
        const colorChanged=existingPlayers.some((h:string)=>returnedColors[h]&&existingColors[h]&&returnedColors[h]!==existingColors[h]);
        const usedColors=existingPlayers.map((h:string)=>existingColors[h]).filter(Boolean);
        const availableColors=["red","green","yellow","blue"].filter((c:string)=>!usedColors.includes(c));
        const newColor=availableColors.includes(String(data.color||"").toLowerCase())?String(data.color).toLowerCase():availableColors[0];
        const safeColors={...returnedColors,...existingColors,[meta.handle]:newColor};
        const safeBoard={...(normalized.board_state||{}),...(activeGame.board_state||{}),pieces:{...(normalized.board_state?.pieces||{}),...(activeGame.board_state?.pieces||{})},placements:activeGame.board_state?.placements||normalized.board_state?.placements||[]};
        if(!safeBoard.pieces?.[newColor])safeBoard.pieces={...(safeBoard.pieces||{}),[newColor]:[-1,-1,-1,-1]};
        if(colorChanged)alert("Ludo player colour conflict detected. Existing player colours were kept unchanged.");
        normalized.player_colors=safeColors;normalized.board_state=safeBoard;
        setActiveGame(normalized);setGameBoard(normalized.board_state);setGamePlayers(normalized.players||[]);setGamePot(Number(normalized.pot)||0);
        try{await gameChannel?.send({type:"broadcast",event:"game_state",payload:{game:normalized}});}catch{}
        await sendGameUserSignal(meta.handle,"game_added",{game:normalized});
        addGameLog(`${meta.handle} joined Ludo • ${data.color} • Pot $${Number(normalized.pot||0).toFixed(2)}`);
      }
    }
  };
  void process();
},[gameInvites,specialGameInvites,processedSpecialGameInvites,activeGame?.id,gameResult]);
const removeCirclePerson = async (otherHandle:string, kind:string)=>{ if(!confirm("Remove "+otherHandle+" from "+kind+"?")) return; const toDelete = circleInvites.filter((x:any)=> x.kind===kind && x.status==="accepted" && ((x.from_handle===myHandle && x.to_handle===otherHandle) || (x.from_handle===otherHandle && x.to_handle===myHandle))); setCircleInvites(prev=>prev.filter((x:any)=> !toDelete.some((d:any)=>d.id===x.id))); for(const d of toDelete){ await supabase.from("circle_invites").delete().eq("id", d.id); } };
  // ===== $QUAT$ BACKGROUNDS - Facebook style, emojis around edges, open middle =====
const QUAD_BGS:any = {
  none: { name:"None", bg:"#111", color:"white", emoji:"⬜" },
  laugh: { name:"😂 Laugh", bg:"#FFDE00", color:"#000000", emoji:"😂" },
  cry: { name:"😭 Cry", bg:"#FFDE00", color:"#000000", emoji:"😭" },
  love: { name:"❤️ Love", bg:"linear-gradient(135deg,#ff0844,#ff5e7a)", color:"#FFFFFF", emoji:"❤️" },
  red: { name:"🔴 Red", bg:"linear-gradient(135deg,#D50000,#FF5252)", color:"#FFFFFF", emoji:"❤️" },
  purple: { name:"💜 Purple", bg:"linear-gradient(135deg,#4A00E0,#8E2DE2)", color:"#FFFFFF", emoji:"💜" },
  fire: { name:"🔥 Fire", bg:"linear-gradient(135deg,#ff4d00,#ffb800)", color:"#FFFFFF", emoji:"🔥" },
  gold: { name:"👑 Gold", bg:"linear-gradient(135deg,#D4AF37,#FFF3A3)", color:"#000000", emoji:"👑" },
  ocean: { name:"🌊 Ocean", bg:"linear-gradient(135deg,#00c6ff,#0072ff)", color:"#FFFFFF", emoji:"🌊" },
  money: { name:"💰 Money", bg:"linear-gradient(135deg,#00b894,#00ff88)", color:"#000000", emoji:"💰" },
  party: { name:"🎉 Party", bg:"linear-gradient(135deg,#ff00aa,#ffea00)", color:"#FFFFFF", emoji:"🎉" },
};
const renderQuadBg = (bgId:string, text:string, isComment:boolean)=>{
  const b = QUAD_BGS[bgId] || QUAD_BGS.none;
  if(!bgId || bgId==="none") return isComment ? (<div style={{color:"white", fontSize:"13px"}}>{text}</div>) : (<div style={{color:"white", margin:"8px 0"}}>{text}</div>);
  const row = b.emoji+" "+b.emoji+" "+b.emoji+" "+b.emoji+" "+b.emoji;
  return (
    <div style={{background:b.bg, borderRadius:"12px", margin:"8px 0", position:"relative", overflow:"hidden", minHeight: isComment ? "110px" : "170px", display:"flex", alignItems:"center", justifyContent:"center", padding:"12px"}}>
      {/* TOP ROW - emojis */}
      <div style={{position:"absolute", top:"6px", left:0, right:0, textAlign:"center", fontSize:"26px", letterSpacing:"2px", opacity:0.95, whiteSpace:"nowrap", overflow:"hidden"}}>{row}</div>
      {/* BOTTOM ROW - emojis */}
      <div style={{position:"absolute", bottom:"6px", left:0, right:0, textAlign:"center", fontSize:"26px", letterSpacing:"2px", opacity:0.95, whiteSpace:"nowrap", overflow:"hidden"}}>{row}</div>
      {/* LEFT + RIGHT - emojis */}
      <div style={{position:"absolute", left:"8px", top:"50%", transform:"translateY(-50%)", fontSize:"30px", opacity:0.95}}>{b.emoji}<br/>{b.emoji}</div>
      <div style={{position:"absolute", right:"8px", top:"50%", transform:"translateY(-50%)", fontSize:"30px", opacity:0.95}}>{b.emoji}<br/>{b.emoji}</div>
      {/* OPEN MIDDLE - TEXT ONLY */}
      <div style={{position:"relative", color:b.color, fontWeight:"900", fontSize: isComment ? "19px" : "26px", lineHeight:"1.2", textAlign:"center", maxWidth:"70%", textShadow: b.color==="#FFFFFF" ? "0 2px 8px rgba(0,0,0,0.45)" : "none"}}>{text}</div>
    </div>
  );
};
  // ===== $QUAT$ ENGINE - FIXED, NO TYPOS =====
const [quads, setQuads] = useState<any[]>([]);
const [quadMembers, setQuadMembers] = useState<any[]>([]);
const [quadPosts, setQuadPosts] = useState<any[]>([]);
const [quadPostReactions, setQuadPostReactions] = useState<any[]>([]);
const [quadComments, setQuadComments] = useState<any[]>([]);
const [quadCommentReactions, setQuadCommentReactions] = useState<any[]>([]);
const [quadShares, setQuadShares] = useState<any[]>([]);
const [quadRules, setQuadRules] = useState<any[]>([]);
const [quadJoinQuestions, setQuadJoinQuestions] = useState<any[]>([]);
const [quadJoinAnswers, setQuadJoinAnswers] = useState<any[]>([]);
const [quadReports, setQuadReports] = useState<any[]>([]);
const [quadLogs, setQuadLogs] = useState<any[]>([]);
const [quadBlocks, setQuadBlocks] = useState<any[]>([]);
const [quadEvents, setQuadEvents] = useState<any[]>([]);
const [quadEventRsvps, setQuadEventRsvps] = useState<any[]>([]);
const [quadPolls, setQuadPolls] = useState<any[]>([]);
const [quadPollOptions, setQuadPollOptions] = useState<any[]>([]);
const [quadPollVotes, setQuadPollVotes] = useState<any[]>([]);
const [openQuad, setOpenQuad] = useState<any>(null);
const [quadTab, setQuadTab] = useState<"mine"|"joined">("mine");
const [quadInnerTab, setQuadInnerTab] = useState("feed");
useEffect(()=>{
  (window as any).__simCircleBack=()=>{
    if(circleTab==="hub") return false;
    if(circleTab==="quads" && openQuad){
      if(quadInnerTab!=="feed"){setQuadInnerTab("feed");return true;}
      const backTab=openQuad.creator_handle===myHandle?"myquads":"joinedquads";
      setOpenQuad(null);
      setCircleTab(backTab);
      return true;
    }
    setCircleTab("hub");
    return true;
  };
  return ()=>{delete (window as any).__simCircleBack;};
},[circleTab,openQuad,quadInnerTab,myHandle]);
const [showCreateQuad, setShowCreateQuad] = useState(false);
const [quadName, setQuadName] = useState("");
const [quadDesc, setQuadDesc] = useState("");
const [quadPrivacy, setQuadPrivacy] = useState("public");
const [quadWhoCanPost, setQuadWhoCanPost] = useState("everyone");
const [quadRequireApproval, setQuadRequireApproval] = useState(false);
const [quadPostText, setQuadPostText] = useState("");
const [quadPostBg, setQuadPostBg] = useState("none"); 
const [quadPostImage, setQuadPostImage] = useState("");
const [quadPostAsAnnouncement, setQuadPostAsAnnouncement] = useState(false);
const [quadSearch, setQuadSearch] = useState("");
const [quadCommentText, setQuadCommentText] = useState("");
const [quadCommentBg, setQuadCommentBg] = useState("none");
const [quadCommentImage, setQuadCommentImage] = useState("");
const [openCommentsPostId, setOpenCommentsPostId] = useState<any>(null);
const [selectedQuadPost, setSelectedQuadPost] = useState<any>(null);
const [replyToCommentId, setReplyToCommentId] = useState<any>(null);
const [replyText, setReplyText] = useState("");
const [newRuleTitle, setNewRuleTitle] = useState("");
const [newRuleDesc, setNewRuleDesc] = useState("");
const [newJoinQuestion, setNewJoinQuestion] = useState("");
const [eventTitle, setEventTitle] = useState("");
const [eventDate, setEventDate] = useState("");
const [eventLocation, setEventLocation] = useState("");
const [pollQuestion, setPollQuestion] = useState("");
const [pollOptions, setPollOptions] = useState("");

const myQuads = quads.filter((s:any)=>s.creator_handle===myHandle);
const joinedQuads = quads.filter((s:any)=>s.creator_handle!==myHandle && quadMembers.find((m:any)=>m.sqat_id===s.id && m.member_handle===myHandle && m.status==="approved"));
const pendingQuads = quads.filter((s:any)=>quadMembers.find((m:any)=>m.sqat_id===s.id && m.member_handle===myHandle && m.status==="pending"));
const publicQuadsToJoin = quads.filter((s:any)=>s.creator_handle!==myHandle && s.privacy==="public" && !quadMembers.find((m:any)=>m.sqat_id===s.id && m.member_handle===myHandle));
const myQuadMembership = openQuad ? quadMembers.find((m:any)=>m.sqat_id===openQuad.id && m.member_handle===myHandle) : null;
const isQuadAdmin = openQuad ? openQuad.creator_handle===myHandle : false;
const isQuadAdminOrMod = openQuad ? (isQuadAdmin || (myQuadMembership?.member_handle===myHandle && (myQuadMembership?.role==="admin" || !!myQuadMembership?.is_moderator))) : false;
const approvedQuadMembers = openQuad ? quadMembers.filter((m:any)=>m.sqat_id===openQuad.id && m.status==="approved") : [];
const pendingQuadMembers = openQuad ? quadMembers.filter((m:any)=>m.sqat_id===openQuad.id && m.status==="pending") : [];
const pendingQuadPosts = openQuad ? quadPosts.filter((p:any)=>p.sqat_id===openQuad.id && p.status==="pending") : [];
const filteredQuadPosts = openQuad ? quadPosts.filter((p:any)=>p.sqat_id===openQuad.id && p.status!=="pending" && (!quadSearch || (p.text||"").toLowerCase().includes(quadSearch.toLowerCase()))).sort((a:any,b:any)=>((b.is_pinned?1:0)-(a.is_pinned?1:0)) || ((new Date(b.created_at||0).getTime())-(new Date(a.created_at||0).getTime()))) : [];
const isMuted = (()=>{ if(!openQuad) return ""; const bl=quadBlocks.find((b:any)=>b.sqat_id===openQuad.id && b.member_handle===myHandle && b.type==="muted"); if(!bl) return ""; if(bl.mute_until && new Date(bl.mute_until)<new Date()) return ""; return bl.mute_until ? new Date(bl.mute_until).toLocaleString() : "muted"; })();
const logQuad = async (sqatId:string, action:string, detail:string="")=>{ try{ await supabase.from("sqat_logs").insert({sqat_id:sqatId, actor_handle:myHandle, action, detail}); }catch(e){} };
  const loadAdminPending = async ()=>{
  const {data:m} = await supabase.from("sim_policy_members").select("*").eq("status","pending").order("created_at",{ascending:false});
  if(m) setAdminPendingMembers(m);
  const {data:p} = await supabase.from("sim_policy_payments").select("*").eq("status","pending").order("created_at",{ascending:false});
  if(p) setAdminPendingPayments(p);
};
const adminApproveMember = async (id:string)=>{ const {error} = await supabase.rpc("admin_approve_member",{p_id:id}); if(error) alert(error.message); else { alert("✅ Approved"); loadAdminPending(); } };
const adminRejectMember = async (id:string)=>{ if(!confirm("Reject this signup?")) return; const {error} = await supabase.rpc("admin_reject_member",{p_id:id}); if(error) alert(error.message); else { alert("❌ Rejected"); loadAdminPending(); } };
const adminApprovePayment = async (id:string)=>{ const {error} = await supabase.rpc("admin_approve_payment",{p_id:id}); if(error) alert(error.message); else { alert("✅ Payment Approved"); loadAdminPending(); } };
const adminRejectPayment = async (id:string)=>{ if(!confirm("Reject this payment?")) return; const {error} = await supabase.rpc("admin_reject_payment",{p_id:id}); if(error) alert(error.message); else { alert("❌ Payment Rejected"); loadAdminPending(); } };
const loadQuads = async ()=>{ const {data}=await supabase.from("sqats").select("*").order("created_at",{ascending:false}); if(data) setQuads(data); const {data:mem}=await supabase.from("sqat_members").select("*").eq("member_handle",myHandle); if(mem) setQuadMembers(mem); };
const openQuadGroup = async (s:any)=>{ markQuadNotifsRead(s.id); setOpenQuad(s); setCircleTab("quads"); setQuadInnerTab("feed"); setQuadSearch(""); setOpenCommentsPostId(null); const {data:posts}=await supabase.from("sqat_posts").select("*").eq("sqat_id",s.id).order("created_at",{ascending:false}); if(posts) setQuadPosts(posts); const {data:pr}=await supabase.from("sqat_post_reactions").select("*"); if(pr) setQuadPostReactions(pr); const {data:sh}=await supabase.from("sqat_post_shares").select("*"); if(sh) setQuadShares(sh); const {data:rules}=await supabase.from("sqat_rules").select("*").eq("sqat_id",s.id); if(rules) setQuadRules(rules); const {data:jq}=await supabase.from("sqat_join_questions").select("*").eq("sqat_id",s.id); if(jq) setQuadJoinQuestions(jq); const {data:ja}=await supabase.from("sqat_join_answers").select("*").eq("sqat_id",s.id); if(ja) setQuadJoinAnswers(ja); const {data:rep}=await supabase.from("sqat_reports").select("*").eq("sqat_id",s.id); if(rep) setQuadReports(rep); const {data:logs}=await supabase.from("sqat_logs").select("*").eq("sqat_id",s.id).order("created_at",{ascending:false}); if(logs) setQuadLogs(logs); const {data:bl}=await supabase.from("sqat_blocks").select("*").eq("sqat_id",s.id); if(bl) setQuadBlocks(bl); const {data:ev}=await supabase.from("sqat_events").select("*").eq("sqat_id",s.id); if(ev) setQuadEvents(ev); const {data:rsv}=await supabase.from("sqat_event_rsvps").select("*"); if(rsv) setQuadEventRsvps(rsv); const {data:pl}=await supabase.from("sqat_polls").select("*").eq("sqat_id",s.id); if(pl) setQuadPolls(pl); const {data:po}=await supabase.from("sqat_poll_options").select("*"); if(po) setQuadPollOptions(po); const {data:pv}=await supabase.from("sqat_poll_votes").select("*"); if(pv) setQuadPollVotes(pv); const {data:allMem}=await supabase.from("sqat_members").select("*").eq("sqat_id",s.id); if(allMem) setQuadMembers((prev:any[])=>[...prev.filter((m:any)=>m.sqat_id!==s.id), ...allMem]); };
const createQuad = async ()=>{ if(myQuads.length>=10){alert("❌ Max 10 $QUAT$");return;} if(!quadName.trim()){alert("Name needed");return;} const {data,error}=await supabase.from("sqats").insert({name:quadName.trim(),description:quadDesc,privacy:quadPrivacy,who_can_post:quadWhoCanPost,creator_handle:myHandle,require_post_approval:quadRequireApproval}).select().single(); if(error){alert(error.message);return;} await supabase.from("sqat_members").insert({sqat_id:data.id,member_handle:myHandle,role:"admin",status:"approved"}); setShowCreateQuad(false); setQuadName(""); setQuadDesc(""); loadQuads(); };
const joinQuad = async (s:any)=>{ if(s.privacy==="private"){ return requestJoinQuad(s); } const {error}=await supabase.from("sqat_members").insert({sqat_id:s.id,member_handle:myHandle,role:"member",status:"approved"}); if(error) alert(error.message); else { await logQuad(s.id,"joined",""); loadQuads(); } };
const requestJoinQuad = async (s:any)=>{ const qs=quadJoinQuestions.filter((q:any)=>q.sqat_id===s.id); let answers:any[]=[]; for(const q of qs){ const a=prompt(q.question); if(a) answers.push({sqat_id:s.id,member_handle:myHandle,question_id:q.id,answer:a}); } if(answers.length) await supabase.from("sqat_join_answers").insert(answers); const {error}=await supabase.from("sqat_members").insert({sqat_id:s.id,member_handle:myHandle,role:"member",status:"pending"}); if(error) alert(error.message); else { alert("Request sent - waiting for admin"); loadQuads(); } };
  const approveMember = async (id:string)=>{ if(!isQuadAdminOrMod){alert("❌ Admin only");return;} await supabase.from("sqat_members").update({status:"approved"}).eq("id",id); if(openQuad) openQuadGroup(openQuad); };
  const declineMember = async (id:string)=>{ if(!isQuadAdminOrMod){alert("❌ Admin only");return;} await supabase.from("sqat_members").delete().eq("id",id); if(openQuad) openQuadGroup(openQuad); };
  const leaveQuad = async ()=>{ if(!openQuad) return; if(isQuadAdmin){alert("❌ Creator cannot leave - delete group instead");return;} if(!confirm("Leave this $QUAT$?")) return; await supabase.from("sqat_members").delete().eq("sqat_id",openQuad.id).eq("member_handle",myHandle); setOpenQuad(null); loadQuads(); };
  const deleteQuadGroup = async ()=>{ if(!isQuadAdmin){alert("❌ Creator only");return;} if(!confirm("Delete this whole $QUAT forever?")) return; await supabase.from("sqats").delete().eq("id",openQuad.id); setOpenQuad(null); loadQuads(); };
  const postInQuad = async ()=>{ if(!openQuad || (!quadPostText.trim() && !quadPostImage)) return; if(openQuad.who_can_post==="admin_only" && !isQuadAdminOrMod){alert("❌ Admin only");return;} if(isMuted){alert("🔇 You are muted");return;} const status = openQuad.require_post_approval && !isQuadAdminOrMod ? "pending" : "approved"; const {data:newPost, error} = await supabase.from("sqat_posts").insert({sqat_id:openQuad.id,author_handle:myHandle,text:quadPostText,image_url:quadPostImage||null,bg:quadPostBg,status,is_announcement:quadPostAsAnnouncement&&isQuadAdminOrMod}).select().single(); if(error){alert(error.message);return;} if(newPost && status==="approved"){ await notifyQuadMembers(openQuad.id, newPost.id, myHandle, quadPostText); } setQuadPostText(""); setQuadPostImage(""); setQuadPostBg("none"); if(openQuad) openQuadGroup(openQuad); };
  const approveQuadPost = async (id:string)=>{ if(!isQuadAdminOrMod){alert("❌ Admin only");return;} await supabase.from("sqat_posts").update({status:"approved"}).eq("id",id); if(openQuad) openQuadGroup(openQuad); };
  const deleteQuadPost = async (id:string)=>{ if(!confirm("Delete this post?")) return; const p = quadPosts.find((x:any)=>x.id===id); if(!isQuadAdminOrMod && p?.author_handle!==myHandle){alert("❌ You can only delete your own post");return;} await supabase.from("sqat_posts").delete().eq("id",id); if(openQuad){ await logQuad(openQuad.id,"deleted post",""); openQuadGroup(openQuad);} };
  const togglePinQuadPost = async (p:any)=>{ if(!isQuadAdminOrMod){alert("❌ Admin only");return;} await supabase.from("sqat_posts").update({is_pinned:!p.is_pinned}).eq("id",p.id); if(openQuad) openQuadGroup(openQuad); };
  const postQuadComment = async (postId:string)=>{ if(!quadCommentText.trim() && !quadCommentImage) return; if(isMuted){alert("🔇 You are muted");return;} const {error}=await supabase.from("sqat_comments").insert({sqat_post_id:postId,author_handle:myHandle,text:quadCommentText,image_url:quadCommentImage||null,bg:"none"}); if(error){alert(error.message);return;} setQuadCommentText(""); setQuadCommentImage(""); setQuadCommentBg("none"); await loadQuadComments(postId); };
  const postQuadReply = async (postId:string,parentId:string)=>{ if(!replyText.trim()) return; if(isMuted){alert("🔇 You are muted");return;} const {error}=await supabase.from("sqat_comments").insert({sqat_post_id:postId,parent_comment_id:parentId,author_handle:myHandle,text:replyText,bg:"none"}); if(error){alert(error.message);return;} setReplyText(""); setReplyToCommentId(null); await loadQuadComments(postId); };
  const deleteQuadComment = async (id:string)=>{ if(!confirm("Delete this comment?")) return; const c = quadComments.find((x:any)=>x.id===id); if(!isQuadAdminOrMod && c?.author_handle!==myHandle){alert("❌ You can only delete your own comment");return;} await supabase.from("sqat_comments").delete().eq("id",id); if(openQuad) openQuadGroup(openQuad); };
  const loadQuadComments = async (postId:string)=>{ const {data}=await supabase.from("sqat_comments").select("*").eq("sqat_post_id",postId).order("created_at",{ascending:true}); if(data) setQuadComments(data); };
  const reactQuadPost = async (postId:string,emoji:string)=>{ const mine=quadPostReactions.find((r:any)=>r.sqat_post_id===postId && r.member_handle===myHandle); if(mine){ const {error:delErr}=await supabase.from("sqat_post_reactions").delete().eq("id",mine.id); if(delErr) return alert("React delete failed: "+delErr.message); } if(!mine || mine.emoji!==emoji){ const {error:insErr}=await supabase.from("sqat_post_reactions").insert({sqat_post_id:postId,member_handle:myHandle,emoji}); if(insErr) return alert("React failed: "+insErr.message); } const {data}=await supabase.from("sqat_post_reactions").select("*"); if(data) setQuadPostReactions(data); };
  const myQuadPostReaction = (postId:string)=>{ const r=quadPostReactions.find((x:any)=>x.sqat_post_id===postId && x.member_handle===myHandle); return r?.emoji||""; };
  const countQuadPostReaction = (postId:string,emoji:string)=> quadPostReactions.filter((x:any)=>x.sqat_post_id===postId && x.emoji===emoji).length;
  const reactQuadComment = async (commentId:string,emoji:string)=>{ const mine=quadCommentReactions.find((r:any)=>r.sqat_comment_id===commentId && r.member_handle===myHandle); if(mine){ const {error:delErr}=await supabase.from("sqat_comment_reactions").delete().eq("id",mine.id); if(delErr) return alert("Comment react delete failed: "+delErr.message); } if(!mine || mine.emoji!==emoji){ const {error:insErr}=await supabase.from("sqat_comment_reactions").insert({sqat_comment_id:commentId,member_handle:myHandle,emoji}); if(insErr) return alert("Comment react failed: "+insErr.message); } const {data}=await supabase.from("sqat_comment_reactions").select("*"); if(data) setQuadCommentReactions(data); };
  const myQuadCommentReaction = (commentId:string)=>{ const r=quadCommentReactions.find((x:any)=>x.sqat_comment_id===commentId && x.member_handle===myHandle); return r?.emoji||""; };
  const countQuadCommentReaction = (commentId:string,emoji:string)=> quadCommentReactions.filter((x:any)=>x.sqat_comment_id===commentId && x.emoji===emoji).length;
  const openQuadPostViewer = async (p:any)=>{ setSelectedQuadPost(p); setOpenCommentsPostId(p.id); await loadQuadComments(p.id); const {data:pr}=await supabase.from("sqat_post_reactions").select("*"); if(pr) setQuadPostReactions(pr); const {data:cr}=await supabase.from("sqat_comment_reactions").select("*"); if(cr) setQuadCommentReactions(cr); };
  const toggleQuadPostReaction = async (postId:string,emoji:string)=>{ const ex = quadPostReactions.find((r:any)=>r.sqat_post_id===postId && r.member_handle===myHandle && r.emoji===emoji); if(ex) await supabase.from("sqat_post_reactions").delete().eq("id",ex.id); else await supabase.from("sqat_post_reactions").insert({sqat_post_id:postId,member_handle:myHandle,emoji}); if(openQuad) openQuadGroup(openQuad); };
  const shareQuadPost = async (p:any)=>{ const choice=prompt("Share to: 1=Feed, 2=Another $QUAT$, 3=Copy Link"); if(choice==="3"){ if(navigator.clipboard) navigator.clipboard.writeText("Check this $QUAT$ post: "+(p.text||"")); alert("Link copied"); await supabase.from("sqat_post_shares").insert({sqat_post_id:p.id,shared_by_handle:myHandle,share_to:"copy"}); } else if(choice==="1"){ await supabase.from("sqat_post_shares").insert({sqat_post_id:p.id,shared_by_handle:myHandle,share_to:"feed",caption:p.text}); alert("Shared to Feed"); } else if(choice==="2"){ const target=prompt("Enter $QUAT$ name to share to:"); if(!target) return; const q = quads.find((x:any)=>x.name.toLowerCase()===target.toLowerCase()); if(!q){alert("Group not found");return;} await supabase.from("sqat_posts").insert({sqat_id:q.id,author_handle:myHandle,text:p.text,image_url:p.image_url||null,bg:p.bg||"none",status:"approved"}); alert("Shared to "+q.name); } if(openQuad) openQuadGroup(openQuad); };
  const reportQuadPost = async (p:any,reason:string)=>{ await supabase.from("sqat_reports").insert({sqat_id:openQuad.id,post_id:p.id,reporter_handle:myHandle,reason}); alert("Reported"); if(openQuad) openQuadGroup(openQuad); };
  const reportQuadComment = async (c:any,reason:string)=>{ await supabase.from("sqat_reports").insert({sqat_id:openQuad.id,comment_id:c.id,reporter_handle:myHandle,reason}); alert("Reported"); if(openQuad) openQuadGroup(openQuad); };
  const resolveReport = async (id:string,status:string)=>{ if(!isQuadAdminOrMod){alert("❌ Admin only");return;} const rep=quadReports.find((r:any)=>r.id===id); await supabase.from("sqat_reports").update({status}).eq("id",id); if(status==="deleted" && rep?.post_id) await supabase.from("sqat_posts").delete().eq("id",rep.post_id); if(status==="deleted" && rep?.comment_id) await supabase.from("sqat_comments").delete().eq("id",rep.comment_id); if(openQuad) openQuadGroup(openQuad); };
  const addQuadRule = async ()=>{ if(!isQuadAdminOrMod){alert("❌ Admin only");return;} if(!newRuleTitle.trim()) return; await supabase.from("sqat_rules").insert({sqat_id:openQuad.id,title:newRuleTitle,description:newRuleDesc}); setNewRuleTitle(""); setNewRuleDesc(""); if(openQuad) openQuadGroup(openQuad); };
  const deleteQuadRule = async (id:string)=>{ if(!isQuadAdminOrMod){alert("❌ Admin only");return;} await supabase.from("sqat_rules").delete().eq("id",id); if(openQuad) openQuadGroup(openQuad); };
  const addJoinQuestion = async ()=>{ if(!isQuadAdminOrMod){alert("❌ Admin only");return;} if(!newJoinQuestion.trim()) return; await supabase.from("sqat_join_questions").insert({sqat_id:openQuad.id,question:newJoinQuestion}); setNewJoinQuestion(""); if(openQuad) openQuadGroup(openQuad); };
  const deleteJoinQuestion = async (id:string)=>{ if(!isQuadAdminOrMod){alert("❌ Admin only");return;} await supabase.from("sqat_join_questions").delete().eq("id",id); if(openQuad) openQuadGroup(openQuad); };
  const toggleModerator = async (m:any)=>{ if(!isQuadAdmin){alert("❌ Creator only");return;} await supabase.from("sqat_members").update({is_moderator:!m.is_moderator}).eq("id",m.id); await logQuad(openQuad.id, m.is_moderator?"removed moderator":"made moderator", m.member_handle); if(openQuad) openQuadGroup(openQuad); };
  const muteQuadMember = async (handle:string)=>{ if(!isQuadAdminOrMod){alert("❌ Admin only");return;} const until=new Date(Date.now()+24*60*60*1000).toISOString(); await supabase.from("sqat_blocks").upsert({sqat_id:openQuad.id,member_handle:handle,type:"muted",mute_until:until,by_handle:myHandle},{onConflict:"sqat_id,member_handle,type"}); await logQuad(openQuad.id,"muted member",handle); if(openQuad) openQuadGroup(openQuad); };
  const blockQuadMember = async (handle:string)=>{ if(!isQuadAdmin){alert("❌ Creator only");return;} if(!confirm("Block "+handle+"?")) return; await supabase.from("sqat_blocks").insert({sqat_id:openQuad.id,member_handle:handle,type:"blocked",by_handle:myHandle}); await supabase.from("sqat_members").delete().eq("sqat_id",openQuad.id).eq("member_handle",handle); await logQuad(openQuad.id,"blocked member",handle); if(openQuad) openQuadGroup(openQuad); };
  const createQuadEvent = async ()=>{ if(!isQuadAdminOrMod){alert("❌ Admin / Mod only");return;} if(!eventTitle.trim()||!eventDate){alert("Title + date needed");return;} await supabase.from("sqat_events").insert({sqat_id:openQuad.id,title:eventTitle,event_date:eventDate,location:eventLocation,creator_handle:myHandle}); setEventTitle(""); setEventDate(""); setEventLocation(""); if(openQuad) openQuadGroup(openQuad); };
  const deleteQuadEvent = async (id:string)=>{ if(!isQuadAdminOrMod){alert("❌ Admin only");return;} await supabase.from("sqat_events").delete().eq("id",id); if(openQuad) openQuadGroup(openQuad); };
  const rsvpEvent = async (eventId:string,status:string)=>{ const ex=quadEventRsvps.find((r:any)=>r.event_id===eventId && r.member_handle===myHandle); if(ex) await supabase.from("sqat_event_rsvps").update({status}).eq("id",ex.id); else await supabase.from("sqat_event_rsvps").insert({event_id:eventId,member_handle:myHandle,status}); if(openQuad) openQuadGroup(openQuad); };
  const createQuadPoll = async ()=>{ if(!isQuadAdminOrMod){alert("❌ Admin / Mod only");return;} if(!pollQuestion.trim()||!pollOptions.trim()) return; const {data}=await supabase.from("sqat_polls").insert({sqat_id:openQuad.id,question:pollQuestion,creator_handle:myHandle}).select().single(); if(!data) return; const opts=pollOptions.split(",").map((s:string)=>s.trim()).filter(Boolean).map((o:string)=>({poll_id:data.id,option_text:o})); await supabase.from("sqat_poll_options").insert(opts); setPollQuestion(""); setPollOptions(""); if(openQuad) openQuadGroup(openQuad); };
  const deleteQuadPoll = async (id:string)=>{ if(!isQuadAdminOrMod){alert("❌ Admin only");return;} await supabase.from("sqat_polls").delete().eq("id",id); if(openQuad) openQuadGroup(openQuad); };
  const votePoll = async (pollId:string,optionId:string)=>{ const ex=quadPollVotes.find((v:any)=>v.poll_id===pollId && v.member_handle===myHandle); if(ex) await supabase.from("sqat_poll_votes").update({option_id:optionId}).eq("id",ex.id); else await supabase.from("sqat_poll_votes").insert({poll_id:pollId,option_id:optionId,member_handle:myHandle}); if(openQuad) openQuadGroup(openQuad); };
  const setQuadPrivacySetting = async (v:string)=>{ if(!isQuadAdminOrMod){alert("❌ Admin only");return;} await supabase.from("sqats").update({privacy:v}).eq("id",openQuad.id); setOpenQuad({...openQuad,privacy:v}); };
  const setQuadWhoCanPostSetting = async (v:string)=>{ if(!isQuadAdminOrMod){alert("❌ Admin only");return;} await supabase.from("sqats").update({who_can_post:v}).eq("id",openQuad.id); setOpenQuad({...openQuad,who_can_post:v}); };
  const updateQuadSetting = async (key:string,val:any)=>{ if(!isQuadAdminOrMod){alert("❌ Admin only");return;} await supabase.from("sqats").update({[key]:val}).eq("id",openQuad.id); setOpenQuad({...openQuad,[key]:val}); };
const myOffersReceived = offers.filter(o=> o.to_handle===myHandle);
const myOffersSent = offers.filter(o=> o.from_handle===myHandle);
const myOffersCount = myOffersReceived.length;
const conversations = Array.from(new Set([...myOffersReceived.map(o=>o.from_handle), ...myOffersSent.map(o=>o.to_handle), ...messages.filter(m=>m.to_handle===myHandle || m.from_handle===myHandle).map(m=> m.from_handle===myHandle ? m.to_handle : m.from_handle)])).filter(h=> h!==myHandle);

const getStatusBadge = (status?:string)=>{
if(status==="draft") return { text:"DRAFT 📝", color:"#D4AF37", bg:"rgba(212,175,55,0.15)" };
if(status==="pending") return { text:"PENDING 🔴", color:"white", bg:"#FF3B30" };
if(status==="not_for_sale") return { text:"NOT FOR SALE", color:"black", bg:"#FF7A00" };
return { text:"FOR SALE 🟢", color:"white", bg:"#0A84FF" };
};
const getProfileBadge = (status?: string) => {
if (status === "searching" || status === "sold") return { text: "$earching ♥️", color: "white", bg: "#ff4444" };
if (status === "taken" || status === "not_for_sale") return { text: "Taken 💍", color: "white", bg: "#555" };
return { text: "FREE! 💚", color: "black", bg: "#00ff88" };
};
// 🔒 SCAMMER LOCK: after 1 reaction / 1 comment / 1 offer, pic + price + description freeze, only delete whole post
const isLocked = (reactions?.length || 0) > 0 || (comments?.length || 0) > 0 || (offers?.filter((o:any)=>o.product_id===modalInfo?.id)?.length || 0) > 0;
const isMineModal = modalInfo && (modalInfo.owner_handle===myHandle || (modalInfo.owner_email===email && String(modalInfo.owner_email||"").includes("@") && String(modalInfo.owner_email||"").includes(".")) || modalInfo.isMine);
const myCityFilter = cityDisplay || city || "";
const availableMarketItems = feedProducts.filter(p=> !p.is_profile_post && !p.is_cover_post && (p.status==="for_sale" || p.status==="pending" || !p.status) && !isAdExpired(p) && (marketSearch==="" || (p.title||"").toLowerCase().includes(marketSearch.toLowerCase())) && (!myCityFilter || !p.city_display || p.city_display === myCityFilter) && !isHidden(profiles.find((pr:any)=>pr.handle===p.user_handle || pr.handle===p.owner_handle || (pr.email===p.owner_email && String(p.owner_email||"").includes("@") && String(p.owner_email||"").includes(".")))?.handle || p.owner_handle || ""));
const trendingMarketItems = [...availableMarketItems].sort((a:any,b:any)=>(b.views||0)-(a.views||0));
const displayMarketItems = marketView==="trending" ? trendingMarketItems : availableMarketItems;
useEffect(()=>{
  layerRef.current = { showImageModal, showChat, selectedUser, storePage, showNotes, showCalculator, showAddressBook, showPinPrompt, showInvite, reportTarget, worthAssetsOpen, checkoutPage, nowPlaying, adPopupId, adExpiredChoiceId, showSideloadOpen, showSplash, showCommentsFull, selectedQuadPost, personalPage, avInvite, avMode, showDeleteConfirm, showSoldConfirm, showForgot, showForgotPin, showResetPassword, showResetPin, showJobForm, showSkillForm, showCreateQuad, showRematchBet, showAddPlayer, showResultAddPlayer, pendingLobbyGame, gameResult, showBancForSale, showBancPrivate, activeProductId, showWorthBox, showAboutBox, showPublicAbout, showIdPhone };
},[showImageModal,showChat,selectedUser,storePage,showNotes,showCalculator,showAddressBook,showPinPrompt,showInvite,reportTarget,worthAssetsOpen,checkoutPage,nowPlaying,adPopupId,adExpiredChoiceId,showSideloadOpen,showSplash,showCommentsFull,selectedQuadPost,personalPage,avInvite,avMode,showDeleteConfirm,showSoldConfirm,showForgot,showForgotPin,showResetPassword,showResetPin,showJobForm,showSkillForm,showCreateQuad,showRematchBet,showAddPlayer,showResultAddPlayer,pendingLobbyGame,gameResult,showBancForSale,showBancPrivate,activeProductId,showWorthBox,showAboutBox,showPublicAbout,showIdPhone]);

  if(!authReady || showSplash){
  return(
    <div style={{ height:'100vh', width:'100vw', background:'#000', display:'flex', alignItems:'center', justifyContent:'center', position:'fixed', top:0, left:0, zIndex:9999 }}>
      <img src="/splash.png" style={{ width:'100vw', height:'100vh', objectFit:'cover' }} alt="splash" />
    </div>
  );
}
if(!loggedIn){
return(
<div style={{minHeight:"100vh", background:"black", display:"flex", flexDirection:"column", alignItems:"center", paddingTop:"80px", padding:"20px"}}>

<style>{`
@import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;500;600;700;800;900&family=Rajdhani:wght@400;500;600;700&display=swap');

:root {
  color-scheme: dark;
  --sim-gold: #e8c65a;
  --sim-gold-bright: #fff0a6;
  --sim-gold-deep: #9d7620;
  --sim-black: #050505;
  --sim-panel: #101010;
}
html, body {
  background: #030303 !important;
  color: #f5f2e8;
  font-family: 'Rajdhani', 'Arial Narrow', sans-serif !important;
}
body {
  background-image:
    radial-gradient(ellipse at 50% -15%, rgba(212,175,55,.16), transparent 48%),
    linear-gradient(135deg, #050505 0%, #101010 48%, #030303 100%) !important;
}
h1, h2, h3, strong, button {
  font-family: 'Orbitron', 'Rajdhani', sans-serif !important;
  letter-spacing: .035em;
}
h1, h2 {
  text-shadow: 0 0 14px rgba(232,198,90,.18);
}
button {
  transition: transform .16s ease, box-shadow .16s ease, filter .16s ease !important;
  box-shadow: inset 0 1px 0 rgba(255,255,255,.24), 0 4px 14px rgba(0,0,0,.35) !important;
}
button:hover {
  filter: brightness(1.12) !important;
  box-shadow: inset 0 1px 0 rgba(255,255,255,.3), 0 0 18px rgba(212,175,55,.22) !important;
}
button:active { transform: translateY(1px) scale(.99); }
input, textarea, select {
  font-family: 'Rajdhani', 'Arial Narrow', sans-serif !important;
  font-size: 16px !important;
  outline: none !important;
  box-sizing: border-box;
  transition: border-color .18s ease, box-shadow .18s ease !important;
}
input:focus, textarea:focus, select:focus {
  border-color: var(--sim-gold) !important;
  box-shadow: 0 0 0 2px rgba(212,175,55,.12), 0 0 16px rgba(212,175,55,.12) !important;
}
img { image-rendering: auto; }
div[style*="border:1px solid #333"],
div[style*="border: 1px solid #333"],
div[style*="border:1px solid #2a2a2a"],
div[style*="border: 1px solid #2a2a2a"] {
  box-shadow: inset 0 1px 0 rgba(255,255,255,.025), 0 8px 22px rgba(0,0,0,.22);
}
@media (prefers-reduced-motion: no-preference) {
  img[alt="avatar"] {
    box-shadow: 0 0 0 1px rgba(255,225,130,.22), 0 0 22px rgba(212,175,55,.12);
  }
}

/* JACKPOT SLOT-MACHINE ATMOSPHERE */
.jackpot-floaters{position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:0;isolation:isolate}
.jackpot-floaters:before{content:"";position:absolute;inset:0;background:radial-gradient(ellipse at 50% 18%,rgba(255,194,45,.11),transparent 34%),radial-gradient(ellipse at 85% 72%,rgba(255,130,0,.07),transparent 28%);}
.jackpot-number{position:absolute;display:block;font-family:'Orbitron',monospace;font-weight:900;line-height:1;white-space:nowrap;color:#ffe9a0;opacity:.17;text-shadow:0 0 7px #ffbf24,0 0 18px rgba(255,174,0,.85),0 0 36px rgba(255,115,0,.35);animation:jackpotDrift 11s ease-in-out infinite, jackpotPulse 2.8s ease-in-out infinite;will-change:transform,opacity}
.jackpot-number:nth-child(2){left:3%;top:17%;font-size:clamp(18px,4vw,32px);animation-delay:-2s}
.jackpot-number:nth-child(3){right:4%;top:31%;font-size:clamp(20px,5vw,38px);animation-delay:-5s}
.jackpot-number:nth-child(4){left:5%;top:68%;font-size:clamp(17px,4vw,29px);animation-delay:-7s}
.jackpot-number:nth-child(5){right:3%;top:79%;font-size:clamp(18px,4vw,31px);animation-delay:-3s}
.jackpot-number:nth-child(6){left:35%;top:8%;font-size:clamp(13px,2.5vw,19px);opacity:.11;animation-delay:-4s}
.jackpot-number:nth-child(7){right:22%;top:57%;font-size:clamp(14px,3vw,22px);opacity:.12;animation-delay:-8s}
.jackpot-banner{display:flex;align-items:center;justify-content:center;gap:8px;margin:0 auto 14px;padding:7px 12px;max-width:300px;border:1px solid rgba(255,205,74,.55);border-radius:999px;background:linear-gradient(180deg,rgba(82,49,0,.7),rgba(13,10,3,.9));box-shadow:0 0 12px rgba(255,180,0,.16),inset 0 1px 0 rgba(255,255,255,.18);color:#ffe49a;font:800 10px 'Orbitron',monospace;letter-spacing:.16em;text-transform:uppercase;}
.jackpot-lamp{width:6px;height:6px;border-radius:50%;background:#fff1a8;box-shadow:0 0 6px #fff0a0,0 0 12px #ffb300;animation:lampBlink 1.1s steps(2,end) infinite}
@keyframes jackpotDrift{0%,100%{transform:translate3d(0,0,0) rotate(-4deg)}50%{transform:translate3d(0,-18px,0) rotate(4deg)}}
@keyframes jackpotPulse{0%,100%{filter:brightness(.8);text-shadow:0 0 7px #ffbf24,0 0 18px rgba(255,174,0,.65)}50%{filter:brightness(1.6);text-shadow:0 0 10px #fff0a0,0 0 25px #ffbf24,0 0 44px rgba(255,115,0,.6)}}
@keyframes lampBlink{50%{opacity:.28}}
/* Give monetary totals a premium luminous finish without changing their values. */
strong,[style*="total_worth"],[style*="fontWeight:900"]{text-shadow:0 0 8px rgba(255,203,72,.08)}
@media(prefers-reduced-motion:reduce){.jackpot-number,.jackpot-lamp{animation:none!important}}

`}</style>

<div className="jackpot-floaters" aria-hidden="true">
  <span className="jackpot-number">$1M</span><span className="jackpot-number">$1M</span><span className="jackpot-number">₿a₦c</span><span className="jackpot-number">$1M W0RTH</span><span className="jackpot-number">$1000000</span><span className="jackpot-number">¥€$</span>
</div>

<div className="jackpot-banner" aria-hidden="true"><span className="jackpot-lamp"/> YOU ARE <span className="jackpot-lamp"/></div>
<h1 style={{margin:0, fontSize:"56px", fontWeight:"900"}}><span style={{color:"#D4AF37"}}>$</span><span style={{color:"white"}}>IM</span></h1>
<div style={{color:"#D4AF37", fontSize:"32px", fontWeight:"900", letterSpacing:"6px"}}>WORTH</div>
<div style={{width:"100%", maxWidth:"360px", marginTop:"40px", border:"1px solid #333", borderRadius:"24px", background:"#0a0a0a", padding:"24px"}}>
{err && <div style={{color:"#f87171", fontSize:"12px", marginBottom:"12px", textAlign:"center"}}>{err}</div>}
<input placeholder="Email" value={email} onChange={e=>{setEmail(e.target.value); setForgotEmail(e.target.value)}} style={{width:"100%", background:"#141414", border:"1px solid #222", color:"white", padding:"14px", borderRadius:"12px", marginBottom:"12px"}}/>
<input placeholder="Password" type="password" value={password} onChange={e=>setPassword(e.target.value)} style={{width:"100%", background:"#141414", border:"1px solid #222", color:"white", padding:"14px", borderRadius:"12px", marginBottom:"12px"}}/>
{authMode==="signup" && (
  <>
   <select value={signupCity} onChange={e=>{setSignupCity(e.target.value); setCity(e.target.value.split(",")[0].trim()); setCityDisplay(e.target.value);}} style={{width:"100%", background:"#141414", border:"1px solid #D4AF37", color:"white", padding:"14px", borderRadius:"12px", marginBottom:"12px"}}>
  <option value="">📍 Pick your city - City first</option>
  {SA_CITIES.map(c=><option key={c} value={c}>{c}</option>)}
</select> 
    <input placeholder="WORTH PIN (4 digits e.g. 1999)" type="password" inputMode="numeric" maxLength={4} value={worthPin} onChange={e=>setWorthPin(e.target.value.replace(/\D/g,""))} style={{width:"100%", background:"#111a00", border:"1px solid #D4AF37", color:"#D4AF37", padding:"14px", borderRadius:"12px", marginBottom:"12px", fontWeight:"900", letterSpacing:"4px"}}/>
    <input placeholder="Confirm WORTH PIN" type="password" inputMode="numeric" maxLength={4} value={worthPinConfirm} onChange={e=>setWorthPinConfirm(e.target.value.replace(/\D/g,""))} style={{width:"100%", background:"#111a00", border:"1px solid #D4AF37", color:"#D4AF37", padding:"14px", borderRadius:"12px", marginBottom:"12px", fontWeight:"900", letterSpacing:"4px"}}/>
    <div style={{fontSize:"10px", color:"#D4AF37", marginBottom:"14px", textAlign:"center", border:"1px solid #222", padding:"6px", borderRadius:"8px"}}>🔐 WORTH PIN = Lock DOOR$ when Gate is Open.</div>
  </>
)}
<button disabled={!!busy} onClick={async()=>{ if(busy) return; setBusy("login"); try{ await doLogin(); }finally{ setBusy(null); } }} style={{width:"100%", background: busy==="login" ? "#333" : "#D4AF37", color: busy==="login" ? "white" : "black", fontWeight:"900", padding:"14px", borderRadius:"12px", border:"none", cursor: busy==="login" ? "wait" : "pointer"}}>{busy==="login" ? (<DollarLoader />) : (authMode==="signup" ? "SIGN UP →" : "LOGIN →")}</button>

<div style={{display:"flex", justifyContent:"space-between", alignItems:"center", marginTop:"16px"}}>
  <div style={{color:"#666", fontSize:"13px", cursor:"pointer"}} onClick={()=>setAuthMode(authMode==="signup"?"login":"signup")}>{authMode==="signup"?"Have account? Login":"No account? Sign Up"}</div>
  <div style={{color:"#0a84ff", fontSize:"13px", cursor:"pointer", textDecoration:"underline"}} onClick={()=>setShowForgot(!showForgot)}>Forgot password?</div>
</div>
<div style={{textAlign:"right", marginTop:"8px"}}>
  <div style={{color:"#FFD700", fontSize:"13px", cursor:"pointer", textDecoration:"underline"}} onClick={()=>{ setShowForgotPin(!showForgotPin); setForgotPinEmail(email); }}>Forgot WORTH PIN?</div>
</div>

{showForgotPin && (
  <div style={{marginTop:"12px", background:"#111", padding:"14px", borderRadius:"12px", border:"1px solid #FFD700"}}>
    <div style={{fontSize:"14px", color:"#FFD700", fontWeight:"900"}}>🔑 Forgot WORTH PIN?</div>
    <div style={{fontSize:"12px", color:"#aaa", marginTop:"6px"}}>No old PIN needed bro — we send a link to your email, that proves it's you.</div>
    <input placeholder="Your Gmail" value={forgotPinEmail} onChange={e=>setForgotPinEmail(e.target.value)} style={{width:"100%", background:"#000", border:"1px solid #333", color:"white", padding:"12px", borderRadius:"10px", marginTop:"10px"}} />
    <button onClick={doForgotPin} disabled={forgotPinLoading} style={{width:"100%", background:"#FFD700", color:"black", padding:"12px", borderRadius:"10px", border:"none", fontWeight:"900", marginTop:"10px", cursor:"pointer"}}>{forgotPinLoading ? "Sending..." : "SEND PIN RESET LINK"}</button>
    {forgotPinSent && <div style={{color:"#2ecc71", fontSize:"13px", marginTop:"8px"}}>✅ Check inbox + spam — tap link to set new PIN.</div>}
  </div>
)}

{showResetPassword && (
  <div style={{marginTop:"16px", background:"#111", padding:"14px", borderRadius:"12px", border:"2px solid #FFD700"}}>
    <div style={{fontSize:"14px", color:"#FFD700", fontWeight:"900"}}>🔑 Set New Password</div>
    <div style={{fontSize:"12px", color:"#aaa", marginTop:"6px"}}>You clicked the reset link — type a new password now, don't just get logged in.</div>
    <input type="password" placeholder="New password 6+ chars" value={newPassword} onChange={e=>setNewPassword(e.target.value)} style={{width:"100%", background:"#000", border:"1px solid #333", color:"white", padding:"12px", borderRadius:"10px", marginTop:"10px"}} />
    <input type="password" placeholder="Type new password again" value={newPasswordConfirm} onChange={e=>setNewPasswordConfirm(e.target.value)} style={{width:"100%", background:"#000", border:"1px solid #333", color:"white", padding:"12px", borderRadius:"10px", marginTop:"8px"}} />
    <button onClick={doResetPassword} style={{width:"100%", background:"#FFD700", color:"black", padding:"12px", borderRadius:"10px", border:"none", fontWeight:"900", marginTop:"10px", cursor:"pointer"}}>SAVE NEW PASSWORD</button>
  </div>
)}

{showResetPin && (
  <div style={{marginTop:"16px", background:"#111", padding:"14px", borderRadius:"12px", border:"2px solid #FFD700"}}>
    <div style={{fontSize:"14px", color:"#FFD700", fontWeight:"900"}}>🔢 Set New WORTH PIN</div>
    <div style={{fontSize:"12px", color:"#aaa", marginTop:"6px"}}>Forgot PIN? Set a new 4-digit PIN now — no old PIN needed, email link proved it's you.</div>
    <input inputMode="numeric" placeholder="New 4-digit PIN e.g. 1994" value={newWorthPin} onChange={e=>setNewWorthPin(e.target.value.replace(/\D/g,"").slice(0,4))} style={{width:"100%", background:"#000", border:"1px solid #333", color:"white", padding:"12px", borderRadius:"10px", marginTop:"10px"}} />
    <input inputMode="numeric" placeholder="Type new PIN again" value={newWorthPinConfirm} onChange={e=>setNewWorthPinConfirm(e.target.value.replace(/\D/g,"").slice(0,4))} style={{width:"100%", background:"#000", border:"1px solid #333", color:"white", padding:"12px", borderRadius:"10px", marginTop:"8px"}} />
    <button onClick={doResetPin} disabled={resetPinLoading} style={{width:"100%", background:"#FFD700", color:"black", padding:"12px", borderRadius:"10px", border:"none", fontWeight:"900", marginTop:"10px", cursor:"pointer"}}>{resetPinLoading ? "Saving..." : "SAVE NEW WORTH PIN"}</button>
  </div>
)}

{showForgot && (
  <div style={{marginTop:"16px", background:"#111", padding:"14px", borderRadius:"12px", border:"1px solid #D4AF37"}}>
    {!forgotSent ? (
      <>
        <div style={{fontSize:"12px", color:"#D4AF37", marginBottom:"8px", fontWeight:"900"}}>🔐 Reset with WORTH PIN:</div>
        <div style={{fontSize:"12px", color:"#aaa", marginBottom:"8px"}}>Verification link will be sent to:</div>
        <input value={forgotEmail} onChange={e=>setForgotEmail(e.target.value)} placeholder="your@email.com" style={{width:"100%", background:"#000", border:"1px solid #333", color:"white", padding:"12px", borderRadius:"10px", marginBottom:"10px"}}/>
        <input value={forgotWorthPin} onChange={e=>setForgotWorthPin(e.target.value.replace(/\D/g,""))} placeholder="WORTH PIN (4 digits)" type="password" inputMode="numeric" maxLength={4} style={{width:"100%", background:"#111a00", border:"1px solid #D4AF37", color:"#D4AF37", padding:"12px", borderRadius:"10px", marginBottom:"10px", fontWeight:"900", letterSpacing:"4px"}}/>
        <button onClick={handleForgotPassword} disabled={forgotLoading} style={{width:"100%", background: forgotLoading ? "#333" : "#0a84ff", color:"white", padding:"10px", borderRadius:"10px", border:"none", fontWeight:"700", cursor:"pointer"}}>
          {forgotLoading ? "Checking PIN..." : "Verify PIN & Send Link"}
        </button>
      </>
    ) : (
      <div style={{textAlign:"center"}}>
        <div style={{color:"#00ff88", fontSize:"14px", fontWeight:"700"}}>✅ Link Sent!</div>
        <div style={{color:"#888", fontSize:"11px", marginTop:"6px"}}>Check inbox & spam. Click link to reset.</div>
        <div onClick={()=>{setForgotSent(false); setShowForgot(false)}} style={{color:"#0a84ff", fontSize:"12px", marginTop:"8px", cursor:"pointer"}}>Close</div>
      </div>
    )}
  </div>
)}
</div>
</div>
);
}

return(
<div style={{minHeight:"100vh", width:"100%", maxWidth:"100%", background: theme.bg, color: theme.text, margin:"0 auto", paddingBottom:"80px", boxSizing:"border-box"}}>
<style>{`html,body{margin:0 !important;padding:0 !important;width:100% !important;max-width:100% !important;background:#000 !important;overflow-x:hidden !important;}#__next{width:100% !important;max-width:100% !important;}`}</style>
<style>{`
@import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;500;600;700;800;900&family=Rajdhani:wght@400;500;600;700&display=swap');

:root {
  color-scheme: dark;
  --sim-gold: #e8c65a;
  --sim-gold-bright: #fff0a6;
  --sim-gold-deep: #9d7620;
  --sim-black: #050505;
  --sim-panel: #101010;
}
html, body {
  background: #030303 !important;
  color: #f5f2e8;
  font-family: 'Rajdhani', 'Arial Narrow', sans-serif !important;
}
body {
  background-image:
    radial-gradient(ellipse at 50% -15%, rgba(212,175,55,.16), transparent 48%),
    linear-gradient(135deg, #050505 0%, #101010 48%, #030303 100%) !important;
}
h1, h2, h3, strong, button {
  font-family: 'Orbitron', 'Rajdhani', sans-serif !important;
  letter-spacing: .035em;
}
h1, h2 {
  text-shadow: 0 0 14px rgba(232,198,90,.18);
}
button {
  transition: transform .16s ease, box-shadow .16s ease, filter .16s ease !important;
  box-shadow: inset 0 1px 0 rgba(255,255,255,.24), 0 4px 14px rgba(0,0,0,.35) !important;
}
button:hover {
  filter: brightness(1.12) !important;
  box-shadow: inset 0 1px 0 rgba(255,255,255,.3), 0 0 18px rgba(212,175,55,.22) !important;
}
button:active { transform: translateY(1px) scale(.99); }
input, textarea, select {
  font-family: 'Rajdhani', 'Arial Narrow', sans-serif !important;
  font-size: 16px !important;
  outline: none !important;
  box-sizing: border-box;
  transition: border-color .18s ease, box-shadow .18s ease !important;
}
input:focus, textarea:focus, select:focus {
  border-color: var(--sim-gold) !important;
  box-shadow: 0 0 0 2px rgba(212,175,55,.12), 0 0 16px rgba(212,175,55,.12) !important;
}
img { image-rendering: auto; }
div[style*="border:1px solid #333"],
div[style*="border: 1px solid #333"],
div[style*="border:1px solid #2a2a2a"],
div[style*="border: 1px solid #2a2a2a"] {
  box-shadow: inset 0 1px 0 rgba(255,255,255,.025), 0 8px 22px rgba(0,0,0,.22);
}
@media (prefers-reduced-motion: no-preference) {
  img[alt="avatar"] {
    box-shadow: 0 0 0 1px rgba(255,225,130,.22), 0 0 22px rgba(212,175,55,.12);
  }
}

/* JACKPOT SLOT-MACHINE ATMOSPHERE */
.jackpot-floaters{position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:0;isolation:isolate}
.jackpot-floaters:before{content:"";position:absolute;inset:0;background:radial-gradient(ellipse at 50% 18%,rgba(255,194,45,.11),transparent 34%),radial-gradient(ellipse at 85% 72%,rgba(255,130,0,.07),transparent 28%);}
.jackpot-number{position:absolute;display:block;font-family:'Orbitron',monospace;font-weight:900;line-height:1;white-space:nowrap;color:#ffe9a0;opacity:.17;text-shadow:0 0 7px #ffbf24,0 0 18px rgba(255,174,0,.85),0 0 36px rgba(255,115,0,.35);animation:jackpotDrift 11s ease-in-out infinite, jackpotPulse 2.8s ease-in-out infinite;will-change:transform,opacity}
.jackpot-number:nth-child(2){left:3%;top:17%;font-size:clamp(18px,4vw,32px);animation-delay:-2s}
.jackpot-number:nth-child(3){right:4%;top:31%;font-size:clamp(20px,5vw,38px);animation-delay:-5s}
.jackpot-number:nth-child(4){left:5%;top:68%;font-size:clamp(17px,4vw,29px);animation-delay:-7s}
.jackpot-number:nth-child(5){right:3%;top:79%;font-size:clamp(18px,4vw,31px);animation-delay:-3s}
.jackpot-number:nth-child(6){left:35%;top:8%;font-size:clamp(13px,2.5vw,19px);opacity:.11;animation-delay:-4s}
.jackpot-number:nth-child(7){right:22%;top:57%;font-size:clamp(14px,3vw,22px);opacity:.12;animation-delay:-8s}
.jackpot-banner{display:flex;align-items:center;justify-content:center;gap:8px;margin:0 auto 14px;padding:7px 12px;max-width:300px;border:1px solid rgba(255,205,74,.55);border-radius:999px;background:linear-gradient(180deg,rgba(82,49,0,.7),rgba(13,10,3,.9));box-shadow:0 0 12px rgba(255,180,0,.16),inset 0 1px 0 rgba(255,255,255,.18);color:#ffe49a;font:800 10px 'Orbitron',monospace;letter-spacing:.16em;text-transform:uppercase;}
.jackpot-lamp{width:6px;height:6px;border-radius:50%;background:#fff1a8;box-shadow:0 0 6px #fff0a0,0 0 12px #ffb300;animation:lampBlink 1.1s steps(2,end) infinite}
@keyframes jackpotDrift{0%,100%{transform:translate3d(0,0,0) rotate(-4deg)}50%{transform:translate3d(0,-18px,0) rotate(4deg)}}
@keyframes jackpotPulse{0%,100%{filter:brightness(.8);text-shadow:0 0 7px #ffbf24,0 0 18px rgba(255,174,0,.65)}50%{filter:brightness(1.6);text-shadow:0 0 10px #fff0a0,0 0 25px #ffbf24,0 0 44px rgba(255,115,0,.6)}}
@keyframes lampBlink{50%{opacity:.28}}
/* Give monetary totals a premium luminous finish without changing their values. */
strong,[style*="total_worth"],[style*="fontWeight:900"]{text-shadow:0 0 8px rgba(255,203,72,.08)}
@media(prefers-reduced-motion:reduce){.jackpot-number,.jackpot-lamp{animation:none!important}}

`}</style>




{showChat && chatUser && (
<div style={{position:"fixed", top:0, left:0, right:0, bottom:0, background:"black", zIndex:10000, display:"flex", flexDirection:"column", width:"100%", maxWidth:"100%", margin:"0 auto", boxSizing:"border-box"}}>
<div style={{padding:"12px", borderBottom:"1px solid #222", display:"flex", alignItems:"center", gap:"10px", background:"#0a0a0a"}}>
<div onClick={()=>{discardPendingVoice();setShowChat(false);setChatUser(null);}} style={{fontSize:"20px", cursor:"pointer"}}>←</div>
<img src={chatUser.avatar} style={{width:"36px", height:"36px", borderRadius:"50%"}}/>
<div style={{flex:1}}><div style={{fontWeight:"900", fontSize:"14px", display:"flex", gap:"6px", alignItems:"center"}}>{chatUser.handle} {isOfflineMode && <span style={{background:"#0a84ff", color:"white", fontSize:"8px", padding:"2px 6px", borderRadius:"10px"}}>BT 📡</span>}</div><div style={{fontSize:"11px", color: isOfflineMode ? "#0a84ff" : "#00ff88"}}>{isOfflineMode ? "📡 Bluetooth CHAT - Offline" : "● Online - Live ✓"}</div></div>
<button onClick={()=> window.open(`https://wa.me/?text=Hi ${chatUser.handle} from $IM Worth!`, '_blank')} style={{background:"#25D366", color:"white", border:"none", padding:"6px 12px", borderRadius:"20px", fontWeight:"900", fontSize:"11px"}}>WhatsApp</button>
</div>
<div style={{flex:1, overflowY:"auto", padding:"12px", display:"flex", flexDirection:"column", gap:"8px"}}>
{offers.filter(o=> (o.from_handle===myHandle && o.to_handle===chatUser.handle) || (o.from_handle===chatUser.handle && o.to_handle===myHandle)).map((o:any)=>(
<div key={o.id} style={{alignSelf:"center", background:"#1a1a00", border:"1px solid #D4AF37", color:"#D4AF37", padding:"6px 12px", borderRadius:"20px", fontSize:"11px", fontWeight:"900"}}>💰 Offer ${o.amount} from {o.from_handle} → {o.to_handle}</div>
))}
{messages.filter(m=> (m.from_handle===myHandle && m.to_handle===chatUser.handle) || (m.from_handle===chatUser.handle && m.to_handle===myHandle)).map((m:any)=>(
<div key={m.id} style={{alignSelf: m.from_handle===myHandle ? "flex-end" : "flex-start", background: m.from_handle===myHandle ? "#D4AF37" : "#222", color: m.from_handle===myHandle ? "black" : "white", padding:"10px 14px", borderRadius: m.from_handle===myHandle ? "18px 18px 4px 18px" : "18px 18px 18px 4px", maxWidth:"75%", fontSize:"13px"}}>
{m.image_url && <img src={m.image_url} style={{width:"100%", borderRadius:"10px", marginBottom:"6px"}}/>}
{m.voice_url ? <audio controls src={m.voice_url} style={{width:"100%"}} /> : <div>{m.text}</div>}
{m.voice_duration_sec ? <div style={{fontSize:"9px", opacity:0.6}}>🎙️ {m.voice_duration_sec}s</div> : null}
<div style={{fontSize:"9px", opacity:0.6, marginTop:"4px", display:"flex", justifyContent:"space-between", gap:"8px"}}><span>{new Date(m.created_at).toLocaleTimeString()}</span>{m.from_handle===myHandle && <button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("deleteMessage");try{await deleteMessage(m.id);}finally{setBusy(null);}}} style={{background:"transparent", border:"none", color:"#ff4444", fontWeight:"900", cursor:"pointer"}}>{busy==="deleteMessage" ? (<DollarLoader />) : "🗑️ Delete"}</button>}</div>
</div>
))}
</div>
{pendingVoice && <div style={{padding:"8px 10px",background:"#111",borderTop:"1px solid #D4AF37",display:"flex",alignItems:"center",gap:7,flexWrap:"wrap"}}><audio controls src={pendingVoice.url} style={{flex:"1 1 150px",minWidth:0,height:36}}/><span style={{color:"#D4AF37",fontSize:11,fontWeight:900}}>{pendingVoice.secs}s</span><button disabled={voiceBusy} onClick={()=>{discardPendingVoice();void toggleVoiceRecord();}} style={{background:"#222",color:"white",border:"1px solid #555",borderRadius:18,padding:"8px 10px"}}>🎙️ Re-speak</button><button disabled={voiceBusy} onClick={discardPendingVoice} style={{background:"#222",color:"#ff7777",border:"1px solid #555",borderRadius:18,padding:"8px 10px"}}>🗑️ Delete</button><button disabled={voiceBusy} onClick={sendPendingVoice} style={{background:"#D4AF37",color:"black",border:0,borderRadius:18,padding:"8px 12px",fontWeight:900}}>{voiceBusy ? <DollarLoader /> : "📤 Send"}</button></div>}
<div style={{padding:"10px", borderTop:"1px solid #222", display:"flex", gap:"8px", background:"#0a0a0a", width:"100%", boxSizing:"border-box", alignItems:"center"}}>
<button disabled={voiceBusy || !!pendingVoice} onClick={()=>chatImageRef.current?.click()} style={{background:"#222", border:"1px solid #333", color:"white", padding:"10px", borderRadius:"12px", flexShrink:0}}>📷</button>
<input value={chatText} onChange={e=>setChatText(e.target.value)} onKeyDown={e=> e.key==="Enter" && sendChatMessage()} placeholder={`Message ${chatUser.handle}...`} style={{flex:1, minWidth:0, boxSizing:"border-box", background:"#111", border:"1px solid #333", color:"white", padding:"12px", borderRadius:"24px"}}/>
<button disabled={voiceBusy || !!pendingVoice} onClick={toggleVoiceRecord} style={{opacity:voiceBusy||pendingVoice?0.5:1,background: isRecordingVoice ? "#ff4444" : "#222", border:"1px solid #333", color:"white", padding:"10px 14px", borderRadius:"24px", fontWeight:"900", flexShrink:0}}>{isRecordingVoice ? "⏹️ "+voiceSecs+"s" : "🎙️"}</button>
<button disabled={!!busy || voiceBusy || !!pendingVoice} onClick={async()=>{if(busy || voiceBusy || pendingVoice)return;setBusy("sendChat");try{await sendChatMessage();}finally{setBusy(null);}}} style={{background:"#D4AF37", color:"black", fontWeight:"900", padding:"10px 14px", borderRadius:"24px", border:"none", flexShrink:0}}>{busy==="sendChat" ? (<DollarLoader />) : "Send"}</button>
</div>
<input ref={chatImageRef} type="file" accept="image/*" style={{display:"none"}} onChange={handleChatImage}/>
</div>
)}
<style>{`::-webkit-scrollbar{display:none} *{scrollbar-width:none}`}</style>
{showImageModal && (
<div style={{position:"fixed", top:0, left:0, right:0, bottom:0, background:"rgba(0,0,0,0.97)", zIndex:9999, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"flex-start", padding:"0", overflowY:"auto", scrollbarWidth:"none", msOverflowStyle:"none"}}>
{/* IMAGE - FULL OR HALF, PINCH TO ZOOM, ROTATE AUTO-SNAPS FULL LIKE MOVIE */}
<div style={{flex:"none", width:"100%", minHeight: imageCollapsed ? "50vh" : "100vh", maxHeight: imageCollapsed ? "50vh" : "100vh", overflow:"hidden", display:"flex", alignItems:"center", justifyContent:"center", background:"black", touchAction:"none", position:"relative", transition:"min-height 0.3s, max-height 0.3s"}}
onTouchStart={(e:any)=>{ if(e.touches.length===2){ (e.currentTarget as any)._pinch = Math.hypot(e.touches[0].clientX-e.touches[1].clientX, e.touches[0].clientY-e.touches[1].clientY); (e.currentTarget as any)._zoom = imageZoom; } }}
onTouchMove={(e:any)=>{ if(e.touches.length===2 && (e.currentTarget as any)._pinch){ const d = Math.hypot(e.touches[0].clientX-e.touches[1].clientX, e.touches[0].clientY-e.touches[1].clientY); const nz = Math.max(1, Math.min(4, (e.currentTarget as any)._zoom * (d / (e.currentTarget as any)._pinch))); setImageZoom(nz); } }}
onClick={()=>setImageZoom(imageZoom===1 ? 2 : 1)}>
<img src={modalImage} style={{width: imageRotate%180!==0 ? "100vh" : "100%", height: imageRotate%180!==0 ? "100vw" : "auto", maxHeight: imageRotate%180!==0 ? "none" : (imageCollapsed ? "50vh" : "100vh"), objectFit: imageRotate%180!==0 ? "cover" : "contain", borderRadius:"0px", cursor:"zoom-in", transform:`rotate(${imageRotate}deg) scale(${imageZoom})`, transformOrigin:"center center", transition: imageZoom===1 ? "transform 0.2s" : "none", touchAction:"none"}}/>
<div style={{position:"absolute", top:"12px", right:"12px", background:"rgba(0,0,0,0.7)", color:"white", padding:"6px 12px", borderRadius:"20px", fontSize:"11px", fontWeight:"900", pointerEvents:"none"}}>{Math.round(imageZoom*100)}% • {imageRotate}°</div>
</div>
{/* FLOATING TINY ICONS - LEFT SIDE, ON THE SCROLL LINE, NEVER PUSHED DOWN */}
<div style={{position:"fixed", right:"8px", top:"45%", zIndex:10000, display:"flex", flexDirection:"column", gap:"8px"}}>
<button onClick={(e)=>{ e.stopPropagation(); setImageCollapsed(!imageCollapsed); }} style={{width:"36px", height:"36px", borderRadius:"50%", background:"rgba(0,0,0,0.7)", color:"white", border:"1px solid #555", fontSize:"16px", display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", padding:0}}>{imageCollapsed ? "🔼" : "🔽"}</button>
<button onClick={(e)=>{ e.stopPropagation(); const nr=(imageRotate+90)%360; setImageRotate(nr); setImageZoom(1); }} style={{width:"36px", height:"36px", borderRadius:"50%", background:"rgba(0,0,0,0.7)", color:"#D4AF37", border:"1px solid #D4AF37", fontSize:"16px", display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", padding:0}}>🔄</button>
</div>
{/* FLOATING OWNER ICONS - LEFT SIDE, MIRROR RIGHT */}
{isMineModal && (
<div style={{position:"fixed", left:"8px", top:"45%", zIndex:10000, display:"flex", flexDirection:"column", gap:"8px"}}>
  <button onClick={(e)=>{ e.stopPropagation(); if(modalInfo?.id){ if(isLocked){ alert("🔒 Pic locked"); return; } setActiveProductId(modalInfo.id); productInputRef.current?.click(); } else { avatarInputRef.current?.click(); } }} style={{width:"36px", height:"36px", borderRadius:"50%", background: isLocked ? "#222" : "rgba(0,0,0,0.7)", color: isLocked ? "#888" : "white", border:"1px solid #555", fontSize:"16px", display:"flex", alignItems:"center", justifyContent:"center", padding:0}}>{isLocked ? "🔒" : "📷"}</button>
  <button onClick={(e)=>{ e.stopPropagation(); if(modalInfo?.id){ if(isLocked){ alert("🔒 Description locked"); return; } setTempTitle(modalInfo.title||""); setModalEditingTitle(true); } else { setTempTitle(modalInfo?.title || bio || ""); setModalEditingTitle(true); } }} style={{width:"36px", height:"36px", borderRadius:"50%", background: isLocked ? "#222" : "rgba(0,0,0,0.45)", color: isLocked ? "#888" : "#D4AF37", border:"1px solid rgba(212,175,55,0.6)", fontSize:"16px", display:"flex", alignItems:"center", justifyContent:"center", padding:0}}>{isLocked ? "🔒" : "✏️"}</button>
  
</div>
)}
<div style={{marginTop:"15px", background:"#111", padding:"12px", borderRadius:"12px", width:"100%", maxWidth:"400px", border:"1px solid #333"}}>
{modalInfo?.id ? (
<>
{modalEditingTitle ? (
<div style={{display:"flex", gap:"6px", flex:1, marginBottom:"10px"}}>
<input value={tempTitle} onChange={e=>setTempTitle(e.target.value)} autoFocus style={{flex:1, background:"#222", border:"1px solid #D4AF37", color:"white", padding:"8px", borderRadius:"8px"}}/>
<button onClick={()=>updateTitle(modalInfo.id)} style={{background:"#D4AF37", color:"black", fontWeight:"900", padding:"8px 12px", borderRadius:"8px", border:"none"}}>Save</button>
<button onClick={()=>setModalEditingTitle(false)} style={{background:"#222", color:"white", padding:"8px 12px", borderRadius:"8px", border:"1px solid #333"}}>Cancel</button>
</div>
) : (
<>
<div style={{display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:"6px", alignItems:"center", marginBottom:"12px"}}>
  {modalEditingPrice ? (<div style={{display:"flex", gap:"4px", alignItems:"center"}}><input value={tempPrice} onChange={e=>setTempPrice(e.target.value)} autoFocus type="number" style={{width:"70px", background:"#222", border:"1px solid #D4AF37", color:"white", borderRadius:"6px", padding:"4px"}}/><button onClick={()=>updatePrice(modalInfo.id)} style={{background:"#D4AF37", border:"none", borderRadius:"6px", padding:"4px 6px", fontWeight:"900"}}>OK</button><button onClick={()=>setModalEditingPrice(false)} style={{background:"#222", color:"white", border:"1px solid #333", borderRadius:"6px", padding:"4px 6px"}}>✕</button></div>) : (<div onClick={async()=>{ if(await isProductLockedInDB(modalInfo.id)){ alert("🔒 Price locked"); return; } setTempPrice(String(modalInfo.price ?? "")); setModalEditingPrice(true); }} style={{textAlign:"center", fontWeight:"900", color:"#D4AF37", fontSize:"14px", cursor:"pointer"}}>R{modalInfo?.price || ""} 💵</div>)}
  <div style={{textAlign:"center", fontWeight:"900", color:"#888", fontSize:"11px"}}>👁 {productViewCount} views</div>
  <div onClick={()=>{ const h=modalInfo?.owner_handle||modalInfo?.handle; loadPublicUser(profiles.find((x:any)=>x.handle===h) || {handle:h}); }} style={{textAlign:"right", fontSize:"10px", color:"#D4AF37", fontWeight:"900", cursor:"pointer", textDecoration:"underline", whiteSpace:"normal", overflowWrap:"anywhere", wordBreak:"break-word", overflow:"visible", maxWidth:"none", lineHeight:"1.2"}}>@{modalInfo?.owner_handle||modalInfo?.handle||""}</div>
</div>
<div style={{fontWeight:"600", color:"#f5f2e8", wordBreak:"break-all", overflowWrap:"anywhere", whiteSpace:"normal", fontSize:"13px", lineHeight:"1.4", padding:"10px 0", borderTop:"1px solid #222", borderBottom:"1px solid #222", marginBottom:"12px", maxHeight:"100px", overflowY:"auto"}}>{modalInfo?.title || "Item"}</div>
</>
)}
<div style={{display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:"8px", alignItems:"center"}}>
<button onClick={()=>handleReaction('love')} style={{background: reactions.find((r:any)=>r.reactor_handle===myHandle && r.type==='love') ? "#ff4444" : "#222", color:"white", border:"1px solid #333", padding:"8px", borderRadius:"20px", fontWeight:"900", fontSize:"12px"}}>❤️ {reactions.filter((r:any)=>r.type==='love').length}</button>
<button onClick={()=>handleReaction('dislike')} style={{background: reactions.find((r:any)=>r.reactor_handle===myHandle && r.type==='dislike') ? "#555" : "#222", color:"white", border:"1px solid #333", padding:"8px", borderRadius:"20px", fontWeight:"900", fontSize:"12px"}}>😂 {reactions.filter((r:any)=>r.type==='dislike').length}</button>
<button onClick={()=>handleReaction('like')} style={{background: reactions.find((r:any)=>r.reactor_handle===myHandle && r.type==='like') ? "#D4AF37" : "#222", color: reactions.find((r:any)=>r.reactor_handle===myHandle && r.type==='like') ? "black" : "white", border:"1px solid #333", padding:"8px", borderRadius:"20px", fontWeight:"900", fontSize:"12px"}}>💪 {reactions.filter((r:any)=>r.type==='like').length}</button>
</div>
<div style={{marginTop:"16px", borderTop:"1px solid #222", paddingTop:"12px"}}>
  <div onClick={()=>setShowCommentsFull(true)} style={{fontWeight:"900", fontSize:"13px", marginBottom:"8px", color:"#D4AF37", cursor:"pointer", display:"flex", justifyContent:"space-between", alignItems:"center"}}>
    <span>💬 Comments ({comments.length})</span>
    <span style={{fontSize:"10px", background:"#1a1a00", padding:"4px 8px", borderRadius:"10px", border:"1px solid #D4AF37"}}>View All →</span>
  </div>
  
</div>
   {modalInfo && (modalInfo.owner_handle===myHandle || (modalInfo.owner_email===email && String(modalInfo.owner_email||"").includes("@") && String(modalInfo.owner_email||"").includes(".")) || modalInfo.isMine) ? (
  <div style={{marginTop:"10px"}}>
  <div style={{color:"#D4AF37", fontSize:"11px", fontWeight:"bold"}}>A$$ET $TATU$</div>
    <div style={{display:"flex", gap:"5px", marginTop:"8px", flexWrap:"nowrap", alignItems:"center"}}>
  {(modalInfo?.status==="draft" || isAdExpired(modalInfo)) && (<>
    <button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("saleModal");try{if(isAdExpired(modalInfo)){setAdHours(24);setAdPopupId(modalInfo.id);return;}if(!getAdExpiry(modalInfo)){setAdHours(24);setAdPopupId(modalInfo.id);return;}setPendingStatus("for_sale");}finally{setBusy(null);}}} style={{flex:1, background: pendingStatus==="for_sale" ? "#0A84FF" : "#222", color:"white", border:"1px solid #333", padding:"8px 4px", borderRadius:"8px", fontWeight:"900", fontSize:"10px", whiteSpace:"nowrap"}}>{busy==="saleModal" ? (<DollarLoader />) : "💰 $ALE"}</button>
    <button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("pendingModal");try{if(!confirm("Waiting for buyer? ⏳"))return;setPendingStatus("pending");}finally{setBusy(null);}}} style={{flex:1, background: pendingStatus==="pending" ? "#FF3B30" : "#222", color:"white", border:"1px solid #333", padding:"8px 4px", borderRadius:"8px", fontWeight:"900", fontSize:"10px", whiteSpace:"nowrap"}}>{busy==="pendingModal" ? (<DollarLoader />) : "⏳ Pending"}</button>
    <button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("assetModal");try{if(assetsFull){alert("Your assets is full (12/12)");return;}if(!confirm("Sent to Assets? 📦"))return;setPendingStatus("not_for_sale");}finally{setBusy(null);}}} style={{flex:1, background: pendingStatus==="not_for_sale" ? "#FF7A00" : assetsFull ? "#333" : "#222", color: pendingStatus==="not_for_sale" ? "black" : assetsFull ? "#888" : "white", border:"1px solid #333", padding:"8px 4px", borderRadius:"8px", fontWeight:"900", fontSize:"10px", whiteSpace:"nowrap"}}>{busy==="assetModal" ? (<DollarLoader />) : `📦 A$$ET$ [${assetsCount}/12]`}</button>
  </>)}
  {modalInfo?.status!=="draft" && !isAdExpired(modalInfo) && <div style={{flex:1, color:"#888", fontSize:"10px", fontWeight:"900"}}>⏳ Ad live</div>}
  {modalInfo?.status==="draft" && <button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("postDraft");try{await confirmPostDraft();}finally{setBusy(null);}}} style={{flex:1, background:"#00FF88", color:"black", border:"none", padding:"8px 4px", borderRadius:"8px", fontWeight:"900", fontSize:"10px", whiteSpace:"nowrap"}}>{busy==="postDraft" ? (<DollarLoader />) : "✅ PO$T"}</button>}
  {isMineModal && <button onClick={()=>{ setDeleteTargetId(modalInfo.id); setShowDeleteConfirm(true); setShowImageModal(false); }} style={{flex:"none", width:"34px", height:"34px", background:"#3a1111", color:"#ff6b6b", border:"1px solid #ff4444", borderRadius:"8px", fontWeight:"900", fontSize:"14px", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", padding:0}}>🗑️</button>}
  </div>
  {isLocked && <div style={{color:"#888", fontSize:"10px", marginTop:"6px"}}>🔒 Locked</div>}
  </div>
  ) : ( 
<div style={{marginTop:"10px"}}>
{modalInfo?.status==="pending" ? <div style={{background:"#FF3B30", color:"white", padding:"10px", borderRadius:"8px", textAlign:"center", fontWeight:"900"}}>🔴 PENDING</div>
: modalInfo?.status==="not_for_sale" ? <div style={{background:"#FF7A00", color:"black", padding:"10px", borderRadius:"8px", textAlign:"center", fontWeight:"900"}}>💎 NOT FOR SALE</div>
: <div><div style={{color:"#D4AF37", fontSize:"11px", fontWeight:"bold"}}>PLACE AN OFFER</div><div style={{display:"flex", gap:"6px", marginTop:"8px"}}><input value={offerAmount} onChange={e=>setOfferAmount(e.target.value)} type="number" placeholder="Your offer $" style={{flex:1, minWidth:0, boxSizing:"border-box", background:"#222", border:"1px solid #D4AF37", color:"white", padding:"10px", borderRadius:"8px"}}/><button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("placeOffer");try{await placeOffer();}finally{setBusy(null);}}} style={{background:"#D4AF37", color:"black", fontWeight:"900", padding:"10px 16px", borderRadius:"8px", border:"none", flexShrink:0}}>{busy==="placeOffer" ? (<DollarLoader />) : "💰 Offer"}</button></div></div>}
</div>
)}
</>
) : (
<div style={{textAlign:"center"}}>
  <div style={{fontWeight:"bold", color:"#D4AF37", fontSize:"16px"}}>{modalInfo?.is_cover_post ? "Cover Photo" : (modalInfo?.handle || "Profile Photo")} - <span style={{background: getProfileBadge(modalInfo?.profile_status || profileStatus).bg, color: getProfileBadge(modalInfo?.profile_status || profileStatus).color, padding:"4px 10px", borderRadius:"20px", fontSize:"11px", fontWeight:"900"}}>{getProfileBadge(modalInfo?.profile_status || profileStatus).text}</span></div>
  {modalEditingTitle ? (<div style={{display:"flex", gap:"6px", marginTop:"10px"}}><input value={tempTitle} onChange={e=>setTempTitle(e.target.value)} autoFocus style={{flex:1, background:"#222", border:"1px solid #D4AF37", color:"white", padding:"8px", borderRadius:"8px"}}/><button onClick={()=>{ if(!modalInfo?.is_cover_post) setBio(tempTitle); setModalEditingTitle(false); }} style={{background:"#D4AF37", color:"black", fontWeight:"900", padding:"8px 12px", borderRadius:"8px", border:"none"}}>Save</button><button onClick={()=>setModalEditingTitle(false)} style={{background:"#222", color:"white", padding:"8px 12px", borderRadius:"8px", border:"1px solid #333"}}>Cancel</button></div>) : (<div style={{fontSize:"13px", color:"white", marginTop:"8px", wordBreak:"break-all", overflowWrap:"anywhere"}}>{modalInfo?.title || modalInfo?.bio || ""}</div>)}
  {modalEditingPrice ? (<div style={{display:"flex", gap:"6px", marginTop:"10px", justifyContent:"center"}}><input value={tempPrice} onChange={e=>setTempPrice(e.target.value)} autoFocus type="number" placeholder="Price R" style={{width:"120px", background:"#222", border:"1px solid #D4AF37", color:"white", padding:"8px", borderRadius:"8px"}}/><button onClick={()=>setModalEditingPrice(false)} style={{background:"#D4AF37", color:"black", fontWeight:"900", padding:"8px 12px", borderRadius:"8px", border:"none"}}>OK</button></div>) : (<div onClick={()=>{ if(isLocked){ alert("🔒 Price locked"); return; } setTempPrice(""); setModalEditingPrice(true); }} style={{color:"#D4AF37", fontWeight:"900", fontSize:"18px", marginTop:"8px", cursor:"pointer"}}>{tempPrice ? `R ${tempPrice}  = $${(Number(tempPrice)/Number(zarRate||17.41)).toFixed(2)}` : "R Price"} ✏️</div>)}
  {isMineModal ? (<div style={{marginTop:"12px"}}><div style={{display:"flex", gap:"5px", justifyContent:"center"}}><button onClick={()=>setProfileStatusDirect("free")} style={{flex:1, background: profileStatus==="free" ? "#00ff88" : "#222", color: profileStatus==="free" ? "black" : "white", border:"1px solid #333", padding:"8px 4px", borderRadius:"8px", fontWeight:"900", fontSize:"10px"}}>✅ FREE</button><button onClick={()=>setProfileStatusDirect("searching")} style={{flex:1, background: profileStatus==="searching" ? "#ff4444" : "#222", color:"white", border:"1px solid #333", padding:"8px 4px", borderRadius:"8px", fontWeight:"900", fontSize:"10px"}}>❤️ $earching</button><button onClick={()=>setProfileStatusDirect("taken")} style={{flex:1, background: profileStatus==="taken" ? "#555" : "#222", color:"white", border:"1px solid #333", padding:"8px 4px", borderRadius:"8px", fontWeight:"900", fontSize:"10px"}}>💍 Taken</button></div>{modalInfo?.status==="draft" && <button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("postProfile");try{await confirmProfilePost();}finally{setBusy(null);}}} style={{width:"100%", background:"#00FF88", color:"black", border:"none", padding:"12px", borderRadius:"8px", fontWeight:"900", fontSize:"12px", marginTop:"10px"}}>{busy==="postProfile" ? (<DollarLoader />) : "✅ PO$T"}</button>}{isLocked && <div style={{color:"#888", fontSize:"10px", marginTop:"6px"}}>🔒 Locked - 1 reaction / comment / offer. Can only delete whole post.</div>}</div>) : (<div style={{marginTop:"12px"}}><div style={{color:"#D4AF37", fontSize:"11px", fontWeight:"bold"}}>PLACE AN OFFER</div><div style={{display:"flex", gap:"6px", marginTop:"8px"}}><input value={offerAmount} onChange={e=>setOfferAmount(e.target.value)} type="number" placeholder="Your offer $" style={{flex:1, minWidth:0, boxSizing:"border-box", background:"#222", border:"1px solid #D4AF37", color:"white", padding:"10px", borderRadius:"8px"}}/><button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("placeOffer");try{await placeOffer();}finally{setBusy(null);}}} style={{background:"#D4AF37", color:"black", fontWeight:"900", padding:"10px 16px", borderRadius:"8px", border:"none", flexShrink:0}}>{busy==="placeOffer" ? (<DollarLoader />) : "💰 Offer"}</button></div></div>)}
</div>
)}
</div>
<div style={{display:"flex", gap:"10px", marginTop:"15px", marginBottom:"20px"}}>
<button onClick={savePhoto} style={{background:"#D4AF37", color:"black", fontWeight:"900", padding:"10px 20px", borderRadius:"20px", border:"none"}}>Download⬇️</button>
<button onClick={()=>{ if(modalInfo?.status==="draft"){ setProducts((prev:any)=>prev.filter((x:any)=>x.id!==modalInfo.id)); setPendingFile(null); } setShowImageModal(false); setImageZoom(1); setImageCollapsed(true); setImageRotate(0); }} style={{background:"#222", color:"white", padding:"10px 20px", borderRadius:"20px", border:"1px solid #333"}}>Close❌</button>
</div>
</div>
)}
<input ref={avatarInputRef} type="file" accept="image/*" style={{display:"none"}} onChange={handleAvatarChange}/>
<input ref={productInputRef} type="file" accept="image/*" style={{display:"none"}} onChange={handleProductImageChange}/>

{view==="offers" && (
<div style={{paddingBottom:"90px"}}>
{simBlock==="hub" && <div style={{padding:"15px",minHeight:"calc(100dvh - 90px)",boxSizing:"border-box",display:"flex",flexDirection:"column"}}>
  {(() => {
    const tile:any={eyes:{icon:"👁️",label:"EYE$",sub:"Live video",run:()=>{setSimBlock("eyes");void avStartRoom("eyes");}},ears:{icon:"👂",label:"EAR$",sub:"Live audio",run:()=>{setSimBlock("ears");void avStartRoom("ears");}},bluetooth:{icon:"📡",label:"Bluetooth",sub:isBluetoothEnabled?"BT ON":"BT OFF",subColor:isBluetoothEnabled?"#00ff88":"#ff5555",run:()=>{handleBluetoothToggle();}},invite:{icon:"💚",label:"INVITE",sub:"WhatsApp",run:()=>{setShowInvite(true);setSimBlock("invite");}},chat:{icon:"💬",label:"CHAT",sub:"Offers & messages",run:()=>{setOffersTab("received");setSimBlock("chat");}},games:{icon:"🎲",label:"GAME$",sub:"Online or Offline",run:()=>{setSimBlock("games");}},sideload:{icon:"📂",label:"$ideLoad",sub:"$end Files",run:()=>setShowSideloadOpen(true)},yellow:{icon:"📒",label:"YELLOW PAGE",sub:"South Africa directory",run:()=>setSimBlock("yellow")}};
    const first=tile[simOrder[0]];
    return <>
      <div key={spinKey} style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"12px",marginTop:"auto",...smoothGridStyle}}>
        {simOrder.map((k:string)=>{const t=tile[k];return <button key={k} onClick={t.run} style={{background:"#111",color:"white",border:"1px solid #D4AF37",borderRadius:"16px",padding:"28px 10px",fontWeight:"900",fontSize:"16px",minHeight:"110px",position:"relative",...smoothGridStyle}}>{t.icon}<br/>{t.label}<br/><span style={{fontSize:"11px",color:t.subColor||"#aaa"}}>{t.sub}</span>{k==="chat"&&myOffersReceived.length>0&&<span style={{position:"absolute",top:7,right:9,minWidth:22,height:22,padding:"0 5px",borderRadius:20,background:"#ff2222",color:"#fff",fontSize:11,fontWeight:1000,display:"grid",placeItems:"center",border:"1px solid #fff"}}>{myOffersReceived.length}</span>}</button>;})}
      </div>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:"8px",marginTop:"12px",flexShrink:0}}>
        <button onPointerDown={()=>startRotateHold("sim",-1)} onPointerUp={stopRotateHold} onPointerLeave={stopRotateHold} onPointerCancel={stopRotateHold} onContextMenu={(e:any)=>e.preventDefault()} style={{...rotateBtnStyle,background:"#222",color:"white",border:"2px solid #D4AF37"}}>↺</button>
        <button onClick={first.run} style={{flex:1,minWidth:0,background:"#D4AF37",color:"black",border:"none",borderRadius:"12px",padding:"12px 8px",fontWeight:"900",fontSize:"16px"}}>{first.icon} {first.label}</button>
        <button onPointerDown={()=>startRotateHold("sim",1)} onPointerUp={stopRotateHold} onPointerLeave={stopRotateHold} onPointerCancel={stopRotateHold} onContextMenu={(e:any)=>e.preventDefault()} style={{...rotateBtnStyle,background:"#D4AF37",color:"black",border:"none"}}>↻</button>
      </div>
    </>;
  })()}
</div>}
{simBlock!=="hub" && <div style={{padding:"10px 12px 0"}}><button onClick={()=>{setSimBlock("hub");setShowInvite(false);}} style={{background:"#222",color:"white",border:"1px solid #444",borderRadius:"20px",padding:"8px 14px",fontWeight:"900"}}>← $IM MENU</button><div style={{color:"#D4AF37",fontWeight:"900",fontSize:"18px",marginTop:"8px"}}>{simBlock==="yellow"?"📒 YELLOW PAGE":simBlock==="chat"?"💬 CHAT":simBlock==="invite"?"💚 INVITE":simBlock.toUpperCase()}</div></div>}

{simBlock==="eyes" && <div style={{padding:"12px",color:"#D4AF37"}}>👁️ EYE$ room starting…</div>}
{simBlock==="ears" && <div style={{padding:"12px",color:"#00ff88"}}>👂 EAR$ room starting…</div>}
{simBlock==="games" && (<div>
  {!(activeGame?.status==="playing"||activeGame?.status==="finished") && (<div style={{display:"flex",alignItems:"center",gap:"10px",marginBottom:"14px"}}>
    <button onClick={()=>setSimBlock("hub")} style={{background:"#222",color:"white",padding:"8px 12px",borderRadius:"8px",border:"1px solid #333",fontWeight:"900"}}>← $IM MENU</button>
    <div style={{fontWeight:"900",fontSize:"21px",color:"#D4AF37"}}>🎲 GAME$</div>
    {(!activeGame||activeGame.status!=="playing")&&<div style={{display:"flex",gap:5,marginLeft:"auto",alignItems:"center",flexWrap:"wrap",justifyContent:"flex-end"}}>
      <button onClick={()=>setGameMode("online")} style={{background:gameMode==="online"?"#00aa55":"#222",color:"white",padding:"6px 10px",borderRadius:20,border:"1px solid #00ff88",fontWeight:900,fontSize:11,whiteSpace:"nowrap"}}>ONLINE</button>
      <button onClick={()=>{setGameMode("offline");if(!isBluetoothEnabled)handleBluetoothToggle();}} style={{background:gameMode==="offline"?"#0a84ff":"#222",color:"white",padding:"6px 10px",borderRadius:20,border:"1px solid #0a84ff",fontWeight:900,fontSize:11,whiteSpace:"nowrap"}}>WIRELE$$</button>
      {!["poker","dominoes"].includes(gameTab)&&<button onClick={()=>{setGameMode("local");setGameBet("0");}} style={{background:gameMode==="local"?"#D4AF37":"#222",color:gameMode==="local"?"#000":"white",padding:"6px 10px",borderRadius:20,border:"1px solid #D4AF37",fontWeight:900,fontSize:11,whiteSpace:"nowrap"}}>OFFLINE</button>}
    </div>}
    {activeGame?.status==="playing" ? <span style={{marginLeft:"auto",fontSize:"10px",color:"#00ff88",fontWeight:"900"}}>LIVE</span> : activeGame?.status==="finished" ? <span style={{marginLeft:"auto",fontSize:"10px",color:"#D4AF37",fontWeight:"900"}}>FINISHED</span> : null}
    {activeGame?.status==="playing"&&activeGame.game_mode!=="local"&&activeGame.type==="ludo"&&activeGame.host_handle===myHandle&&(activeGame.players||[]).length<4&&<button onClick={()=>{const h=prompt("Type @handle to add to this Ludo game");if(h)void inviteLudoPlayer(h);}} style={{background:"#17351f",color:"#00ff88",border:"1px solid #00aa55",borderRadius:7,padding:"5px 8px",fontSize:10,fontWeight:900}}>+ ADD</button>}
  </div>)}
  {(activeGame?.status==="playing"||activeGame?.status==="finished") ? (<div style={{width:"100%",maxWidth:"430px",height:"calc(100dvh - 155px)",minHeight:0,margin:"0 auto",padding:0,boxSizing:"border-box",overflowX:"hidden",overflowY:"hidden",display:"flex",flexDirection:"column"}}>
    <div style={{display:"flex",gap:4,overflowX:"auto",padding:"3px 2px",flex:"0 0 auto"}}>{(activeGame.players||[]).map((h:string)=><span key={`winner-strip-${h}`} style={{whiteSpace:"nowrap",fontSize:9,fontWeight:900,padding:"4px 7px",borderRadius:12,border:activeGame.winner_handle===h?"1px solid #FFD700":"1px solid #555",color:activeGame.winner_handle===h?"#FFD700":"#ddd",background:activeGame.winner_handle===h?"#332600":"#151515"}}>{displayGamePlayer(h)}{activeGame.winner_handle===h?" 💲 WINNER 💲":""}</span>)}</div>
    {true && (
      <div style={{width:"100%",height:34,flex:"0 0 34px",display:"flex",alignItems:"center",gap:4,padding:"3px 5px",marginBottom:3,boxSizing:"border-box",background:"#111",border:"1px solid #D4AF37",borderRadius:7,overflow:"hidden"}}>
        <b style={{flex:"0 1 auto",minWidth:0,fontSize:10,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",color:"#D4AF37"}}>{String(activeGame.type||"GAME").toUpperCase()}</b>
        {!isLocalGame&&<b style={{flex:"0 0 auto",fontSize:9,whiteSpace:"nowrap",color:"#D4AF37",background:"#241d08",border:"1px solid #8a7024",borderRadius:5,padding:"4px 5px"}}>{activeGame.status==="finished"?"POT LOCKED":"POT"} ${Number(gameResult?.pot||activeGame.pot||gamePot).toFixed(2)}</b>}
        <span title={`Turn: ${isLocalGame?displayGamePlayer(gameTurn):(gameTurn||"—")}`} style={{minWidth:0,flex:"1 1 auto",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",fontSize:9,fontWeight:900,color:gameTurn===actingHandle?"#00ff88":"#bbb"}}>{isLocalGame?"Turn: "+displayGamePlayer(gameTurn):"Turn: "+(gameTurn||"—")}{gameTurn===actingHandle?" ✓":""} • {activeGame.type==="poker"?(gameBoard?.phase||"Draw"):activeGame.type==="dominoes"?(gameBoard?.firstMove?"Double Six":"Play"):activeGame.type==="morris"?(gameBoard?.phase||"Place / Slide"):activeGame.type==="ludo"?(gameDice!==null?"Move":"Roll") : "Play"}</span>
        <span style={{flex:"0 0 auto",display:"flex",alignItems:"center",gap:2,fontSize:8,fontWeight:900,color:"#fff",whiteSpace:"nowrap"}}><span style={{color:activeGame.game_mode==="online"?"#00ff66":"#ff5555",fontSize:12,lineHeight:1}}>●</span>{activeGame.game_mode==="online"?"ONLINE":activeGame.game_mode==="local"?"OFFLINE":"WIRELE$$"}</span>
        <button onClick={()=>quitGame()} disabled={!activeGame} style={{flex:"0 0 auto",background:"#8B0000",color:"#fff",border:"1px solid #FF4444",borderRadius:6,padding:"4px 6px",fontWeight:900,fontSize:10,whiteSpace:"nowrap"}}>Quit ✕</button>
      </div>
    )}
    <style>{`@keyframes ludoDiceRoll{from{transform:translate(-50%,-50%) rotate(-12deg) scale(.9)}to{transform:translate(-50%,-50%) rotate(12deg) scale(1.08)}} @keyframes ludoBottomDiceRoll{from{transform:rotate(-12deg) scale(.9)}to{transform:rotate(12deg) scale(1.08)}} @keyframes ludoLegalPulse{0%,100%{opacity:.55;transform:scale(.8)}50%{opacity:1;transform:scale(1.15)}} @keyframes ludoChipBounce{0%,100%{transform:scale(1.15) translateY(0)}50%{transform:scale(1.15) translateY(-5px)}}`}</style>
    <div style={{width:"100%",maxWidth:"430px",flex:1,minHeight:0,margin:"0 auto",padding:0,boxSizing:"border-box",overflowX:"hidden",overflowY:"hidden",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",background:["poker","dominoes","checkers","chess","morris","ludo"].includes(activeGame.type)?"transparent":"radial-gradient(ellipse at center,#26372f 0%,#101a16 68%,#080b0a 100%)",border:0,borderRadius:0}}>
    {activeGame.type==="ludo" ? (()=>{
      const colors=["red","green","yellow","blue"];
      const ludoPlayers=activeGame.players||[];
      const activeColors=ludoPlayers.map((h:string,i:number)=>ludoPlayers.length===2?getLudoPlayerColor(i,2):(activeGame.player_colors?.[h]||getLudoPlayerColor(i,ludoPlayers.length))).filter((c:string)=>colors.includes(c));
      const lanes:any={red:[[7,1],[7,2],[7,3],[7,4],[7,5],[7,6]],green:[[1,7],[2,7],[3,7],[4,7],[5,7],[6,7]],yellow:[[7,13],[7,12],[7,11],[7,10],[7,9],[7,8]],blue:[[13,7],[12,7],[11,7],[10,7],[9,7],[8,7]]};
      const homes:any={red:[[2,2],[2,4],[4,2],[4,4]],green:[[2,10],[2,12],[4,10],[4,12]],yellow:[[10,10],[10,12],[12,10],[12,12]],blue:[[10,2],[10,4],[12,2],[12,4]]};
      const palette:any={
        red:{bg:"radial-gradient(circle at 28% 22%,#FF6B6B 0%,#FF0000 58%,#8B0000 100%)",fg:"#fff",dollar:"#FFD700"},
        green:{bg:"radial-gradient(circle at 28% 22%,#7CFC00 0%,#00AA00 58%,#006400 100%)",fg:"#fff",dollar:"#FFD700"},
        yellow:{bg:"radial-gradient(circle at 28% 22%,#FFFF99 0%,#FFD700 58%,#B8860B 100%)",fg:"#111",dollar:"#111"},
        blue:{bg:"radial-gradient(circle at 28% 22%,#87CEEB 0%,#0066FF 58%,#00008B 100%)",fg:"#fff",dollar:"#FFD700"},
        gold:{bg:"radial-gradient(circle at 28% 22%,#FFF8DC 0%,#FFD700 58%,#8B6914 100%)",fg:"#111",dollar:"#111"},
        silver:{bg:"radial-gradient(circle at 28% 22%,#FFFFFF 0%,#C0C0C0 58%,#707070 100%)",fg:"#111",dollar:"#111"}
      };
      const piecesByCell:any={};
      Object.entries(gameBoard?.pieces||{}).filter(([col]:any)=>activeColors.includes(String(col))).forEach(([col,arr]:any)=>{
        const ci=colors.indexOf(String(col));
        (arr as number[]).forEach((pos:number,n:number)=>{
          let cell:any=null;
          if(pos===-1)cell=homes[col]?.[n];
          else if(pos>=0&&pos<52)cell=GAME_TRACK[(pos+Math.max(0,ci)*13)%52];
          else if(pos>=52&&pos<=56)cell=lanes[col]?.[pos-52];
          else if(pos===57)cell=[7,7];
          if(!cell)return;
          const key=`${cell[0]}-${cell[1]}`;
          (piecesByCell[key] ||= []).push({col:String(col),n,pos});
        });
      });
      const myColor=ludoPlayers.length===2?getLudoPlayerColor(Math.max(0,ludoPlayers.indexOf(actingHandle)),2):(activeGame.player_colors?.[actingHandle]||getLudoPlayerColor(Math.max(0,ludoPlayers.indexOf(actingHandle)),ludoPlayers.length)||"red");
       const localDiceDock=isLocalGame?myColor:"yellow";
      const selectedPos=(gameBoard?.pieces?.[myColor]||[])[(gameSelectedPiece||1)-1];
      let legalCell:any=null;
      if(gameTurn===actingHandle&&gameDice&&gameSelectedPiece&&selectedPos!==undefined&&selectedPos>=-1){
        const target=selectedPos===-1?0:selectedPos+gameDice;
        if(target<=57){if(target<52)legalCell=GAME_TRACK[(target+Math.max(0,colors.indexOf(myColor))*13)%52];else if(target<=56)legalCell=lanes[myColor]?.[target-52];else legalCell=[7,7];}
      }
      const starCells=new Set(["2-6","6-1","6-2","8-1","1-8","6-13","13-6","8-13","13-8"]);
      const inactiveQuadrant="#D9DDE1";
      const activeColor=(color:string)=>true;
      const getLudoCellColor=(r:number,c:number)=>{
        if(r<=5&&c<=5)return r>=1&&r<=4&&c>=1&&c<=4?(activeColor("red")?"#FFFFFF":inactiveQuadrant):(activeColor("red")?"#FF4444":inactiveQuadrant);
        if(r<=5&&c>=9)return r>=1&&r<=4&&c>=10&&c<=13?(activeColor("green")?"#FFFFFF":inactiveQuadrant):(activeColor("green")?"#00CC66":inactiveQuadrant);
        if(r>=9&&c<=5)return r>=10&&r<=13&&c>=1&&c<=4?(activeColor("blue")?"#FFFFFF":inactiveQuadrant):(activeColor("blue")?"#3399FF":inactiveQuadrant);
        if(r>=9&&c>=9)return r>=10&&r<=13&&c>=10&&c<=13?(activeColor("yellow")?"#FFFFFF":inactiveQuadrant):(activeColor("yellow")?"#FFD700":inactiveQuadrant);
        if(r===7&&c>=1&&c<=5)return activeColor("red")?"#FF4444":inactiveQuadrant;
        if(c===7&&r>=1&&r<=5)return activeColor("green")?"#00CC66":inactiveQuadrant;
        if(c===7&&r>=9&&r<=13)return activeColor("blue")?"#3399FF":inactiveQuadrant;
        if(r===7&&c>=9&&c<=13)return activeColor("yellow")?"#FFD700":inactiveQuadrant;
        if(r===6&&c===1)return activeColor("red")?"#FF4444":inactiveQuadrant;
        if(r===1&&c===8)return activeColor("green")?"#00CC66":inactiveQuadrant;
        if(r===8&&c===13)return activeColor("yellow")?"#FFD700":inactiveQuadrant;
        if(r===13&&c===6)return activeColor("blue")?"#3399FF":inactiveQuadrant;
        return "#FFFFFF";
      };
      const renderToken=(token:any)=>{
        const skin=palette[token.col]||palette.red;
        const selected=gameSelectedPiece===token.n+1&&gameTurn===actingHandle&&myColor===token.col;
        const placement=ludoPlacements(gameBoard).find((p:any)=>p.color===token.col);
        return <button key={`${token.col}-${token.n}`} disabled={gameTurn!==actingHandle||myColor!==token.col||diceAnim==="rolling"||gameDiceRolling||ludoIsFinished(actingHandle,gameBoard)} onClick={()=>onLudoChipTap(token.col,token.n)} style={{width:"92%",height:"92%",minWidth:0,minHeight:0,borderRadius:"50%",border:"2px solid #fff",boxShadow:selected?"0 0 0 3px #FFD700,0 0 14px #FFD700,0 2px 4px #0008":"0 2px 4px rgba(0,0,0,.5)",background:skin.bg,color:skin.fg,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:0,fontWeight:900,lineHeight:1,cursor:gameTurn===actingHandle&&myColor===token.col&&!ludoIsFinished(actingHandle,gameBoard)?"pointer":"default",transform:selected?"scale(1.15)":"scale(1)",animation:selected?"ludoChipBounce .45s ease-in-out infinite":undefined,zIndex:selected?5:2,position:"relative"}}><span style={{fontSize:"clamp(10px,3.1vw,18px)",lineHeight:1}}>{token.n+1}</span><span style={{fontSize:"clamp(7px,1.8vw,11px)",lineHeight:1,color:skin.dollar}}>$</span>{placement&&<span style={{position:"absolute",top:-7,right:-8,background:"#111",color:"#FFD700",border:"1px solid #FFD700",borderRadius:8,padding:"2px 4px",fontSize:8,fontWeight:1000,whiteSpace:"nowrap"}}>{["","1ST","2ND","3RD","4TH"][Number(placement.place)]||placement.place}</span>}</button>;
      };
      return <div style={{width:"min(96vw,calc(100dvh - 190px))",maxWidth:"100%",aspectRatio:"1 / 1",flex:"1 1 auto",minHeight:0,maxHeight:"100%",margin:"0 auto",display:"grid",gridTemplateColumns:"repeat(15,minmax(0,1fr))",gridTemplateRows:"repeat(15,minmax(0,1fr))",border:"3px solid #000",borderRadius:"12px",overflow:"hidden",background:"#fff",boxSizing:"border-box",position:"relative"}}>
        {Array.from({length:225},(_,idx)=>{
          const r=Math.floor(idx/15),c=idx%15,key=`${r}-${c}`;
          if(r>=6&&r<=8&&c>=6&&c<=8)return null;
          const tokens=piecesByCell[key]||[];
          const star=starCells.has(key);
          return <div key={key} style={{gridRow:r+1,gridColumn:c+1,position:"relative",display:"flex",alignItems:"center",justifyContent:"center",background:getLudoCellColor(r,c),borderRight:c===14?0:"1px solid #000",borderBottom:r===14?0:"1px solid #000",boxSizing:"border-box",minWidth:0,minHeight:0}}>
            {star&&<span style={{position:"absolute",fontSize:"14px",color:"#888",lineHeight:1,zIndex:1,pointerEvents:"none"}}>★</span>}
            {legalCell&&legalCell[0]===r&&legalCell[1]===c&&<span style={{position:"absolute",width:"22%",height:"22%",borderRadius:"50%",background:"#FFD700",boxShadow:"0 0 8px #FFD700",animation:"ludoLegalPulse 1s infinite",zIndex:4,pointerEvents:"none"}}/>}
            {tokens.length===1&&renderToken(tokens[0])}
            {tokens.length>1&&<div style={{width:"100%",height:"100%",display:"flex",alignItems:"center",justifyContent:"center",gap:"1%"}}>{tokens.map((token:any)=> <div key={`${token.col}-${token.n}`} style={{width:"48%",height:"92%",display:"flex",alignItems:"center",justifyContent:"center"}}>{renderToken(token)}</div>)}</div>}
          </div>;
        })}
        <div style={{gridColumn:"7 / 10",gridRow:"7 / 10",position:"relative",overflow:"hidden",border:"1px solid #000",background:"#fff",boxSizing:"border-box"}}>
          <div style={{position:"absolute",inset:0,background:activeColor("green")?"#00CC66":inactiveQuadrant,clipPath:"polygon(0 0,100% 0,50% 50%)"}}/>
          <div style={{position:"absolute",inset:0,background:activeColor("yellow")?"#FFD700":inactiveQuadrant,clipPath:"polygon(100% 0,100% 100%,50% 50%)"}}/>
          <div style={{position:"absolute",inset:0,background:activeColor("blue")?"#3399FF":inactiveQuadrant,clipPath:"polygon(0 100%,100% 100%,50% 50%)"}}/>
          <div style={{position:"absolute",inset:0,background:activeColor("red")?"#FF4444":inactiveQuadrant,clipPath:"polygon(0 0,0 100%,50% 50%)"}}/>
          {(piecesByCell["7-7"]||[]).length>0&&<div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",gap:"2%",zIndex:5,pointerEvents:"none"}}>{(piecesByCell["7-7"]||[]).map((token:any)=><div key={`${token.col}-${token.n}`} style={{width:"44%",height:"44%",display:"flex",alignItems:"center",justifyContent:"center",pointerEvents:"auto"}}>{renderToken(token)}</div>)}</div>}
        </div>
        <div aria-label={`Board dice showing ${syncedDice??"🎲"}`} style={{position:"absolute",left:diceAnim==="docked"&&isLocalGame&&(localDiceDock==="red"||localDiceDock==="blue")?6:diceAnim==="docked"&&!isLocalGame?undefined:"50%",top:diceAnim==="docked"&&isLocalGame&&(localDiceDock==="red"||localDiceDock==="green")?6:diceAnim==="docked"&&!isLocalGame?undefined:"50%",right:diceAnim==="docked"&&(!isLocalGame||localDiceDock==="yellow"||localDiceDock==="green")?6:undefined,bottom:diceAnim==="docked"&&(!isLocalGame||localDiceDock==="yellow"||localDiceDock==="blue")?6:undefined,transform:diceAnim==="docked"?"none":"translate(-50%,-50%)",transition:"left .45s ease, right .45s ease, top .45s ease, bottom .45s ease",zIndex:30,width:diceAnim==="docked"?76:92,height:diceAnim==="docked"?76:92,background:"#fff",border:"3px solid #000",borderRadius:diceAnim==="docked"?6:12,fontSize:diceAnim==="docked"?42:48,fontWeight:900,display:"flex",alignItems:"center",justifyContent:"center",boxShadow:"0 4px 12px rgba(0,0,0,.6)",animation:diceAnim==="rolling"?"ludoDiceRoll .12s infinite alternate":"none",pointerEvents:"none"}}>{syncedDice!==null&&ludoDicePips(syncedDice,16)}<span style={{position:"absolute",inset:0,display:"grid",placeItems:"center",fontSize:42,fontWeight:1000,color:"#111",textShadow:"0 1px 2px #fff",background:"#ffffff55"}}>{syncedDice??"🎲"}</span>{diceAnim==="showing"&&syncedDice!==null&&<span style={{position:"absolute",top:"calc(100% + 8px)",whiteSpace:"nowrap",fontSize:12,color:"#fff",fontWeight:900,textShadow:"0 1px 3px #000"}}>{diceRoller} rolled {syncedDice}</span>}</div>
      </div>;
    })() : (activeGame.type==="checkers"||activeGame.type==="chess") ? (<div style={{width:"min(96vw,calc(100dvh - 190px))",maxWidth:"100%",height:"100%",margin:"0 auto",boxSizing:"border-box",display:"flex",alignItems:"center",justifyContent:"center",minHeight:0,flex:"1 1 auto"}}>
       <div style={{width:"100%",display:"flex",alignItems:"center",justifyContent:"center",gap:0}}>
         <div style={{width:"100%",maxWidth:"100%",flex:"0 1 auto",minWidth:0,height:"auto",maxHeight:"100%",aspectRatio:"1 / 1",position:"relative",overflow:"hidden",border:"3px solid #D4AF37",borderRadius:10,boxShadow:"0 4px 14px #000a",boxSizing:"border-box",backgroundColor:"#F0D9B5",backgroundImage:activeGame.type==="chess"?"url('/chess-board.png'),repeating-conic-gradient(#8B4513 0% 25%,#F0D9B5 0% 50%)":"url('/checkers-board.png'),repeating-conic-gradient(#8B4513 0% 25%,#F0D9B5 0% 50%)",backgroundSize:"100% 100%,25% 25%",backgroundPosition:"center,top left",backgroundRepeat:"no-repeat,repeat"}}>
           {Array.from({length:64},(_,idx)=>{
             // The board state always remains in canonical coordinates. Only this
             // player's view is rotated, and taps are mapped back before game logic.
             const r=Math.floor(idx/8),c=idx%8;
             const isFlipped=activeGame?.players?.[1]===myHandle;
             const displayR=isFlipped?7-r:r,displayC=isFlipped?7-c:c;
             const piece=gameBoard?.squares?.[displayR]?.[displayC]||"";
             const selected=gameBoard?.selected?.[0]===displayR&&gameBoard?.selected?.[1]===displayC;
             const legal=(gameBoard?.legal||[]).some((m:any)=>m[0]===displayR&&m[1]===displayC);
             const checked=activeGame.type==="chess"&&piece.toLowerCase()==="k"&&(()=>{try{return chessInCheck(gameBoard.squares,piece===piece.toUpperCase()?"w":"b");}catch{return false;}})();
             const last=activeGame.last_move||gameBoard?.last_move,lastCell=last&&((last.from?.[0]===displayR&&last.from?.[1]===displayC)||(last.to?.[0]===displayR&&last.to?.[1]===displayC));
             const realR=displayR,realC=displayC;
             const gold=activeGame.type==="chess"?piece===piece.toUpperCase():piece&&piece.toLowerCase()==="r";
             const isKing=piece&&piece===piece.toUpperCase()&&activeGame.type==="checkers";
             const handleSquareTap=()=>activeGame.type==="chess"?chessTapSquare(realR,realC):checkersTapSquare(realR,realC);
             return <React.Fragment key={idx}>
               {lastCell&&<div style={{position:"absolute",left:`${c*12.5}%`,top:`${r*12.5}%`,width:"12.5%",height:"12.5%",background:"rgba(255,215,0,.28)",pointerEvents:"none"}}/>}
               {legal&&<div style={{position:"absolute",left:`${(c+.5)*12.5}%`,top:`${(r+.5)*12.5}%`,width:"4%",height:"4%",borderRadius:"50%",background:"#D4AF37",boxShadow:"0 0 8px #FFD700",transform:"translate(-50%,-50%)",zIndex:8,pointerEvents:"none"}}/>}
               {piece&&<button onClick={handleSquareTap} style={{position:"absolute",left:`${(c+.5)*12.5}%`,top:`${(r+.5)*12.5}%`,width:"12%",height:"12%",transform:`translate(-50%,-50%)${selected?" translateY(-4px) scale(1.1)":""}`,zIndex:checked?14:10,border:0,padding:0,background:"transparent",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",filter:selected?"drop-shadow(0 0 7px #FFD700)":checked?"drop-shadow(0 0 9px #f00)":"drop-shadow(0 2px 2px #000b)"}}>
                 {activeGame.type==="chess"?renderChessMetalPiece(piece,selected,checked):renderGameCoin(gold?"gold":"silver","100%",!!isKing,selected)}
               </button>}
               {!piece&&<button aria-label={`Square ${r+1}-${c+1}`} onClick={handleSquareTap} style={{position:"absolute",left:`${c*12.5}%`,top:`${r*12.5}%`,width:"12.5%",height:"12.5%",border:0,padding:0,background:"transparent",zIndex:5,cursor:"pointer"}}/>}
             </React.Fragment>;
           })}
         </div>
       </div>
     </div>) : activeGame.type==="morris" ? (()=> {
       const players=activeGame.players||[];
       const p0=players[0]||myHandle,p1=players[1]||"Opponent";
       const localViewHandle=isLocalGame?actingHandle:myHandle; const opponentHandle=localViewHandle===p0?p1:p0;
       const myProfile=profiles.find((p:any)=>p.handle===localViewHandle);
       const opponentProfile=profiles.find((p:any)=>p.handle===opponentHandle);
       const myAvatar=myProfile?.avatar_url||myProfile?.avatar||avatarPreview||"/avatar.png";
       const opponentAvatar=opponentProfile?.avatar_url||opponentProfile?.avatar||"/avatar.png";
       const markerPos=Number(gameBoard?.markerPos??3);
       const visualMarkerPos=localViewHandle===p0?markerPos:6-markerPos;
       const points=[{x:12,y:12},{x:50,y:12},{x:88,y:12},{x:12,y:50},{x:50,y:50},{x:88,y:50},{x:12,y:88},{x:50,y:88},{x:88,y:88}];
       const edges=[[0,1],[1,2],[3,4],[4,5],[6,7],[7,8],[0,3],[3,6],[1,4],[4,7],[2,5],[5,8],[0,4],[4,8],[2,4],[4,6]];
       const selected=Number.isInteger(gameBoard?.selected)?Number(gameBoard.selected):-1;
       const round=Number(gameBoard?.roundNumber||1);
       const endpoint=visualMarkerPos===1||visualMarkerPos===5;
       return <div style={{width:"100%",flex:"1 1 auto",minHeight:0,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"space-evenly",gap:3,overflow:"hidden",padding:"0 3px",boxSizing:"border-box"}}>
         <style>{`@keyframes morrisCoinShine{0%{transform:translateX(-160%) rotate(20deg);opacity:0}35%{opacity:.95}100%{transform:translateX(160%) rotate(20deg);opacity:0}} @keyframes morrisFinalGlow{0%,100%{filter:drop-shadow(0 0 7px #FFD700);transform:scale(1)}50%{filter:drop-shadow(0 0 18px #FFF176) drop-shadow(0 0 11px #FFD700);transform:scale(1.13)}}`}</style>
         {/* Five-circle tug track. Marker state is shared host-relative; the track is oriented to the local player. */}
         <div style={{width:"100%",height:"clamp(58px,10vh,78px)",position:"relative",flex:"0 0 auto",boxSizing:"border-box",padding:"0 2px"}}>
           <div style={{position:"absolute",left:"6%",right:"6%",top:23,height:5,borderRadius:9,background:"linear-gradient(90deg,#8B6914,#FFD700,#8B6914)",boxShadow:"0 1px 4px #000"}}/>
           <div style={{position:"absolute",inset:"0 0 auto",display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
             {[0,1,2,3,4].map((n)=>{
               const endpointCircle=n===0||n===4;
               const image=n===0?myAvatar:n===4?opponentAvatar:"";
               const handle=n===0?(isLocalGame?"Player 1":myHandle):n===4?(isLocalGame?"Player 2":opponentHandle):"";
               return <div key={n} style={{width:"12%",minWidth:0,display:"flex",flexDirection:"column",alignItems:"center",gap:4,position:"relative"}}>
                 <div style={{width:44,height:44,borderRadius:"50%",boxSizing:"border-box",border:"3px solid #D4AF37",background:endpointCircle?"#17251a":"radial-gradient(circle at 30% 25%,#555,#111)",display:"grid",placeItems:"center",overflow:"hidden",boxShadow:"0 2px 5px #000b"}}>
                   {endpointCircle?<img src={image} alt={handle} style={{width:"100%",height:"100%",objectFit:"cover",borderRadius:"50%"}}/>:<span style={{width:20,height:20,borderRadius:"50%",border:"2px solid #aaa",opacity:.55}}/>}
                 </div>
                 {endpointCircle&&<span style={{fontSize:8,fontWeight:900,color:"#fff",maxWidth:"100%",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{handle}</span>}
               </div>;
             })}
           </div>
           <div style={{position:"absolute",top:-2,left:`${6+(visualMarkerPos-1)*22}%`,width:56,height:56,marginLeft:-28,borderRadius:"50%",zIndex:6,transition:"left .5s cubic-bezier(.22,.8,.25,1)",background:"radial-gradient(circle at 28% 20%,#FFFDE7 0%,#FFD700 34%,#D4AF37 68%,#8B6914 100%)",border:"2px solid #FFF1A8",boxShadow:"0 2px 7px #000c,inset 0 2px 5px #fff",display:"grid",placeItems:"center"}}>
             <span style={{fontSize:39,lineHeight:1,fontWeight:1000,color:"#FFD700",WebkitTextStroke:"1px #251700",background:"linear-gradient(180deg,#FFF176 0%,#FFD700 42%,#D4AF37 78%,#FFF176 100%)",backgroundClip:"text",WebkitBackgroundClip:"text",textShadow:"1px 2px 1px #111,0 0 7px #fff9",position:"relative",animation:endpoint?"morrisFinalGlow .65s ease-in-out infinite":"none"}}>$</span>
             <span style={{position:"absolute",top:7,left:10,width:20,height:8,borderRadius:"50%",background:"#fff",filter:"blur(3px)",opacity:.9}}/>
             <span style={{position:"absolute",inset:0,borderRadius:"50%",overflow:"hidden",pointerEvents:"none"}}><i key={markerPos} style={{display:"block",width:"35%",height:"150%",background:"linear-gradient(90deg,transparent,#fff9,transparent)",transform:"rotate(20deg)",animation:"morrisCoinShine 1.1s ease-out"}}/></span>
           </div>
         </div>
         {/* Morris board fills the remaining screen space. */}
         <div style={{width:"min(96vw,430px,calc(100dvh - 205px))",maxWidth:"100%",aspectRatio:"1 / 1",flex:"1 1 auto",minHeight:0,maxHeight:"calc(100dvh - 205px)",position:"relative",border:"7px solid #6a3c18",borderRadius:8,boxSizing:"border-box",background:"linear-gradient(145deg,#245d36,#103c25 58%,#0b2b1c)",boxShadow:"inset 0 0 0 2px #d6ae57,0 5px 13px #000b"}}>
           <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{position:"absolute",inset:0,width:"100%",height:"100%",pointerEvents:"none"}}>
             {edges.map(([a,b],i)=><line key={i} x1={points[a].x} y1={points[a].y} x2={points[b].x} y2={points[b].y} stroke="#D4AF37" strokeWidth="2.2" strokeLinecap="round"/>)}
           </svg>
           {points.map((pt,i)=>{
             const owner=gameBoard?.squares?.[i]||null;
             const own=owner===(isLocalGame?actingHandle:myHandle);
             const selectedHere=selected===i;
             const enabled=gameTurn===actingHandle&&activeGame.status==="playing";
             return <button key={i} aria-label={`Morris point ${i+1}${owner?` occupied by ${owner}`:" empty"}`} disabled={!enabled} onClick={()=>morrisTapPoint(i)} style={{position:"absolute",left:`${pt.x}%`,top:`${pt.y}%`,width:"15%",height:"15%",transform:"translate(-50%,-50%)",border:0,padding:0,background:"transparent",display:"grid",placeItems:"center",zIndex:3,cursor:enabled?"pointer":"default"}}>
               {owner?<div style={{width:"78%",height:"78%",borderRadius:"50%",background:own?"radial-gradient(circle at 28% 22%,#FFF8DC,#FFD700 42%,#8B6914 100%)":"radial-gradient(circle at 28% 22%,#fff,#c0c0c0 48%,#606060)",border:`3px solid ${selectedHere?"#FFF176":own?"#8B6914":"#444"}`,boxShadow:selectedHere?"0 0 0 4px #FFD700,0 0 15px #FFD700":"0 3px 5px #000b,inset 0 2px 4px #fff9",display:"grid",placeItems:"center",color:own?"#3b2900":"#222",fontSize:"clamp(16px,5vw,30px)",fontWeight:1000,textShadow:"0 1px 1px #fff8"}}>{own?"₿":"$"}</div>:<span style={{width:"27%",height:"27%",borderRadius:"50%",background:"#d6b45b",boxShadow:"0 0 0 2px #35230c,0 1px 3px #000"}}/>}
             </button>;
           })}
         </div>
         <div style={{fontSize:10,lineHeight:1.1,color:"#fff2c2",fontWeight:900,textAlign:"center",flex:"0 0 auto"}}>Round {round} - Win 2 in a row to take it all</div>
       </div>;
     })() : null}
    </div>
    {activeGame.type==="poker" && <div style={{width:"min(96vw,430px)",maxWidth:"100%",height:"100%",minHeight:0,maxHeight:"100%",flex:"1 1 auto",margin:"0 auto",padding:"6px 7px 3px",boxSizing:"border-box",display:"flex",flexDirection:"column",gap:5,borderRadius:12,background:"linear-gradient(145deg,#2E7D32,#1B5E20 58%,#0D3B1A)",border:"3px solid #D4AF37",color:"white",overflow:"hidden"}}>
      <div style={{display:"grid",gridTemplateColumns:(activeGame.players||[]).length===4?"repeat(2,minmax(0,1fr))":`repeat(${Math.max(2,(activeGame.players||[]).length)},minmax(0,1fr))`,gap:4,flex:"0 0 auto",minWidth:0}}>
        {(activeGame.players||[]).map((h:string,i:number)=><div key={h} style={{minWidth:0,background:"#145323",border:gameTurn===h?"2px solid #FFD700":"1px solid #71ae79",borderRadius:5,padding:"4px 5px"}}>
          <div style={{fontSize:10,fontWeight:900,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{i+1}. {h}{h===myHandle?" (YOU)":""}</div>
          <div style={{fontSize:9,color:"#e2f3e5",marginTop:2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{(gameBoard?.hands?.[h]||[]).length} cards • {gameBoard?.status?.[h]||"Draw"}</div>
        </div>)}
      </div>
      <div style={{flex:"1 1 auto",minHeight:100,position:"relative",display:"grid",placeItems:"center",background:"#0D3B1A",border:"1px solid #5eaa65",borderRadius:8,overflow:"hidden"}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:14,padding:8,width:"100%"}}>
          <button onClick={pokerTakeDeck} disabled={gameTurn!==myHandle||pokerPending!==null} style={{background:"transparent",border:0,color:"white",display:"flex",flexDirection:"column",alignItems:"center",gap:4,padding:5,cursor:gameTurn===myHandle&&pokerPending===null?"pointer":"not-allowed",opacity:gameTurn===myHandle&&pokerPending===null?1:.55}}>
            <div style={{position:"relative",width:58,height:72}}><div style={{position:"absolute",left:0,top:7,width:45,height:60,background:"#102b4d",border:"2px solid #d9e6ef",borderRadius:4,transform:"rotate(-7deg)"}}/><div style={{position:"absolute",left:5,top:3,width:45,height:60,background:"#173e68",border:"2px solid #fff",borderRadius:4,transform:"rotate(-3deg)"}}/><div style={{position:"absolute",left:10,top:0,width:45,height:60,background:"#1f4d7b",border:"2px solid #fff",borderRadius:4,display:"grid",placeItems:"center",fontSize:23,color:"#fff"}}>♠</div></div>
            <b style={{fontSize:10,letterSpacing:.4}}>DRAW DECK</b><span style={{fontSize:10,color:"#d7f0dc"}}>{gameBoard?.deck?.length??0} cards</span>
          </button>
          <button onClick={pokerTakeFaceup} disabled={gameTurn!==myHandle||pokerPending!==null||(gameBoard?.discards||[]).length===0} style={{background:"transparent",border:0,color:"white",display:"flex",flexDirection:"column",alignItems:"center",gap:4,padding:5,cursor:gameTurn===myHandle&&pokerPending===null?"pointer":"not-allowed",opacity:gameTurn===myHandle&&pokerPending===null?1:.55}}>
            <div style={{width:54,height:72,display:"grid",placeItems:"center"}}>{(gameBoard?.discards||[]).length>0?(()=>{const c=gameBoard.discards[gameBoard.discards.length-1];return <div style={{width:48,height:66,background:"#fff",border:"2px solid #222",borderRadius:5,color:c.s==="♥"||c.s==="♦"?"#c11":"#111",display:"grid",placeItems:"center",fontSize:22,fontWeight:900}}>{pokerCardLabel(c.r)}<br/>{c.s}</div>;})():<div style={{width:48,height:66,border:"1px dashed #b9d9bf",borderRadius:5,display:"grid",placeItems:"center",fontSize:11,color:"#d7f0dc"}}>Empty</div>}</div>
            <b style={{fontSize:9}}>FACE-UP • {(gameBoard?.discards||[]).length}</b>
          </button>
        </div>
        {pokerPending!==null&&<div style={{position:"absolute",inset:0,background:"#061b0ddd",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:7,zIndex:2}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:12}}><div style={{width:68,height:94,background:"#fff",border:"2px solid #D4AF37",borderRadius:7,color:pokerPending.s==="♥"||pokerPending.s==="♦"?"#c11":"#111",display:"grid",placeItems:"center",fontSize:30,fontWeight:900,boxShadow:"0 4px 12px #0009"}}>{pokerCardLabel(pokerPending.r)}<br/>{pokerPending.s}</div><button onClick={pokerLeave} style={{background:"#8B0000",color:"#fff",border:"2px solid #ff7777",borderRadius:9,padding:"13px 17px",fontSize:16,fontWeight:1000}}>LEAVE ↩</button></div>
          <b style={{fontSize:11}}>Your card - hidden from opponents</b><span style={{fontSize:9,textAlign:"center",padding:"0 8px"}}>{pokerDrawArmed?"Now tap 1 of your 5 cards to swap, or tap PA$$ to put this card face-up":"Tap DRAW to arm this card, or LEAVE to return it to its pile"}</span>
        </div>}
      </div>
      {pokerReplaceMode&&pokerPending!==null&&<div style={{flex:"0 0 auto",textAlign:"center",fontSize:10,fontWeight:900,color:"#fff2a8"}}>Now tap 1 of your 5 cards to swap, or tap PA$$ to put this card face-up</div>}
      <div style={{flex:"0 0 auto",display:"flex",gap:4,justifyContent:"space-between",alignItems:"stretch"}}>
        <button disabled={activeGame?.status!=="playing"||gameTurn!==myHandle||pokerPending===null||!pokerDrawArmed||!pokerReplaceMode} onClick={pokerPass} style={{flex:"1 1 0",minWidth:0,padding:"9px 2px",fontSize:10,fontWeight:900,borderRadius:5,border:"1px solid #ddd",background:gameTurn===myHandle&&pokerPending!==null&&pokerDrawArmed&&pokerReplaceMode?"#D4AF37":"#777",color:gameTurn===myHandle&&pokerPending!==null&&pokerDrawArmed&&pokerReplaceMode?"#111":"#ccc",opacity:gameTurn===myHandle&&pokerPending!==null&&pokerDrawArmed&&pokerReplaceMode?1:.55}}>PA$$</button>
        <button disabled={activeGame?.status!=="playing"} onClick={()=>setPokerFlipped(v=>!v)} style={{flex:"1 1 0",minWidth:0,padding:"9px 2px",fontSize:10,fontWeight:900,borderRadius:5,border:"1px solid #ddd",background:"#D4AF37",color:"#111"}}>FLIP</button>
        <button disabled={activeGame?.status!=="playing"||gameTurn!==myHandle||pokerPending===null} onClick={pokerDraw} style={{flex:"1 1 0",minWidth:0,padding:"9px 2px",fontSize:10,fontWeight:900,borderRadius:5,border:"1px solid #ddd",background:gameTurn===myHandle&&pokerPending!==null?"#D4AF37":"#777",color:gameTurn===myHandle&&pokerPending!==null?"#111":"#ccc",opacity:gameTurn===myHandle&&pokerPending!==null?1:.55}}>DRAW</button>
      </div>
      <div style={{flex:"0 0 auto",display:"flex",justifyContent:"center",gap:4,flexWrap:"nowrap",width:"100%",alignItems:"flex-end",paddingBottom:0}}>
        {(gameBoard?.hands?.[myHandle]||[]).map((card:any,i:number)=>{const canSwap=gameTurn===myHandle&&pokerReplaceMode&&pokerDrawArmed&&pokerPending!==null&&currentCardGameCheck.ok;return <button key={`${card.s}-${card.r}`} disabled={!canSwap} onClick={()=>pokerSwapCard(i)} style={{flex:"1 1 0",minWidth:0,maxWidth:78,height:"clamp(100px,17vh,126px)",border:"1px solid #ddd",borderRadius:6,background:pokerFlipped?"linear-gradient(145deg,#173e68,#102b4d)":"#fff",color:pokerFlipped?"#fff":card.s==="♥"||card.s==="♦"?"#c11":"#111",fontSize:"clamp(17px,5vw,27px)",fontWeight:900,boxShadow:"0 2px 4px #0008",cursor:canSwap?"pointer":"default",opacity:canSwap?1:.96}}>{pokerFlipped?<span style={{fontSize:24}}>$IM<br/>♠</span>:<>{pokerCardLabel(card.r)}<br/>{card.s}</>}</button>;})}
      </div>
    </div>}
    {activeGame.type==="dominoes" && (()=>{
      const hand=gameBoard?.hands?.[myHandle]||[];
      const turn=gameTurn===myHandle&&currentCardGameCheck.ok;
      const canPlay=(t:any)=>gameBoard?.firstMove?(t?.a===6&&t?.b===6):(t?.a===gameBoard?.leftEnd||t?.b===gameBoard?.leftEnd||t?.a===gameBoard?.rightEnd||t?.b===gameBoard?.rightEnd);
      const hasPlayable=hand.some((t:any)=>canPlay(t));
      const selected=dominoSelected===null?null:hand[dominoSelected];
      const firstHandSix=!!gameBoard?.firstMove&&selected?.a===6&&selected?.b===6;
      const pendingMatchesTop=!!dominoPending&&(gameBoard?.firstMove?dominoPending.a===6&&dominoPending.b===6:(dominoPending.a===gameBoard?.leftEnd||dominoPending.b===gameBoard?.leftEnd));
      const pendingMatchesBottom=!!dominoPending&&(gameBoard?.firstMove?dominoPending.a===6&&dominoPending.b===6:(dominoPending.a===gameBoard?.rightEnd||dominoPending.b===gameBoard?.rightEnd));
      const canPlayTop=turn&&(firstHandSix||dominoPending!==null&&dominoDrawArmed&&dominoReplaceMode);
      const canPlayBottom=turn&&(firstHandSix||dominoPending!==null&&dominoDrawArmed&&dominoReplaceMode);
      const tiles=gameBoard?.chain||[];
      const btn=(label:string,enabled:boolean,fn:()=>void)=><button key={label} disabled={!enabled} onClick={fn} style={{flex:"1 1 0",minWidth:0,padding:"9px 2px",fontSize:9,fontWeight:900,borderRadius:6,border:"1px solid #ddd",background:enabled?"#D4AF37":"#777",color:enabled?"#111":"#ccc",opacity:enabled?1:.55,cursor:enabled?"pointer":"not-allowed"}}>{label}</button>;
      return <div style={{width:"min(96vw,430px)",maxWidth:"100%",height:"100%",minHeight:0,flex:"1 1 auto",margin:"0 auto",padding:"5px 7px 3px",boxSizing:"border-box",display:"flex",flexDirection:"column",gap:5,background:"linear-gradient(145deg,#2E7D32,#1B5E20 58%,#0D3B1A)",border:"3px solid #D4AF37",borderRadius:12,color:"white",overflow:"hidden"}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:7,flex:"0 0 auto",minHeight:70}}>
          {dominoPending!==null?<><div style={{width:52,height:70,display:"flex",flexDirection:"column",background:"#fff",color:"#000",border:"3px solid #D4AF37",borderRadius:5,overflow:"hidden",boxShadow:"0 3px 9px #0009"}}>{dominoHalf(dominoPending.a,true)}<div style={{height:3,background:"#111"}}/>{dominoHalf(dominoPending.b,true)}</div><button onClick={dominoLeave} style={{background:"#8B0000",color:"#fff",border:"2px solid #ff7777",borderRadius:9,padding:"12px 17px",fontSize:15,fontWeight:1000}}>LEAVE ↩</button></>:<><button onClick={dominoDraw} disabled={!turn||!gameBoard?.boneyard?.length} style={{background:"#173e73",color:"#fff",border:"3px solid #fff",borderRadius:8,padding:"7px 12px",fontWeight:900,opacity:turn&&gameBoard?.boneyard?.length?1:.5,display:"flex",alignItems:"center",gap:8}}><span style={{width:30,height:42,display:"grid",placeItems:"center",background:"linear-gradient(145deg,#315d91,#102b4d)",border:"2px solid #fff",borderRadius:4,fontSize:22}}>▦</span><span>DRAW TILE<br/><small>{gameBoard?.boneyard?.length||0} LEFT</small></span></button>{gameBoard?.firstMove&&<span style={{fontSize:10,color:"#ffe08a",fontWeight:900}}>PLAY DOUBLE SIX FROM YOUR HAND</span>}</>}
        </div>
        <div style={{flex:"1 1 auto",minHeight:0,position:"relative",background:"#0D3B1A",border:"1px solid #5eaa65",borderRadius:8,overflowY:"auto",overflowX:"hidden",display:"flex",alignItems:"center",justifyContent:"center"}}>
          {!tiles.length?<div style={{display:"flex",alignItems:"center",justifyContent:"center",width:"100%",height:"100%"}}><div style={{width:86,height:56,display:"flex",flexDirection:"row",background:"#fff",border:"3px solid #111",borderRadius:4,overflow:"hidden",boxShadow:"0 3px 8px #0009"}}><div style={{flex:1,display:"grid",placeItems:"center"}}>{dominoHalf(6,true)}</div><div style={{width:3,background:"#111"}}/><div style={{flex:1,display:"grid",placeItems:"center"}}>{dominoHalf(6,true)}</div></div></div>:
            (()=>{
              const centre=tiles.find((t:any)=>t.side==="centre")||tiles.find((t:any)=>t.a===6&&t.b===6)||tiles[0];
              const topTiles=tiles.filter((t:any)=>t!==centre&&t.side==="left");
              const bottomTiles=tiles.filter((t:any)=>t!==centre&&t.side==="right");
              const renderChainTile=(t:any,key:string)=>{
                const isDoubleSix=t===centre&&t.a===6&&t.b===6;
                return <div key={key} style={{width:isDoubleSix?84:44,height:isDoubleSix?54:62,flex:`0 0 ${isDoubleSix?54:62}px`,display:"flex",flexDirection:isDoubleSix?"row":"column",background:"#fff",border:"2px solid #111",borderRadius:4,overflow:"hidden",boxShadow:"0 1px 3px #0008"}}>{isDoubleSix?<><div style={{flex:1,display:"grid",placeItems:"center"}}>{dominoHalf(t.flip?t.b:t.a,true)}</div><div style={{width:2,background:"#111"}}/><div style={{flex:1,display:"grid",placeItems:"center"}}>{dominoHalf(t.flip?t.a:t.b,true)}</div></>:<>{dominoHalf(t.flip?t.b:t.a,true)}<div style={{height:2,background:"#111",flex:"0 0 2px"}}/>{dominoHalf(t.flip?t.a:t.b,true)}</>}</div>;
              };
              return <div style={{width:"100%",height:"100%",minHeight:0,display:"grid",gridTemplateRows:"minmax(0,1fr) auto minmax(0,1fr)",alignItems:"stretch",justifyItems:"center",gap:2,padding:"4px 0",boxSizing:"border-box"}}>
                <div style={{width:"100%",minHeight:0,overflowY:"auto",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"flex-end",gap:4}}>{topTiles.map((t:any,i:number)=>renderChainTile(t,`top-${i}-${dominoTileKey(t)}`))}</div>
                <div style={{display:"flex",justifyContent:"center",alignItems:"center",minHeight:54}}>{renderChainTile(centre,`centre-${dominoTileKey(centre)}`)}</div>
                <div style={{width:"100%",minHeight:0,overflowY:"auto",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"flex-start",gap:4}}>{bottomTiles.map((t:any,i:number)=>renderChainTile(t,`bottom-${i}-${dominoTileKey(t)}`))}</div>
              </div>;
            })()}
          {dominoPending!==null&&<div style={{position:"sticky",bottom:4,alignSelf:"flex-end",marginLeft:"auto",marginRight:5,fontSize:10,color:"#ffe08a",fontWeight:900,background:"#061b0ddd",padding:5,borderRadius:5}}>Pending tile held locally</div>}
        </div>
        <div style={{display:"flex",gap:4,flex:"0 0 auto"}}>
          {btn("DRAW",turn&&dominoPending!==null&&!dominoDrawArmed,dominoArmDraw)}
          {btn("PA$$ TOP TAIL",canPlayTop,()=>dominoMove("left"))}
          {btn("PA$$ BOTTOM TAIL",canPlayBottom,()=>dominoMove("right"))}
        </div>
        <div style={{flex:"0 0 auto",width:"100%",display:"grid",gridTemplateColumns:"repeat(7,minmax(0,1fr))",gap:3,alignItems:"end",paddingBottom:0}}>
          {hand.map((t:any,i:number)=>{const playable=canPlay(t),enabled=turn&&(gameBoard?.firstMove?t.a===6&&t.b===6:!dominoPending);return <button key={`${dominoTileKey(t)}-${i}`} disabled={!enabled} onClick={()=>setDominoSelected(i)} style={{width:"100%",maxWidth:44,height:"clamp(55px,9vh,68px)",minWidth:0,justifySelf:"center",display:"flex",flexDirection:"column",justifyContent:"center",padding:0,background:"#fff",color:"#000",border:dominoSelected===i?"3px solid #FFD700":"2px solid #111",borderRadius:4,boxShadow:"0 2px 3px #0008",opacity:playable?1:.72,filter:playable?"none":"grayscale(.5)",overflow:"hidden",cursor:enabled?"pointer":"default",transform:dominoSelected===i?"translateY(-5px)":"none"}}>{dominoHalf(t.a,true)}<div style={{height:2,width:"100%",background:"#111",flex:"0 0 2px"}}/>{dominoHalf(t.b,true)}</button>;})}
        </div>
      </div>;
    })()}
    {activeGame.type==="ludo" && <div style={{width:"100%",maxWidth:"100%",margin:"0 auto",boxSizing:"border-box",flex:"0 0 auto"}}>
      <div style={{display:"flex",justifyContent:"center",alignItems:"center",marginTop:8}}><button onClick={rollGameDice} disabled={gameTurn!==actingHandle||gameDice!==null||gameDiceRolling||ludoIsFinished(actingHandle,gameBoard)} aria-label="Roll dice" style={{width:80,height:80,flex:"0 0 80px",background:"#fff",color:"#000",border:"3px solid #000",borderRadius:12,boxShadow:gameTurn===actingHandle&&gameDice===null?"0 0 0 3px #FFD700,0 0 14px #D4AF37,0 4px 8px #0008":"0 4px 8px rgba(0,0,0,.5)",display:"flex",alignItems:"center",justifyContent:"center",position:"relative",fontSize:48,fontWeight:900,cursor:gameTurn===actingHandle&&gameDice===null?"pointer":"default",opacity:gameTurn===actingHandle&&gameDice===null?1:.65,animation:diceAnim==="rolling"?"ludoBottomDiceRoll .12s infinite alternate":gameTurn===actingHandle&&gameDice===null?"ludoLegalPulse 1s infinite":"none"}}><span style={{position:"absolute",inset:0}}>{syncedDice!==null&&ludoDicePips(syncedDice,14)}</span><span style={{position:"relative",fontSize:34,fontWeight:1000,color:"#111",textShadow:"0 1px 2px #fff"}}>{syncedDice??"🎲"}</span></button></div>
      {gameTurn===actingHandle&&gameDice!==null&&!gameDiceRolling&&diceAnim!=="rolling"&&!canAnyChipMove(getMyLudoColor(),gameDice,gameBoard)&&<button onClick={()=>void passLudoTurn("Manual pass — no legal chip can move",gameBoard,gameDice)} style={{alignSelf:"center",marginTop:6,background:"#8B0000",color:"#fff",border:"1px solid #ff7777",borderRadius:8,padding:"8px 18px",fontWeight:900,fontSize:12}}>PASS TURN</button>}
      <div style={{fontSize:10,color:"#999",textAlign:"center",marginTop:5,whiteSpace:"nowrap"}}>Tap dice → Tap your chip → Tap again to MOVE</div>
    </div>}
    {gameResult && activeGame?.status==="finished" && <div onClick={e=>e.stopPropagation()} style={{position:"fixed",inset:0,zIndex:999,background:"rgba(0,0,0,0.88)",display:"flex",alignItems:"center",justifyContent:"center",padding:12,boxSizing:"border-box",overflow:"hidden"}}>
      <style>{`@keyframes dollarFall{from{transform:translateY(-20vh) rotate(-20deg);opacity:1}to{transform:translateY(110vh) rotate(20deg);opacity:0}}`}</style>
      {!isLocalGame&&Array.from({length:gameResult.winner===myHandle?28:12},(_,i)=><span key={`dollar-${i}`} style={{position:"absolute",top:"-8vh",left:`${(i*37)%100}%`,fontSize:(gameResult.winner===myHandle?18:14)+(i*7)%(gameResult.winner===myHandle?16:9),color:i%2?"#00FF66":"#FFD700",animation:`dollarFall ${2.5+(i%4)*0.5}s ${(i%5)*0.4}s linear infinite`,pointerEvents:"none",zIndex:0}}>{["$","💲","💵"][i%3]}</span>)}
      <div style={{position:"relative",zIndex:1,width:"100%",maxWidth:430,maxHeight:"94dvh",overflowY:"auto",background:"linear-gradient(145deg,#17130a,#050505)",border:"2px solid #D4AF37",borderRadius:18,padding:16,boxShadow:"0 0 35px rgba(212,175,55,.35)",textAlign:"center"}}>
        <div style={{fontSize:27,fontWeight:900,color:"#FFD700"}}>🏆 WINNER 🏆</div>
        <div style={{fontSize:28,fontWeight:900,color:"#FFD700",marginTop:8}}>💲💲 {displayGamePlayer(gameResult.winner)} 💲💲</div>
        <span style={{display:"inline-block",marginTop:5,padding:"4px 12px",border:"1px solid #FFD700",borderRadius:20,color:"#FFD700",fontWeight:900,letterSpacing:2}}>WINNER</span>
        <div style={{fontSize:20,fontWeight:900,color:"#00FF88",marginTop:12}}>{isLocalGame?`${displayGamePlayer(gameResult.winner)} WON`:gameResult.winner===myHandle?"YOU WON BRO 💰":`${gameResult.winner} WON`}</div>
        {!isLocalGame&&<div style={{fontSize:18,fontWeight:900,color:"#FFD700",marginTop:6}}>Pot Locked: ${Number(gameResult.pot||activeGame.pot||gamePot).toFixed(2)}</div>}{isLocalGame&&<div style={{fontSize:14,fontWeight:900,color:"#00FF88",marginTop:6}}>LOCAL GAME • NO BETS • NO PAYOUT</div>}
        {!isLocalGame&&<div style={{fontSize:13,color:"#eee",marginTop:5}}>{payoutPending?"Payout pending — retry when the server is available.":gameResult.winner===myHandle?"Payout sent to your $IM Banc":"Better luck next game bro"}</div>}
        <div style={{color:"#bbb",fontSize:11,marginTop:10}}>{String(gameResult.gameType||activeGame.type).toUpperCase()} • Reason: {String(gameResult.reason||"finished")}{!isLocalGame?` • Pot: $${Number(gameResult.pot||activeGame.pot||gamePot).toFixed(2)}`:" • LOCAL"}</div>
        <div style={{color:"#aaa",fontSize:10,marginTop:8}}>Players: {(gameResult.players||activeGame.players||[]).map((h:string)=>displayGamePlayer(h)).join(" • ")}</div>
        {String(gameResult.gameType||activeGame.type)==="ludo"&&<div style={{marginTop:12,padding:9,border:"1px solid #80651f",borderRadius:10,background:"#0c0b08",textAlign:"left"}}>
          <div style={{color:"#FFD700",fontWeight:1000,fontSize:13,textAlign:"center",marginBottom:7}}>FINAL LUDO PLACEMENTS</div>
          {[...(gameResult.placements||gameBoard?.placements||[])].sort((a:any,b:any)=>Number(a.place)-Number(b.place)).map((p:any)=><div key={`${p.handle}-${p.place}`} style={{display:"flex",alignItems:"center",gap:8,padding:"5px 2px",borderBottom:"1px solid #332a16",color:"#fff",fontSize:12}}><span style={{width:38,color:"#FFD700",fontWeight:1000}}>{["","1ST","2ND","3RD","4TH"][Number(p.place)]||p.place}</span><span style={{width:10,height:10,borderRadius:"50%",background:({red:"#FF3333",green:"#00CC66",yellow:"#FFD700",blue:"#3399FF"} as any)[p.color]||"#aaa"}}/><span>{displayGamePlayer(p.handle)}</span></div>)}
        </div>}
        {payoutPending&&<div style={{marginTop:10,color:"#ffb36b",fontWeight:900,fontSize:13}}>Payout pending — the game is finished.</div>}
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginTop:15}}>
          {String(gameResult.gameType||activeGame.type)==="ludo"&&<button onClick={replayFinishedGame} style={{background:"#D4AF37",color:"#000",border:0,borderRadius:10,padding:12,fontWeight:1000}}>↻ REPLAY</button>}
          {String(gameResult.gameType||activeGame.type)!=="ludo"&&!isLocalGame&&<button onClick={()=>castRematchVote(Number(gameResult.bet)||0)} style={{background:"#D4AF37",color:"#000",border:0,borderRadius:10,padding:12,fontWeight:900}}>🔁 REMATCH</button>}
          {payoutPending&&<button disabled={payoutRetrying} onClick={retryGamePayout} style={{background:payoutRetrying?"#555":"#174d2b",color:"#fff",border:"1px solid #55cc77",borderRadius:10,padding:12,fontWeight:900,opacity:payoutRetrying?.6:1}}>{payoutRetrying?"RETRYING…":"RETRY PAYOUT"}</button>}
          <button onClick={leaveFinishedGame} style={{background:"#641414",color:"#fff",border:"1px solid #ff5555",borderRadius:10,padding:12,fontWeight:900}}>✕ LEAVE / CLOSE</button>
        </div>
        {!isLocalGame&&<><div style={{marginTop:9,color:"#ffcc55",fontSize:12,fontWeight:900}}>{Object.keys(rematchVotes).length?`Waiting for rematch votes... ${Object.keys(rematchVotes).length}/${(gameResult.players||activeGame.players||[]).length}`:"Vote the same bet to start the rematch."}</div>
        <div style={{display:"flex",gap:7,marginTop:8}}>
          <input type="number" min="0" step="0.01" value={rematchBetInput} onChange={e=>setRematchBetInput(e.target.value)} placeholder="Rematch bet" style={{flex:1,minWidth:0,background:"#222",color:"#fff",border:"1px solid #555",borderRadius:8,padding:10}}/>
          <button onClick={()=>castRematchVote(Number(rematchBetInput))} style={{background:"#D4AF37",color:"#000",border:0,borderRadius:8,padding:"8px 10px",fontWeight:900}}>VOTE</button>
        </div></>}
        {!isLocalGame&&Object.keys(rematchVotes).length>0&&<div style={{color:"#ffcc55",fontSize:11,marginTop:6}}>Votes: {Object.entries(rematchVotes).map(([h,b])=>`${h}: $${Number(b).toFixed(2)}`).join(" • ")}</div>}
        {!isLocalGame&&(<div style={{marginTop:14,borderTop:"1px solid #55451c",paddingTop:12}}>
          <div style={{color:"#FFD700",fontWeight:900,fontSize:13}}>INVITE NEW HANDLES</div>
          <div style={{display:"flex",gap:7,marginTop:8}}>
            <input value={addPlayerHandle} onChange={e=>setAddPlayerHandle(e.target.value)} placeholder="Enter @handle to invite" style={{flex:1,minWidth:0,background:"#222",color:"#fff",border:"1px solid #555",borderRadius:8,padding:10}}/>
            <button onClick={async()=>{await createSpecialGameInvite(addPlayerHandle,"rematch",activeGame,Number(gameResult.bet)||0);setAddPlayerHandle("");}} style={{background:"#D4AF37",color:"#000",border:0,borderRadius:8,padding:"8px 12px",fontWeight:900}}>INVITE</button>
          </div>
          <div style={{textAlign:"left",fontSize:11,color:"#ddd",marginTop:8}}>Current players: {(gameResult.players||activeGame.players||[]).map((h:string)=>displayGamePlayer(h)).join(", ")||"—"}</div>
          <div style={{textAlign:"left",fontSize:11,color:"#9f9",marginTop:5}}>Invites: {gameInvites.filter((x:any)=>x.game_id===activeGame.id||specialGameInvites?.[x.id]?.gameId===activeGame.id).map((x:any)=>`${x.to_handle} ${x.status==="accepted"?"✓":x.status==="declined"?"declined":"⏳"}`).join(", ")||"None sent yet"}</div>
        </div>)}
      </div>
    </div>}
  </div>) : (<div>
    {pendingLobbyGame && pendingLobbyGame.status==="playing" && (
      <div style={{background:"#241d08",border:"1px solid #D4AF37",borderRadius:"12px",padding:"12px",marginBottom:"12px"}}>
        <div style={{color:"#D4AF37",fontWeight:"900",marginBottom:"8px"}}>You have a playing {String(pendingLobbyGame.type||pendingLobbyGame.game_type||"game").toUpperCase()} game.</div>
        <div style={{display:"flex",gap:"8px"}}>
          <button onClick={()=>{const g=pendingLobbyGame;setActiveGame(g);setGameMode("online");setGameTab(g.type||g.game_type||"ludo");setGameBoard(g.board_state);setGamePlayers(g.players||[]);setGamePot(Number(g.pot)||0);setGameTurn(g.turn_handle||"");setGameLastSeen(Object.fromEntries((g.players||[]).map((h:string)=>[h,Date.now()])));setPendingLobbyGame(null);setShowGameLobby(false);addGameLog(`Resumed ${String(g.type||g.game_type).toUpperCase()} game • Pot $${Number(g.pot||0).toFixed(2)}`);}} style={{flex:1,background:"#00aa55",color:"#fff",border:"none",borderRadius:"8px",padding:"10px",fontWeight:"900"}}>Resume</button>
          <button onClick={()=>quitGame(pendingLobbyGame)} style={{flex:1,background:"#8B0000",color:"#fff",border:"1px solid #FF4444",borderRadius:"8px",padding:"10px",fontWeight:"900"}}>Quit &amp; Forfeit - Lose Bet</button>
        </div>
      </div>
    )}

    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gridTemplateRows:"repeat(3,minmax(70px,auto))",gap:"10px",width:"100%",marginBottom:"12px"}}>
      {([{id:"ludo",label:"🎲 LUDO",sub:"Up to 4 players"},{id:"chess",label:"♟️ CHESS",sub:"2 players"},{id:"checkers",label:"🔴 CHECKERS",sub:"2 players"},{id:"poker",label:"♠️ POKER",sub:"Up to 4 players"},{id:"dominoes",label:"🁢 DOMINOES",sub:"Up to 4 players"},{id:"morris",label:"🟡 MORRIS",sub:"2 players"}] as any[]).map((g:any)=><button key={g.id} onClick={()=>{setGameTab(g.id);if(gameMode==="local"&&["poker","dominoes"].includes(g.id))setGameMode("online");}} style={{minHeight:70,background:gameTab===g.id?"#332900":"#111",color:"white",border:gameTab===g.id?"2px solid #D4AF37":"1px solid #333",borderRadius:"12px",padding:"10px 6px",fontWeight:"900",fontSize:"12px"}}>{g.label}<div style={{fontSize:"9px",color:"#aaa",marginTop:"4px"}}>{g.sub}</div></button>)}
    </div>
    {gameMode==="local" ? <div style={{background:"#111",border:"1px solid #D4AF37",borderRadius:12,padding:14,marginBottom:12,textAlign:"center"}}>
      <div style={{color:"#D4AF37",fontWeight:900,fontSize:16}}>ONE PHONE • {gameTab==="ludo"?localLudoPlayerCount:2} PLAYERS</div>
      {gameTab==="ludo"&&<div style={{display:"flex",justifyContent:"center",gap:8,margin:"9px 0"}}>
        {[2,3,4].map((n:number)=><button key={n} onClick={()=>setLocalLudoPlayerCount(n)} style={{background:localLudoPlayerCount===n?"#D4AF37":"#222",color:localLudoPlayerCount===n?"#000":"#fff",border:"1px solid #D4AF37",borderRadius:8,padding:"8px 16px",fontWeight:900}}>{n} PLAYERS</button>)}
      </div>}
      <div style={{color:"#ddd",fontSize:12,margin:"9px 0"}}>{gameTab==="ludo"?`Player 1 to Player ${localLudoPlayerCount} take turns on this phone.`:"Player 1 and Player 2 take turns on this phone."} No internet, Bluetooth, invites, bets or pot.</div>
      <button onClick={()=>void startGame()} disabled={!["ludo","chess","checkers","morris"].includes(gameTab)} style={{width:"100%",background:"#D4AF37",color:"#000",border:0,borderRadius:10,padding:13,fontWeight:900}}>▶ START LOCAL GAME</button>
    </div> :     <div style={{background:"#111",border:"1px solid #333",borderRadius:"12px",padding:"12px",marginBottom:"12px"}}>
      <div style={{fontWeight:"900",color:"#D4AF37",marginBottom:"8px"}}>CREATE GAME GROUP • {gameName}</div>
      <div style={{fontSize:"11px",color:"#aaa",marginBottom:"8px"}}>Your balance: ${gameBalance.toFixed(2)} • Max players: {gameMaxPlayers} including you</div>
      <label style={{fontSize:"12px",color:"#ddd"}}>Bet $ <input value={gameBet} onChange={(e)=>setGameBet(e.target.value)} type="number" min="0" step="0.01" style={{width:"120px",marginLeft:"8px",background:"#222",color:"white",border:"1px solid #555",borderRadius:"8px",padding:"8px"}}/></label>
      <div style={{fontSize:"12px",color:"#00ff88",fontWeight:"900",marginTop:"8px"}}>Pot = ${(Math.max(0,Number(gameBet)||0)*(1+gameInvitesAccepted.length)).toFixed(2)} • Winner takes ALL</div>
      <div style={{fontSize:"11px",color:"#888",marginTop:"10px"}}>Pick from Friends / Family:</div>
      <div style={{display:"flex",flexWrap:"wrap",gap:"6px",marginTop:"6px"}}>{Array.from(new Set([...circleFriendsAccepted,...circleFamilyAccepted])).map((h:string)=><button key={h} onClick={()=>sendGameInvite(h)} style={{background:"#222",color:"#D4AF37",border:"1px solid #665522",borderRadius:"20px",padding:"6px 10px",fontSize:"10px"}}>+ {h}</button>)}</div>
      <button onClick={()=>{const h=prompt("Type @handle to invite");if(h)sendGameInvite(h);}} style={{width:"100%",background:"#222",color:"white",border:"1px solid #555",borderRadius:"8px",padding:"10px",marginTop:"8px",fontWeight:"900"}}>+ TYPE @HANDLE</button>
      <div style={{marginTop:"10px",fontSize:"11px",color:"#aaa"}}>Invites:</div>
      {gameInvites.filter((x:any)=>x.from_handle===myHandle).map((inv:any)=><div key={inv.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:"8px",padding:"7px",background:"#090909",borderRadius:"8px",marginTop:"5px",fontSize:"11px"}}><span>{inv.to_handle}</span><b style={{color:inv.status==="accepted"?"#00ff88":inv.status==="declined"?"#ff5555":"#ffcc55"}}>{inv.status==="accepted"?"✓ Accepted":inv.status==="declined"?"✕ Declined":"⏳ Waiting"}</b><button onClick={()=>cancelGameInvite(inv)} style={{background:"#441111",color:"#ff7777",border:"1px solid #773333",borderRadius:"8px",padding:"5px 8px",fontWeight:"900"}}>✕ Cancel</button></div>)} 
      {gameInvites.some((x:any)=>x.from_handle===myHandle) && <button onClick={clearAllOutgoingGameInvites} style={{width:"100%",marginTop:"7px",background:"#222",color:"#ff9999",border:"1px solid #773333",borderRadius:"8px",padding:"8px",fontWeight:"900"}}>Clear All</button>}
      {["ludo","poker","dominoes"].includes(gameTab) && <div style={{marginTop:8}}>
        {gameInvitesAccepted.length+1>=4 ? <div style={{color:"#ffcc55",fontWeight:900}}>Full - 4/4</div> : <button onClick={()=>setShowAddPlayer(v=>!v)} style={{width:"100%",background:"#17351f",color:"#00ff88",border:"1px solid #00aa55",borderRadius:8,padding:9,fontWeight:900}}>+ ADD PLAYER</button>}
        {showAddPlayer && <div style={{display:"flex",gap:6,marginTop:7}}>
          <input value={addPlayerHandle} onChange={e=>setAddPlayerHandle(e.target.value)} placeholder="@handle" style={{flex:1,minWidth:0,background:"#222",color:"white",border:"1px solid #555",borderRadius:8,padding:9}}/>
          <button onClick={()=>{if(gameInvitesAccepted.length+1>=4)return alert("Full bro - 4 max");void sendGameInvite(addPlayerHandle);setAddPlayerHandle("");setShowAddPlayer(false);}} style={{background:"#D4AF37",color:"#000",border:0,borderRadius:8,padding:"8px 10px",fontWeight:900}}>Invite</button>
        </div>}
      </div>}
      {gameInvites.filter((x:any)=>x.to_handle===myHandle&&x.status==="pending").map((inv:any)=><div key={inv.id} style={{padding:"9px",background:"#101010",border:"1px solid #665522",borderRadius:"8px",marginTop:"7px",fontSize:"11px"}}><div>{getGameInviteText(inv)}</div><div style={{display:"flex",gap:"8px",marginTop:"7px"}}><button onClick={()=>respondGameInvite(inv,"accepted")} style={{flex:1,background:"#00aa55",color:"white",border:"none",borderRadius:"8px",padding:"8px",fontWeight:"900"}}>✓ Accept</button><button onClick={()=>respondGameInvite(inv,"declined")} style={{flex:1,background:"#333",color:"white",border:"1px solid #555",borderRadius:"8px",padding:"8px",fontWeight:"900"}}>✕ Decline</button></div></div>)}
      <button onClick={startGame} disabled={gameInvitesAccepted.length<1||Number(gameBet)<0||Number(gameBet)>gameBalance||gameInvites.some((x:any)=>x.from_handle===myHandle&&x.status==="pending")} style={{width:"100%",background:"#D4AF37",color:"black",border:"none",borderRadius:"12px",padding:"13px",marginTop:"12px",fontWeight:"900",opacity:gameInvitesAccepted.length<1||Number(gameBet)>gameBalance?0.45:1}}>▶ START GAME — LOCK BETS</button>
    </div>}

  </div>)}
</div>)}
{simBlock==="invite" && null}
{simBlock==="yellow" && <div style={{padding:"12px"}}>
  <div style={{position:"sticky",top:0,zIndex:30,background:"#000",paddingBottom:"8px"}}>
    <input value={yellowSearch} onChange={e=>setYellowSearch(e.target.value)} placeholder="🔎 Search name, service or number..." style={{width:"100%",boxSizing:"border-box",background:"#111",color:"white",border:"1px solid #D4AF37",borderRadius:"12px",padding:"12px",marginBottom:"6px"}} />
    <div style={{fontSize:"10px",color:"#777",margin:"0 2px 5px"}}>Numbers from latest public listings, may change. Emergency: 10111 / 112</div>
    <div style={{display:"flex",gap:"6px",overflowX:"auto",background:"#000",padding:"6px 0",marginBottom:"4px"}}>{yellowCategories.map((c:string)=><button key={c} onClick={()=>setYellowCategory(c)} style={{whiteSpace:"nowrap",background:yellowCategory===c?"#D4AF37":"#222",color:yellowCategory===c?"black":"white",border:"1px solid #444",borderRadius:"18px",padding:"7px 11px",fontWeight:"900",fontSize:"10px"}}>{c}</button>)}</div>
  </div>
  {yellowCategories.filter((c:string)=>c!=="All"&&yellowFiltered.some((x:any)=>x.category===c)).map((c:string)=><div key={c}><div style={{color:"#D4AF37",fontWeight:"900",fontSize:"13px",padding:"10px 2px 7px"}}>{c.toUpperCase()}</div>{yellowFiltered.filter((x:any)=>x.category===c).map((x:any)=><div key={x.name+"-"+x.area} onClick={()=>setYellowSelected(x)} style={{width:"100%",textAlign:"left",display:"flex",justifyContent:"space-between",alignItems:"center",gap:"8px",background:"#111",color:"white",border:"1px solid #333",borderRadius:"12px",padding:"12px",marginBottom:"8px",cursor:"pointer"}}><span style={{minWidth:0}}><b>{x.name}</b><br/><span style={{color:"#D4AF37",fontSize:"10px"}}>{x.area}</span><br/><span style={{color:"#888",fontSize:"11px"}}>{x.detail}</span><br/><span style={{color:x.number?"#00ff88":"#ffbb55",fontSize:"11px",fontWeight:"800"}}>{x.number||"Number not verified yet"}</span></span><button disabled={!x.number} onClick={(e:any)=>{e.stopPropagation();if(x.number)window.location.href="tel:"+x.number;}} style={{flex:"0 0 auto",background:"transparent",border:0,color:x.number?"#00ff88":"#555",fontSize:"21px",padding:"6px",opacity:x.number?1:.4}} aria-label={x.number?"Call "+x.name:"Number not verified"}>{x.number?"📞":"—"}</button></div>)}</div>)}
  {yellowFiltered.length===0&&<div style={{color:"#888",textAlign:"center",padding:"24px"}}>No matching directory entries.</div>}
  <div style={{fontSize:"10px",color:"#777",marginTop:"8px"}}>National South African numbers only. Verify availability with the service; local numbers are not added unless confirmed.</div>
</div>}
{yellowSelected && <div onClick={()=>setYellowSelected(null)} style={{position:"fixed",inset:0,zIndex:100000,background:"rgba(0,0,0,.85)",display:"flex",alignItems:"center",justifyContent:"center",padding:"20px"}}><div onClick={(e:any)=>e.stopPropagation()} style={{width:"100%",maxWidth:"340px",background:"#111",border:"1px solid #D4AF37",borderRadius:"18px",padding:"18px",textAlign:"center"}}><div style={{fontSize:"18px",fontWeight:"900",color:"#D4AF37"}}>{yellowSelected.name}</div><div style={{fontSize:"24px",fontWeight:"900",margin:"12px 0"}}>{yellowSelected.number||"Number not verified yet"}</div><div style={{fontSize:"10px",color:"#777",marginBottom:"8px"}}>Numbers from latest public listings, may change. Emergency: 10111 / 112</div><div style={{fontSize:"11px",color:"#888",marginBottom:"14px"}}>{yellowSelected.area} • {yellowSelected.detail}</div><div style={{display:"flex",gap:"8px"}}><button disabled={!yellowSelected.number} onClick={()=>{if(yellowSelected.number)window.location.href="tel:"+yellowSelected.number;}} style={{flex:1,background:yellowSelected.number?"#25D366":"#333",color:"white",border:0,borderRadius:"10px",padding:"12px",fontWeight:"900",opacity:yellowSelected.number?1:.45}}>📞 CALL NOW</button><button disabled={!yellowSelected.number} onClick={async()=>{if(!yellowSelected.number)return;try{await navigator.clipboard.writeText(yellowSelected.number);alert("Number copied");}catch{alert("Copy unavailable on this device");}}} style={{flex:1,background:yellowSelected.number?"#D4AF37":"#333",color:yellowSelected.number?"black":"#888",border:0,borderRadius:"10px",padding:"12px",fontWeight:"900",opacity:yellowSelected.number?1:.45}}>📋 COPY NUMBER</button></div><button onClick={()=>setYellowSelected(null)} style={{marginTop:"10px",background:"#222",color:"white",border:"1px solid #444",borderRadius:"10px",padding:"9px 18px"}}>Close</button></div></div>}
      {simBlock==="invite" && showInvite && (
        <div style={{margin:"10px", background:"#111", border:"1px solid #25D366", borderRadius:"12px", padding:"12px"}}>
          <div style={{color:"#25D366", fontWeight:"900", marginBottom:"4px"}}>💚 Invite Friends to $IM Worth</div>
          <div style={{color:"#888", fontSize:"11px", marginBottom:"8px"}}>$ent invitations to your What$app Circle.</div>
          <div style={{color:"#888", fontSize:"11px", marginBottom:"8px", wordBreak:"break-all"}}>APK link: {APK_DOWNLOAD_LINK}</div>
          {conversations.length===0 && <div style={{color:"#888", fontSize:"12px"}}>No chats yet — $ent invitations to your What$app Circle.</div>}
          {conversations.map((h:any)=>(
            <label key={h} style={{display:"flex", gap:"8px", alignItems:"center", padding:"8px", background:"#0a0a0a", borderRadius:"8px", marginBottom:"6px", cursor:"pointer"}}>
              <input type="checkbox" checked={inviteSelected.includes(h)} onChange={()=>toggleInvitePick(h)} style={{width:"18px", height:"18px"}} />
              <span style={{color:"#fff", fontWeight:"900", fontSize:"13px"}}>{h}</span>
            </label>
          ))}
          <button onClick={sendWhatsAppInvites} style={{width:"100%", padding:"12px", borderRadius:"10px", background:"#25D366", color:"#fff", fontWeight:"900", border:"none", marginTop:"6px"}}>📤 SEND INVITE ON WHATSAPP {inviteSelected.length>0 ? `TO ${inviteSelected.length} PICKED` : ""}</button>
          <div style={{color:"#888", fontSize:"10px", marginTop:"6px", textAlign:"center"}}>WhatsApp doesn't let apps auto-send to many numbers — it opens the picker, you tap Send. That's the safe way, no ban.</div>
        </div>
      )}
{simBlock==="chat" && <div style={{display:"flex", padding:"10px", gap:"8px"}}>
<button onClick={()=>setOffersTab("received")} style={{flex:1, background: offersTab==="received" ? "#D4AF37" : "#111", color: offersTab==="received" ? "black" : "white", padding:"8px", borderRadius:"20px", border:"1px solid #D4AF37", fontWeight:"900", fontSize:"12px"}}>Received ({myOffersReceived.length})</button>
<button onClick={()=>setOffersTab("sent")} style={{flex:1, background: offersTab==="sent" ? "#D4AF37" : "#111", color: offersTab==="sent" ? "black" : "white", padding:"8px", borderRadius:"20px", border:"1px solid #333", fontWeight:"900", fontSize:"12px"}}>Sent ({myOffersSent.length})</button>
<button onClick={()=>setOffersTab("chats")} style={{flex:1, background: offersTab==="chats" ? "#D4AF37" : "#111", color: offersTab==="chats" ? "black" : "white", padding:"8px", borderRadius:"20px", border:"1px solid #333", fontWeight:"900", fontSize:"12px"}}>Chats ({conversations.length})</button>
</div>}
{simBlock==="chat" && <div style={{padding:"12px"}}>
{offersTab==="chats" && (
<div>
{/* BT CHAT - SHAREit OFFLINE - START */}
{isBluetoothEnabled && (
  <div style={{marginBottom:"12px", padding:"12px", background:"linear-gradient(135deg, #0a84ff22, #00ff8822)", border:"1px solid #0a84ff", borderRadius:"16px"}}>
    <div style={{display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:"8px"}}>
      <div style={{fontWeight:"900", fontSize:"12px", color:"#0a84ff"}}>📡 BT CHAT - {nearbyUsers.length} Nearby Users {isBluetoothScanning ? "(Scanning...)" : ""}</div>
      <button onClick={handleRealBluetoothScan} style={{background:"#0a84ff", color:"white", border:"none", padding:"5px 10px", borderRadius:"8px", fontWeight:"900", fontSize:"10px"}}>Rescan</button>
    </div>
    {offlineQueue.length>0 && <div style={{background:"#ffaa0022", border:"1px solid #ffaa00", padding:"6px 8px", borderRadius:"8px", fontSize:"10px", color:"#ffaa00", marginBottom:"6px"}}>⏳ {offlineQueue.length} offline msgs will sync when online</div>}
        <button onClick={handleAddManualBTUser} style={{background:"#00ff88", color:"black", border:"none", padding:"8px 10px", borderRadius:"8px", fontWeight:"900", fontSize:"11px", marginTop:"8px", width:"100%"}}>+ ADD PERSON BY HANDLE — Offline, No Scan Needed</button>
    {nearbyUsers.map((u:any)=>(
      <div key={u.handle} style={{background:"black", padding:"8px", borderRadius:"10px", marginTop:"6px", display:"flex", justifyContent:"space-between", alignItems:"center", border: u.paired ? "1px solid #00ff00" : "1px solid #222"}}>
        <div style={{display:"flex", gap:"8px", alignItems:"center"}}><img src={u.avatar} style={{width:"28px", height:"28px", borderRadius:"50%"}} /><div><div style={{fontSize:"12px", fontWeight:"800"}}>{u.handle} {u.paired && "✅"}</div><div style={{fontSize:"9px", color:"#0f0"}}>{u.paired ? "Paired - LIVE" : "Nearby - Tap Pair"}</div></div></div>
        <div style={{display:"flex", gap:"4px"}}>{!u.paired && <button onClick={()=>handleBluetoothPair(u)} style={{background:"#00ff00", color:"black", border:"none", padding:"5px 8px", borderRadius:"6px", fontWeight:"900", fontSize:"10px"}}>Pair</button>}<button onClick={()=>handleBluetoothChat(u)} style={{background:"#0a84ff", color:"white", border:"none", padding:"5px 8px", borderRadius:"6px", fontWeight:"900", fontSize:"10px"}}>{u.paired ? "LIVE CHAT" : "BT Chat"}</button></div>
      </div>
    ))}
  </div>
)}
{/* BT CHAT - END */}
{conversations.length===0 && <div style={{textAlign:"center", color:"#666", marginTop:"40px"}}>No chats yet! Make an offer to start 💬</div>}
{conversations.map((handle:any)=>{
  const prof = profiles.find(p=> p.handle===handle);
  const lastMsg = [...messages].reverse().find(m=> (m.from_handle===handle && m.to_handle===myHandle) || (m.from_handle===myHandle && m.to_handle===handle));
  const lastOffer = [...offers].reverse().find(o=> (o.from_handle===handle && o.to_handle===myHandle) || (o.from_handle===myHandle && o.to_handle===handle));
  return (
  <div key={handle} style={{background:"#111", border:"1px solid #2a2a2a", padding:"12px", borderRadius:"12px", marginBottom:"10px", display:"flex", gap:"10px", alignItems:"center", position:"relative"}}>
    <div onClick={()=>{ setChatUser(prof || {handle: handle, avatar: "/avatar.png"}); setShowChat(true); }} style={{display:"flex", gap:"10px", alignItems:"center", flex:1, cursor:"pointer"}}>
      <img src={prof?.avatar || "/avatar.png"} style={{width:"48px", height:"48px", borderRadius:"50%", border:"1px solid #D4AF37"}}/>
      <div style={{flex:1}}><div style={{fontWeight:"900", fontSize:"14px"}}>{handle}</div><div style={{fontSize:"12px", color:"#888", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis", maxWidth:"180px"}}>{lastMsg ? lastMsg.text : lastOffer ? `💰 Offer $${lastOffer.amount}` : "No messages yet"}</div></div>
      <div style={{color:"#D4AF37", fontSize:"12px"}}>💬 Open</div>
    </div>
    <button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("deleteChat");try{await deleteChat(handle);}finally{setBusy(null);}}} style={{background:"#222", border:"1px solid #ff4444", color:"#ff4444", padding:"6px 10px", borderRadius:"20px", fontSize:"12px", fontWeight:"900", cursor:"pointer"}}>{busy==="deleteChat" ? (<DollarLoader />) : "🗑️"}</button>
  </div>
  );
})}
</div>
)}
{offersTab==="received" && myOffersReceived.map((o:any)=>{
  const fromProfile = profiles.find(p=> p.handle===o.from_handle);
  return (
  <div key={o.id} style={{background:"#111", border:"1px solid #2a2a2a", borderLeft:"4px solid #D4AF37", padding:"12px", borderRadius:"12px", marginBottom:"10px", position:"relative"}}>
    <div style={{display:"flex", gap:"10px", alignItems:"center"}}>
      <img src={fromProfile?.avatar || "/avatar.png"} style={{width:"48px", height:"48px", borderRadius:"50%"}}/>
      <div style={{flex:1, paddingRight:"30px"}}><div style={{fontWeight:"900"}}>{o.from_handle} offered <span style={{color:"#D4AF37"}}>${o.amount}</span></div></div>
      <div style={{color:"#D4AF37", fontWeight:"900"}}>${o.amount}</div>
    </div>
    <div style={{display:"flex", gap:"8px", marginTop:"10px"}}>
      <button onClick={()=>{ setChatUser(fromProfile || {handle: o.from_handle, avatar: "/avatar.png"}); setShowChat(true); }} style={{flex:1, background:"#D4AF37", color:"black", fontWeight:"900", padding:"10px", borderRadius:"8px", border:"none"}}>💬 Reply</button>
      <button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("deleteOffer");try{await deleteOffer(o.id);}finally{setBusy(null);}}} style={{background:"#222", border:"1px solid #ff4444", color:"#ff4444", fontWeight:"900", padding:"10px 12px", borderRadius:"8px"}}>{busy==="deleteOffer" ? (<DollarLoader />) : "🗑️"}</button>
    </div>
  </div>
  );
})}
{offersTab==="sent" && myOffersSent.map((o:any)=>{
  const toProfile = profiles.find(p=> p.handle===o.to_handle);
  return (
  <div key={o.id} style={{background:"#111", border:"1px solid #2a2a2a", borderLeft:"4px solid #00ff88", padding:"12px", borderRadius:"12px", marginBottom:"10px", position:"relative"}}>
    
    <div style={{display:"flex", gap:"10px", alignItems:"center"}}>
      <img src={toProfile?.avatar || "/avatar.png"} style={{width:"48px", height:"48px", borderRadius:"50%"}}/>
      <div style={{flex:1, paddingRight:"30px"}}><div style={{fontWeight:"900"}}>You → {o.to_handle} <span style={{color:"#D4AF37"}}>${o.amount}</span></div></div>
      <div style={{color:"#D4AF37", fontWeight:"900"}}>${o.amount}</div>
    </div>
    <div style={{display:"flex", gap:"8px", marginTop:"10px"}}>
      <button onClick={()=>{ setChatUser(toProfile || {handle: o.to_handle, avatar: "/avatar.png"}); setShowChat(true); }} style={{flex:1, background:"#222", border:"1px solid #D4AF37", color:"#D4AF37", fontWeight:"900", padding:"10px", borderRadius:"8px"}}>💬 Open Chat</button>
      <button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("deleteOffer");try{await deleteOffer(o.id);}finally{setBusy(null);}}} style={{background:"#222", border:"1px solid #ff4444", color:"#ff4444", fontWeight:"900", padding:"10px 12px", borderRadius:"8px"}}>{busy==="deleteOffer" ? (<DollarLoader />) : "🗑️ Delete"}</button>
    </div>
  </div>
  );
})}
</div>}
</div>
)}
{view==="publicProfile" && selectedUser && (
<div style={{display:"flex", flexDirection:"column"}}>
{/* FROZEN HEADER - handle + pic only, never scrolls */}
<div style={{display:"flex", alignItems:"center", gap:"10px", padding:"12px 15px", borderBottom:"1px solid #222", flexShrink:0, background:"#000", position:"sticky", top:0, zIndex:30}}>
<div onClick={()=>setView("accounts")} style={{cursor:"pointer"}}>←</div>
<img src={selectedUser.avatar} onClick={()=>openImageModal(selectedUser.avatar, {handle:selectedUser.handle, bio:selectedUser.bio, profile_status:selectedUser.profile_status, owner_email:selectedUser.email, isMine:false, id:null})} style={{width:"40px", height:"40px", borderRadius:"50%", border:"2px solid #D4AF37", objectFit:"cover", cursor:"pointer", filter: selectedUser.profile_status==="sold" ? "grayscale(80%)" : "none"}}/>
<div style={{color:"#D4AF37", fontWeight:"bold"}}>{selectedUser.handle}</div>
<div style={{marginLeft:"8px", background: getProfileBadge(selectedUser.profile_status).bg, color: getProfileBadge(selectedUser.profile_status).color, fontSize:"9px", fontWeight:"900", padding:"4px 8px", borderRadius:"12px"}}>{getProfileBadge(selectedUser.profile_status).text}</div>
  <BlockReportBtn u={selectedUser} />
</div>
  {/* ===== PUBLIC COVER — read-only ===== */}
{(selectedUser.cover_url || profiles.find((p:any)=>p.handle===selectedUser.handle)?.cover_url) && (
  <div style={{height:"168px", overflow:"hidden", background:"#111", flexShrink:0}}>
    <img src={selectedUser.cover_url || profiles.find((p:any)=>p.handle===selectedUser.handle)?.cover_url} onClick={()=>openImageModal(selectedUser.cover_url || profiles.find((p:any)=>p.handle===selectedUser.handle)?.cover_url, {handle:selectedUser.handle, bio:selectedUser.bio, profile_status:selectedUser.profile_status, owner_email:selectedUser.email, isMine:false, id:null})} style={{width:"100%", height:"100%", objectFit:"cover", cursor:"pointer"}} alt="cover" />
  </div>
)}
{/* COLLAPSIBLE - SELLER INFO - same style as your ABOUT ME box */}
<div style={{flexShrink:0, background:"#0a0a0a", borderBottom:"1px solid #222", position:"sticky", top:"64px", zIndex:20}}>
<div onClick={()=>setShowPublicAbout(!showPublicAbout)} style={{display:"flex", justifyContent:"space-between", alignItems:"center", padding:"12px 15px", cursor:"pointer"}}>
<div style={{color:"#D4AF37", fontWeight:"900", fontSize:"12px"}}>👤 SELLER INFO - About, Skills & Contact</div>
<div style={{color:"#D4AF37", fontSize:"12px"}}>{showPublicAbout ? "▲" : "▼"}</div>
</div>
{showPublicAbout && (
<div style={{padding:"0 15px 15px", textAlign:"center"}}>
<div style={{color:"#D4AF37", fontWeight:"bold", fontSize:"20px", marginTop:"6px"}}>{selectedUser.name}</div>
{selectedUser.bio && <div style={{color:"white", fontSize:"13px", marginTop:"8px", padding:"0 20px"}}>{selectedUser.bio}</div>}
{selectedUser.about && <div style={{color:"#888", fontSize:"11px", marginTop:"4px"}}>{selectedUser.about}</div>}
{selectedUser.skills && (
  <div style={{display:"flex", gap:"5px", flexWrap:"wrap", justifyContent:"center", marginTop:"10px", padding:"0 20px"}}>
    {(typeof selectedUser.skills === "string" ? selectedUser.skills.split(",") : selectedUser.skills).map((s:string,i:number)=> s.trim() && (
      <span key={i} style={{background:"#1a1a00", border:"1px solid #D4AF37", color:"#D4AF37", fontSize:"10px", fontWeight:"700", padding:"4px 10px", borderRadius:"12px"}}>{s.trim()}</span>
    ))}
  </div>
)}
{getPublicPersonalChips(publicPersonalInfo).length > 0 && (
  <div style={{display:"flex", gap:"5px", flexWrap:"wrap", justifyContent:"center", marginTop:"10px", padding:"0 20px"}}>
    {getPublicPersonalChips(publicPersonalInfo).map((chip:any)=><span key={chip.key} style={{background:"#1a1a00", border:"1px solid #D4AF37", color:"#D4AF37", fontSize:"10px", fontWeight:"700", padding:"4px 10px", borderRadius:"12px"}}>{chip.text}</span>)}
  </div>
)}
<div style={{display:"flex", justifyContent:"center", gap:"20px", marginTop:"12px"}}>
<div><span style={{fontWeight:"900", color:"#D4AF37"}}>{leaderFollows.filter((f:any)=>f.following_handle===selectedUser.handle).length}</span><span style={{color:"#888", fontSize:"12px"}}> Leading</span></div>
<div><span style={{fontWeight:"900"}}>{leaderFollows.filter((f:any)=>f.follower_handle===selectedUser.handle).length}</span><span style={{color:"#888", fontSize:"12px"}}> Leaders</span></div>
<div><span style={{fontWeight:"900", color:"#00ff88"}}>{new Set([...follows.filter((f:any)=>f.following_handle===selectedUser.handle).map((f:any)=>f.follower_handle), ...buyerFollows.filter((f:any)=>f.following_handle===selectedUser.handle).map((f:any)=>f.follower_handle)]).size}</span><span style={{color:"#888", fontSize:"12px"}}> Supporters</span></div>
  <div style={{textAlign:"center", color:"#D4AF37", fontSize:"11px", fontWeight:"900", marginTop:"4px"}}>📅 Joined {fmtDate(selectedUser?.created_at)} · {ageText(selectedUser?.created_at)}</div>
</div>
{/* FIX: Was lying — said "Buyers List" but Follow actually adds to Sellers. Short labels only. */}
<div style={{display:"flex", gap:"8px", justifyContent:"center", marginTop:"12px"}}>
    {getClout(selectedUser.handle,"follow_seller") && (<button onClick={(e)=>{ e.stopPropagation(); handleFollow(selectedUser.handle); }} style={{background: follows.some(f=> f.follower_handle===myHandle && f.following_handle===selectedUser.handle) ? "#222" : "#D4AF37", color: follows.some(f=> f.follower_handle===myHandle && f.following_handle===selectedUser.handle) ? "white" : "black", fontWeight:"900", padding:"10px 18px", borderRadius:"20px", border: follows.some(f=> f.follower_handle===myHandle && f.following_handle===selectedUser.handle) ? "1px solid #333" : "none", cursor:"pointer"}}>
    {follows.some(f=> f.follower_handle===myHandle && f.following_handle===selectedUser.handle) ? "✓ Following $eller" : "Follow $eller"}
  </button>)}
 
    {getClout(selectedUser.handle,"follow_buyer") && (<button onClick={(e)=>{ e.stopPropagation(); toggleFollowBuyer(selectedUser.handle); }} style={{background: buyerFollows.some(f=> f.follower_handle===myHandle && f.following_handle===selectedUser.handle) ? "#00ff88" : "#111", color: buyerFollows.some(f=> f.follower_handle===myHandle && f.following_handle===selectedUser.handle) ? "black" : "white", fontWeight:"900", padding:"10px 18px", borderRadius:"20px", border:"1px solid #333", cursor:"pointer"}}>
    {buyerFollows.some(f=> f.follower_handle===myHandle && f.following_handle===selectedUser.handle) ? "✓ Following Buyer" : "Follow Buyer"}
  </button>)}
  {getClout(selectedUser.handle,"follow_leader") && (<button onClick={(e)=>{ e.stopPropagation(); toggleFollowLeader(selectedUser.handle); }} style={{background: leaderFollows.some(f=> f.follower_handle===myHandle && f.following_handle===selectedUser.handle) ? "#D4AF37" : "#111", color: leaderFollows.some(f=> f.follower_handle===myHandle && f.following_handle===selectedUser.handle) ? "black" : "white", fontWeight:"900", padding:"10px 18px", borderRadius:"20px", border:"1px solid #D4AF37", cursor:"pointer"}}>
  {leaderFollows.some(f=> f.follower_handle===myHandle && f.following_handle===selectedUser.handle) ? "✓ Following Leader" : "Follow Leader"}
</button>)}
</div>
<div style={{fontSize:"10px", color:"#888", marginTop:"6px", textAlign:"center"}}>
  Follow Leader + Party ON = unlocks Private 🔓 • Follow $eller / Buyer = does NOT unlock Private
</div>

<div style={{display:"flex", gap:"10px", justifyContent:"center", marginTop:"14px", flexWrap:"wrap"}}>
{getClout(selectedUser.handle,"receive_invites") && !circleFriendsAccepted.includes(selectedUser.handle) && (<button onClick={()=>sendCircleInvite(selectedUser.handle,"friend")} style={{background:"#25D366", color:"white", fontWeight:"900", padding:"10px 18px", borderRadius:"20px", border:"none"}}>💚 Invite Friend</button>)}
{getClout(selectedUser.handle,"receive_invites") && !circleFamilyAccepted.includes(selectedUser.handle) && (<button onClick={()=>sendCircleInvite(selectedUser.handle,"family")} style={{background:"#ff4444", color:"white", fontWeight:"900", padding:"10px 18px", borderRadius:"20px", border:"none"}}>❤️ Invite Family</button>)}
</div>
<div style={{display:"flex", gap:"10px", justifyContent:"center", marginTop:"10px", flexWrap:"wrap"}}>
{(selectedUser.pay_link || selectedUser.pay_handle) && getClout(selectedUser.handle,"pay_you") && (<button onClick={()=> window.open(selectedUser.pay_link || `https://pay.capitecbank.co.za/${selectedUser.pay_handle}`, '_blank')} style={{background:"#D4AF37", color:"black", fontWeight:"900", padding:"10px 18px", borderRadius:"20px", border:"none"}}>💰 Pay Me</button>)}
{getClout(selectedUser.handle,"visit_you") && (<button onClick={()=>handlePublicVisitMe(selectedUser)} style={{background:"#0a84ff", color:"white", fontWeight:"900", padding:"10px 18px", borderRadius:"20px", border:"none"}}>🗺️ Visit Me</button>)}
</div>
{selectedUser.location && <div style={{color:"#888", fontSize:"11px", marginTop:"8px"}}>📍 {selectedUser.location}</div>}
</div>
)}
</div>
{/* ITEMS - FULL IMAGE BACKGROUND */}
<div style={{padding:"12px"}}>
  <div style={{display:"flex", gap:"8px", marginBottom:"12px"}}>
  <button onClick={()=>setBancTab("forSale")} style={{flex:1, background: bancTab==="forSale" ? "#D4AF37" : "#222", color: bancTab==="forSale" ? "black" : "white", border:"none", borderRadius:"20px", padding:"10px", fontWeight:"900", fontSize:"12px"}}>For $ale ({splitAssets(selectedUserProducts).forSale.length})</button>
  <button onClick={()=>setBancTab("page")} style={{flex:1, background: bancTab==="page" ? "#D4AF37" : "#222", color: bancTab==="page" ? "black" : "white", border:"none", borderRadius:"20px", padding:"10px", fontWeight:"900", fontSize:"12px"}}>📄 Page ({selectedUserPagePosts.filter((p:any)=>p.status==="approved").length})</button>
  <button onClick={()=>{setBancTab("worthhub"); setHubPlaying(null);}} style={{flex:1, background: bancTab==="worthhub" ? "#D4AF37" : "#222", color: bancTab==="worthhub" ? "black" : "white", border:"none", borderRadius:"20px", padding:"10px", fontWeight:"900", fontSize:"12px"}}>👑 Worth Hub ({hubProof.length})</button>

    
  </div>
  {bancTab==="worthhub" && (
<div>
  {!canViewPrivate(selectedUser.handle) ? (
        <div style={{background:"#111", border:"1px solid #333", borderRadius:"14px", padding:"24px 12px", textAlign:"center", color:"#ccc", fontSize:"12px", fontWeight:"700"}}>🔒 Worth Hub is locked<br/>House is CLOSED or you don't Follow @{selectedUser.handle} as Leader yet<br/><button onClick={()=>toggleFollowLeader(selectedUser.handle)} style={{background:"#D4AF37", color:"black", border:"none", padding:"12px 20px", borderRadius:"20px", fontWeight:"900", marginTop:"12px"}}>{leaderFollows.some((f:any)=> f.follower_handle===myHandle && f.following_handle===selectedUser.handle) ? "✓ Following Leader" : "👑 Follow Leader to Unlock"}</button><div style={{fontSize:"10px", color:"#888", marginTop:"8px"}}> IF Owner'$ → House Open</div></div>
  ) : (
  <>
        <div style={{position:"sticky", top:0, zIndex:40, background:"#000", borderRadius:"16px", overflow:"hidden", border:"1px solid #333", marginBottom:"10px"}}>
      {hubCurrent ? (
        hubCurrent.file_type==="video" ? (
          <video key={hubCurrent.id} src={getLiveDriveUrl(hubCurrent)} controls autoPlay playsInline onPlay={()=>addWorthView(hubCurrent.id)} style={{width:"100%", height: hubCollapsed ? "50vh" : "80vh", objectFit:"contain", background:"#000", transform:`rotate(${hubRotate}deg)`}} onTimeUpdate={(e:any)=>{ if(isLockedPreview(hubCurrent) && e.target.currentTime>30){ e.target.currentTime=30; e.target.pause(); alert("Preview over — 30 sec only bro. Buy / Subscribe to hear full."); } }} />
        ) : hubCurrent.file_type==="photo" ? (
          <img src={getLiveDriveUrl(hubCurrent)} alt={hubCurrent.title} style={{width:"100%", height: hubCollapsed ? "50vh" : "80vh", objectFit:"contain", background:"#000", transform:`rotate(${hubRotate}deg)`}} />
        ) : (
          <div style={{height: hubCollapsed ? "50vh" : "80vh", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", padding:"16px", textAlign:"center", transform:`rotate(${hubRotate}deg)`}}>
            <div style={{fontSize:"64px"}}>🎵</div>
            <div style={{fontWeight:"900", fontSize:"16px", marginTop:"8px"}}>{hubCurrent.title}</div>
            <div style={{color:"#888", fontSize:"12px"}}>{displayNameOf(hubCurrent.owner_handle)} • {hubCurrent.category}</div>
            <audio key={hubCurrent.id} src={getLiveDriveUrl(hubCurrent)} controls autoPlay onPlay={()=>addWorthView(hubCurrent.id)} style={{width:"100%", marginTop:"16px"}} onTimeUpdate={(e:any)=>{ setPlayerPos(e.target.currentTime); if(isLockedPreview(hubCurrent) && e.target.currentTime>30){ e.target.currentTime=30; e.target.pause(); } }} />
            {isLockedPreview(hubCurrent) && <div style={{color:"#ffaa00", fontSize:"12px", fontWeight:"900", marginTop:"8px"}}>🔒 Preview 0:00 — 0:30 • Buy to unlock full</div>}
          </div>
        )
      ) : (
        <div style={{height:"50vh", display:"flex", alignItems:"center", justifyContent:"center", color:"#666", textAlign:"center", padding:"20px"}}>No proof yet —<br/>this creator hasn't uploaded yet</div>
      )}
      <div style={{position:"absolute", right:"8px", top:"40%", display:"flex", flexDirection:"column", gap:"8px"}}>
        <button onClick={()=>setHubCollapsed(!hubCollapsed)} style={{width:"36px", height:"36px", borderRadius:"50%", background:"rgba(0,0,0,0.7)", color:"white", border:"1px solid #555", fontSize:"16px"}}>{hubCollapsed ? "🔼" : "🔽"}</button>
        <button onClick={()=>setHubRotate((hubRotate+90)%360)} style={{width:"36px", height:"36px", borderRadius:"50%", background:"rgba(0,0,0,0.7)", color:"#D4AF37", border:"1px solid #D4AF37", fontSize:"16px"}}>🔄</button>
        <button onClick={()=>{ if(hubCurrent) openPlayer(hubCurrent); }} style={{width:"36px", height:"36px", borderRadius:"50%", background:"rgba(0,0,0,0.7)", color:"white", border:"1px solid #555", fontSize:"16px"}}>⛶</button>
      </div>
    </div>
    {hubCurrent && (
      <div style={{padding:"6px 4px 10px"}}>
        <div style={{fontWeight:"900", fontSize:"15px"}}>{hubCurrent.title} {isLockedPreview(hubCurrent) && <span style={{color:"#ffaa00", fontSize:"11px"}}>🔒 PREVIEW</span>}</div>
        <div style={{fontSize:"12px", color:"#888"}}>{displayNameOf(hubCurrent.owner_handle)} • {hubCurrent.category}</div>
        <div style={{display:"flex", gap:"8px", marginTop:"10px"}}>
          <button onClick={()=>{ const idx=hubShown.findIndex((x:any)=>x.id===hubCurrent.id); const n=hubShown[(idx+1)%hubShown.length]; if(n) playHub(n); }} style={{flex:1, background:"#222", color:"white", border:"1px solid #333", padding:"10px", borderRadius:"20px", fontWeight:"900", fontSize:"12px"}}>⏭️ Next</button>
          <button onClick={()=>{ const idx=hubShown.findIndex((x:any)=>x.id===hubCurrent.id); const p=hubShown[(idx-1+hubShown.length)%hubShown.length]; if(p) playHub(p); }} style={{flex:1, background:"#222", color:"white", border:"1px solid #333", padding:"10px", borderRadius:"20px", fontWeight:"900", fontSize:"12px"}}>⏮️ Prev</button>
          <button onClick={()=>shareWorth(hubCurrent)} style={{flex:1, background:"#1877F2", color:"white", border:"none", padding:"10px", borderRadius:"20px", fontWeight:"900", fontSize:"12px"}}>📤 Share</button>
        </div>
        <div style={{fontSize:"11px", color:"#888", textAlign:"center", marginTop:"6px"}}>👁 {(worthCounts[hubCurrent.id]?.views||0)} • ❤️ {(worthCounts[hubCurrent.id]?.loves||0)} • 💪 {(worthCounts[hubCurrent.id]?.likes||0)}</div>
        {isLockedPreview(hubCurrent) && <button onClick={()=>buyHubTrack(hubCurrent)} style={{width:"100%", background:"#D4AF37", color:"black", padding:"12px", borderRadius:"12px", border:"none", fontWeight:"900", marginTop:"8px"}}>💰 Buy / Subscribe — Unlock Full</button>}
      </div>
    )}
    <div style={{display:"flex", gap:"8px", overflowX:"auto", paddingBottom:"6px"}}>
      {hubFolders.map((f:any)=>(
        <button key={f} onClick={()=>setHubFolder(f)} style={{whiteSpace:"nowrap", background: hubFolder===f ? "#D4AF37" : "#222", color: hubFolder===f ? "black" : "white", border:"none", padding:"8px 14px", borderRadius:"20px", fontWeight:"900", fontSize:"12px"}}>📁 {f} ({f==="All" ? hubProof.length : hubProof.filter((p:any)=>(p.category||"Music")===f).length})</button>
      ))}
    </div>
    <div style={{paddingBottom:"90px"}}>
      {hubShown.map((p:any)=>{
        const c = worthCounts[p.id] || {views:0, loves:0, likes:0};
        const locked = isLockedPreview(p);
        const isActive = hubCurrent?.id===p.id;
        return (
          <div key={p.id} onClick={()=>playHub(p)} style={{background: isActive ? "#1a1a00" : "#111", border: isActive ? "1px solid #D4AF37" : "1px solid #333", borderRadius:"14px", padding:"12px", marginBottom:"8px", display:"flex", gap:"10px", alignItems:"center", cursor:"pointer"}}>
            <div style={{width:"48px", height:"48px", borderRadius:"10px", background:"#222", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"22px"}}>{p.file_type==="video" ? "🎬" : p.file_type==="photo" ? "🖼️" : "🎵"}</div>
            <div style={{flex:1, minWidth:0}}>
              <div style={{fontWeight:"900", fontSize:"13px", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis"}}>{p.title} {isActive && "▶️"}</div>
              <div style={{fontSize:"11px", color:"#888"}}>{p.category} • 👁 {c.views} • ❤️ {c.loves} • 💪 {c.likes}</div>
            </div>
            <button onClick={(e)=>{e.stopPropagation(); playHub(p);}} style={{background:"#222", color:"white", border:"1px solid #333", padding:"8px 10px", borderRadius:"10px", fontWeight:"900", fontSize:"11px"}}>▶️ Preview</button>
            {(p.file_type==="music" || p.category==="Music") && <button onClick={(e)=>{e.stopPropagation(); locked ? buyHubTrack(p) : playHub(p);}} style={{background: locked ? "#D4AF37" : "#00ff88", color:"black", border:"none", padding:"8px 10px", borderRadius:"10px", fontWeight:"900", fontSize:"11px"}}>{locked ? "💰 Buy" : "✅ Owned"}</button>}
            <button onClick={(e)=>{e.stopPropagation(); shareWorth(p);}} style={{background:"#1877F2", color:"white", border:"none", padding:"8px 10px", borderRadius:"10px", fontWeight:"900", fontSize:"11px"}}>📤</button>
          </div>
        );
      })}
      {hubShown.length===0 && <div style={{color:"#666", textAlign:"center", padding:"20px"}}>No uploads in this folder yet</div>}
    </div>
  </>
  )}
</div>
)}
{bancTab==="page" && (<div>
  {selectedUserPagePosts.filter((p:any)=>p.status==="approved").length===0 && <div style={{color:"#666", textAlign:"center", padding:"20px"}}>No Page posts yet</div>}
  {selectedUserPagePosts.filter((p:any)=>p.status==="approved").map((p:any)=>(
    <div key={p.id} style={{background:"#111", border:"1px solid #333", borderRadius:"14px", padding:"12px", marginBottom:"10px"}}>
      <div style={{fontSize:"11px", color:"#888"}}>@{p.author_handle} • {p.created_at ? new Date(p.created_at).toLocaleDateString() : ""}</div>
      {p.text && <div style={{color:"white", fontSize:"13px", marginTop:"6px"}}>{p.text}</div>}
      {p.image_url && <img src={p.image_url} style={{width:"100%", borderRadius:"10px", marginTop:"8px"}} />}
    </div>
  ))}
</div>)}
{bancTab==="forSale" && (<div style={{display:"grid", gridTemplateColumns:"1fr 1fr", gap:"12px"}}>
  {splitAssets(selectedUserProducts).forSale.map((p)=>(
<div key={p.id} onClick={()=>openImageModal(p.img, {id:p.id, img:p.img, price:p.price, title:p.title, owner_email:selectedUser.email, owner_handle:selectedUser.handle, isMine:false, status:p.status, ad_expires_at:p.ad_expires_at, adExpiresAt:p.ad_expires_at})} style={{background:"#111", borderRadius:"14px", overflow:"hidden", border: p.status==="pending" ? "1px solid #FF3B30" : p.status==="not_for_sale" ? "1px solid #FF7A00" : "1px solid #2a2a2a", cursor:"pointer", position:"relative", height:"220px"}}>
<img src={p.img} style={{position:"absolute", inset:0, width:"100%", height:"100%", objectFit:"cover", filter: p.status==="pending" ? "grayscale(80%)" : "none"}}/>
<div style={{position:"absolute", inset:0, background:"linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.3) 35%, transparent 55%)"}}/>
<div style={{position:"absolute", top:"6px", left:"6px", background: getStatusBadge(p.status).bg, color: getStatusBadge(p.status).color, fontSize:"8px", fontWeight:"900", padding:"3px 6px", borderRadius:"10px", border:"1px solid currentColor", zIndex:2}}>{getStatusBadge(p.status).text}</div>
{p.status==="pending" && <div style={{position:"absolute", inset:0, background:"rgba(255,0,0,0.15)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:2}}><div style={{background:"#FF3B30", color:"white", fontWeight:"900", padding:"4px 10px", borderRadius:"20px", fontSize:"12px"}}>PENDING</div></div>}
{p.status==="not_for_sale" && <div style={{position:"absolute", inset:0, background:"rgba(0,0,0,0.5)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:2}}><div style={{background:"#FF7A00", color:"black", border:"1px solid #FF7A00", fontWeight:"900", padding:"4px 10px", borderRadius:"20px", fontSize:"12px"}}>NOT FOR SALE</div></div>}
<div style={{position:"absolute", bottom:0, left:0, right:0, padding:"10px 8px 8px", zIndex:3}}>
<div style={{fontSize:"12px", fontWeight:"bold", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis", color:"white", textShadow:"0 1px 3px black"}}>{p.title}</div>
<div style={{fontWeight:"900", color: p.status==="pending" ? "#FF3B30" : p.status==="not_for_sale" ? "#FF7A00" : "#0A84FF", fontSize:"14px", textShadow:"0 1px 3px black"}}>${Number(p.price).toFixed(2)}</div>
<div style={{fontSize:"9px", color:"#ccc", marginTop:"2px"}}>Tap to zoom + make offer 🔍</div>
</div>
</div>
))}
</div>)}
</div>
</div>
)}
{isAdmin && view==="admin" && (
  <div style={{padding:"15px", background:"black", color:"white", minHeight:"100dvh"}}>
    <div style={{display:"flex", justifyContent:"space-between", alignItems:"center"}}>
      <div style={{fontWeight:"900", fontSize:"20px", color:"#D4AF37"}}>👑 ADMIN HUB</div>
      <button onClick={()=>setView("settings")} style={{background:"#222", color:"white", padding:"8px 14px", borderRadius:"8px", border:"1px solid #333", fontWeight:"900"}}>← Back</button>
    </div>
    <div style={{fontSize:"11px", color:"#aaa", marginTop:"4px"}}>@drevanwyk1 ONLY • Live from Supabase • {adminPendingMembers.length} signups • {adminPendingPayments.length} payments</div>
    <button onClick={()=>loadAdminPending()} style={{background:"#111", color:"#D4AF37", padding:"10px", borderRadius:"8px", border:"1px solid #D4AF37", fontWeight:"900", width:"100%", marginTop:"12px"}}>🔄 Refresh Live</button>
    <div style={{border:"2px solid #00ff88", borderRadius:"12px", padding:"14px", marginTop:"12px", background:"#001a0a"}}>
  <div style={{color:"#00ff88", fontWeight:"900"}}>🧙 STORAGE MANAGER — LIFE WIZARD</div>
  <div style={{color:"#aaa", fontSize:"11px", margin:"6px 0"}}>Step {wizardStep+1}/3 — Supabase + R2 live, not guesswork.</div>
  <button onClick={()=>{loadGlobalStorage(); setWizardStep(0);}} style={{width:"100%", background:"#00ff88", color:"black", padding:"12px", borderRadius:"8px", border:"none", fontWeight:"900"}}>🔄 LOAD LIVE STORAGE</button>
  <div style={{color:"white", fontSize:"12px", marginTop:"10px"}}>
    R2 (Edge Function truth): {(r2Total/1024/1024/1024).toFixed(2)} GB / 9.90 GB<br/>
    Supabase R2 files sum: {(globalSupa/1024/1024/1024).toFixed(2)} GB<br/>
    Users on R2: {(globalR2/1024/1024).toFixed(1)} MB tracked • On Cloudinary SSD: {globalCloudUsers} users (their 25GB, not yours)<br/>
    {r2Total > 9.9*1024*1024*1024 ? "🛑 GLOBAL CAP HIT — R2 uploads BLOCKED" : "✅ Under cap — uploads open"}
  </div>
  {wizardStep===0 && <button onClick={()=>setWizardStep(1)} style={{width:"100%", background:"#222", color:"white", padding:"10px", borderRadius:"8px", marginTop:"8px", fontWeight:"900"}}>Next → Check Orphans</button>}
  {wizardStep===1 && <div style={{color:"#ffaa00", fontSize:"11px", marginTop:"8px"}}>Orphans = files in R2 with no product/proof. Scroll down to R2 Manager below, delete red orphans. <button onClick={()=>setWizardStep(2)} style={{width:"100%", background:"#222", color:"white", padding:"10px", borderRadius:"8px", marginTop:"8px", fontWeight:"900"}}>Next → Cap Check</button></div>}
  {wizardStep===2 && <div style={{color:"#00ff88", fontSize:"11px", marginTop:"8px"}}>Cap = 9.9GB hard. At 9.9GB, presign + insert both block. Delete orphans or users must plug SSD. <button onClick={()=>setWizardStep(0)} style={{width:"100%", background:"#222", color:"white", padding:"10px", borderRadius:"8px", marginTop:"8px", fontWeight:"900"}}>↺ Restart Wizard</button></div>}
</div>
    <div style={{fontWeight:"900", marginTop:"16px"}}>📝 Pending Signups</div>
    {adminPendingMembers.length===0 && (<div style={{color:"#666", fontSize:"12px", marginTop:"8px"}}>No pending signups</div>)}
    {adminPendingMembers.map((m:any)=>(<div key={m.id} style={{background:"#111", border:"1px solid #333", padding:"12px", borderRadius:"12px", marginTop:"8px"}}>
      <div style={{fontWeight:"900"}}>{m.handle} • {m.plan} • #{m.member_number || "—"}</div>
      <div style={{fontSize:"11px", color:"#aaa"}}>📅 Signed up {fmtDate(m.created_at)} · {ageText(m.created_at)}</div>
      <div style={{display:"flex", gap:"8px", marginTop:"8px"}}>
        <button onClick={()=>adminApproveMember(m.id)} style={{flex:1, background:"#00ff88", color:"black", padding:"10px", borderRadius:"8px", fontWeight:"900", border:"none"}}>✅ APPROVE</button>
        <button onClick={()=>adminRejectMember(m.id)} style={{flex:1, background:"#ff4444", color:"white", padding:"10px", borderRadius:"8px", fontWeight:"900", border:"none"}}>❌ REJECT</button>
      </div>
    </div>))}
    <div style={{fontWeight:"900", marginTop:"16px"}}>💰 Pending Payments</div>
    {adminPendingPayments.length===0 && (<div style={{color:"#666", fontSize:"12px", marginTop:"8px"}}>No pending payments</div>)}
    {adminPendingPayments.map((p:any)=>(<div key={p.id} style={{background:"#111", border:"1px solid #333", padding:"12px", borderRadius:"12px", marginTop:"8px"}}>
      <div style={{fontWeight:"900"}}>{p.handle} • R{p.amount} • {p.plan}</div>
      <div style={{fontSize:"11px", color:"#aaa"}}>📅 Logged {fmtDate(p.created_at)} · {ageText(p.created_at)}</div>
      <div style={{display:"flex", gap:"8px", marginTop:"8px"}}>
        <button onClick={()=>adminApprovePayment(p.id)} style={{flex:1, background:"#00ff88", color:"black", padding:"10px", borderRadius:"8px", fontWeight:"900", border:"none"}}>✅ APPROVE</button>
        <button onClick={()=>adminRejectPayment(p.id)} style={{flex:1, background:"#ff4444", color:"white", padding:"10px", borderRadius:"8px", fontWeight:"900", border:"none"}}>❌ REJECT</button>
      </div>
    </div>))}
    {/* ===== WAKE SUPABASE + R2 MANAGER ===== */}
<div style={{border:"2px solid #ff4444", borderRadius:"12px", padding:"14px", marginBottom:"12px", background:"#1a0a0a"}}>
  <div style={{color:"#ff4444", fontWeight:"900", fontSize:"13px"}}>🚨 WAKE SUPABASE</div>
  <div style={{color:"#888", fontSize:"11px", margin:"6px 0 10px"}}>Supabase Free sleeps after 7 days no activity. R2 does NOT sleep. If Supabase sleeps, $hop looks empty even though R2 files are still alive.</div>
  <div style={{color:"white", fontWeight:"900", fontSize:"12px"}}>Status: {supaStatus}</div>
  <button onClick={pingSupabase} style={{width:"100%", background:"#00ff88", color:"black", padding:"12px", borderRadius:"8px", border:"none", fontWeight:"900", marginTop:"8px"}}>📡 PING SUPABASE — Check if awake</button>
  <button onClick={()=>window.open(`https://supabase.com/dashboard/project/${SUPABASE_PROJECT}`, "_blank")} style={{width:"100%", background:"#ff4444", color:"white", padding:"12px", borderRadius:"8px", border:"none", fontWeight:"900", marginTop:"8px"}}>↗️ OPEN SUPABASE → Tap RESUME PROJECT</button>
  <div style={{color:"#888", fontSize:"10px", marginTop:"6px"}}>That link opens your project in Supabase Dashboard. If it says PAUSED, tap Resume project, wait 2 min, then tap PING again.</div>
</div>
    <div style={{border:"2px solid #D4AF37", borderRadius:"12px", padding:"14px", marginBottom:"12px", background:"#0a0a00"}}>
  <div style={{color:"#D4AF37", fontWeight:"900", fontSize:"13px"}}>☁️ R2 LIVE STORAGE MANAGER</div>
  <div style={{color:"#888", fontSize:"11px", margin:"6px 0 10px"}}>Live files in your R2 bucket. This is the truth — not what Supabase thinks. Orphan = file in R2 but no product in Banc = delete it to save space.</div>
  <button onClick={loadR2Files} style={{width:"100%", background:"#D4AF37", color:"black", padding:"12px", borderRadius:"8px", border:"none", fontWeight:"900"}}>{r2Loading ? "Loading..." : "🔄 LOAD R2 FILES"}</button>
  {r2Files.length>0 && (<div style={{color:"white", fontWeight:"900", fontSize:"12px", marginTop:"10px"}}>{r2Files.length} files • {(r2Total/1024/1024).toFixed(2)} MB total</div>)}
  {r2Files.map((f:any)=>{
    const inDB = products.some((p:any)=> (p.drive_file_id===f.key || p.img===f.url));
    return (<div key={f.key} style={{display:"flex", gap:"8px", alignItems:"center", background:"#111", padding:"8px", borderRadius:"8px", marginTop:"8px", border: inDB ? "1px solid #222" : "1px solid #ff4444"}}>
      <img src={f.url} style={{width:"48px", height:"48px", objectFit:"cover", borderRadius:"6px"}}/>
      <div style={{flex:1, minWidth:0}}><div style={{color:"white", fontSize:"11px", wordBreak:"break-all"}}>{f.key}</div><div style={{color:"#888", fontSize:"10px"}}>{(f.size/1024).toFixed(0)} KB • {inDB ? "✅ Linked to a product" : "⚠️ ORPHAN — no product"}</div></div>
      <button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("deleteR2");try{await deleteR2FileOnly(f.key);}finally{setBusy(null);}}} style={{background:"#ff4444", color:"white", border:"none", padding:"8px 10px", borderRadius:"8px", fontWeight:"900"}}>{busy==="deleteR2" ? (<DollarLoader />) : "🗑️"}</button>
    </div>);
  })}
</div>
    <button onClick={()=>setView("storage")} style={{width:"100%", background:"#222", color:"white", border:"1px solid #D4AF37", padding:"12px", borderRadius:"8px", fontWeight:"900", textAlign:"left", marginTop:"12px"}}>💾 Storage Manager — Drives + Quota →</button>
  </div>
)}
  
{view==="settings" && (
<div style={{padding:"15px"}}>
 
<div style={{display:"flex", alignItems:"center", gap:"10px", marginBottom:"15px"}}>
<button onClick={()=>setView("profile")} style={{background:"#222", color:"white", border:"1px solid #333", padding:"8px 12px", borderRadius:"8px", fontWeight:"900"}}>← Back</button>
<h2 style={{color:"#D4AF37", margin:0, fontWeight:"900"}}>⚙️ $ETTING$</h2>
<button onClick={()=>setIsLightMode(!isLightMode)} style={{background: theme.cardBg, border:"1px solid "+theme.cardBorder, color: theme.text, padding:"6px 10px", borderRadius:"20px", fontSize:"11px"}}>{isLightMode ? "☯︎ Dark" : "☯︎ Light"}</button>
</div>


<div key={spinKey} style={{display:"grid", gridTemplateColumns:"1fr 1fr", gap:"12px", marginTop:"12px", marginBottom:"16px", ...smoothGridStyle}}>
{settingsOrder.map((k:string)=>{
  if(k==="about") return (<button key="about" onClick={()=>setView("about")} style={{background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", minHeight:"110px", ...smoothGridStyle}}>ℹ️<br/>About<br/><span style={{fontSize:"11px", color:"#888"}}>$1M</span></button>);
  if(k==="clout") return (<button key="clout" onClick={()=>setView("clout")} style={{background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", minHeight:"110px", ...smoothGridStyle}}>👀<br/>Clout<br/><span style={{fontSize:"11px", color:"#888"}}>Visibility</span></button>);
  if(k==="privacy") return (<button key="privacy" onClick={()=>askPinForRoom("privacy", lockSettings)} style={{background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", minHeight:"110px", ...smoothGridStyle}}>🔒<br/>Privacy<br/><span style={{fontSize:"11px", color:"#888"}}>& Safety</span></button>);
  if(k==="blocked") return (<button key="blocked" onClick={()=>setView("blocked")} style={{background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", minHeight:"110px", ...smoothGridStyle}}>🚫<br/>Blocked<br/><span style={{fontSize:"11px", color:"#888"}}>({blockedHandles.length}) Users</span></button>);
  if(k==="tones") return (<button key="tones" onClick={()=>setView("notifTones")} style={{background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", minHeight:"110px", ...smoothGridStyle}}>🔔<br/>Tones<br/><span style={{fontSize:"11px", color:"#888"}}>Notification</span></button>);
  if(k==="storage") return (<button key="storage" onClick={()=>setView("storage")} style={{background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", minHeight:"110px", ...smoothGridStyle}}>💾<br/>Storage<br/><span style={{fontSize:"11px", color:"#888"}}>$SD</span></button>);
  if(k==="bank") return (<button key="bank" onClick={()=>setView("bank")} style={{background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", minHeight:"110px", ...smoothGridStyle}}>🏦<br/>$1M<br/><span style={{fontSize:"11px", color:"#888"}}>Banc</span></button>);
  return (<button key="worth" onClick={()=>setView("worthprices")} style={{background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", minHeight:"110px", ...smoothGridStyle}}>👑<br/>My<br/><span style={{fontSize:"11px", color:"#888"}}>Worth</span></button>);
})}
</div>
<div style={{display:"flex", justifyContent:"space-between", alignItems:"center", gap:"8px", marginBottom:"12px"}}>
  <button onPointerDown={()=>startRotateHold("settings", -1)} onPointerUp={stopRotateHold} onPointerLeave={stopRotateHold} onContextMenu={(e:any)=>e.preventDefault()} style={{...rotateBtnStyle, background:"#222", color:"white", border:"2px solid #D4AF37"}}>↺</button>
  <button onPointerDown={()=>startRotateHold("settings", 1)} onPointerUp={stopRotateHold} onPointerLeave={stopRotateHold} onContextMenu={(e:any)=>e.preventDefault()} style={{...rotateBtnStyle, background:"#D4AF37", color:"black", border:"none"}}>↻</button>
</div>
</div>)}
  {view==="storage" && (<div style={{padding:"15px"}}><div style={{display:"flex", gap:"10px", alignItems:"center", marginBottom:"12px"}}><button onClick={()=>goBackInApp()} style={{background:"#222", color:"white", border:"1px solid #333", padding:"8px 12px", borderRadius:"8px", fontWeight:"900"}}>← Back</button><h2 style={{color:"#D4AF37", margin:0, fontWeight:"900"}}>💾 My $torage</h2></div><div style={{color:"#888", fontSize:"11px", marginBottom:"12px"}}>Drive 1 = Default.</div><div style={{background:"#111", border:"1px solid #D4AF37", borderRadius:"12px", padding:"12px", marginBottom:"10px"}}><div style={{color:"#D4AF37", fontWeight:"900"}}>TOTAL: {worthDrives.reduce((s:any,d:any)=>s+Number(d?.quota_used_gb || 0),0).toFixed(1)}GB used / {worthDrives.reduce((s:any,d:any)=>s+Number(d?.quota_total_gb || 15),0)}GB</div><div style={{fontSize:"11px", color:"#888"}}>Total space - all Drives.</div></div>
    {/* ===== STEP 1 - BYO SSD - TOP OF STORAGE TAB - GOOGLE 6 DRIVES STAY BELOW, DO NOT DELETE ===== */}
<div style={{border:"2px solid #00ff88", borderRadius:"12px", padding:"14px", marginBottom:"12px", background:"#001a0a"}}>
  <div style={{color:"#00ff88", fontWeight:"900", fontSize:"14px"}}>⚡ Plug In YOUR 25GB $SD FREE)</div>
  <div style={{color:"#aaa", fontSize:"11px", margin:"6px 0 10px"}}>You're in Control.</div>
  <button onClick={()=>window.open("https://cloudinary.com/users/register/free","_blank")} style={{width:"100%", background:"#00ff88", color:"black", padding:"12px", borderRadius:"8px", border:"none", fontWeight:"900"}}>☁️ Get $IM $torage Drive 25GB Free →</button>
  <input value={myCloudName} onChange={(e)=>setMyCloudName(e.target.value)} placeholder="Cloud Name — e.g. uaop26pw" style={{width:"100%", background:"#111", color:"white", border:"1px solid #333", padding:"12px", borderRadius:"8px", marginTop:"10px", marginBottom:"10px"}} />
  <input value={myCloudPreset} onChange={(e)=>setMyCloudPreset(e.target.value)} placeholder="im_upload" style={{width:"100%", background:"#111", color:"white", border:"1px solid #333", padding:"12px", borderRadius:"8px", marginBottom:"10px"}} />
  <button onClick={saveMySSD} disabled={myCloudSaving} style={{width:"100%", background: myCloudName ? "#00ff88" : "#222", color: myCloudName ? "black" : "#888", padding:"12px", borderRadius:"8px", border:"none", fontWeight:"900"}}>{myCloudSaving ? "Saving..." : myCloudName ? `✅ Save My $SD — ${myCloudName}` : "Save My $SD"}</button>
  {myCloudName ? <div style={{color:"#00ff88", fontSize:"11px", marginTop:"8px", fontWeight:"900"}}>● $SD Connected: {myCloudName} / {myCloudPreset}</div> : <div style={{color:"#ffaa00", fontSize:"11px", marginTop:"8px"}}>○ No $SD yet — 25MB only</div>}
</div>
{/* ===== OLD GOOGLE DRIVES - 6x IDE DRIVES - KEEP FOR LATER - DO NOT DELETE - STARTS NEXT LINE ===== */}
{isAdmin && (<>
{[1,2,3,4,5,6].map((slot:number)=>{ const d = worthDrives.find((x:any)=>x.slot===slot); const used =
Number(d?.quota_used_gb || 0); const total = Number(d?.quota_total_gb || 15); const pct = Math.min(100, (used/total)*100); return (<div key={slot} style={{background:"#111", border: d?.is_default ? "2px solid #D4AF37" : "1px solid #333", borderRadius:"16px", padding:"14px", marginBottom:"10px"}}><div style={{display:"flex", justifyContent:"space-between"}}><b>{d ? (d.drive_label||"Drive "+slot) : "Drive "+slot+" — Empty"}</b><span style={{fontSize:"11px", color:"#D4AF37"}}>{d?.is_default ? "⭐ DEFAULT" : ""}</span></div><div style={{fontSize:"11px", color:"#888"}}>{d ? d.gmail : "Not connected"}</div><div style={{height:"8px", background:"#222", borderRadius:"10px", marginTop:"8px", overflow:"hidden"}}><div style={{width: pct+"%", height:"100%", background: pct>=93 ? "#ff4444" : pct>=80 ? "#ffaa00" : "#D4AF37"}}></div></div><div style={{fontSize:"11px", color: pct>=93 ? "#ff4444" : "#888", marginTop:"4px"}}>{used.toFixed(1)}GB / {total}GB {pct>=93 ? "⚠️ FULL — connect another Drive" : pct>=80 ? "⚠️ Almost full" : ""}</div>{d ? (<button onClick={()=>disconnectDrive(slot)} style={{marginTop:"8px", background:"#222", color:"white", border:"1px solid #333", padding:"8px 12px", borderRadius:"20px", fontSize:"11px", fontWeight:"900"}}>{d.is_default ? "Replace Default" : "Disconnect"}</button>) : (<button onClick={()=>connectDriveAuto(slot)} style={{marginTop:"8px", background:"#D4AF37", color:"black", padding:"8px 12px", borderRadius:"20px", fontSize:"11px", fontWeight:"900", border:"none"}}>+ Connect Gmail Drive</button>)}</div>); })}
<div style={{color:"#888", fontSize:"11px", textAlign:"center"}}>Allow quota from Drive.</div>
  </>)}
</div>)}
{view==="bank" && (<div style={{padding:"15px"}}><div style={{display:"flex", gap:"10px", alignItems:"center", marginBottom:"12px"}}><button onClick={()=>setView("settings")} style={{background:"#222", color:"white", border:"1px solid #333", padding:"8px 12px", borderRadius:"8px", fontWeight:"900"}}>← Back</button><h2 style={{color:"#D4AF37", margin:0, fontWeight:"900"}}>🏦 ₿ank Account</h2></div><div style={{color:"#888", fontSize:"11px", marginBottom:"12px"}}>Withdrawals go here.</div>
<input placeholder="Bank name — Capitec / FNB / Standard" value={bankName} onChange={e=>setBankName(e.target.value)} style={{width:"100%", background:"#111", border:"1px solid #333", color:"white", padding:"12px", borderRadius:"12px", marginBottom:"10px"}}/><input placeholder="Account number" value={bankAccount} onChange={e=>setBankAccount(e.target.value)} style={{width:"100%", background:"#111", border:"1px solid #333", color:"white", padding:"12px", borderRadius:"12px", marginBottom:"10px"}}/><input placeholder="Account holder name" value={bankHolder} onChange={e=>setBankHolder(e.target.value)} style={{width:"100%", background:"#111", border:"1px solid #333", color:"white", padding:"12px", borderRadius:"12px", marginBottom:"10px"}}/><input placeholder="Branch code (optional)" value={bankBranch} onChange={e=>setBankBranch(e.target.value)} style={{width:"100%", background:"#111", border:"1px solid #333", color:"white", padding:"12px", borderRadius:"12px", marginBottom:"12px"}}/>
<button onClick={saveBankAccount} style={{width:"100%", background:"#D4AF37", color:"black", padding:"14px", borderRadius:"12px", border:"none", fontWeight:"900"}}>💾 Save ₿ank Account</button></div>)}
{view==="worthprices" && (<div style={{padding:"15px"}}><div style={{display:"flex", gap:"10px", alignItems:"center", marginBottom:"12px"}}><button onClick={()=>setView("settings")} style={{background:"#222", color:"white", border:"1px solid #333", padding:"8px 12px", borderRadius:"8px", fontWeight:"900"}}>← Back</button><h2 style={{color:"#D4AF37", margin:0, fontWeight:"900"}}>👑 My Worth Prices</h2></div><div style={{color:"#888", fontSize:"11px", marginBottom:"12px"}}>Get 75% of each payment.</div>
{["Music","Video","Art","Coding","Bricklayer","Sports","Cooking","Business"].map((cat:string)=>{ const pg = worthPages.find((x:any)=>x.category===cat); return (<div key={cat} style={{background:"#111", border:"1px solid #333", borderRadius:"12px", padding:"12px", marginBottom:"10px", display:"flex", gap:"8px", alignItems:"center"}}><div style={{flex:1}}><b>{cat}</b><div style={{fontSize:"11px", color:"#888"}}>Current: R{Number(pg?.price||0).toFixed(2)} / month</div></div><input type="number" min={0} placeholder="R" defaultValue={pg?.price||0} id={"price-"+cat} style={{width:"90px", background:"#222", border:"1px solid #333", color:"white", padding:"10px", borderRadius:"10px"}}/><button onClick={()=>saveWorthPrice(cat)} style={{background:"#D4AF37", color:"black", padding:"10px 14px", borderRadius:"10px", border:"none", fontWeight:"900"}}>Save</button></div>); })}
</div>)}
{view==="clout" && (
<div style={{padding:"15px", paddingBottom:"90px"}}>
<div style={{display:"flex", alignItems:"center", gap:"10px", marginBottom:"15px"}}><button onClick={()=>setView("settings")} style={{background:"#222", color:"white", border:"1px solid #333", padding:"8px 12px", borderRadius:"8px", fontWeight:"900"}}>← Back</button><h2 style={{color:"#D4AF37", margin:0, fontWeight:"900"}}>👑 CLOUT</h2></div>
<div style={{color:"#888", fontSize:"12px", marginBottom:"15px"}}>You decide what shows on YOUR profile. OFF = button disappears for everyone.</div>
<div style={{color:"#D4AF37", fontWeight:"900", fontSize:"13px", marginBottom:"8px"}}>🔒 WHO CAN VIEW YOUR PRIVATE ASSETS?</div>

  <div style={{background:"#0a0a00", border: getClout(myHandle,"party_open") ? "2px solid #00ff88" : "2px solid #ff4444", borderRadius:"12px", padding:"14px", marginBottom:"12px"}}><div style={{fontWeight:"900", fontSize:"14px", color: getClout(myHandle,"party_open") ? "#00ff88" : "#ff4444"}}>{getClout(myHandle,"party_open") ? "🎉 PARTY ON — House is OPEN" : "🔒 PARTY OFF — House is CLOSED"}</div><div style={{fontSize:"11px", color:"#888", margin:"6px 0 10px"}}>Only your Followers who follow YOU as Leader can see your Private. Friend / Family / Buyer / $eller does NOT unlock it. They must Follow you as Leader too.</div><button onClick={()=>toggleClout("party_open")} style={{width:"100%", background: getClout(myHandle,"party_open") ? "#ff4444" : "#00ff88", color: getClout(myHandle,"party_open") ? "white" : "black", padding:"12px", borderRadius:"12px", border:"none", fontWeight:"900"}}>{getClout(myHandle,"party_open") ? "END PARTY — Lock Everyone Out" : "OPEN HOUSE — Let Followers In"}</button></div>
<div style={{color:"#D4AF37", fontWeight:"900", fontSize:"13px", margin:"14px 0 8px"}}>⭕ WHO CAN CONTACT / FOLLOW / PAY YOU?</div>
{[["receive_invites","Receive Circle Invites?","Invite Friend / Family buttons on your profile"],["follow_buyer","Follow you as Buyer?","Follow Buyer button"],["follow_seller","Follow you as Seller?","Follow $eller button"],["follow_leader","Follow you as Leader?","Follow Leader button"],["pay_you","Pay you?","💰 Pay Me button"],["visit_you","Visit You?","🗺️ Visit Me button"]].map((r:any)=>(
<div key={r[0]} style={{display:"flex", justifyContent:"space-between", alignItems:"center", background:"#111", padding:"12px", borderRadius:"12px", marginBottom:"8px", border:"1px solid #222"}}><div><div style={{fontWeight:"900", fontSize:"13px"}}>{r[1]}</div><div style={{fontSize:"11px", color:"#888"}}>{r[2]}</div></div><button onClick={()=>toggleClout(r[0])} style={{background: getClout(myHandle, r[0]) ? "#00ff88" : "#222", color: getClout(myHandle, r[0]) ? "black" : "white", padding:"8px 14px", borderRadius:"20px", border:"none", fontWeight:"900", fontSize:"12px"}}>{getClout(myHandle, r[0]) ? "ON" : "OFF"}</button></div>))}
</div>
)}
{view==="about" && (
<div style={{padding:"16px", background:"#0a0a0a", color:"white", lineHeight:1.6, paddingBottom:"90px"}}>

<button onClick={()=>goBackInApp()} style={{background:"#111", color:"white", border:"1px solid #333", padding:"8px 16px", borderRadius:"20px", fontWeight:"900", cursor:"pointer"}}>← Back</button>

<div style={{textAlign:"center", padding:"20px 0"}}>
  <h1 style={{fontSize:"32px", margin:0, color:"#D4AF37"}}>$IM WORTH</h1>
  <p style={{fontSize:"16px", margin:"6px 0", color:"#ccc"}}>I Know My Worth. Now I Can Prove It.</p>
  <p style={{fontSize:"13px", color:"#999"}}>A bank for assets, not just cash.</p>
  <p style={{fontSize:"13px", color:"#ccc"}}>Other super apps are built around a wallet. This one is built around a person. One login, one life, one app.</p>
</div>

<h2 style={{color:"#D4AF37"}}>What Is $IM Worth?</h2>
<p>The Bank That Sees What Other Banks Can't. In a normal bank you can only put in paper cash. Walk in with talent, a farm, a house, followers who love you, proof of your hard work, and they tell you: Sorry, we don't take that here. You have R0. But are you really worth R0? Your money is real, it is just tied up in that house, that car, that farm, that talent.</p>
<p>Your song is money. Your video is money. Your skill, followers, reputation, proof, time and talent are money. Everything IS worth something.</p>
<p>In GTA you rob a bank and buy a fake house. $IM Banc does the opposite: you take a REAL house, farm and car, and you bank it. Pic + Proof + Worth Number = Real Money.</p>
<div style={{background:"#1a1a1a", border:"1px solid #D4AF37", borderRadius:"12px", padding:"14px", margin:"14px 0"}}>
  <b style={{color:"#D4AF37"}}>Example</b>
  <p style={{margin:"6px 0"}}>You could have zero in a bank account while owning a $1 million house and a $1 million farm. An asset-based view records those assets instead of judging your position only by your cash balance.</p>
</div>
<p>Asset holders can connect, trade and explore opportunities. The platform is also intended to help people discover businesses, entrepreneurs, employment opportunities and potential buyers or sellers directly.</p>

<h2 style={{color:"#D4AF37"}}>Worth Hub & Worth List</h2>
<p>Worth Hub is where you PROOF it. For too long the world ran on trust me bro. Here you upload proof, a pic of your farm, house, work or talent, with a Worth Number. Worth Hub proves it. $IM Banc banks it.</p>
<p>The Worth List is the Forbes List for the full package. Forbes only counts money. We count cash + support + proof + people. A creator with R50,000 and 10,000 real supporters can outrank a rich man with R1 million and nobody. Worth is a whole human being, not just a bank balance.</p>

<h2 style={{color:"#D4AF37"}}>Your Profile Is Worth — Not Just a Picture</h2>
<p>On $IM Worth, your profile can represent you or an item you are offering. A profile picture may be a person, a fridge, a bed, a car, a house or another asset. You can show what is available and let people respond with an offer related to what you display.</p>
<h3 style={{color:"#D4AF37"}}>FREE · $earching · Taken</h3>
<p>These status choices can have different meanings depending on what your profile displays:</p>
<ul style={{paddingLeft:"20px"}}>
  <li><b>If your profile shows you:</b> FREE means you are single and open to an offer; $earching means you are looking for a relationship; Taken means you are in a relationship or married.</li>
  <li><b>If your profile shows an item:</b> FREE means the item is being given away; $earching means you are looking for that type of item and can show what you are willing to pay; Taken means the item has been sold or is no longer available.</li>
</ul>
<h3 style={{color:"#D4AF37"}}>Offers, Not DMs</h3>
<p>The idea is to make contact purposeful. People can make offers based on what you display instead of sending unwanted messages with no clear intention. Your profile can attract followers and offers around the person, service or item you have listed.</p>
<p>Like Lobola: a man must make an offer first and prove he can provide, before he can enter your life. That is not selling yourself, that is protection. That is Worth. Facebook wants you pretty for free. $IM Worth wants you paid for your Worth.</p>

<h2 style={{color:"#D4AF37"}}>EYE$ & EAR$</h2>
<p>EYE$ is group video for up to 6 people, invite by @handle, no phone numbers, no Zoom links. The grid splits itself: 2 people top and bottom, 3 host on top, 4 in a square, 6 in a grid. Any member can invite their own friends until it is full. END only closes your window, the others stay. CCTV mode turns one phone into a camera and the other into the receiver, fullscreen both sides with talk-back, baby monitor, shop camera, bakkie camera.</p>
<p>EAR$ is the same for voice only, 6 people, circles glow when you talk. Speaker Mic mode turns your phone into a wireless microphone: connect a Bluetooth speaker, talk in the app, your voice broadcasts through the box.</p>

<h2 style={{color:"#D4AF37"}}>Your Private Personal Vault</h2>
<p>The About Me, Health, Sizes and Dates areas let you keep personal details organised in one place. Privacy choices are available for personal information so you can control its visibility. Keep private information private and only share it with people you trust.</p>

<h2 style={{color:"#D4AF37"}}>JOB$ · $KILL$ · Marketplace</h2>
<p><b>JOB$</b> is for job opportunities and connecting people with work. <b>$KILL$</b> lets people present their education, experience, certificates, licences and skills. The Marketplace brings buyers and sellers together to list and discover items, services and opportunities.</p>

<h2 style={{color:"#D4AF37"}}>GAME$ & Circles</h2>
<p><b>GAME$</b> adds a gaming area to the app. <b>Circles</b> help people connect around their chosen relationships and communities, including friends and family. Your privacy and access settings determine what others can see.</p>

<h2 style={{color:"#D4AF37"}}>Offline Tools & Storage</h2>
<ul style={{paddingLeft:"20px"}}>
  <li><b>Bluetooth chat:</b> Chat with nearby devices without using mobile data or Wi-Fi, where supported by the device and connection.</li>
  <li><b>$IM Maps:</b> Map tools for finding and sharing places, including offline map support where map data is available on the device.</li>
  <li><b>Smart Calculator:</b> A practical calculator for everyday, business and kitchen calculations, including measurement conversions.</li>
  <li><b>Notepad with read-aloud:</b> Write notes and have them read back, including offline use where supported.</li>
  <li><b>Persistent notes:</b> Notes are designed to remain available through the app's storage and backup setup. Keep your account and storage access secure.</li>
  <li><b>Storage:</b> Connect and manage storage drives, including the advertised 25GB $SD option and supported connected drives.</li>
  <li>$ideLoad: Pair once with friends, they sideload your shared files from anywhere in the world.</li>
</ul>
<h3 style={{color:"#D4AF37"}}>$ideLoad➡️ $end Files - Your Phone Is The Cloud</h3>
<p>Pair once, like Bluetooth. No searching and connecting every time. Once you and your friend are paired in $ideLoad, you stay paired.</p>
<p>Your paired friend can open your $ideLoad, see the files you shared, and pick what they want to sideload straight to their device. Music, videos, pics, documents, apps, anything you choose to share.</p>
<p>And it works far. Not only nearby. Anywhere in the world, like online cloud storage, except there is no company server in the middle. Your files live on YOUR device. Your phone is the cloud. Your friend sideloads from you, wherever they are.</p>
<p>You stay in control. Only paired friends can see your $ideLoad. Only the files you share. Unpair anyone, anytime, and their access is gone.</p>

<h2 style={{color:"#D4AF37"}}>Account Protection — WORTH PIN</h2>
<p>WORTH PIN adds a separate layer of protection for protected areas in the app. Even if someone can open your account or access your email, they still need the WORTH PIN for areas secured by it.</p>
<ul style={{paddingLeft:"20px"}}>
  <li>Individual tabs or sections can be locked separately with a PIN.</li>
  <li>Protected areas remain locked even when someone is already inside the app.</li>
  <li>You can sign in on another device and use the account's device controls to remove other active sessions.</li>
</ul>

<h2 style={{color:"#D4AF37"}}>$IM Banc — Your Banc Areas</h2>
<p>$IM Banc brings together your Worth and policy information. The Banc area includes these parts:</p>
<ul style={{paddingLeft:"20px"}}>
  <li><b>Policy $tatement:</b> Shows policy plan and payment information, including the total payments recorded.</li>
  <li><b>$hop $tatement:</b> Records sold items, with each row representing a sale.</li>
  <li><b>$IM Will:</b> Lets you select assets and nominate people to receive or manage them according to your instructions. You can add up to six people.</li>
  <li><b>Memory Cross:</b> Listed as a planned feature.</li>
</ul>
<p>Policy payments are displayed as part of the Banc record and, according to the app's stated model, contribute to your recorded Worth. Policy status and claims are subject to the applicable policy rules and approval process.</p>
<div style={{background:"#1a1a1a", border:"1px solid #333", borderRadius:"12px", padding:"14px"}}>
  <p style={{margin:0}}><b style={{color:"#D4AF37"}}>GOLD PLAN:</b> R600 once to unlock R10,000 cover, then R100 per month to keep it active. Numbers 1–30.</p>
  <p style={{margin:"8px 0 0"}}><b style={{color:"#C0C0C0"}}>SILVER PLAN:</b> R300 once to unlock R5,000 cover, then R50 per month to keep it active. Numbers 1–60.</p>
  <p style={{margin:"8px 0 0"}}><b style={{color:"#CD7F32"}}>BRONS PLAN — COMING SOON:</b> R20 per month for the planned funeral tent, chairs and pots benefit. Investment not yet made.</p>
  <p style={{margin:"8px 0 0", fontSize:"13px", color:"#ccc"}}>The current stated rules include using the lowest freed number, a lapse after two months without an approved payment, and claims at the branch only. Check the current policy terms and approval status before relying on cover.</p>
</div>

<h2 style={{color:"#D4AF37"}}>Set Up Your Will</h2>
<p>Your Will lets you record what you want to happen to selected assets when you are no longer here. You can nominate up to six people and leave instructions connected to the assets you choose.</p>

<div style={{background:"#1a1a0a", border:"1px solid #D4AF37", borderRadius:"12px", padding:"14px", marginTop:"20px", textAlign:"center"}}>
  <div style={{fontSize:"28px"}}>👑</div>
  <div style={{color:"#D4AF37", fontWeight:"900", fontSize:"18px", marginTop:"6px"}}>Dré Van Wyk</div>
  <div style={{color:"#ccc", fontSize:"13px"}}>Founder & Creator of $IM WORTH</div>
  <p style={{color:"#999", fontSize:"12px", margin:"8px 0 0"}}>Built for Value. Built for People who know their Worth.</p>
</div>

<div style={{textAlign:"center", marginTop:"24px", padding:"16px", borderTop:"1px solid #333"}}>
  <p style={{fontSize:"18px", color:"#D4AF37", margin:0}}>You Decide Your Own Worth.</p>
  <p style={{fontSize:"13px", color:"#999"}}>Know your Worth. Price your Worth. Protect your Worth.</p>
  <p style={{fontSize:"13px", color:"#999"}}>Nobody is broke. Nobody is worthless. Proof Your Worth.</p>
  <button onClick={()=>setView("feed")} style={{background:"#D4AF37", color:"black", border:"none", padding:"12px 28px", borderRadius:"10px", fontWeight:"900", fontSize:"16px", marginTop:"10px", cursor:"pointer"}}>JOIN $IM WORTH</button>
</div>

<div style={{color:"#888", fontSize:"11px", textAlign:"center", marginTop:"20px"}}>$IM WORTH • Made for Your Worth</div>
</div>
)}
{view==="blocked" && (
<div style={{padding:"15px", paddingBottom:"90px"}}>
<div style={{display:"flex", alignItems:"center", gap:"10px", marginBottom:"15px"}}>
<button onClick={()=>goBackInApp()} style={{background:"#111", color:"white", border:"1px solid #333", padding:"8px 16px", borderRadius:"20px", fontWeight:"900", cursor:"pointer"}}>← Back</button>
<h2 style={{color:"#D4AF37", margin:0, fontWeight:"900"}}>🚫 Blocked & Reports</h2>
</div>

<div style={{display:"flex", gap:"8px", marginBottom:"14px"}}>
<button onClick={()=>setBlockedTab("blocked")} style={{flex:1, background:blockedTab==="blocked"?"#D4AF37":"#111", color:blockedTab==="blocked"?"black":"white", padding:"10px", borderRadius:"20px", border:"1px solid #333", fontWeight:"900"}}>🚫 Blocked ({blockedHandles.length})</button>
<button onClick={()=>setBlockedTab("reports")} style={{flex:1, background:blockedTab==="reports"?"#ff4444":"#111", color:blockedTab==="reports"?"white":"white", padding:"10px", borderRadius:"20px", border:"1px solid #333", fontWeight:"900"}}>🚩 Scam Reports ({scamReports.length})</button>
</div>

{blockedTab==="blocked" && (<>
{blockedHandles.length===0 && <div style={{textAlign:"center", color:"#666", marginTop:"30px", background:"#111", padding:"20px", borderRadius:"12px"}}>Nobody blocked yet.<br/><span style={{fontSize:"11px"}}>Tap 🚩 on any profile → Block</span></div>}
{blockedHandles.map((h:string)=>{
  const p = profiles.find((x:any)=>x.handle===h);
  return (
  <div key={h} style={{display:"flex", gap:"10px", alignItems:"center", background:"#111", padding:"12px", borderRadius:"12px", marginBottom:"10px", border:"1px solid #222"}}>
    <img src={p?.avatar} style={{width:"40px", height:"40px", borderRadius:"50%"}}/>
    <div style={{flex:1}}><div style={{fontWeight:"900"}}>{p?.name || h}</div><div style={{fontSize:"11px", color:"#888"}}>{h}</div></div>
    <button onClick={()=>unblockUser(h)} style={{background:"#222", color:"white", border:"1px solid #333", padding:"8px 14px", borderRadius:"20px", fontWeight:"900", fontSize:"11px"}}>Unblock</button>
  </div>);
})}
</>)}

{blockedTab==="reports" && (<>
{scamReports.length===0 && <div style={{textAlign:"center", color:"#666", marginTop:"30px", background:"#111", padding:"20px", borderRadius:"12px"}}>No scam reports yet.<br/><span style={{fontSize:"11px"}}>Tap 🚩 on any profile → Report as scam / illegal</span></div>}
{scamReports.map((r:any, i:number)=>(
  <div key={i} style={{background:"#1a0000", border:"1px solid #ff4444", padding:"12px", borderRadius:"12px", marginBottom:"10px"}}>
    <div style={{display:"flex", gap:"10px", alignItems:"center"}}>
      <img src={r.avatar} style={{width:"40px", height:"40px", borderRadius:"50%"}}/>
      <div style={{flex:1}}><div style={{fontWeight:"900"}}>{r.name || r.handle}</div><div style={{fontSize:"11px", color:"#888"}}>{r.handle}</div></div>
            <button onClick={()=>unreport(r.handle, r.at)} style={{background:"#222", color:"white", border:"1px solid #ff4444", padding:"8px 12px", borderRadius:"20px", fontWeight:"900", fontSize:"11px"}}>↩️ Unreport</button>
    </div>
    <div style={{marginTop:"8px", fontSize:"12px"}}><b style={{color:"#ff4444"}}>🚩 {r.reason}</b>{r.item ? <> • Item: {r.item}</> : null}</div>
    {r.note ? <div style={{fontSize:"12px", color:"#ccc", marginTop:"4px"}}>{r.note}</div> : null}
    <div style={{fontSize:"10px", color:"#666", marginTop:"6px"}}>{new Date(r.at).toLocaleString()}</div>
  </div>
))}
</>)}
</div>
)}
  {view==="notifTones" && (
<div style={{padding:"15px", paddingBottom:"90px"}}>
<div style={{display:"flex", alignItems:"center", gap:"10px", marginBottom:"15px"}}>
<button onClick={()=>goBackInApp()} style={{background:"#111", color:"white", border:"1px solid #333", padding:"8px 16px", borderRadius:"20px", fontWeight:"900", cursor:"pointer"}}>← Back</button>
<h2 style={{color:"#D4AF37", margin:0, fontWeight:"900"}}>🔔 Notification Tones</h2>
</div>

<div style={{color:"#888", fontSize:"12px", marginBottom:"14px"}}>Your uploaded notif.mp3 plays only for new notifications received through Supabase Realtime. It never plays on launch, refresh, navigation or when opening this screen.</div>

<button onClick={toggleNotificationSound} style={{width:"100%", background:notifSoundOn?"#00ff88":"#222", color:notifSoundOn?"black":"white", padding:"14px", borderRadius:"12px", border:"1px solid #333", fontWeight:"900", textAlign:"left", marginBottom:"10px"}}>{notifSoundOn ? "🔊 Sound ON — tap to mute" : "🔇 Sound OFF — tap to turn on"}</button>

<div style={{color:"#666", fontSize:"11px", marginTop:"16px", textAlign:"center"}}>Custom notification sound: /sounds/notif.mp3</div>
</div>
)}
{view==="privacy" && (
<div style={{padding:"15px"}}>
<div style={{display:"flex", alignItems:"center", gap:"10px", marginBottom:"15px"}}>
<button onClick={()=>setView("settings")} style={{background:"#222", color:"white", border:"1px solid #333", padding:"8px 12px", borderRadius:"8px", fontWeight:"900"}}>← Back</button>
<h2 style={{color:"#D4AF37", margin:0, fontWeight:"900"}}>🔒 PRIVACY & $AFETY</h2>
</div>

<div style={{color:"#888", fontSize:"12px", marginBottom:"15px"}}>Your house. Your keys. No key = no entry to your rooms.</div>



<div style={{border:"2px solid #00ff88", borderRadius:"12px", padding:"14px", marginBottom:"12px", background:"#0a1a0f"}}>
<div style={{color:"#00ff88", fontWeight:"900", fontSize:"13px", marginBottom:"10px"}}>🔑 WORTH PIN SETUP</div>
<div style={{color:"#888", fontSize:"11px", marginBottom:"10px"}}>4 digits. Needed to open Buyer room, Seller room & Pay Me. Even if someone has your phone.</div>
<input value={worthPinInput} onChange={e=>setWorthPinInput(e.target.value.replace(/[^0-9]/g,"").slice(0,4))} placeholder="New WORTH PIN (4 digits)" maxLength={4} inputMode="numeric" style={{width:"100%", background:"#222", border:"1px solid #333", color:"white", padding:"10px", borderRadius:"8px", marginBottom:"8px"}} />
<input value={confirmPinInput} onChange={e=>setConfirmPinInput(e.target.value.replace(/[^0-9]/g,"").slice(0,4))} placeholder="Confirm WORTH PIN" maxLength={4} inputMode="numeric" style={{width:"100%", background:"#222", border:"1px solid #333", color:"white", padding:"10px", borderRadius:"8px", marginBottom:"10px"}} />
<button onClick={async()=>{
if(worthPinInput.length!==4) return alert("PIN must be 4 digits bro");
if(worthPinInput!==confirmPinInput) return alert("PINs don't match bro");
const { data: { user } } = await supabase.auth.getUser();
const {error: saveError} = await supabase.from("worth_pins").upsert({ user_id: user?.id, pin_hash: await hashPin(worthPinInput) });
const {error: saveInfoError} = await supabase.from("profiles").update({ id_number: idNumberInput, phone_number: phoneNumberInput }).eq("email", email);
if(saveError || saveInfoError) return alert("Save failed. Try again.");
alert("WORTH PIN locked in! 🔐 House is locked.");
setWorthPinInput(""); setConfirmPinInput("");
}} style={{width:"100%", background:"#00ff88", color:"black", border:"none", padding:"12px", borderRadius:"8px", fontWeight:"900"}}>SAVE WORTH PIN</button>
</div>
{/* ===== HOUSE LOCKS - STEP 1 ===== */}
<div style={{border:"1px solid #D4AF37", borderRadius:"12px", padding:"14px", marginBottom:"12px", background:"#0a0a00"}}>
  <div style={{color:"#D4AF37", fontWeight:"900", fontSize:"14px", marginBottom:"4px"}}>🔒 HOUSE LOCKS</div>
  <div style={{color:"#888", fontSize:"11px", marginBottom:"12px"}}>Turn ON = that room asks for WORTH PIN. Turn OFF = open. Changing any lock needs PIN. Strike 3 = kicked out.</div>

  {[
    {label:"💬 $IM", value:lockSim, set:setLockSim},
{label:"👑 Worth", value:lockWorth, set:setLockWorth},
{label:"📦 $tore", value:lockShop, set:setLockShop},
{label:"🏛️ Banc", value:lockBanc, set:setLockBanc},
  ].map((item:any, i:number)=>(
    <div key={i} style={{display:"flex", justifyContent:"space-between", alignItems:"center", padding:"10px 0", borderBottom:"1px solid #222"}}>
      <div style={{color:"white", fontWeight:"900", fontSize:"13px"}}>{item.label} <span style={{color:item.value?"#00ff88":"#888", fontSize:"11px"}}>{item.value?"LOCKED 🔒":"OPEN 🔓"}</span></div>
            <button onClick={async()=>{ 
        const pinTry = prompt("Enter WORTH PIN to change this lock:");
        if(pinTry === null) return;
        // Check against saved PIN in profile - for now check local worthPinInput / stored pin
        // We will wire to Supabase in Step 2, for now use prompt + count fails
        const { data: pinOk } = await supabase.rpc("verify_worth_pin", { p_pin_hash: await hashPin(pinTry) });
if(!pinOk){
          const fails = (parseInt(localStorage.getItem("sim_pin_fails")||"0") + 1);
          localStorage.setItem("sim_pin_fails", String(fails));
          if(fails >= 3){
            localStorage.removeItem("sim_pin_fails");
            alert("❌ STRIKE 3! YOU OUT! Log in again with email + password.");
                        await supabase.auth.signOut();
            setLoggedIn(false);
            return;
          }
          alert(`❌ Wrong PIN! Strike ${fails}/3`);
          return;
        }
        localStorage.setItem("sim_pin_fails", "0");
        const nextVal = !item.value;
item.set(nextVal);
const key = item.label.includes("$IM") ? "sim_lock_sim"
  : item.label.includes("Worth") ? "sim_lock_worth"
  : item.label.includes("$tore") ? "sim_lock_shop"
  : "sim_lock_banc";
localStorage.setItem(key, nextVal ? "1" : "0");
        alert(`${item.label} is now ${!item.value ? "LOCKED 🔒" : "OPEN 🔓"}`);
      }} style={{background:item.value?"#00ff88":"#333", color:item.value?"black":"white", border:"none", padding:"8px 16px", borderRadius:"20px", fontWeight:"900", fontSize:"12px", cursor:"pointer"}}>
        {item.value ? "ON" : "OFF"}
      </button>
    </div>
  ))}

  {/* SETTINGS - ALWAYS LOCKED, NO SWITCH */}
  <div style={{display:"flex", justifyContent:"space-between", alignItems:"center", padding:"10px 0"}}>
    <div style={{color:"white", fontWeight:"900", fontSize:"13px"}}>⚙️ Settings / Privacy <span style={{color:"#00ff88", fontSize:"11px"}}>ALWAYS LOCKED 🔒</span></div>
    <div style={{background:"#D4AF37", color:"black", padding:"8px 16px", borderRadius:"20px", fontWeight:"900", fontSize:"12px"}}>ALWAYS ON</div>
  </div>
  <div style={{color:"#888", fontSize:"10px", marginTop:"6px"}}>Settings can never be turned off. If thief gets in here, whole house is gone.</div>
</div>
{/* ===== END HOUSE LOCKS ===== */}

{/* ===== PAY ME - COLLAPSE ===== */}
<div style={{border:"1px solid #333", borderRadius:"10px", padding:"10px", marginBottom:"10px", background:"#0a0a0a"}}>
  <div onClick={()=>setShowPayMe(!showPayMe)} style={{color:"#D4AF37", fontWeight:"900", fontSize:"12px", cursor:"pointer", display:"flex", justifyContent:"space-between"}}>
    <span>💰 Pay Me Setup - $IM ₿anc</span><span>{showPayMe ? "^" : "v"}</span>
  </div>
  {showPayMe && (<div style={{marginTop:"8px"}}>
    <select value={payMethod} onChange={e=>setPayMethod(e.target.value)} style={{width:"100%", background:"black", color:"white", border:"1px solid #444", padding:"8px", borderRadius:"8px", marginBottom:"8px"}}>
      <option value="capitec">Capitec</option><option value="payshap">PayShap</option><option value="bank">EFT</option><option value="fnb">FNB</option><option value="custom">Custom Link</option>
    </select>
    <input value={payHandle} onChange={e=>setPayHandle(e.target.value)} placeholder="Enter PayShap 082..." style={{width:"100%", background:"black", color:"white", border:"1px solid #444", padding:"8px", borderRadius:"8px", marginBottom:"8px"}}/>
    <input value={payLink} onChange={e=>setPayLink(e.target.value)} placeholder="Direct link https://..." style={{width:"100%", background:"black", color:"white", border:"1px solid #444", padding:"8px", borderRadius:"8px"}}/>
    <button onClick={saveBio} style={{width:"100%", background:"#D4AF37", color:"black", fontWeight:"900", padding:"10px", borderRadius:"8px", border:"none", marginTop:"8px"}}>Save Pay Me ✓</button>
  </div>)}
</div>

{/* ===== VISIT ME - COLLAPSE ===== */}
<div style={{border:"2px solid #D4AF37", borderRadius:"12px", padding:"12px", marginBottom:"12px", background:"#111"}}>
  <div onClick={()=>setShowVisitMe(!showVisitMe)} style={{color:"#D4AF37", fontWeight:"900", fontSize:"13px", cursor:"pointer", display:"flex", justifyContent:"space-between"}}>
    <span>📍 Visit Me Setup - SIM MAPS</span><span>{showVisitMe ? "^" : "v"}</span>
  </div>
  {showVisitMe && (<div style={{marginTop:"10px"}}>
    <div style={{color:"#aaa", fontSize:"11px", marginBottom:"8px"}}>Type your HOUSE address exactly as it is on your gate. No GPS. No coordinates. This is what $IM Maps will open offline.</div>
    <input value={streetAddress} onChange={e=>setStreetAddress(e.target.value)} placeholder="29 Hans Cloete Street" style={{width:"100%", background:"black", color:"white", border:"1px solid #D4AF37", padding:"10px", borderRadius:"8px", marginBottom:"8px"}}/>
    <input value={suburb} onChange={e=>setSuburb(e.target.value)} placeholder="Suburb - e.g. Richmond" style={{width:"100%", background:"black", color:"white", border:"1px solid #D4AF37", padding:"10px", borderRadius:"8px", marginBottom:"8px"}}/>
    <select value={cityDisplay || city} onChange={e=>{setCityDisplay(e.target.value); setCity(e.target.value.split(",")[0].trim());}} style={{width:"100%", background:"black", color:"white", border:"1px solid #444", padding:"10px", borderRadius:"8px", marginBottom:"8px"}}>
      <option value="">📍 Pick your city - City first</option>
      {SA_CITIES.map(c=><option key={c} value={c}>{c}</option>)}
    </select>
    {streetAddress && suburb && city ? (
      <div style={{background:"black", border:"1px solid #333", padding:"8px", borderRadius:"8px", fontSize:"12px", color:"#D4AF37", marginBottom:"8px"}}>
        Will open in $IM Maps:<br/><b style={{color:"white"}}>{streetAddress}, {suburb}, {city}</b>
      </div>
    ) : null}
    <button onClick={saveBio} style={{width:"100%", background:"#D4AF37", color:"black", fontWeight:"900", padding:"10px", borderRadius:"8px", border:"none"}}>Save Location ✓</button>
    <button onClick={async()=>{
      try{
        const Geo = (window as any).Capacitor?.Plugins?.Geolocation;
        let lat="", lng="";
        if(Geo){
          let perm:any=null; try{ perm = await Geo.checkPermissions(); }catch{}
          if(perm?.location !== "granted"){ try{ perm = await Geo.requestPermissions(); }catch{} }
          if(perm?.location !== "granted") return alert("Location blocked.\n\nSettings > Apps > SIM Worth > Permissions > Location = Allow");
          const pos = await Geo.getCurrentPosition({ enableHighAccuracy:true, timeout:10000 });
          lat = String(pos.coords.latitude); lng = String(pos.coords.longitude);
        } else {
          const p:any = await new Promise((res, rej)=>navigator.geolocation.getCurrentPosition(res, rej, {enableHighAccuracy:true, timeout:10000}));
          lat = String(p.coords.latitude); lng = String(p.coords.longitude);
        }
        const SIM_MAPS_PACKAGE = "app.organicmaps.web.debug";
        const intentUrl = `intent://maps?ll=${lat},${lng}&q=${lat},${lng}(My Location)&z=18#Intent;action=android.intent.action.VIEW;package=${SIM_MAPS_PACKAGE};scheme=geo;end`;
        let opened = false;
        const onHide = () => { opened = true; };
        document.addEventListener("visibilitychange", onHide, { once: true });
        window.addEventListener("blur", onHide, { once: true });
        window.location.href = intentUrl;
        setTimeout(()=>{
          document.removeEventListener("visibilitychange", onHide);
          window.removeEventListener("blur", onHide);
          if(!opened) alert("Please install $IM Maps first.");
        }, 1500);
      }catch(e:any){ return alert("GPS failed: "+(e?.message||e)+"\n\nTurn Location ON in quick settings"); }
    }} style={{width:"100%", background:"#222", border:"1px solid #D4AF37", color:"#D4AF37", padding:"10px", borderRadius:"8px", fontWeight:"900", marginTop:"8px"}}>📍 Get My Location - Show Me On $IM Maps</button>
    <div style={{color:"#888", fontSize:"10px", marginTop:"8px", textAlign:"center"}}>Make sure $IM Maps has South Africa map downloaded once on WiFi, then Visit Me works with no data.</div>
  </div>)}
</div>

<div onClick={()=>setShowIdPhone(!showIdPhone)} style={{color:"#D4AF37", fontWeight:"900", fontSize:"13px", cursor:"pointer", display:"flex", justifyContent:"space-between"}}>
<span>🔒 ID + Phone - Privacy</span><span>{showIdPhone ? "▲" : "▼"}</span>
</div>
{showIdPhone && (<div style={{marginTop:"10px"}}>
  
<div style={{border:"1px solid #333", borderRadius:"12px", padding:"14px", marginBottom:"12px"}}>
<div style={{color:"white", fontWeight:"900", fontSize:"13px", marginBottom:"10px"}}>🪪 ID NUMBER</div>
<input value={idNumberInput} onChange={e=>setIdNumberInput(e.target.value)} placeholder="ID Number (only you see this)" style={{width:"100%", background:"#222", border:"1px solid #333", color:"white", padding:"10px", borderRadius:"8px", marginBottom:"8px"}} />
<div style={{color:"#888", fontSize:"11px"}}>Used only to prove it's you if you get kicked out. Never shown to other users.</div>
</div>

<div style={{border:"1px solid #333", borderRadius:"12px", padding:"14px", marginBottom:"12px"}}>
<div style={{color:"white", fontWeight:"900", fontSize:"13px", marginBottom:"10px"}}>📱 PHONE NUMBER</div>
<input value={phoneNumberInput} onChange={e=>setPhoneNumberInput(e.target.value)} placeholder="Phone Number (only you see this)" style={{width:"100%", background:"#222", border:"1px solid #333", color:"white", padding:"10px", borderRadius:"8px", marginBottom:"8px"}} />
<div style={{color:"#888", fontSize:"11px"}}>Used only to kick out thieves from another device. Never shown to other users.</div>
</div>
<div style={{border:"1px solid #D4AF37", borderRadius:"12px", padding:"14px", marginBottom:"12px"}}>
  <div style={{color:"white", fontWeight:"900", fontSize:"13px", marginBottom:"10px"}}>👤 Display Name</div>
<div style={{color:"#888", fontSize:"11px", marginBottom:"8px"}}>Shows instead of {myHandle}. Any name, Capitals + $ symbols allowed, NO emojis. Once every 7 days. Handle + Email never change — people find you by Email first, then Handle, Name, Display Name.</div>
  <input value={realNameInput} onChange={e=>setRealNameInput(e.target.value)} placeholder="e.g. Dré Van Wyk" style={{width:"100%", background:"#222", border:"1px solid #333", color:"white", padding:"10px", borderRadius:"8px", marginBottom:"8px"}} />
  <button onClick={saveRealName} style={{width:"100%", background:"#D4AF37", color:"black", fontWeight:"900", padding:"12px", borderRadius:"8px", border:"none"}}>Save Profile Name ✓</button>
  <div style={{color:"#888", fontSize:"10px", marginTop:"6px"}}>{realNameHint}</div>
</div>
<button onClick={async()=>{
  const {error} = await supabase.from("profiles").update({ id_number: idNumberInput, phone_number: phoneNumberInput }).eq("email", email);
  if(error) return showSafeError("Save failed. Try again.", error);
  alert("ID + Phone Saved ✓ - For WORTH PIN recovery only");
}} style={{width:"100%", background:"#D4AF37", color:"black", fontWeight:"900", padding:"12px", borderRadius:"8px", border:"none", marginTop:"8px"}}>
  Save ID + Phone ✓
</button>
</div>)}  
<div style={{border:"2px solid #ff4444", borderRadius:"12px", padding:"14px", background:"#1a0a0a"}}>
<div style={{color:"#ff4444", fontWeight:"900", fontSize:"13px", marginBottom:"10px"}}>🚨 KICK OUT ALL DEVICES</div>
<div style={{color:"#888", fontSize:"11px", marginBottom:"10px"}}>Lost your phone? From another phone, enter your WORTH PIN to lock everyone out.</div>
<input value={kickPinInput} onChange={e=>setKickPinInput(e.target.value.replace(/[^0-9]/g,"").slice(0,4))} placeholder="Enter WORTH PIN to kick out" maxLength={4} inputMode="numeric" style={{width:"100%", background:"#222", border:"1px solid #333", color:"white", padding:"10px", borderRadius:"8px", marginBottom:"10px"}} />
<button onClick={async()=>{
if(!kickPinInput) return alert("Enter your PIN bro");
const { data: pinOk } = await supabase.rpc("verify_worth_pin", { p_pin_hash: await hashPin(kickPinInput) });
if(!pinOk) return alert("Wrong PIN. Can't kick out.");
await supabase.auth.signOut();
alert("Everyone kicked out. House locked. 🔒");
window.location.reload();
}} style={{width:"100%", background:"#ff4444", color:"white", border:"none", padding:"12px", borderRadius:"8px", fontWeight:"900"}}>KICK OUT EVERYONE</button>
</div>
{isAdmin && (<div onClick={()=>{ setView("admin"); loadAdminPending(); }} style={{fontSize:"11px", color:"#222", textAlign:"center", marginTop:"20px", cursor:"pointer"}}>•</div>)}
</div>
)}

{view==="profile" && (
<div style={{position:"fixed", inset:0, height:"100dvh", maxHeight:"100dvh", display:"flex", flexDirection:"column", overflow:"hidden", overscrollBehavior:"none", touchAction:"pan-x", background:"black"}}>
  <div style={{height:"30dvh", flexShrink:0, flexGrow:0, overflow:"hidden", background:"black", borderBottom:"1px solid #222", position:"relative", zIndex:20}}>
    {coverSwapped ? (<ProfileCoverBlock />) : (
      <div style={{height:"168px", overflow:"visible"}}><HeaderTop avatarPreview={avatarPreview} totalWorth={totalWorth} myUserId={myId} myHandle={email?.split("@")[0] || "user"} displayName={displayNameOf(myHandle)} userLocation={userLocation} userLat={userLat} userLng={userLng} streetAddress={streetAddress} suburb={suburb} city={city} payLink={payLink} payHandle={payHandle} payMethod={payMethod} profileStatus={profileStatus} onAvatarClick={()=>openImageModal(avatarPreview, {handle: email?.split("@")[0] || "user", bio: bio, isMine:true, profile_status: profileStatus})} onSettingsClick={()=>setView("settings")} onCountClick={()=>setShowCalculator(true)} onNotesClick={()=>setShowNotes(true)} skills={skills} isMyProfile={true} onBancClick={() => { if(askPinForRoom("Banc", lockBanc)) setView("simBanc"); }} onAddressBookClick={async()=>{ await loadAddressBook(); setBookTab("recent"); setShowAddressBook(true); }} /></div>
    )}
  </div>
  <div style={{flexShrink:0, flexGrow:0, overflow:"visible", background:"black", position:"relative", zIndex:30}}>
    <div style={{textAlign:"center", marginTop:"-6px", background:"black", padding:"0 10px 2px"}}>
      <div style={{color:"gold", fontWeight:"900", fontSize:"16px"}}>{displayNameOf(myHandle)}</div>
      <div style={{color:"#888", fontSize:"12px"}}>@{email?.split("@")[0] || "user"}</div>
      {skills && skills.length > 0 && <div style={{display:"flex", gap:"5px", justifyContent:"center", flexWrap:"wrap", marginTop:"2px"}}>{skills.map((s,i)=>(<span key={i} style={{background:"#1a1a00", border:"1px solid #D4AF37", color:"#D4AF37", fontSize:"9px", fontWeight:"700", padding:"3px 8px", borderRadius:"12px"}}>{s}</span>))}</div>}
    </div>
    <div style={{display:"flex", justifyContent:"center", gap:"20px", marginTop:"2px", paddingBottom:"4px"}}>
      <div><span style={{fontWeight:"900", color:"#D4AF37"}}>{leaderFollows.filter((f:any)=>f.following_handle===myHandle).length}</span><span style={{color:"#888", fontSize:"12px"}}> Leading</span></div>
      <div><span style={{fontWeight:"900"}}>{leaderFollows.filter((f:any)=>f.follower_handle===myHandle).length}</span><span style={{color:"#888", fontSize:"12px"}}> Leaders</span></div>
      <div><span style={{fontWeight:"900", color:"#00ff88"}}>{new Set([...follows.filter((f:any)=>f.following_handle===myHandle).map((f:any)=>f.follower_handle), ...buyerFollows.filter((f:any)=>f.following_handle===myHandle).map((f:any)=>f.follower_handle)]).size}</span><span style={{color:"#888", fontSize:"12px"}}> Supporters</span></div>
    </div>
    <div style={{padding:"0 15px 4px 15px", position:"relative", overflow:"visible"}}>
      <div style={{border:"1px solid #D4AF37", borderRadius:"12px", padding:"10px", display:"flex", alignItems:"center"}}>
        <div style={{width:"28px", flexShrink:0}}></div>
        <div onClick={()=>setShowWorthBox(!showWorthBox)} style={{flex:1, cursor:"pointer", textAlign:"center"}}>
          <div style={{color:"#E8E8E8", fontSize:"10px", fontWeight:"700", letterSpacing:"1.5px"}}>$IM WORTH</div>
          <div style={{color:"#D4AF37", fontWeight:"900", fontSize:"26px"}}>{hideWorth ? "R ****.**" : `R ${totalWorth.toFixed(2)}`}</div>
        </div>
        <div style={{width:"28px", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:"0px", flexShrink:0}}>
          <span onClick={()=>setHideWorth(!hideWorth)} style={{fontSize:"16px", lineHeight:"1", cursor:"pointer", display:"block", transform:"translateY(-3px)"}}>{hideWorth ? "✊" : "✋"}</span>
          <span onClick={()=>setShowWorthBox(!showWorthBox)} style={{color:"#D4AF37", fontSize:"12px", lineHeight:"1", cursor:"pointer", display:"block", transform:"translateY(-1px)"}}>{showWorthBox ? "▲" : "▼"}</span>
        </div>
      </div>
      {showWorthBox && (
        <div style={{position:"absolute", top:"100%", left:"0px", right:"0px", zIndex:60, maxHeight:"40dvh", overflowY:"auto", boxShadow:"0 10px 30px rgba(0,0,0,0.9)", background:"black", border:"1px solid #D4AF37", borderRadius:"12px", padding:"10px", display:"flex", alignItems:"center"}}>
          <div style={{width:"28px", flexShrink:0}}></div>
          <div style={{flex:1, textAlign:"center"}}>
            <div style={{color:"#E8E8E8", fontSize:"10px", fontWeight:"700", letterSpacing:"1.5px"}}>NET WORTH</div>
            <div style={{color:"#D4AF37", fontWeight:"900", fontSize:"26px"}}>{hideWorth ? "$ ****" : `$ ${totalWorthUSD.toFixed(2)}`}</div>
          </div>
          <div style={{width:"28px", flexShrink:0}}></div>
        </div>
      )}
    </div>
    <div style={{margin:"0 15px 6px 15px", border:"1px solid #D4AF37", borderRadius:"12px", padding:"10px 8px", position:"relative", overflow:"visible"}}>
      <div style={{display:"flex", justifyContent:"space-between", alignItems:"center", gap:"4px", flexWrap:"nowrap"}}>
        <div style={{display:"flex", gap:"4px", alignItems:"center", flexShrink:0}}>
          <div onClick={()=>setView("offers")} style={{cursor:"pointer", textAlign:"center", background: myOffersCount>0 ? "#1a1a00" : "transparent", border:"1px solid #D4AF37", padding:"3px 7px", borderRadius:"12px", fontSize:"10px", color:"#D4AF37", fontWeight:"900", whiteSpace:"nowrap"}}>OFFER$ {myOffersCount>0 && "🟢"} {myOffersCount}</div>
          <div onClick={()=>setView("notifications")} style={{cursor:"pointer", textAlign:"center", background: notifCount>0 ? "#1a1a00" : "transparent", border:"1px solid #D4AF37", padding:"3px 7px", borderRadius:"12px", fontSize:"10px", color:"#D4AF37", fontWeight:"900", whiteSpace:"nowrap", position:"relative"}}>NOTIF$ 🔔{notifCount>0 && <span style={{position:"absolute", top:"-6px", right:"-4px", background:"red", color:"white", fontSize:"10px", padding:"1px 6px", borderRadius:"10px", fontWeight:"900"}}>{notifCount}</span>}</div>
        </div>
        <div style={{display:"flex", gap:"4px", alignItems:"center", flexShrink:0}}>
          {editingBio ? (<><div onClick={saveBio} style={{color:"black", background:"#D4AF37", fontSize:"10px", cursor:"pointer", border:"1px solid #D4AF37", padding:"3px 7px", borderRadius:"12px", fontWeight:"900", whiteSpace:"nowrap"}}>Save ✓</div><div onClick={()=>setEditingBio(false)} style={{color:"white", fontSize:"10px", cursor:"pointer", border:"1px solid #333", padding:"3px 7px", borderRadius:"12px", whiteSpace:"nowrap"}}>Cancel</div></>) : (<div onClick={()=>{ setShowAboutBox(true); setEditingBio(true); }} style={{color:"#D4AF37", fontSize:"10px", cursor:"pointer", border:"1px solid #D4AF37", padding:"3px 7px", borderRadius:"12px", whiteSpace:"nowrap"}}>Edit Profile ✏️</div>)}
          <div onClick={handleLogout} style={{color:"#ff4444", fontSize:"10px", cursor:"pointer", border:"1px solid #ff4444", padding:"3px 7px", borderRadius:"12px", whiteSpace:"nowrap"}}>Logout ⎋</div>
          <div onClick={()=>setShowAboutBox(!showAboutBox)} style={{color:"#D4AF37", fontSize:"14px", cursor:"pointer", fontWeight:"900"}}>{showAboutBox ? "▲" : "▼"}</div>
        </div>
      </div>
      {showAboutBox && (
        <div style={{position:"absolute", top:"100%", left:"0px", right:"0px", zIndex:60, maxHeight:"40dvh", overflowY:"auto", boxShadow:"0 10px 30px rgba(0,0,0,0.9)", background:"black", border:"1px solid #D4AF37", borderRadius:"12px", padding:"10px"}}>
          <div style={{color:"#D4AF37", fontWeight:"bold", fontSize:"12px"}}>ABOUT ME</div>
          {editingBio ? (
            <div style={{marginTop:"6px"}}>
              <input value={bio} onChange={e=>setBio(e.target.value)} placeholder="Bio" style={{width:"100%", background:"#222", border:"1px solid #333", color:"white", padding:"10px", borderRadius:"8px", marginBottom:"8px"}}/>
              
              <div style={{marginBottom:"8px"}}><div style={{color:"#D4AF37", fontWeight:"900", fontSize:"12px", marginBottom:"4px"}}>MY $KILL$</div><input value={skillsInput} onChange={e=>{ setSkillsInput(e.target.value); setSkills(e.target.value.split(",").map(s=>s.trim()).filter(Boolean)); }} placeholder="e.g. Barber, CEO, DJ, Builder" style={{width:"100%", background:"#222", border:"1px solid #D4AF37", color:"white", padding:"10px", borderRadius:"8px"}}/></div>
              <div style={{border:"2px solid #00ff88", borderRadius:"12px", padding:"8px", marginBottom:"0px", background:"#0a1a0f"}}>
  
  <div style={{display:"grid", gridTemplateColumns:"1fr 1fr", gap:"8px"}}>
        <button onClick={()=>setPersonalPage("me")} style={{background:"#111", color:"white", padding:"9px 4px", borderRadius:"10px", border:"1px solid #00ff88", fontWeight:"900", fontSize:"11px"}}>👤 <span style={{color:"#00ff88"}}>My</span> $elf</button>
    <button onClick={()=>setPersonalPage("health")} style={{background:"#111", color:"white", padding:"9px 4px", borderRadius:"10px", border:"1px solid #00ff88", fontWeight:"900", fontSize:"11px"}}>❤️ <span style={{color:"#00ff88"}}>My</span> Health</button>
    <button onClick={()=>setPersonalPage("sizes")} style={{background:"#111", color:"white", padding:"9px 4px", borderRadius:"10px", border:"1px solid #00ff88", fontWeight:"900", fontSize:"11px"}}>📏 <span style={{color:"#00ff88"}}>My</span> $izes</button>
    <button onClick={()=>setPersonalPage("dates")} style={{background:"#111", color:"white", padding:"9px 4px", borderRadius:"10px", border:"1px solid #00ff88", fontWeight:"900", fontSize:"11px"}}>📅 <span style={{color:"#00ff88"}}>My</span> Dates</button>
  </div>
</div>
            </div>
          ) : (
            <div>
              <div style={{color:"white", fontSize:"13px", marginTop:"8px", wordBreak:"break-all", overflowWrap:"anywhere", whiteSpace:"pre-wrap", overflow:"hidden", maxHeight:"none", display:"-webkit-box", WebkitLineClamp:2, WebkitBoxOrient:"vertical"}}>{bio}</div>
              <div style={{color:"#888", fontSize:"11px", wordBreak:"break-all", overflowWrap:"anywhere", whiteSpace:"pre-wrap", overflow:"hidden", maxHeight:"none", display:"-webkit-box", WebkitLineClamp:2, WebkitBoxOrient:"vertical"}}>{about}</div>
              {getPublicPersonalChips(personalInfo).length > 0 && (
                <div style={{display:"flex", gap:"5px", flexWrap:"wrap", marginTop:"8px"}}>
                  {getPublicPersonalChips(personalInfo).map((chip:any)=><span key={chip.key} style={{background:"#1a1a00", border:"1px solid #D4AF37", color:"#D4AF37", fontSize:"9px", fontWeight:"700", padding:"4px 8px", borderRadius:"12px"}}>{chip.text}</span>)}
                </div>
              )}
              <div style={{display:"flex", gap:"6px", marginTop:"10px", flexWrap:"wrap", alignItems:"center"}}>
                <span style={{background:"#1a1a00", border:"1px solid #D4AF37", color:"#D4AF37", borderRadius:"6px", padding:"4px 8px", fontSize:"9px", fontWeight:"900", whiteSpace:"nowrap"}}>📅 Joined {fmtDate(profiles.find((p:any)=>p.handle===myHandle)?.created_at || authCreatedAt)}</span>
                <button onClick={()=>setProfileStatusDirect("free")} style={{background: profileStatus==="free" ? "#00ff88" : "#222", color: profileStatus==="free" ? "black" : "white", border:"none", borderRadius:"6px", padding:"4px 8px", fontSize:"9px", fontWeight:"900"}}>FREE</button>
                <button onClick={()=>setProfileStatusDirect("searching")} style={{background: profileStatus==="searching" ? "#ff4444" : "#222", color:"white", border:"none", borderRadius:"6px", padding:"4px 8px", fontSize:"9px", fontWeight:"900"}}>$earching</button>
                <button onClick={()=>setProfileStatusDirect("taken")} style={{background: profileStatus==="taken" ? "#555" : "#222", color:"white", border:"none", borderRadius:"6px", padding:"4px 8px", fontSize:"9px", fontWeight:"900"}}>Taken</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  </div>
  <div style={{height:"30dvh", flexShrink:0, flexGrow:0, overflow:"hidden", background:"black", position:"relative", zIndex:20, borderTop:"1px solid #222", borderRadius:"12px", margin:"0 12px 12px 12px"}}>
    <div onTouchStart={coverSwapped ? onCoverTouchStart : undefined} onTouchEnd={coverSwapped ? onCoverTouchEnd : undefined} style={{width:"100%", height:"100%", overflow:"hidden", borderRadius:"12px"}}>
      {coverSwapped ? (
        <div style={{height:"168px", overflow:"visible"}}><HeaderTop avatarPreview={avatarPreview} totalWorth={totalWorth} myUserId={myId} myHandle={email?.split("@")[0] || "user"} displayName={displayNameOf(myHandle)} userLocation={userLocation} userLat={userLat} userLng={userLng} streetAddress={streetAddress} suburb={suburb} city={city} payLink={payLink} payHandle={payHandle} payMethod={payMethod} profileStatus={profileStatus} onAvatarClick={()=>openImageModal(avatarPreview, {handle: email?.split("@")[0] || "user", bio: bio, isMine:true, profile_status: profileStatus})} onSettingsClick={()=>setView("settings")} onCountClick={()=>setShowCalculator(true)} onNotesClick={()=>setShowNotes(true)} skills={skills} isMyProfile={true} onBancClick={() => { if(askPinForRoom("Banc", lockBanc)) setView("simBanc"); }} onAddressBookClick={async()=>{ await loadAddressBook(); setBookTab("recent"); setShowAddressBook(true); }} /></div>
      ) : (<ProfileCoverBlock />)}
    </div>
  </div>
</div>
)}
        
{/* DELETE CONFIRM POPUP - Delete this Asset? */}
{showDeleteConfirm && (
<div style={{position:"fixed", inset:0, background:"rgba(0,0,0,0.9)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:99999, padding:"20px"}}>
<div style={{background:"#111", border:"2px solid #D4AF37", borderRadius:"20px", padding:"28px", width:"100%", maxWidth:"340px", textAlign:"center"}}>
<div style={{fontSize:"36px", marginBottom:"12px"}}>⚠️</div>
<div style={{color:"white", fontWeight:"900", fontSize:"20px", marginBottom:"8px", fontFamily:"Orbitron"}}>Delete this item?</div>
<div style={{color:"#aaa", fontSize:"13px", marginBottom:"24px"}}>Are you sure you want to delete this item?<br/>This cannot be undone.</div>
<div style={{display:"flex", gap:"12px"}}>
<button onClick={()=>{ setShowDeleteConfirm(false); setDeleteTargetId(null); }} style={{flex:1, background:"#222", color:"white", padding:"14px", borderRadius:"12px", border:"1px solid #333", fontWeight:"700", cursor:"pointer"}}>Cancel</button>
<button disabled={!!busy} onClick={async()=>{
  if(busy) return;
  setBusy("delete");
  try{
    if(deleteTargetId){
      const t = products.find((x:any)=>x.id===deleteTargetId);
      const key = (t as any)?.drive_file_id || (t as any)?.img;
      try{
        const { data:{session} } = await supabase.auth.getSession();
        await fetch("https://gmhtgfbfczgggcsldoky.supabase.co/functions/v1/clever-endpoint", {method:"POST", headers:{"Content-Type":"application/json","Authorization":`Bearer ${session?.access_token}`}, body: JSON.stringify({action:"delete", key})});
      }catch(e){}
      await supabase.from("product_reactions").delete().eq("product_id", deleteTargetId);
      await supabase.from("product_comments").delete().eq("product_id", deleteTargetId);
      await supabase.from("products").delete().eq("id", deleteTargetId);
      setProducts(products.filter(x=>x.id!==deleteTargetId));
      loadFeed(); setShowDeleteConfirm(false); setDeleteTargetId(null);
    }
    }finally{
    setBusy(null);
  }
}} style={{flex:1, background: busy==="delete" ? "#333" : "#ff4444", color:"white", padding:"14px", borderRadius:"12px", border:"none", fontWeight:"900", cursor: busy==="delete" ? "wait" : "pointer"}}>{busy==="delete" ? (<DollarLoader />) : "YES, DELETE"}</button>
</div>
</div>
</div>
)}
  {/* SOLD CONFIRM POPUP - SOLD & Delete, separate from Delete */}
{showSoldConfirm && (
<div style={{position:"fixed", inset:0, background:"rgba(0,0,0,0.9)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:99999, padding:"20px"}}>
<div style={{background:"#111", border:"2px solid #000000", borderRadius:"20px", padding:"28px", width:"100%", maxWidth:"340px", textAlign:"center"}}>
<div style={{fontSize:"36px", marginBottom:"12px"}}>⬛</div>
<div style={{color:"white", fontWeight:"900", fontSize:"20px", marginBottom:"8px", fontFamily:"Orbitron"}}>Mark as SOLD & Remove?</div>
<div style={{color:"#aaa", fontSize:"13px", marginBottom:"24px"}}>This will mark it SOLD and remove it from $hop.<br/>This cannot be undone.</div>
<div style={{display:"flex", gap:"12px"}}>
<button onClick={()=>{ setShowSoldConfirm(false); setDeleteTargetId(null); }} style={{flex:1, background:"#222", color:"white", padding:"14px", borderRadius:"12px", border:"1px solid #333", fontWeight:"700", cursor:"pointer"}}>Cancel</button>
<button disabled={!!busy} onClick={async()=>{
  if(busy) return;
  setBusy("sold");
  try{
    if(deleteTargetId){
      const t = products.find((x:any)=>x.id===deleteTargetId);
      const key = (t as any)?.drive_file_id || (t as any)?.img;
      const slipItem:any = {
        user_id: myId,
        seller_handle: myHandle,
        seller_name: displayNameOf(myHandle),
        item: (t as any)?.title || "Item",
        amount: Number((t as any)?.price || 0),
        buyer_handle: "",
        buyer_name: "",
        date: new Date().toISOString(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 3*24*60*60*1000).toISOString()
      };
      await supabase.from("shop_statement").insert(slipItem);
      try{
        const { data:{session} } = await supabase.auth.getSession();
        await fetch("https://gmhtgfbfczgggcsldoky.supabase.co/functions/v1/clever-endpoint", {method:"POST", headers:{"Content-Type":"application/json","Authorization":`Bearer ${session?.access_token}`}, body: JSON.stringify({action:"delete", key})});
      }catch(e){}
      await supabase.from("product_reactions").delete().eq("product_id", deleteTargetId);
      await supabase.from("product_comments").delete().eq("product_id", deleteTargetId);
      await supabase.from("products").delete().eq("id", deleteTargetId);
      setProducts(products.filter(x=>x.id!==deleteTargetId));
      await loadFeed(); await loadBanc(); setShowSoldConfirm(false); setDeleteTargetId(null);
      alert("✅ Marked SOLD & Removed\n🧾 $LIP created - Auto-deletes in 3 days");
    }
    }finally{
    setBusy(null);
  }
}} style={{flex:1, background: busy==="sold" ? "#333" : "#000000", color:"white", padding:"14px", borderRadius:"12px", border:"1px solid white", fontWeight:"900", cursor: busy==="sold" ? "wait" : "pointer"}}>{busy==="sold" ? (<DollarLoader />) : "SOLD ❌ DELETE"}</button>
</div>
</div>
</div>
)}
{view==="accounts" && (
<div>
{/* STICKY $TORE HEADER - everything sticks, only items scroll */}
<div style={{padding:"15px", borderBottom:"1px solid #222", background:"#0a0a0a", position:"sticky", top:0, zIndex:30}}>
{storePage!==null && (<div style={{display:"flex", gap:"8px", alignItems:"center", marginBottom:"8px"}}><button onClick={()=>{setStorePage(null); setSearchTab("");}} style={{background:"#222", color:"white", border:"1px solid #333", padding:"8px 14px", borderRadius:"20px", fontWeight:"900"}}>← Store</button><div style={{fontWeight:"900", color:"#D4AF37"}}>{storePage==="market" ? "💰 ₿UYER$" : storePage==="users" ? "💳 $ELLER$" : storePage==="shop" ? "🛒 $HOP" : storePage==="statement" ? "🧾 $LIP" : storePage==="forsale" ? "🏷️ $TOCK" : storePage==="jobs" ? "💼 JOB$" : storePage==="skills" ? "🛠️ $KILL$" : "👑 Worth Hub"}</div></div>)}
<div style={{display:"flex", justifyContent:"space-between", alignItems:"center"}}><h2 style={{color:"#D4AF37", margin:0, fontWeight:"900"}}>₿U$INE$$</h2><div style={{display:"flex", gap:"6px"}}><button onClick={loadFeed} style={{background: isMarketRefreshing ? "#0a84ff" : "#D4AF37", color: isMarketRefreshing ? "white" : "black", padding:"6px 12px", borderRadius:"20px", fontSize:"11px", fontWeight:"900", border:"none", cursor:"pointer"}}>{isMarketRefreshing ? "Refreshing..." : "↻ Refresh"}</button></div></div>
{storePage===null && (<>

<div key={spinKey} style={{display:"grid", gridTemplateColumns:"1fr 1fr", gap:"12px", marginTop:"12px", ...smoothGridStyle}}>
{storeOrder.map((k:string)=>{
  if(k==="buyers") return (<button key="buyers" onClick={()=>{setSearchTab("market"); setStorePage("market");}} style={{background:"#111", color:"white", border: searchTab==="market" ? "2px solid #D4AF37" : "1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", cursor:"pointer", minHeight:"110px", ...smoothGridStyle}}>💰<br/>₿UYER$<br/><span style={{fontSize:"11px"}}>({myBuyerFollowProfiles.length})</span></button>);
  if(k==="sellers") return (<button key="sellers" onClick={()=>{setSearchTab("users"); setStorePage("users");}} style={{background:"#111", color:"white", border: searchTab==="users" ? "2px solid #D4AF37" : "1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", cursor:"pointer", minHeight:"110px", ...smoothGridStyle}}>💳<br/>$ELLER$<br/><span style={{fontSize:"11px"}}>({myFollowingProfiles.length})</span></button>);
  if(k==="shop") return (<button key="shop" onClick={()=>{setSearchTab("shop"); setStorePage("shop");}} style={{background:"#111", color:"white", border: searchTab==="shop" ? "2px solid #D4AF37" : "1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", cursor:"pointer", minHeight:"110px", ...smoothGridStyle}}>🛒<br/>$HOP<br/><span style={{fontSize:"11px"}}>({displayMarketItems.length})</span></button>);
  if(k==="statement") return (<button key="statement" onClick={()=>{setSearchTab("statement"); setStorePage("statement");}} style={{background:"#111", color:"white", border: searchTab==="statement" ? "2px solid #D4AF37" : "1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", cursor:"pointer", minHeight:"110px", ...smoothGridStyle}}>🧾<br/>$LIP<br/><span style={{fontSize:"11px"}}>({shopRows.length})</span></button>);
  if(k==="forsale") return (<button key="forsale" onClick={()=>{setSearchTab("forsale"); setStorePage("forsale");}} style={{background:"#111", color:"white", border: searchTab==="forsale" ? "2px solid #D4AF37" : "1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", cursor:"pointer", minHeight:"110px", ...smoothGridStyle}}>🏷️<br/>$TOCK<br/><span style={{fontSize:"11px"}}>({splitAssets(products).forSale.length})</span></button>);
  if(k==="jobs") return (<button key="jobs" onClick={()=>{setSearchTab("jobs"); setStorePage("jobs");}} style={{background:"#111", color:"white", border: searchTab==="jobs" ? "2px solid #D4AF37" : "1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", cursor:"pointer", minHeight:"110px", ...smoothGridStyle}}>💼<br/>JOB$<br/><span style={{fontSize:"11px"}}>({jobsList.length} live)</span></button>);
  if(k==="skills") return (<button key="skills" onClick={()=>{setSearchTab("skills"); setStorePage("skills");}} style={{background:"#111", color:"white", border: searchTab==="skills" ? "2px solid #D4AF37" : "1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", cursor:"pointer", minHeight:"110px", ...smoothGridStyle}}>🛠️<br/>$KILL$<br/><span style={{fontSize:"11px"}}>({skillsList.length} people)</span></button>);  
  return (<button key="worthhub" onClick={()=>{setSearchTab("worthhub"); setStorePage("worthhub");}} style={{background:"#111", color:"white", border: searchTab==="worthhub" ? "2px solid #D4AF37" : "1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", cursor:"pointer", minHeight:"110px", ...smoothGridStyle}}>👑<br/>Worth Hub<br/><span style={{fontSize:"11px"}}>({worthProof.length})</span></button>);
})}
</div>
<div style={{display:"flex",alignItems:"center",gap:"8px",marginTop:"12px"}}><button onPointerDown={()=>startRotateHold("store", -1)} onPointerUp={stopRotateHold} onPointerLeave={stopRotateHold} onPointerCancel={stopRotateHold} onContextMenu={(e:any)=>e.preventDefault()} style={{...rotateBtnStyle,flex:"0 0 60px",background:"#222",color:"white",border:"2px solid #D4AF37"}}>↺</button><button onClick={()=>{const k=storeOrder[0];const target:any={buyers:["market","market"],sellers:["users","users"],shop:["shop","shop"],statement:["statement","statement"],forsale:["forsale","forsale"],worthhub:["worthhub","worthhub"],jobs:["jobs","jobs"],skills:["skills","skills"]};const v=target[k]||target.worthhub;setSearchTab(v[0]);setStorePage(v[1]);}} style={{flex:1,minWidth:0,background:"#D4AF37",color:"black",border:"none",borderRadius:"12px",padding:"12px 8px",fontWeight:"900",fontSize:"15px"}}>OPEN {String(storeOrder[0]||"worthhub").toUpperCase()}</button><button onPointerDown={()=>startRotateHold("store", 1)} onPointerUp={stopRotateHold} onPointerLeave={stopRotateHold} onPointerCancel={stopRotateHold} onContextMenu={(e:any)=>e.preventDefault()} style={{...rotateBtnStyle,flex:"0 0 60px",background:"#D4AF37",color:"black",border:"none"}}>↻</button></div>
</>)}
{searchTab==="shop" && (<>
<input placeholder="🔍 Search items by name..." value={marketSearch} onChange={e=>setMarketSearch(e.target.value)} style={{width:"100%", background:"#111", border:"1px solid #D4AF37", color:"white", padding:"12px", borderRadius:"12px", marginTop:"12px", marginBottom:"12px"}}/>
<div style={{display:"flex", gap:"8px"}}>
<button onClick={()=>setMarketView("new")} style={{flex:1, background: marketView==="new" ? "#D4AF37" : "#111", color: marketView==="new" ? "black" : "white", padding:"8px", borderRadius:"20px", border:"1px solid #333", fontWeight:"900", fontSize:"12px"}}>⬆️ New $tock</button>
<button onClick={()=>setMarketView("trending")} style={{flex:1, background: marketView==="trending" ? "#D4AF37" : "#111", color: marketView==="trending" ? "black" : "white", padding:"8px", borderRadius:"20px", border:"1px solid #333", fontWeight:"900", fontSize:"12px"}}>👁️ Trending</button>
</div>
</>)}
  {searchTab==="worthhub" && (<div style={{marginTop:"14px"}}>
<div style={{color:"#D4AF37", fontWeight:"900", fontSize:"16px"}}>👑 Worth Hub — Proof, Not Talk</div>
<div style={{color:"#888", fontSize:"11px", marginBottom:"10px"}}>Stream from creator's own Drive. Locked = 30 sec preview. Sub = full stream.</div>
{/* MY PROOF — Add Proof */}
<div style={{background:"#111", border:"1px solid #D4AF37", borderRadius:"16px", padding:"14px", marginBottom:"12px"}}>
<div style={{fontWeight:"900", marginBottom:"8px"}}>+ $how Your Worth</div>
<input placeholder="Title — e.g. My New Beat" value={proofTitle} onChange={e=>setProofTitle(e.target.value)} style={{width:"100%", background:"#222", border:"1px solid #333", color:"white", padding:"10px", borderRadius:"10px", marginBottom:"8px"}}/>
<label style={{width:"100%", background:"#222", padding:"12px", borderRadius:"10px", display:"block", textAlign:"center"}}>📷🎬🎵 Pick from Phone — Photo / Video / Music<input type="file" accept="image/*,video/*,audio/*" style={{display:"none"}} onChange={e=>setProofFile(e.target.files?.[0]||null)} /></label><div>{proofFile ? "Picked: "+proofFile.name : "No file picked yet"}</div>
<div style={{display:"flex", gap:"8px", marginBottom:"8px"}}><select value={proofCat} onChange={e=>setProofCat(e.target.value)} style={{flex:1, background:"#222", color:"white", border:"1px solid #333", padding:"10px", borderRadius:"10px"}}>{["Music","Video","Art","Coding","Bricklayer","Sports","Cooking","Business"].map(c=><option key={c}>{c}</option>)}</select><select value={proofType} onChange={e=>setProofType(e.target.value)} style={{flex:1, background:"#222", color:"white", border:"1px solid #333", padding:"10px", borderRadius:"10px"}}><option value="music">🎵 Music</option><option value="video">🎬 Video</option><option value="photo">📸 Photo / Art</option></select></div>
<label style={{fontSize:"12px", color:"#888"}}><input type="checkbox" checked={proofFree} onChange={e=>setProofFree(e.target.checked)} /> Preview</label>
<button disabled={!!busy} onClick={async()=>{ if(busy) return; setBusy("proof"); try{ await uploadProofFromPhone(); }finally{ setBusy(null); } }} style={{width:"100%", background: busy==="proof" ? "#333" : "#D4AF37", color: busy==="proof" ? "white" : "black", padding:"14px", borderRadius:"12px", border:"none", fontWeight:"900", marginTop:"10px", cursor: busy==="proof" ? "wait" : "pointer"}}>{busy==="proof" ? (<DollarLoader />) : "⬆️ Upload in Worth Hub"}</button>
<div style={{fontSize:"11px", color:"#888", marginTop:"6px"}}>Upload to Drive.</div></div>
{/* ALL PROOF — Vault, all Drives */}
    <div style={{display:"flex", gap:"8px", overflowX:"auto", paddingBottom:"8px"}}>{["All", ...Array.from(new Set(worthProof.map((p:any)=>p.category||"Music")))].map((f:any)=>(<button key={f} onClick={()=>setStoreWorthFolder(f)} style={{whiteSpace:"nowrap", background: storeWorthFolder===f ? "#D4AF37" : "#222", color: storeWorthFolder===f ? "black" : "white", border:"none", padding:"8px 14px", borderRadius:"20px", fontWeight:"900", fontSize:"12px"}}>📁 {f} ({f==="All" ? worthProof.length : worthProof.filter((p:any)=>(p.category||"Music")===f).length})</button>))}</div>
{worthProof.length===0 ? (<div style={{color:"#666", textAlign:"center", background:"#111", padding:"20px", borderRadius:"12px"}}>No proof yet — add your first beat / video / art above</div>) : worthProof.filter((p:any)=> storeWorthFolder==="All" || (p.category||"Music")===storeWorthFolder).map((p:any)=>{ const locked = isLockedPreview(p); const c = worthCounts[p.id] || { views:0, loves:0, likes:0 }; return (<div key={p.id} style={{background:"#111", border:"1px solid #333", borderRadius:"16px", padding:"14px", marginBottom:"10px", display:"flex", gap:"10px", alignItems:"center"}}><div style={{fontSize:"28px"}}>{p.file_type==="video" ? "🎬" : p.file_type==="photo" ? "📸" : "🎵"}</div><div style={{flex:1}}><b>{p.title}</b><div style={{fontSize:"11px", color:"#888"}}>{displayNameOf(p.owner_handle)} • {p.owner_handle} • {p.category} • {locked ? "🔒 Locked — 30 sec preview" : "🔓 Full stream"}</div><div style={{fontSize:"11px", color:"#888", marginTop:"4px"}}>👁 {c.views} • ❤️ {c.loves} • 👍 {c.likes}</div></div><button onClick={()=>openPlayer(p)} style={{background:"#D4AF37", color:"black", padding:"10px 14px", borderRadius:"20px", border:"none", fontWeight:"900"}}>▶️ Play</button></div>); })}
</div>)}
  {searchTab==="market" && (<>
<input placeholder="Search @username..." value={search} onChange={e=>setSearch(e.target.value)} style={{width:"100%", background:"#111", border:"1px solid #D4AF37", color:"white", padding:"12px", borderRadius:"12px", marginTop:"12px", marginBottom:"12px"}}/>
<div style={{display:"flex", gap:"8px"}}>

</div>
</>)}
{searchTab==="users" && (
<input placeholder="Search @username..." value={search} onChange={e=>setSearch(e.target.value)} style={{width:"100%", background:"#111", border:"1px solid #333", color:"white", padding:"12px", borderRadius:"12px", marginTop:"12px", marginBottom:"0px"}}/>
)}
</div>

{searchTab==="users" && (
<div style={{padding:"15px", paddingBottom:"90px"}}>

{filteredProfiles.map((u:any)=>(
<div key={u.handle} style={{display:"flex", gap:"10px", background: u.handle===myHandle ? "#1a1a0a" : "#111", padding:"12px", borderRadius:"12px", marginBottom:"10px", border: u.handle===myHandle ? "1px solid #D4AF37" : "1px solid #333"}}>
<div style={{display:"flex", gap:"10px", flex:1, cursor:"pointer"}} onClick={()=>{ if(u.handle===myHandle){ setView("profile"); } else { loadPublicUser(u); } }}>
<img src={u.avatar} style={{width:"44px", height:"44px", borderRadius:"50%"}}/>
<div style={{flex:1}}><div style={{fontWeight:"bold"}}>{u.name} {u.handle===myHandle && "(You)"}</div><div style={{fontSize:"11px", color:"#888"}}>{u.handle} • {follows.filter(f=>f.following_handle===u.handle).length} followers</div></div>
<div style={{color:"#D4AF37", fontWeight:"bold"}}>${Number(u.total_worth||0).toFixed(2)}</div>
</div>
{u.handle !== myHandle && (<div style={{display:"flex", gap:"6px"}}>{getClout(u.handle,"follow_seller") && (<button onClick={(e)=>{ e.stopPropagation(); handleFollow(u.handle); }} style={{background: follows.some(f=> f.follower_handle===myHandle && f.following_handle===u.handle) ? "#222" : "#D4AF37", color: follows.some(f=> f.follower_handle===myHandle && f.following_handle===u.handle) ? "white" : "black", fontWeight:"900", padding:"6px 12px", borderRadius:"20px", border:"none", fontSize:"11px", cursor:"pointer"}}>{follows.some(f=> f.follower_handle===myHandle && f.following_handle===u.handle) ? "✓ $eller" : "+ Follow $eller"}</button>)}{getClout(u.handle,"follow_buyer") && (<button onClick={(e)=>{ e.stopPropagation(); toggleFollowBuyer(u.handle); }} style={{background: buyerFollows.some(f=> f.follower_handle===myHandle && f.following_handle===u.handle) ? "#00ff88" : "#111", color: buyerFollows.some(f=> f.follower_handle===myHandle && f.following_handle===u.handle) ? "black" : "white", fontWeight:"900", padding:"6px 12px", borderRadius:"20px", border:"1px solid #333", fontSize:"11px", cursor:"pointer"}}>{buyerFollows.some(f=> f.follower_handle===myHandle && f.following_handle===u.handle) ? "✓ Buyer" : "+ Follow Buyer"}</button>)}</div>)}
  {u.handle!==myHandle && <BlockReportBtn u={u} />}
</div>
))}
</div>
)}

{searchTab==="market" && (
<div style={{padding:"15px", paddingBottom:"90px"}}>
<>


<div style={{color:"#00ff88", fontWeight:"900", fontSize:"14px", marginBottom:"12px"}}>🟢 Buyers - People YOU Follow as Buyer</div>
{myBuyerFollowProfiles.filter((u:any)=> (u.handle?.toLowerCase().includes(search.toLowerCase()) || u.display_name?.toLowerCase().includes(search.toLowerCase()) || u.name?.toLowerCase().includes(search.toLowerCase()) || u.email?.toLowerCase().includes(search.toLowerCase()) || u.search_text?.toLowerCase().includes(search.toLowerCase()))).length===0 ? (
<div style={{textAlign:"center", color:"#666", marginTop:"30px", background:"#111", padding:"20px", borderRadius:"12px"}}>No Buyers followed yet<br/><span style={{fontSize:"11px"}}>Tap + Follow Buyer on any profile to add them here</span></div>
) : (
myBuyerFollowProfiles.filter((u:any)=> (u.handle?.toLowerCase().includes(search.toLowerCase()) || u.display_name?.toLowerCase().includes(search.toLowerCase()) || u.name?.toLowerCase().includes(search.toLowerCase()) || u.email?.toLowerCase().includes(search.toLowerCase()) || u.search_text?.toLowerCase().includes(search.toLowerCase()))).map((u:any)=>(
<div key={u.handle} style={{display:"flex", gap:"10px", background:"#111", padding:"12px", borderRadius:"12px", marginBottom:"10px", border:"1px solid #222"}}>
<div style={{display:"flex", gap:"10px", flex:1, cursor:"pointer"}} onClick={()=>{ if(u.handle===myHandle){ setView("profile"); } else { loadPublicUser(u); } }}>
<img src={u.avatar} style={{width:"44px", height:"44px", borderRadius:"50%"}}/>
<div style={{flex:1}}><div style={{fontWeight:"bold"}}>{u.display_name || u.name}</div><div style={{fontSize:"11px", color:"#00ff88"}}>{u.handle} • YOU Follow as Buyer 🟢</div></div>
<div style={{color:"#D4AF37", fontWeight:"bold"}}>${Number(u.total_worth||0).toFixed(2)}</div>
</div>
<button onClick={(e)=>{ e.stopPropagation(); toggleFollowBuyer(u.handle); }} style={{background:"#00ff88", color:"black", fontWeight:"900", padding:"6px 12px", borderRadius:"20px", border:"none", fontSize:"11px", cursor:"pointer", alignSelf:"center"}}>✓ Buyer</button>
  {u.handle!==myHandle && <BlockReportBtn u={u} />}
</div>
))
)}
</>
</div>
)}

{searchTab==="shop" && (
<div style={{padding:"15px", paddingBottom:"90px"}}>

<div style={{display:"grid", gridTemplateColumns:"1fr 1fr", gap:"10px"}}>
{displayMarketItems.map((p:any)=>{
  const owner = profiles.find(pr=> pr.handle===p.user_handle || pr.handle===p.owner_handle || (pr.email===p.owner_email && String(p.owner_email||"").includes("@") && String(p.owner_email||"").includes(".")));
  const isMine = p.owner_handle===myHandle || (p.owner_email===email && String(p.owner_email||"").includes("@") && String(p.owner_email||"").includes("."));
  return (
  <div key={p.id} onClick={()=>{ setImageZoom(1); const ownerProfile = profiles.find(pr=> pr.handle===p.user_handle || pr.handle===p.owner_handle || (pr.email===p.owner_email && String(p.owner_email||"").includes("@") && String(p.owner_email||"").includes("."))); const ownerHandle = ownerProfile?.handle || p.owner_handle || p.owner_email; openImageModal(p.img, {id:p.id, img:p.img, price:p.price, title:p.title, owner_email:p.owner_email, owner_handle: ownerHandle, isMine: p.owner_handle===myHandle || (p.owner_email===email && String(p.owner_email||"").includes("@") && String(p.owner_email||"").includes(".")), status:p.status, ad_expires_at:p.ad_expires_at, adExpiresAt:p.ad_expires_at}); }} style={{background:"#111", borderRadius:"14px", overflow:"hidden", border: "1px solid #2a2a2a", cursor:"pointer", position:"relative", height:"220px"}}>
<img src={p.img} style={{position:"absolute", inset:0, width:"100%", height:"100%", objectFit:"cover"}}/>
<div style={{position:"absolute", inset:0, background:"linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.3) 35%, transparent 55%)"}}/>
<div style={{position:"absolute", bottom:"6px", left:"6px", background:"rgba(0,0,0,0.7)", color:"#D4AF37", fontSize:"10px", fontWeight:"900", padding:"3px 6px", borderRadius:"10px", zIndex:2}}>${Number(p.price).toFixed(2)}</div>
{getAdExpiry(p) && <div style={{position:"absolute", top:"28px", left:"6px", background: isAdExpired(p) ? "#ff4444" : "rgba(0,0,0,0.75)", color:"white", fontSize:"9px", fontWeight:"900", padding:"3px 6px", borderRadius:"10px", zIndex:2}}>⏳ {formatAdLeft(p)}</div>}
<div style={{position:"absolute", top:"6px", right:"6px", background:"rgba(0,0,0,0.7)", color:"white", fontSize:"9px", fontWeight:"900", padding:"3px 6px", borderRadius:"10px", zIndex:2}}>👁️ {p.views || 0}</div>

<div style={{position:"absolute", bottom:0, left:0, right:0, padding:"10px 8px 8px", zIndex:3}}>
<div style={{fontSize:"12px", fontWeight:"bold", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis", color:"white", textShadow:"0 1px 3px black"}}>{p.title}</div>
<div style={{fontSize:"10px", color:"#ccc"}}>{owner ? owner.handle : p.owner_email?.split("@")[0]} • Tap to zoom 🔍</div>
<div style={{fontSize:"10px", color:"#D4AF37"}}>📍 {p.city_display || owner?.city_display || owner?.location || "No city"}</div>
{isMine && (
<div style={{display:"flex", gap:"4px", marginTop:"6px"}}>
<button disabled={!!busy} onClick={async(e)=>{e.stopPropagation();if(busy)return;setBusy("assetList");try{if(assetsFull){alert("Your assets is full (12/12)");return;}if(!confirm("Sent to Assets? 📦"))return;await setProductStatusDirect(p.id,"not_for_sale");}finally{setBusy(null);}}} style={{flex:1, background:"#FF7A00", color:"black", border:"none", borderRadius:"6px", padding:"5px 2px", fontSize:"9px", fontWeight:"900"}}>{busy==="assetList" ? (<DollarLoader />) : "📦 A$$ET$"}</button>
<button onClick={(e)=>{ e.stopPropagation(); if(!confirm("Waiting for buyer? ⏳")) return; setProductStatus(p.id, "pending"); }} style={{flex:1, background: p.status==="pending" ? "#FF3B30" : "#222", color:"white", border:"none", borderRadius:"6px", padding:"5px 2px", fontSize:"9px", fontWeight:"900"}}>⏳ Pending</button>
</div>
)}
</div>
</div>
  );
})}
</div>
</div>
  )}
    {searchTab==="statement" && (<div style={{padding:"15px", paddingBottom:"90px"}}>
<div style={{marginTop:"16px", border:"1px solid #333", borderRadius:"12px", padding:"14px"}}>
<div style={{display:"flex", justifyContent:"space-between"}}><div><div style={{color:"#aaa", fontSize:"11px"}}>$HOP TOTAL SOLD - $LIP ONLY</div><div style={{color:"white", fontSize:"32px", fontWeight:"900"}}>R{shopTotal.toFixed(2)}</div></div><div style={{fontSize:"11px", color:"#888", textAlign:"right"}}>Private • Separate<br/>NOT in Net Worth / Rand<br/>Auto-deletes after 3 days</div></div>
<div style={{color:"#666", fontSize:"12px", marginTop:"10px"}}>Each row = 1 SOLD item • TEXT ONLY, NO PIC • Delete 1 slip = total drops</div>
{shopRows.length===0 && <div style={{color:"#666", textAlign:"center", padding:"20px"}}>No sold items yet. $0LD! items listed here.</div>}
{shopRows.map((r:any)=>(
<div key={r.id} style={{background:"#0a0a0a", padding:"12px", borderRadius:"12px", border:"1px solid #333", marginBottom:"8px"}}>
<div style={{textAlign:"center", color:"#D4AF37", fontWeight:"900", fontSize:"13px", letterSpacing:"2px"}}>🧾 $IM $LIP</div>
<div style={{display:"flex", justifyContent:"space-between", marginTop:"6px"}}><div style={{fontWeight:"900"}}>{r.item_title}</div><div style={{fontWeight:"900", color:"#D4AF37"}}>R{Number(r.amount||0).toFixed(2)}</div></div>
<div style={{fontSize:"11px", color:"#888", marginTop:"4px", lineHeight:"1.6"}}>📅 {new Date(r.created_at).toLocaleString()}<br/>👤 Seller: {r.seller_name || displayNameOf(r.seller_handle)} ({r.seller_handle})<br/>🛒 Buyer: {r.buyer_name || r.buyer_handle || "No buyer yet"}<br/>⏳ Auto-deletes: {r.expires_at ? new Date(r.expires_at).toLocaleString() : "3 days after sale"}</div>
<div style={{display:"flex", gap:"6px", marginTop:"8px"}}><button onClick={()=>{ const txt = "SIM $LIP\n\nItem: " + r.item + "\nPrice: R" + Number(r.amount||0).toFixed(2) + "\nDate: " + new Date(r.created_at).toLocaleString() + "\nSeller: " + (r.seller_name || "") + " (" + (r.seller_handle || r.seller_handle) + ")\nBuyer: " + (r.buyer_name || r.buyer_handle || "No buyer yet") + "\n\n$IM - Proof of Sale"; const w = window.open("", "_blank"); if(w){ w.document.write("<pre style='font-family:monospace;font-size:16px;white-space:pre-wrap'>" + txt + "</pre>"); w.document.close(); w.print(); } }} style={{flex:1, background:"#D4AF37", border:"none", padding:"10px", borderRadius:"10px", fontWeight:"900"}}>📄 PDF</button><button onClick={()=>{ const buyerProf = profiles.find((p:any)=>p.handle===r.buyer_handle); const toEmail = buyerProf?.email || ""; const subject = encodeURIComponent("SIM $LIP - " + r.item_title); const body = encodeURIComponent("SIM $LIP\n\nItem: " + r.item_title + "\nPrice: R" + Number(r.amount||0).toFixed(2) + "\nDate: " + new Date(r.created_at).toLocaleString() + "\nSeller: " + (r.seller_name || "") + " (" + (r.seller_handle || r.handle) + ")\nBuyer: " + (r.buyer_name || r.buyer_handle || "") + "\n\n$IM - Proof of Sale"); window.location.href = "mailto:" + toEmail + "?subject=" + subject + "&body=" + body; }} style={{flex:1, background:"#222", color:"white", border:"1px solid #333", padding:"10px", borderRadius:"10px", fontWeight:"900"}}>📧 Email Buyer</button><button onClick={()=>setShopBuyer(r)} style={{flex:1, background:"#222", color:"white", border:"1px solid #333", padding:"10px", borderRadius:"10px", fontWeight:"900"}}>Choose Buyer</button><button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("deleteSlip");try{await deleteShopRow(r.id);}finally{setBusy(null);}}} style={{flex:1, background:"#222", color:"#ff6666", border:"1px solid #ff4444", padding:"10px", borderRadius:"10px", fontWeight:"900"}}>{busy==="deleteSlip" ? (<DollarLoader />) : "🗑️ Delete Slip"}</button></div>
</div>))}
</div>
</div>)}

    {searchTab==="forsale" && storePage==="forsale" && (<div style={{padding:"15px", paddingBottom:"90px"}}><div style={{color:"#D4AF37", fontWeight:"900", marginBottom:"12px"}}>🏷️ $TOCK$ — Pick from phone</div><div style={{display:"grid", gridTemplateColumns:"1fr 1fr", gap:"12px"}}>
      {(bancTab==="private" ? splitAssets(products).privateAssets : splitAssets(products).forSale).map((p)=>(
        <div key={p.id} onClick={()=>openImageModal(p.img, {id:p.id, img:p.img, price:p.price, title:p.title, owner_email:email, isMine:true, status:p.status, ad_expires_at:p.ad_expires_at, adExpiresAt:p.ad_expires_at})} style={{background:"#111", borderRadius:"14px", overflow:"hidden", border: p.status==="pending" ? "1px solid #ff4444" : p.status==="not_for_sale" ? "1px solid #555" : "1px solid #2a2a2a", position:"relative", height:"220px", cursor:"pointer"}}>
          <img src={p.img} style={{position:"absolute", inset:0, width:"100%", height:"100%", objectFit:"cover", filter: p.status==="pending" ? "grayscale(60%)" : "none"}}/>
          <div style={{position:"absolute", inset:0, background:"linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.3) 35%, transparent 55%)", pointerEvents:"none"}}/>
          <div style={{position:"absolute", top:"6px", left:"6px", background: getStatusBadge(p.status).bg, color: getStatusBadge(p.status).color, fontSize:"7px", fontWeight:"900", padding:"2px 5px", borderRadius:"10px", border:"1px solid currentColor", zIndex:2, pointerEvents:"none"}}>{getStatusBadge(p.status).text}</div>
          {getAdExpiry(p) && <div style={{position:"absolute", top:"26px", left:"6px", background: isAdExpired(p) ? "#ff4444" : "rgba(0,0,0,0.75)", color:"white", fontSize:"9px", fontWeight:"900", padding:"3px 6px", borderRadius:"10px", zIndex:2}}>⏳ {formatAdLeft(p)}</div>}
{isAdExpired(p) && <div onClick={(e)=>{ e.stopPropagation(); setAdExpiredChoiceId(p.id); }} style={{position:"absolute", bottom:"62px", left:"6px", right:"6px", background:"#ff4444", color:"white", fontSize:"10px", fontWeight:"900", padding:"8px", borderRadius:"8px", textAlign:"center", zIndex:5, cursor:"pointer"}}>⏰ AD EXPIRED - Tap: Delete or Re-post</div>}
          
          <div style={{position:"absolute", bottom:0, left:0, right:0, padding:"10px 8px 8px", zIndex:3}}>
                        <div style={{fontSize:"12px", fontWeight:"bold", color:"white", textShadow:"0 1px 3px black", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis"}}>{p.title}</div>
                        <div style={{fontWeight:"900", fontSize:"12px", color: p.status==="pending.." ? "#FFA500" : p.status==="not_for_sale" ? "#888" : "#D4AF37", textShadow:"0 1px 3px black"}}>$ {Number(p.price).toFixed(2)}</div>
            <div style={{display:"flex", gap:"3px", marginTop:"6px"}}>
              <button disabled={!!busy} onClick={async(e)=>{e.stopPropagation();if(busy)return;setBusy("assetGrid");try{if(assetsFull){alert("Assets full (12/12) — delete or $ell one");return;}if(!confirm("Send To Your A$$ET$? 📦"))return;await setProductStatusDirect(p.id,"not_for_sale");}finally{setBusy(null);}}} style={{flex:1, background:"#FF7A00", color:"black", border:"none", borderRadius:"6px", padding:"4px 2px", fontSize:"8px", fontWeight:"900"}}>{busy==="assetGrid" ? (<DollarLoader />) : "📦 A$$ET$"}</button>
              <button onClick={(e)=>{e.stopPropagation(); if(!confirm("Waiting for buyer? ⏳")) return; setProductStatus(p.id, "pending")}} style={{flex:1, background: p.status==="pending" ? "#FF3B30" : "#222", color:"white", border:"none", borderRadius:"6px", padding:"4px 2px", fontSize:"8px", fontWeight:"900"}}>⏳ Pending</button>
              <button onClick={(e)=>{e.stopPropagation(); setDeleteTargetId(p.id); setShowSoldConfirm(true);}} style={{flex:1, background:"#000000", color:"white", border:"1px solid white", borderRadius:"6px", padding:"4px 2px", fontSize:"8px", fontWeight:"900"}}>$OLD!❌</button>
            </div>
          </div>
        </div>
      ))}
      <div onClick={async()=>{ if(busy) return; setBusy("add"); try{ await addProduct(); }finally{ setBusy(null); } }} style={{background:"#0a0a0a", border:"2px dashed #D4AF37", borderRadius:"14px", height:"220px", display:"flex", alignItems:"center", justifyContent:"center", cursor: busy==="add" ? "wait" : "pointer"}}>{busy==="add" ? (<DollarLoader />) : "+ Add"}</div>
        </div></div>)}
     {/* ===== 💼 JOB$ PAGE - PUBLIC LIVE FEED - STICKY HEADER + STICKY SEARCH ===== */}
    {searchTab==="jobs" && storePage==="jobs" && (
    <div>
      <div style={{position:"sticky", top:0, zIndex:30, background:"#0a0a0a", padding:"15px", borderBottom:"1px solid #222"}}>
        <div style={{display:"flex", justifyContent:"space-between", alignItems:"center"}}><div style={{fontWeight:"900", color:"#D4AF37", fontSize:"18px"}}>💼 Job Li$t</div><div style={{fontSize:"11px", color:"#888"}}>{filteredJobs.length} live • 7 days only</div></div>
        <input placeholder="🔍 Search position, company, location, salary..." value={jobSearch} onChange={e=>setJobSearch(e.target.value)} style={{width:"100%", background:"#111", border:"1px solid #D4AF37", color:"white", padding:"12px", borderRadius:"12px", marginTop:"10px", boxSizing:"border-box"}} />
        <div style={{display:"flex", gap:"6px", overflowX:"auto", marginTop:"10px", paddingBottom:"2px"}}>{JOB_CATS.map((c:any)=>(<button key={c} onClick={()=>setJobCat(c)} style={{whiteSpace:"nowrap", background: jobCat===c ? "#D4AF37" : "#222", color: jobCat===c ? "black" : "white", border:"none", padding:"7px 12px", borderRadius:"20px", fontWeight:"900", fontSize:"11px"}}>{c}</button>))}</div>
      </div>
      <div style={{padding:"15px", paddingBottom:"90px"}}>
        <button onClick={()=>{ if(myJobBlocked){ alert("⛔ You already posted this week.\nWait " + myJobWaitDays + " day(s)."); return; } setShowJobForm(!showJobForm); }} style={{width:"100%", background:"#D4AF37", color:"black", padding:"14px", borderRadius:"12px", border:"none", fontWeight:"900", marginBottom:"12px"}}>{showJobForm ? "✕ Close Form" : "＋ Add Li$ting — PO$T A JOB"}</button>
        {myJobBlocked && (<div style={{background:"#111", border:"1px solid #D4AF37", borderRadius:"14px", padding:"14px", marginBottom:"12px"}}><div style={{fontWeight:"900", color:"#D4AF37"}}>⛔ You already posted this week</div><div style={{fontSize:"12px", color:"#aaa", marginTop:"4px"}}>{myJob ? "Your job: " + myJob.position + " @ " + myJob.company + " • Expires in " + jobDaysLeft(myJob) + " day(s)" : "Wait " + myJobWaitDays + " more day(s)."}<br/>NO edit — Delete only.</div></div>)}
        {showJobForm && !myJobBlocked && (<div style={{background:"#0a0a0a", border:"1px solid #333", borderRadius:"16px", padding:"14px", marginBottom:"14px"}}>
          <div style={jobLabel}>COMPANY *</div><input placeholder="e.g. SIM Worth (Pty) Ltd" value={jobForm.company} onChange={e=>jobSet("company", e.target.value)} style={jobInput} />
          <div style={jobLabel}>LOCATION *</div><input placeholder="e.g. Bloemfontein, Free State" value={jobForm.location} onChange={e=>jobSet("location", e.target.value)} style={jobInput} />
          <div style={jobLabel}>POSITION *</div><input placeholder="e.g. Admin / Cashier / Driver" value={jobForm.position} onChange={e=>jobSet("position", e.target.value)} style={jobInput} />
          <div style={jobLabel}>CATEGORY *</div><select value={jobForm.category} onChange={e=>jobSet("category", e.target.value)} style={jobInput}>{SKILL_CATS.filter((c:any)=>c!=="All").map((c:any)=>(<option key={c} value={c}>{c}</option>))}</select>
          <div style={jobLabel}>JOB TYPE *</div><select value={jobForm.type} onChange={e=>jobSet("type", e.target.value)} style={jobInput}><option>Full-time</option><option>Part-time</option><option>Contract</option><option>Once-off</option></select>
          <div style={jobLabel}>$ALARY *</div><input placeholder="e.g. R5000 / month or R150 / day" value={jobForm.salary} onChange={e=>jobSet("salary", e.target.value)} style={jobInput} />
          <div style={jobLabel}>REQUIREMENTS *</div><textarea placeholder="e.g. Grade 12, 2 years experience, Driver licence" value={jobForm.requirements} onChange={e=>jobSet("requirements", e.target.value)} style={{...jobInput, minHeight:"80px"}} />
          <div style={jobLabel}>EMAIL TO APPLY *</div><input placeholder="jobs@company.co.za" value={jobForm.email} onChange={e=>jobSet("email", e.target.value)} style={jobInput} />
          <div style={jobLabel}>PHONE / WHATSAPP</div><input placeholder="e.g. 082 123 4567" value={jobForm.phone} onChange={e=>jobSet("phone", e.target.value)} style={jobInput} />
          <div style={jobLabel}>JOB DESCRIPTION</div><textarea placeholder="What will they do? Hours? Start date?" value={jobForm.description} onChange={e=>jobSet("description", e.target.value)} style={{...jobInput, minHeight:"80px"}} />
          <div style={{fontSize:"11px", color:"#ff4444", fontWeight:"900", marginBottom:"10px"}}>⚠️ CHECK BEFORE YOU POST — NO EDIT AFTER POST. Expires in 7 days.</div>
          <button disabled={!!busy} onClick={async()=>{ if(busy) return; setBusy("job"); try{ await postJob(); }finally{ setBusy(null); } }} style={{width:"100%", background: busy==="job" ? "#333" : "#D4AF37", color: busy==="job" ? "white" : "black", padding:"14px", borderRadius:"12px", border:"none", fontWeight:"900", cursor: busy==="job" ? "wait" : "pointer"}}>{busy==="job" ? (<DollarLoader />) : "✅ PO$T JOB"}</button>
        </div>)}
        {filteredJobs.length===0 && <div style={{textAlign:"center", color:"#666", padding:"30px"}}>No jobs yet bro.<br/>Be the first to post 💼</div>}
        {filteredJobs.map((j:any)=>(<div key={j.id} style={{background:"#111", border: j.handle===myHandle ? "2px solid #D4AF37" : "1px solid #333", borderRadius:"16px", padding:"14px", marginBottom:"10px"}}>
          <div style={{display:"flex", justifyContent:"space-between"}}><b style={{fontSize:"16px"}}>{j.position}</b><span style={{fontSize:"11px", background:"#ff4444", color:"white", padding:"3px 8px", borderRadius:"20px", fontWeight:"900"}}>⏳ {jobDaysLeft(j)}d left</span></div>
          <div style={{fontSize:"13px", color:"#D4AF37", fontWeight:"900", marginTop:"4px"}}>{j.company} • {j.type}</div>
          <div style={{fontSize:"12px", color:"#aaa", marginTop:"6px"}}>📍 {j.location} • 🏷️ {j.category}<br/>💰 $alary: {j.salary}<br/>📋 Requirements: {j.requirements}<br/>{j.description ? "📝 " + j.description + "\n" : ""}📧 {j.email}{j.phone ? " • 📞 " + j.phone : ""}</div>
          <div style={{fontSize:"11px", color:"#888", marginTop:"8px"}}>Posted by {j.name} ({j.handle}) • {new Date(j.created_at).toLocaleDateString()}</div>
          {j.handle===myHandle && <button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("deleteJob");try{await deleteJob(j.id);}finally{setBusy(null);}}} style={{width:"100%", background:"#ff4444", color:"white", padding:"10px", borderRadius:"10px", border:"none", fontWeight:"900", marginTop:"10px"}}>{busy==="deleteJob" ? (<DollarLoader />) : "🗑️ Delete My Job"}</button>}
        </div>))}
      </div>
    </div>)}
    {/* ===== 🛠️ $KILL$ / EXPERIENCE PAGE - PUBLIC LIVE FEED - STICKY HEADER + STICKY SEARCH ===== */}
    {searchTab==="skills" && storePage==="skills" && (
    <div>
      <div style={{position:"sticky", top:0, zIndex:30, background:"#0a0a0a", padding:"15px", borderBottom:"1px solid #222"}}>
        <div style={{display:"flex", justifyContent:"space-between", alignItems:"center"}}><div style={{fontWeight:"900", color:"#D4AF37", fontSize:"18px"}}>🛠️ $KILL$ Li$t</div><div style={{fontSize:"11px", color:"#888"}}>{filteredSkills.length} people • No expiry</div></div>
        <input placeholder="🔍 Search admin, manager, plumber, cleaner, certificate, experience..." value={skillSearch} onChange={e=>setSkillSearch(e.target.value)} style={{width:"100%", background:"#111", border:"1px solid #D4AF37", color:"white", padding:"12px", borderRadius:"12px", marginTop:"10px", boxSizing:"border-box"}} />
        <div style={{display:"flex", gap:"6px", overflowX:"auto", marginTop:"10px", paddingBottom:"2px"}}>{SKILL_CATS.map((c:any)=>(<button key={c} onClick={()=>setSkillCat(c)} style={{whiteSpace:"nowrap", background: skillCat===c ? "#D4AF37" : "#222", color: skillCat===c ? "black" : "white", border:"none", padding:"7px 12px", borderRadius:"20px", fontWeight:"900", fontSize:"11px"}}>{c}</button>))}</div>
      </div>
      <div style={{padding:"15px", paddingBottom:"90px"}}>
        {mySkill ? (
          <>
            <button onClick={startEditSkill} style={{width:"100%", background:"#D4AF37", color:"black", padding:"14px", borderRadius:"12px", border:"none", fontWeight:"900", marginBottom:"12px"}}>✏️ Edit My Li$ting — {mySkill.category} • {mySkill.location}</button>
            <div style={{background:"#111", border:"1px solid #D4AF37", borderRadius:"14px", padding:"14px", marginBottom:"12px"}}><div style={{fontWeight:"900", color:"#D4AF37"}}>✅ Your $KILL$ is live</div><div style={{fontSize:"12px", color:"#aaa", marginTop:"4px"}}>Tap EDIT LI$TING to make changes.<br/>Everyone .</div></div>
          </>
        ) : (
          <button onClick={()=>setShowSkillForm(!showSkillForm)} style={{width:"100%", background:"#D4AF37", color:"black", padding:"14px", borderRadius:"12px", border:"none", fontWeight:"900", marginBottom:"12px"}}>{showSkillForm ? "✕ Close Form" : "＋ Add Li$ting — LI$T MY $KILL$"}</button>
        )}
        {showSkillForm && (<div style={{background:"#0a0a0a", border:"1px solid #333", borderRadius:"16px", padding:"14px", marginBottom:"14px"}}>
          {editingSkillId && <div style={{fontSize:"12px", color:"#D4AF37", fontWeight:"900", marginBottom:"10px"}}>✏️ EDIT YOUR LI$TING.</div>}
          <div style={jobLabel}>CATEGORY * — WHAT WORK DO YOU WANT?</div><select value={skillForm.category} onChange={e=>skillSet("category", e.target.value)} style={jobInput}>{SKILL_CATS.filter((c:any)=>c!=="All").map((c:any)=>(<option key={c} value={c}>{c}</option>))}</select>
          <div style={jobLabel}>HIGHEST GRADE *</div><input placeholder="e.g. Grade 12 / Grade 10" value={skillForm.highestGrade} onChange={e=>skillSet("highestGrade", e.target.value)} style={jobInput} />
          <div style={jobLabel}>SCHOOL PASSES</div><input placeholder="e.g. Maths, English, Life Science" value={skillForm.schoolPasses} onChange={e=>skillSet("schoolPasses", e.target.value)} style={jobInput} />
          <div style={jobLabel}>COLLEGE</div><input placeholder="e.g. TVET College Bloemfontein — N4 Electrical" value={skillForm.college} onChange={e=>skillSet("college", e.target.value)} style={jobInput} />
          <div style={jobLabel}>UNIVERSITY</div><input placeholder="e.g. UFS — BCom" value={skillForm.university} onChange={e=>skillSet("university", e.target.value)} style={jobInput} />
          <div style={jobLabel}>DEGREE / DIPLOMA</div><input placeholder="e.g. Diploma in IT / Degree in Accounting / None" value={skillForm.degree} onChange={e=>skillSet("degree", e.target.value)} style={jobInput} />
          <div style={jobLabel}>YEARS EXPERIENCE</div><input placeholder="e.g. 5 years" value={skillForm.experienceYears} onChange={e=>skillSet("experienceYears", e.target.value)} style={jobInput} />
          <div style={jobLabel}>EXPERIENCE * — WHERE DID YOU WORK?</div><textarea placeholder="e.g. 3 years Admin at ABC, 2 years Cashier at Shoprite" value={skillForm.experience} onChange={e=>skillSet("experience", e.target.value)} style={{...jobInput, minHeight:"80px"}} />
          <div style={jobLabel}>CERTIFICATES *</div><textarea placeholder="e.g. First Aid, Forklift, Computer, Plumbing Trade Test, Security PSIRA" value={skillForm.certificates} onChange={e=>skillSet("certificates", e.target.value)} style={{...jobInput, minHeight:"70px"}} />
          <div style={jobLabel}>LOCATION *</div><input placeholder="e.g. Bloemfontein, Heidedal" value={skillForm.location} onChange={e=>skillSet("location", e.target.value)} style={jobInput} />
          <div style={jobLabel}>DRIVER LICENCE</div><select value={skillForm.licence} onChange={e=>skillSet("licence", e.target.value)} style={jobInput}><option>No</option><option>Code 8 / B</option><option>Code 10 / C1</option><option>Code 14 / EC</option><option>Learners</option></select>
          <div style={jobLabel}>EMAIL *</div><input placeholder="you@gmail.com" value={skillForm.email} onChange={e=>skillSet("email", e.target.value)} style={jobInput} />
          <div style={jobLabel}>PHONE / WHATSAPP</div><input placeholder="e.g. 082 123 4567" value={skillForm.phone} onChange={e=>skillSet("phone", e.target.value)} style={jobInput} />
          <div style={jobLabel}>ABOUT ME</div><textarea placeholder="e.g. Hard worker, on time, can start now" value={skillForm.about} onChange={e=>skillSet("about", e.target.value)} style={{...jobInput, minHeight:"60px"}} />
          <button disabled={!!busy} onClick={async()=>{ if(busy) return; setBusy("skill"); try{ await postSkill(); }finally{ setBusy(null); } }} style={{width:"100%", background: busy==="skill" ? "#333" : "#D4AF37", color: busy==="skill" ? "white" : "black", padding:"14px", borderRadius:"12px", border:"none", fontWeight:"900", cursor: busy==="skill" ? "wait" : "pointer"}}>{busy==="skill" ? (<DollarLoader />) : (editingSkillId ? "💾 SAVE EDITED $KILL$" : "✅ LI$T MY $KILL$")}</button>
        </div>)}
        {filteredSkills.length===0 && <div style={{textAlign:"center", color:"#666", padding:"30px"}}>No $KILL$ yet.<br/>list YOUR$ Now 🛠️</div>}
        {filteredSkills.map((s:any)=>(<div key={s.id} style={{background:"#111", border: s.handle===myHandle ? "2px solid #D4AF37" : "1px solid #333", borderRadius:"16px", padding:"14px", marginBottom:"10px"}}>
          <div style={{display:"flex", justifyContent:"space-between"}}><b style={{fontSize:"16px"}}>{s.name}</b><span style={{fontSize:"11px", background:"#D4AF37", color:"black", padding:"3px 8px", borderRadius:"20px", fontWeight:"900"}}>{s.category}</span></div>
          <div style={{fontSize:"12px", color:"#888", marginTop:"2px"}}>{s.handle} • 📍 {s.location}</div>
          <div style={{fontSize:"12px", color:"#aaa", marginTop:"8px", lineHeight:"1.6"}}>🎓 Highest Grade: {s.highestGrade}<br/>{s.schoolPasses ? "📚 Passes: " + s.schoolPasses + "\n" : ""}{s.college ? "🏫 College: " + s.college + "\n" : ""}{s.university ? "🎓 University: " + s.university + "\n" : ""}{s.degree ? "📜 Degree / Diploma: " + s.degree + "\n" : ""}💼 Experience: {s.experienceYears ? s.experienceYears + " — " : ""}{s.experience}<br/>🏆 Certificates: {s.certificates}<br/>🚗 Driver Licence: {s.licence}<br/>{s.about ? "👤 " + s.about + "\n" : ""}📧 {s.email}{s.phone ? " • 📞 " + s.phone : ""}</div>
          {s.handle===myHandle && <button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("deleteSkill");try{await deleteSkill(s.id);}finally{setBusy(null);}}} style={{width:"100%", background:"#ff4444", color:"white", padding:"10px", borderRadius:"10px", border:"none", fontWeight:"900", marginTop:"10px"}}>{busy==="deleteSkill" ? (<DollarLoader />) : "🗑️ Delete My $KILL$"}</button>}
        </div>))}
      </div>
    </div>)} 
</div>
)}
  {view==="notifications" && (
<div style={{padding:"12px", paddingBottom:"90px"}}>
  <div style={{display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:"12px"}}>
    <div style={{fontWeight:"900", fontSize:"20px", color:"#D4AF37"}}>🔔 Notifications</div>
    <div onClick={()=>setView("profile")} style={{cursor:"pointer", color:"#888"}}>← Back</div>
  </div>
  <div style={{display:"flex", gap:"8px", marginBottom:"12px"}}>
    {(["all","follow","offer","message","squat"] as any[]).map((t:any)=>(
      <button key={t} onClick={()=>setNotifFilter(t)} style={{flex:1, padding:"8px", borderRadius:"20px", border:"1px solid #333", background: notifFilter===t ? "#D4AF37" : "#111", color: notifFilter===t ? "black" : "white", fontWeight:"900", fontSize:"11px"}}>{t.toUpperCase()}</button>
    ))}
  </div>
  {shownNotifs.length===0 && <div style={{textAlign:"center", color:"#666", marginTop:"40px"}}>No notifications yet 🔔<br/>New followers, offers & messages will show here.</div>}
  {shownNotifs.map((n:any)=>(
    <div key={n.id} onClick={()=>{ if(n.type==="squat"){ openQuadFromNotif(n.sqat_id, n.sqat_post_id); } else { loadPublicUser(profiles.find((p:any)=>p.handle===n.handle) || {handle:n.handle}); } }} style={{display:"flex", gap:"10px", background:"#111", padding:"12px", borderRadius:"12px", marginBottom:"8px", border:"1px solid #222", cursor:"pointer"}}>
      <div style={{fontSize:"22px"}}>{n.icon}</div>
      <div style={{flex:1}}>
        <div style={{fontSize:"13px", color:"white"}}>{n.text}</div>
        <div style={{fontSize:"10px", color:"#666"}}>{n.time ? new Date(n.time).toLocaleString() : ""} • Tap to view</div>
      </div>
    </div>
  ))}
</div>
)}
{view==="feed" && (
<div>
{/* STICKY HEADER - title + refresh + search NEVER scroll */}
<div style={{padding:"15px", borderBottom:"1px solid #222", background:"#0a0a0a", position:"sticky", top:0, zIndex:30}}>
<h2 style={{color:"#D4AF37", margin:0, fontWeight:"900"}}>🏆 W0RTH 👑 LI$T 🏆</h2>
<div style={{display:"flex", gap:"8px", marginTop:"8px", alignItems:"center"}}>
<div onClick={loadFeed} style={{background: isMarketRefreshing ? "#0a84ff" : "#D4AF37", padding:"8px 12px", borderRadius:"20px", fontSize:"11px", color: isMarketRefreshing ? "white" : "black", fontWeight:"900", cursor:"pointer", whiteSpace:"nowrap"}}>{isMarketRefreshing ? "↻ Syncing Live..." : "↻ Refresh Real-Time"}</div>
<input placeholder="🔍 Search name or @handle..." value={worthSearch} onChange={e=>setWorthSearch(e.target.value)} style={{flex:1, minWidth:0, boxSizing:"border-box", background:"#111", border:"1px solid #D4AF37", color:"white", padding:"10px 12px", borderRadius:"20px", fontSize:"13px"}}/>
{worthSearch && <div onClick={()=>setWorthSearch("")} style={{color:"#D4AF37", fontWeight:"900", cursor:"pointer", fontSize:"16px"}}>✕</div>}
</div>
</div>
<div style={{padding:"12px", paddingBottom:"90px"}}>
{profiles.filter((p:any)=>!isHidden(p.handle)).map((p:any)=>({ ...p, followersCount: follows.filter((f:any)=> f.following_handle===p.handle).length })).sort((a:any,b:any)=> b.followersCount - a.followersCount).map((u:any, idx:number)=>({ ...u, rank: idx+1 })).filter((u:any)=> worthSearch==="" || (u.display_name||"").toLowerCase().includes(worthSearch.toLowerCase()) || (u.name||"").toLowerCase().includes(worthSearch.toLowerCase()) || (u.handle||"").toLowerCase().includes(worthSearch.toLowerCase()) || (u.email||"").toLowerCase().includes(worthSearch.toLowerCase()) || (u.search_text||"").toLowerCase().includes(worthSearch.toLowerCase())).map((u:any)=>(
<div key={u.handle} onClick={()=>{ if(u.handle===myHandle){ setView("profile"); } else { loadPublicUser(u); } }} style={{ display:"flex", gap:"12px", background:"#0f0f0f", padding:"14px", borderRadius:"14px", marginBottom:"10px", border:"1px solid #222", cursor:"pointer", alignItems:"center"}}>
<div style={{ width:"32px", height:"32px", borderRadius:"50%", display:"flex", alignItems:"center", justifyContent:"center", background: u.rank===1 ? "#D4AF37" : "#222", color: u.rank===1 ? "black" : "white", fontWeight:"900"}}>{u.rank===1 ? "👑" : `#${u.rank}`}</div>
<img src={u.avatar} style={{width:"48px", height:"48px", borderRadius:"50%", objectFit:"cover"}}/>
<div style={{flex:1, minWidth:0}}><div style={{fontWeight:"900", display:"flex", gap:"6px", alignItems:"center", flexWrap:"wrap"}}>{u.display_name || u.name} <span style={{background: getProfileBadge(u.profile_status).bg, color: getProfileBadge(u.profile_status).color, fontSize:"7px", padding:"2px 5px", borderRadius:"10px"}}>{getProfileBadge(u.profile_status).text}</span></div><div style={{fontSize:"11px", color:"#888"}}>{u.handle} • {u.followersCount} followers</div></div>
  {u.handle!==myHandle && <BlockReportBtn u={u} />}
<div style={{textAlign:"right", minWidth:"78px"}}>
<div style={{color:"#D4AF37", fontWeight:"900", fontSize:"13px"}}>R {Number(feedProducts.filter((p:any)=> (p.owner_handle===u.handle || p.owner_email===u.email) && p.status!=="sold").reduce((s:any,p:any)=> s+Number(p.price||0),0)).toFixed(2)} $IM</div>
<div style={{color:"#888", fontSize:"10px", fontWeight:"700"}}>Net $ {(Number(feedProducts.filter((p:any)=> (p.owner_handle===u.handle || p.owner_email===u.email) && p.status!=="sold").reduce((s:any,p:any)=> s+Number(p.price||0),0)) / Number(zarRate||17.41)).toFixed(2)}</div>
<div style={{color:"#00ff88", fontSize:"9px", fontWeight:"700"}}>● LIVE</div>
<button onClick={(e)=>{e.stopPropagation(); setWorthAssetsOpen(u.handle);}} style={{background:"#222", color:"#D4AF37", border:"1px solid #D4AF37", padding:"4px 8px", borderRadius:"20px", fontSize:"10px", fontWeight:"900", marginTop:"4px"}}>📦 Assets ({feedProducts.filter((p:any)=>(p.owner_handle===u.handle || p.owner_email===u.email) && p.status!=="sold").length})</button>
</div>
</div>
))}
{worthAssetsOpen && (()=>{ const au = profiles.find((p:any)=>p.handle===worthAssetsOpen); const al = feedProducts.filter((p:any)=>(p.owner_handle===au?.handle || p.owner_email===au?.email) && p.status!=="sold"); const aFor = al.filter((p:any)=>p.status==="for_sale" || p.status==="pending" || !p.status).reduce((s:any,p:any)=>s+Number(p.price||0),0); const aAssets = al.filter((p:any)=>p.status==="not_for_sale" || p.status==="draft").reduce((s:any,p:any)=>s+Number(p.price||0),0); const aTotal = aFor + aAssets; return (<div style={{position:"fixed", inset:0, background:"rgba(0,0,0,0.9)", zIndex:99999, display:"flex", alignItems:"center", justifyContent:"center", padding:"20px"}}><div style={{background:"#111", border:"1px solid #D4AF37", borderRadius:"16px", padding:"16px", width:"100%", maxWidth:"360px", maxHeight:"80vh", overflow:"auto"}}><div style={{display:"flex", justifyContent:"space-between"}}><b>📦 {au?.display_name || au?.name} — Assets</b><button onClick={()=>setWorthAssetsOpen(null)} style={{background:"#222", color:"white", border:"1px solid #333", padding:"6px 10px", borderRadius:"20px", fontWeight:"900"}}>✕</button></div><div style={{border:"1px solid #D4AF37", borderRadius:"12px", padding:"12px", marginTop:"10px", display:"flex", justifyContent:"space-between"}}><div><div style={{color:"#E8E8E8", fontSize:"10px", fontWeight:"700", letterSpacing:"1.5px"}}>$IM WORTH</div><div style={{color:"#D4AF37", fontWeight:"900", fontSize:"20px"}}>R {aTotal.toFixed(2)}</div></div><div style={{textAlign:"right"}}><div style={{color:"#E8E8E8", fontSize:"10px", fontWeight:"700", letterSpacing:"1.5px"}}>NET W0RTH</div><div style={{color:"#D4AF37", fontWeight:"900", fontSize:"20px"}}>$ {(aTotal / Number(zarRate||17.41)).toFixed(2)}</div></div></div><div style={{fontSize:"12px", color:"#888", marginTop:"6px"}}>For Sale: R {aFor.toFixed(2)} • Assets: R {aAssets.toFixed(2)} • Total: R {aTotal.toFixed(2)}</div>{au?.handle===myHandle && <button onClick={()=>{setWorthAssetsOpen(null); setView("simBanc");}} style={{width:"100%", background:"#D4AF37", color:"black", padding:"10px", borderRadius:"10px", border:"none", fontWeight:"900", marginTop:"8px"}}>⬆️ Upload / Edit Assets in $IM Banc</button>}{al.length===0 ? <div style={{color:"#666", textAlign:"center", padding:"20px"}}>No assets yet</div> : <div style={{display:"grid", gridTemplateColumns:"1fr 1fr", gap:"10px", marginTop:"10px"}}>{al.map((p:any)=>(<div key={p.id} onClick={()=>openImageModal(p.img, {id:p.id, img:p.img, price:p.price, title:p.title, owner_email:au?.email, owner_handle:au?.handle, isMine: au?.handle===myHandle, status:p.status})} style={{background:"#0a0a0a", borderRadius:"14px", overflow:"hidden", border: p.status==="not_for_sale" || p.status==="draft" ? "1px solid #FF7A00" : "1px solid #2a2a2a", cursor:"pointer", position:"relative", height:"180px"}}><img src={p.img} style={{position:"absolute", inset:0, width:"100%", height:"100%", objectFit:"cover"}} /><div style={{position:"absolute", bottom:"6px", left:"6px", right:"6px", background:"rgba(0,0,0,0.75)", borderRadius:"8px", padding:"6px"}}><div style={{fontWeight:"900", fontSize:"11px", color:"white", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis"}}>{p.title}</div><div style={{display:"flex", justifyContent:"space-between", alignItems:"center", marginTop:"2px"}}><span style={{color:"#D4AF37", fontWeight:"900", fontSize:"12px"}}>R {Number(p.price||0).toFixed(2)}</span><span style={{fontSize:"9px", color:"#FF7A00", fontWeight:"900"}}>{p.status==="not_for_sale" || p.status==="draft" ? "📦 A$$ET$" : "🏷️ For Sale"}</span></div></div></div>))}</div>}</div></div>); })()}
</div>
</div>
)}
  {reportTarget && (
<div style={{position:"fixed", inset:0, background:"rgba(0,0,0,0.9)", zIndex:99999, display:"flex", alignItems:"center", justifyContent:"center", padding:"20px"}}>
<div style={{background:"#111", border:"2px solid #ff4444", borderRadius:"20px", padding:"20px", width:"100%", maxWidth:"340px"}}>
<div style={{fontWeight:"900", fontSize:"16px", color:"#ff4444"}}>🚩 Report / Block</div>
<div style={{fontSize:"13px", color:"white", marginTop:"6px"}}>{reportTarget.name} • {reportTarget.handle}</div>
<div style={{fontSize:"11px", color:"#888", marginTop:"6px"}}>Why are you reporting?</div>
{["Scam / Fake item","Illegal item","Fake profile / Catfish","Harassment / Threats","Spam / Stealing photos"].map((r:string)=>(
  <button key={r} onClick={()=>setReportReason(r)} style={{display:"block", width:"100%", textAlign:"left", marginTop:"6px", background:reportReason===r?"#ff4444":"#222", color:"white", border:"1px solid #333", padding:"10px", borderRadius:"10px", fontWeight:"900", fontSize:"12px"}}>{reportReason===r?"✓ ":""}{r}</button>
))}
<input placeholder="Which item? (optional)" value={reportItem} onChange={e=>setReportItem(e.target.value)} style={{width:"100%", background:"#000", border:"1px solid #333", color:"white", padding:"10px", borderRadius:"10px", marginTop:"10px"}}/>
<input placeholder="What happened? (optional)" value={reportNote} onChange={e=>setReportNote(e.target.value)} style={{width:"100%", background:"#000", border:"1px solid #333", color:"white", padding:"10px", borderRadius:"10px", marginTop:"8px"}}/>
<div style={{display:"flex", gap:"10px", marginTop:"14px"}}>
<button onClick={()=>setReportTarget(null)} style={{flex:1, background:"#222", color:"white", padding:"12px", borderRadius:"12px", border:"1px solid #333", fontWeight:"700"}}>Cancel</button>
<button onClick={()=>{ blockUser(reportTarget.handle); setReportTarget(null); }} style={{flex:1, background:"#222", color:"white", padding:"12px", borderRadius:"12px", border:"1px solid #ff4444", fontWeight:"900"}}>Block Only</button>
<button onClick={submitReport} style={{flex:1, background:"#ff4444", color:"white", padding:"12px", borderRadius:"12px", border:"none", fontWeight:"900"}}>Report + Block</button>
</div>
</div>
</div>
)}
  {view==="circle" && (
<div style={{padding:"15px", paddingBottom:"90px", overflowX:"clip", width:"100%", maxWidth:"100%", boxSizing:"border-box"}}>
{circleTab==="hub" && (
<div>
<div style={{display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:"12px"}}><h2 style={{color:"#D4AF37", margin:0, fontWeight:"900"}}>⭕ Circle</h2></div>

<div key={spinKey} style={{display:"grid", gridTemplateColumns:"1fr 1fr", gap:"12px", marginTop:"12px", marginBottom:"16px", ...smoothGridStyle}}>
{circleOrder.map((k:string)=> k==="family" ? <button key="family" onClick={()=>setCircleTab("family")} style={{background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", minHeight:"110px", ...smoothGridStyle}}>❤️<br/>FAMILY<br/><span style={{fontSize:"11px"}}>({circleFamilyAccepted.length})</span></button> : k==="friends" ? <button key="friends" onClick={()=>setCircleTab("friends")} style={{background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", minHeight:"110px", ...smoothGridStyle}}>💚<br/>FRIEND$<br/><span style={{fontSize:"11px"}}>({circleFriendsAccepted.length})</span></button> : k==="leaders" ? <button key="leaders" onClick={()=>setCircleTab("leaders")} style={{background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", minHeight:"110px", ...smoothGridStyle}}>👑<br/>LEADER$<br/><span style={{fontSize:"11px"}}>({myLeaderFollowProfiles.length})</span></button> : k==="leading" ? <button key="leading" onClick={()=>setCircleTab("leading")} style={{background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", minHeight:"110px", ...smoothGridStyle}}>👑<br/>LEADING<br/><span style={{fontSize:"11px"}}>({myLeadingProfiles.length})</span></button> : k==="myquads" ? <button key="myquads" onClick={()=>{setCircleTab("myquads"); loadQuads();}} style={{background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", minHeight:"110px", ...smoothGridStyle}}>💬<br/>MY $QUAT$<br/><span style={{fontSize:"11px"}}>({myQuads.length}/10)</span></button> : k==="joinedquads" ? <button key="joinedquads" onClick={()=>{setCircleTab("joinedquads"); loadQuads();}} style={{background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", minHeight:"110px", ...smoothGridStyle}}>💬<br/>JOINED $QUAT$<br/><span style={{fontSize:"11px"}}>({joinedQuads.length})</span></button> : k==="supporters" ? <button key="supporters" onClick={()=>setCircleTab("supporters")} style={{background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", minHeight:"110px", ...smoothGridStyle}}>💚<br/>$UPPORTER$<br/><span style={{fontSize:"11px"}}>({mySupporterProfiles.length})</span></button> : <button key="page" onClick={()=>{loadMyPage(); setCircleTab("page");}} style={{background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", minHeight:"110px", ...smoothGridStyle}}>📄<br/>PAGE<br/><span style={{fontSize:"11px"}}>({pagePosts.filter((p:any)=>p.status==="approved").length})</span></button>)}
</div>
<div style={{display:"flex", justifyContent:"space-between", alignItems:"center", gap:"8px", marginBottom:"12px"}}>
  <button onPointerDown={()=>startRotateHold("circle", -1)} onPointerUp={stopRotateHold} onPointerLeave={stopRotateHold} onContextMenu={(e:any)=>e.preventDefault()} style={{...rotateBtnStyle, background:"#222", color:"white", border:"2px solid #D4AF37"}}>↺</button>
  <button onClick={()=>{const k=circleOrder[0];if(k==="family")setCircleTab("family");else if(k==="friends")setCircleTab("friends");else if(k==="leaders")setCircleTab("leaders");else if(k==="leading")setCircleTab("leading");else if(k==="myquads"){setCircleTab("myquads");loadQuads();}else if(k==="joinedquads"){setCircleTab("joinedquads");loadQuads();}else if(k==="supporters")setCircleTab("supporters");else{loadMyPage();setCircleTab("page");}}} style={{flex:1, background:"#D4AF37", color:"black", border:"none", borderRadius:"12px", padding:"12px 8px", fontWeight:"900", fontSize:"16px"}}>OPEN {String(circleOrder[0]||"family").toUpperCase()}</button>
  <button onPointerDown={()=>startRotateHold("circle", 1)} onPointerUp={stopRotateHold} onPointerLeave={stopRotateHold} onContextMenu={(e:any)=>e.preventDefault()} style={{...rotateBtnStyle, background:"#D4AF37", color:"black", border:"none"}}>↻</button>
</div>
</div>
)}
{circleTab==="leaders" && (<div>
<div style={{position:"sticky", top:0, zIndex:20, margin:"-15px -15px 12px -15px", height:"150px", backgroundImage: circleCover.leaders ? `url(${circleCover.leaders})` : "linear-gradient(135deg,#111,#D4AF37)", backgroundSize:"cover", backgroundPosition:"center", borderRadius:"0 0 16px 16px", overflow:"hidden"}}>
<div style={{position:"absolute", inset:0, background:"rgba(0,0,0,0.55)"}}></div>
<div style={{position:"relative", display:"flex", alignItems:"center", gap:"10px", padding:"12px"}}>
<button onClick={()=>setCircleTab("hub")} style={{background:"#222", color:"white", padding:"8px 12px", borderRadius:"8px", border:"1px solid #333", fontWeight:"900"}}>← Circle</button>
<div><div style={{fontWeight:"900", fontSize:"20px", color:"white"}}>👑 LEADER$</div><div style={{fontSize:"11px", color:"#D4AF37"}}>People YOU Follow as Leader</div></div>
<button onClick={()=>changeCircleCover("leaders")} style={{marginLeft:"auto", background:"rgba(0,0,0,0.6)", color:"white", border:"1px solid #fff", padding:"8px 10px", borderRadius:"20px", fontSize:"11px", fontWeight:"900"}}>📷 Cover</button>
</div>
</div>
<div style={{color:"#D4AF37", fontWeight:"900", fontSize:"14px", marginBottom:"12px"}}>👑 Leaders I Follow - People YOU Follow as Leader</div>
{myLeaderFollowProfiles.length===0 ? (<div style={{textAlign:"center", color:"#666", marginTop:"30px", background:"#111", padding:"20px", borderRadius:"12px"}}>No Leaders followed yet<br/><span style={{fontSize:"11px"}}>Tap Follow Leader on any profile to add them here</span></div>) : myLeaderFollowProfiles.map((u:any)=>(
<div key={u.handle} style={{display:"flex", gap:"10px", background:"#111", padding:"12px", borderRadius:"12px", marginBottom:"10px", border:"1px solid #222"}}>
<div style={{display:"flex", gap:"10px", flex:1, cursor:"pointer"}} onClick={()=>{ if(u.handle===myHandle){ setView("profile"); } else { loadPublicUser(u); } }}>
<img src={u.avatar} style={{width:"44px", height:"44px", borderRadius:"50%"}}/>
<div style={{flex:1}}><div style={{fontWeight:"bold"}}>{u.name}</div><div style={{fontSize:"11px", color:"#D4AF37"}}>{u.handle} • YOU Follow as Leader 👑</div></div>
<div style={{color:"#D4AF37", fontWeight:"bold"}}>${Number(u.total_worth||0).toFixed(2)}</div>
</div>
<button onClick={(e)=>{ e.stopPropagation(); toggleFollowLeader(u.handle); }} style={{background:"#D4AF37", color:"black", fontWeight:"900", padding:"6px 12px", borderRadius:"20px", border:"none", fontSize:"11px", cursor:"pointer", alignSelf:"center"}}>✓ Leader</button>
</div>))}
</div>)}
{circleTab==="friends" && (<div>
<div style={{position:"sticky", top:0, zIndex:20, margin:"-15px -15px 12px -15px", height:"150px", backgroundImage: circleCover.friends ? `url(${circleCover.friends})` : "linear-gradient(135deg,#001a00,#25D366)", backgroundSize:"cover", backgroundPosition:"center", borderRadius:"0 0 16px 16px", overflow:"hidden"}}>
<div style={{position:"absolute", inset:0, background:"rgba(0,0,0,0.55)"}}></div>
<div style={{position:"relative", display:"flex", alignItems:"center", gap:"10px", padding:"12px"}}>
<button onClick={()=>setCircleTab("hub")} style={{background:"#222", color:"white", padding:"8px 12px", borderRadius:"8px", border:"1px solid #333", fontWeight:"900"}}>← Circle</button>
<div><div style={{fontWeight:"900", fontSize:"20px", color:"white"}}>💚 FRIEND$</div><div style={{fontSize:"11px", color:"#99ff99"}}>Mutual • Both Must Accept</div></div>
<button onClick={()=>changeCircleCover("friends")} style={{marginLeft:"auto", background:"rgba(0,0,0,0.6)", color:"white", border:"1px solid #fff", padding:"8px 10px", borderRadius:"20px", fontSize:"11px", fontWeight:"900"}}>📷 Cover</button>
</div>
</div>
<div style={{color:"#25D366", fontWeight:"900", fontSize:"14px", marginBottom:"12px"}}>💚 Friends - Mutual, Both Must Accept</div>
<button onClick={()=>{ const h = prompt("Invite Friend - type @handle"); if(!h) return; sendCircleInvite(h, "friend"); }} style={{width:"100%", background:"#25D366", color:"white", padding:"12px", borderRadius:"12px", border:"none", fontWeight:"900", marginBottom:"10px"}}>+ Invite Friend by @handle</button>
{circleFriendsIncoming.map((inv:any)=>{ const u = profiles.find((p:any)=>p.handle===inv.from_handle); return (<div key={inv.id} style={{background:"#0a1a00", border:"1px solid #25D366", padding:"12px", borderRadius:"12px", marginBottom:"10px"}}><div style={{fontWeight:"900"}}>{u?.name || inv.from_handle} wants to be your Friend 💚</div><div style={{fontSize:"11px", color:"#888"}}>{inv.from_handle}</div><div style={{display:"flex", gap:"8px", marginTop:"8px"}}><button onClick={()=>respondCircleInvite(inv.id, "accepted")} style={{flex:1, background:"#25D366", color:"white", padding:"10px", borderRadius:"20px", border:"none", fontWeight:"900"}}>✓ Accept</button><button onClick={()=>respondCircleInvite(inv.id, "declined")} style={{flex:1, background:"#222", color:"white", padding:"10px", borderRadius:"20px", border:"1px solid #333", fontWeight:"900"}}>✕ Decline</button></div></div>); })}
{circleFriendsOutgoing.map((inv:any)=>{ const u = profiles.find((p:any)=>p.handle===inv.to_handle); return (<div key={inv.id} style={{background:"#111", border:"1px solid #222", padding:"12px", borderRadius:"12px", marginBottom:"10px"}}><div style={{fontSize:"13px"}}>Waiting on {u?.name || inv.to_handle} • Friend invite sent ⏳</div><div style={{fontSize:"11px", color:"#888"}}>{inv.to_handle}</div></div>); })}
{circleFriendsAccepted.length===0 && circleFriendsIncoming.length===0 && circleFriendsOutgoing.length===0 ? (<div style={{textAlign:"center", color:"#666", background:"#111", padding:"20px", borderRadius:"12px"}}>No Friends yet — invite someone, they must Accept</div>) : circleFriendsAccepted.map((h:string)=>{ const u = profiles.find((p:any)=>p.handle===h); return (<div key={h} style={{display:"flex", gap:"10px", background:"#111", padding:"12px", borderRadius:"12px", marginBottom:"10px", border:"1px solid #222", alignItems:"center"}}><img src={u?.avatar} style={{width:"44px", height:"44px", borderRadius:"50%"}}/><div style={{flex:1, cursor:"pointer"}} onClick={()=>{ if(u){ if(u.handle===myHandle) setView("profile"); else loadPublicUser(u); } }}><div style={{fontWeight:"bold"}}>{u?.name || h}</div><div style={{fontSize:"11px", color:"#25D366"}}>{h} • Friend 💚 • Mutual</div></div><button onClick={()=>removeCirclePerson(h, "friend")} style={{background:"#222", color:"white", padding:"6px 10px", borderRadius:"20px", border:"1px solid #333", fontSize:"11px"}}>Remove</button></div>); })}
</div>)}
{circleTab==="family" && (<div>
<div style={{position:"sticky", top:0, zIndex:20, margin:"-15px -15px 12px -15px", height:"150px", backgroundImage: circleCover.family ? `url(${circleCover.family})` : "linear-gradient(135deg,#1a0000,#ff4444)", backgroundSize:"cover", backgroundPosition:"center", borderRadius:"0 0 16px 16px", overflow:"hidden"}}>
<div style={{position:"absolute", inset:0, background:"rgba(0,0,0,0.55)"}}></div>
<div style={{position:"relative", display:"flex", alignItems:"center", gap:"10px", padding:"12px"}}>
<button onClick={()=>setCircleTab("hub")} style={{background:"#222", color:"white", padding:"8px 12px", borderRadius:"8px", border:"1px solid #333", fontWeight:"900"}}>← Circle</button>
<div><div style={{fontWeight:"900", fontSize:"20px", color:"white"}}>❤️ FAMILY</div><div style={{fontSize:"11px", color:"#ff9999"}}>Mutual • Both Must Accept</div></div>
<button onClick={()=>changeCircleCover("family")} style={{marginLeft:"auto", background:"rgba(0,0,0,0.6)", color:"white", border:"1px solid #fff", padding:"8px 10px", borderRadius:"20px", fontSize:"11px", fontWeight:"900"}}>📷 Cover</button>
</div>
</div>
<div style={{color:"#ff4444", fontWeight:"900", fontSize:"14px", marginBottom:"12px"}}>❤️ Family - Mutual, Both Must Accept</div>
<button onClick={()=>{ const h = prompt("Invite Family - type @handle"); if(!h) return; sendCircleInvite(h, "family"); }} style={{width:"100%", background:"#ff4444", color:"white", padding:"12px", borderRadius:"12px", border:"none", fontWeight:"900", marginBottom:"10px"}}>+ Invite Family by @handle</button>
{circleFamilyIncoming.map((inv:any)=>{ const u = profiles.find((p:any)=>p.handle===inv.from_handle); return (<div key={inv.id} style={{background:"#1a0000", border:"1px solid #ff4444", padding:"12px", borderRadius:"12px", marginBottom:"10px"}}><div style={{fontWeight:"900"}}>{u?.name || inv.from_handle} wants to be your Family ❤️</div><div style={{fontSize:"11px", color:"#888"}}>{inv.from_handle}</div><div style={{display:"flex", gap:"8px", marginTop:"8px"}}><button onClick={()=>respondCircleInvite(inv.id, "accepted")} style={{flex:1, background:"#ff4444", color:"white", padding:"10px", borderRadius:"20px", border:"none", fontWeight:"900"}}>✓ Accept</button><button onClick={()=>respondCircleInvite(inv.id, "declined")} style={{flex:1, background:"#222", color:"white", padding:"10px", borderRadius:"20px", border:"1px solid #333", fontWeight:"900"}}>✕ Decline</button></div></div>); })}
{circleFamilyOutgoing.map((inv:any)=>{ const u = profiles.find((p:any)=>p.handle===inv.to_handle); return (<div key={inv.id} style={{background:"#111", border:"1px solid #222", padding:"12px", borderRadius:"12px", marginBottom:"10px"}}><div style={{fontSize:"13px"}}>Waiting on {u?.name || inv.to_handle} • Family invite sent ⏳</div><div style={{fontSize:"11px", color:"#888"}}>{inv.to_handle}</div></div>); })}
{circleFamilyAccepted.length===0 && circleFamilyIncoming.length===0 && circleFamilyOutgoing.length===0 ? (<div style={{textAlign:"center", color:"#666", background:"#111", padding:"20px", borderRadius:"12px"}}>No Family yet — invite someone, they must Accept</div>) : circleFamilyAccepted.map((h:string)=>{ const u = profiles.find((p:any)=>p.handle===h); return (<div key={h} style={{display:"flex", gap:"10px", background:"#111", padding:"12px", borderRadius:"12px", marginBottom:"10px", border:"1px solid #222", alignItems:"center"}}><img src={u?.avatar} style={{width:"44px", height:"44px", borderRadius:"50%"}}/><div style={{flex:1, cursor:"pointer"}} onClick={()=>{ if(u){ if(u.handle===myHandle) setView("profile"); else loadPublicUser(u); } }}><div style={{fontWeight:"bold"}}>{u?.name || h}</div><div style={{fontSize:"11px", color:"#ff4444"}}>{h} • Family ❤️ • Mutual</div></div><button onClick={()=>removeCirclePerson(h, "family")} style={{background:"#222", color:"white", padding:"6px 10px", borderRadius:"20px", border:"1px solid #333", fontSize:"11px"}}>Remove</button></div>); })}
</div>)}
{/* ===== $QUAT$ FULL - FIXED ===== */}
{circleTab==="leading" && (<div>
<div style={{position:"sticky", top:0, zIndex:20, margin:"-15px -15px 12px -15px", height:"150px", backgroundImage: circleCover.leading ? `url(${circleCover.leading})` : "linear-gradient(135deg,#111,#D4AF37)", backgroundSize:"cover", backgroundPosition:"center", borderRadius:"0 0 16px 16px", overflow:"hidden"}}>
<div style={{position:"absolute", inset:0, background:"rgba(0,0,0,0.55)"}}></div>
<div style={{position:"relative", display:"flex", alignItems:"center", gap:"10px", padding:"12px"}}>
<button onClick={()=>setCircleTab("hub")} style={{background:"#222", color:"white", padding:"8px 12px", borderRadius:"8px", border:"1px solid #333", fontWeight:"900"}}>← Circle</button>
<div><div style={{fontWeight:"900", fontSize:"20px", color:"white"}}>👑 LEADING</div><div style={{fontSize:"11px", color:"#D4AF37"}}>People who follow YOU as Leader</div></div>
<button onClick={()=>changeCircleCover("leading")} style={{marginLeft:"auto", background:"rgba(0,0,0,0.6)", color:"white", border:"1px solid #fff", padding:"8px 10px", borderRadius:"20px", fontSize:"11px", fontWeight:"900"}}>📷 Cover</button>
</div>
</div>
{myLeadingProfiles.length===0 ? (<div style={{textAlign:"center", color:"#666", background:"#111", padding:"20px", borderRadius:"12px"}}>Nobody follows you as Leader yet</div>) : myLeadingProfiles.map((u:any)=>(
<div key={u.handle} style={{display:"flex", gap:"10px", background:"#111", padding:"12px", borderRadius:"12px", marginBottom:"10px", border:"1px solid #222", alignItems:"center", cursor:"pointer"}} onClick={()=>{ if(u.handle===myHandle) setView("profile"); else loadPublicUser(u); }}>
<img src={u.avatar} style={{width:"44px", height:"44px", borderRadius:"50%"}}/>
<div style={{flex:1}}><div style={{fontWeight:"bold"}}>{u.name}</div><div style={{fontSize:"11px", color:"#D4AF37"}}>{u.handle} • Follows YOU as Leader 👑</div></div>
</div>))}
</div>)}
{circleTab==="supporters" && (<div>
<div style={{position:"sticky", top:0, zIndex:20, margin:"-15px -15px 12px -15px", height:"150px", backgroundImage: circleCover.supporters ? `url(${circleCover.supporters})` : "linear-gradient(135deg,#001a00,#00ff88)", backgroundSize:"cover", backgroundPosition:"center", borderRadius:"0 0 16px 16px", overflow:"hidden"}}>
<div style={{position:"absolute", inset:0, background:"rgba(0,0,0,0.55)"}}></div>
<div style={{position:"relative", display:"flex", alignItems:"center", gap:"10px", padding:"12px"}}>
<button onClick={()=>setCircleTab("hub")} style={{background:"#222", color:"white", padding:"8px 12px", borderRadius:"8px", border:"1px solid #333", fontWeight:"900"}}>← Circle</button>
<div><div style={{fontWeight:"900", fontSize:"20px", color:"white"}}>💚 $UPPORTER$</div><div style={{fontSize:"11px", color:"#99ff99"}}>Follow you as Buyer / Seller</div></div>
<button onClick={()=>changeCircleCover("supporters")} style={{marginLeft:"auto", background:"rgba(0,0,0,0.6)", color:"white", border:"1px solid #fff", padding:"8px 10px", borderRadius:"20px", fontSize:"11px", fontWeight:"900"}}>📷 Cover</button>
</div>
</div>
{mySupporterProfiles.length===0 ? (<div style={{textAlign:"center", color:"#666", background:"#111", padding:"20px", borderRadius:"12px"}}>No Supporters yet</div>) : mySupporterProfiles.map((u:any)=>(
<div key={u.handle} style={{display:"flex", gap:"10px", background:"#111", padding:"12px", borderRadius:"12px", marginBottom:"10px", border:"1px solid #222", alignItems:"center", cursor:"pointer"}} onClick={()=>{ if(u.handle===myHandle) setView("profile"); else loadPublicUser(u); }}>
<img src={u.avatar} style={{width:"44px", height:"44px", borderRadius:"50%"}}/>
<div style={{flex:1}}><div style={{fontWeight:"bold"}}>{u.name}</div><div style={{fontSize:"11px", color:"#00ff88"}}>{u.handle} • $upporter 💚</div></div>
</div>))}
</div>)}
{circleTab==="page" && (<div>
<div style={{position:"sticky", top:0, zIndex:20, margin:"-15px -15px 12px -15px", height:"150px", backgroundImage: circleCover.page ? `url(${circleCover.page})` : "linear-gradient(135deg,#111,#0a84ff)", backgroundSize:"cover", backgroundPosition:"center", borderRadius:"0 0 16px 16px", overflow:"hidden"}}>
<div style={{position:"absolute", inset:0, background:"rgba(0,0,0,0.55)"}}></div>
<div style={{position:"relative", display:"flex", alignItems:"center", gap:"10px", padding:"12px"}}>
<button onClick={()=>setCircleTab("hub")} style={{background:"#222", color:"white", padding:"8px 12px", borderRadius:"8px", border:"1px solid #333", fontWeight:"900"}}>← Circle</button>
<div><div style={{fontWeight:"900", fontSize:"20px", color:"white"}}>📄 PAGE</div><div style={{fontSize:"11px", color:"#99ccff"}}>Your wall — Page posts only, no items</div></div>
<button onClick={()=>changeCircleCover("page")} style={{marginLeft:"auto", background:"rgba(0,0,0,0.6)", color:"white", border:"1px solid #fff", padding:"8px 10px", borderRadius:"20px", fontSize:"11px", fontWeight:"900"}}>📷 Cover</button>
</div>
</div>
<div style={{background:"#111", padding:"12px", borderRadius:"12px", border:"1px solid #333", marginBottom:"12px"}}>
<input value={pageText} onChange={e=>setPageText(e.target.value)} placeholder="Post on your Page..." style={{width:"100%", background:"#222", color:"white", padding:"12px", borderRadius:"20px", border:"1px solid #333", marginBottom:"8px"}}/>
<div style={{display:"flex", gap:"8px"}}><label style={{flex:1, background:"#222", color:"white", padding:"10px", borderRadius:"8px", border:"1px solid #333", fontWeight:"900", textAlign:"center", cursor:"pointer"}}>📷 {pageImage ? "Photo added ✓" : "Add Photo"}<input type="file" accept="image/*" style={{display:"none"}} onChange={async (e:any)=>{ const f=e.target.files?.[0]; if(!f) return; try{ const { publicUrl } = await uploadToR2(f); setPageImage(publicUrl); }catch(err:any){ alert("Photo failed: " + err.message); } }} /></label><button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("postPage");try{await postToMyPage();}finally{setBusy(null);}}} style={{flex:1, background:"#D4AF37", color:"black", padding:"10px", borderRadius:"8px", fontWeight:"900", border:"none"}}>{busy==="postPage" ? (<DollarLoader />) : "POST TO PAGE"}</button></div>
</div>
<div style={{fontWeight:"900", marginBottom:"10px"}}>Wall posts waiting for you ({pagePosts.filter((p:any)=>p.status==="pending").length})</div>
{pagePosts.filter((p:any)=>p.status==="pending").map((p:any)=>(<div key={p.id} style={{background:"#1a1a00", padding:"12px", borderRadius:"12px", marginBottom:"10px", border:"1px solid #D4AF37"}}><div style={{fontWeight:"900"}}>{p.author_handle} • ⏳ Waiting</div><div style={{color:"#aaa", fontSize:"13px", marginTop:"4px"}}>{p.text}</div>{p.image_url && <img src={p.image_url} style={{width:"100%", borderRadius:"8px", marginTop:"8px"}}/>}<div style={{display:"flex", gap:"8px", marginTop:"8px"}}><button onClick={()=>approveWallPost(p.id)} style={{flex:1, background:"#00ff88", color:"black", padding:"8px", borderRadius:"8px", fontWeight:"900", border:"none"}}>✓ Approve</button><button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("deletePagePost");try{await deletePagePost(p.id);}finally{setBusy(null);}}} style={{flex:1, background:"red", color:"white", padding:"8px", borderRadius:"8px", fontWeight:"900", border:"none"}}>{busy==="deletePagePost" ? (<DollarLoader />) : "✕ Delete"}</button></div></div>))}
<div style={{fontWeight:"900", marginBottom:"10px"}}>Your Page ({pagePosts.filter((p:any)=>p.status==="approved").length})</div>
{pagePosts.filter((p:any)=>p.status==="approved").length===0 ? (<div style={{textAlign:"center", color:"#666", background:"#111", padding:"20px", borderRadius:"12px"}}>Nothing on your Page yet — post above</div>) : pagePosts.filter((p:any)=>p.status==="approved").map((p:any)=>(<div key={p.id} style={{background:"#111", padding:"12px", borderRadius:"12px", marginBottom:"10px", border:"1px solid #222"}}><div style={{fontWeight:"900"}}>{p.author_handle} {p.author_handle===myHandle ? "• You" : "• On your wall"}</div><div style={{color:"#aaa", fontSize:"13px", marginTop:"4px"}}>{p.text}</div>{p.image_url && <img src={p.image_url} style={{width:"100%", borderRadius:"8px", marginTop:"8px"}}/>}<div style={{fontSize:"11px", color:"#888", marginTop:"6px"}}>{p.created_at ? new Date(p.created_at).toLocaleString() : ""} {p.author_handle===myHandle && (<button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("deletePagePost");try{await deletePagePost(p.id);}finally{setBusy(null);}}} style={{background:"none", border:"none", color:"red", marginLeft:"8px"}}>{busy==="deletePagePost" ? (<DollarLoader />) : "✕ Delete"}</button>)}</div></div>))}
</div>)}
{circleTab==="myquads" && (<div>
<div style={{position:"sticky", top:0, zIndex:20, margin:"-15px -15px 12px -15px", height:"150px", backgroundImage: circleCover.myquads ? `url(${circleCover.myquads})` : "linear-gradient(135deg,#111,#3a2a00)", backgroundSize:"cover", backgroundPosition:"center", borderRadius:"0 0 16px 16px", overflow:"hidden"}}>
<div style={{position:"absolute", inset:0, background:"rgba(0,0,0,0.55)"}}></div>
<div style={{position:"relative", display:"flex", alignItems:"center", gap:"10px", padding:"12px"}}>
<button onClick={()=>setCircleTab("hub")} style={{background:"#222", color:"white", padding:"8px 12px", borderRadius:"8px", border:"1px solid #333", fontWeight:"900"}}>← Circle</button>
<div><div style={{fontWeight:"900", fontSize:"20px", color:"white"}}>💬 MY $QUAT$</div><div style={{fontSize:"11px", color:"#D4AF37"}}>Groups YOU created</div></div>
<button onClick={()=>changeCircleCover("myquads")} style={{marginLeft:"auto", background:"rgba(0,0,0,0.6)", color:"white", border:"1px solid #fff", padding:"8px 10px", borderRadius:"20px", fontSize:"11px", fontWeight:"900"}}>📷 Cover</button>
</div>
</div>
<button onClick={()=>setShowCreateQuad(true)} style={{width:"100%", background:"#00ff88", color:"black", padding:"14px", borderRadius:"12px", fontWeight:"900", border:"none", marginBottom:"12px"}}>+ CREATE NEW $QUAT</button>
{showCreateQuad && (<div style={{background:"#111", padding:"14px", borderRadius:"12px", border:"1px solid #333", marginBottom:"12px"}}>
<input value={quadName} onChange={e=>setQuadName(e.target.value)} placeholder="Group name" style={{width:"100%", background:"#222", color:"white", padding:"12px", borderRadius:"8px", border:"1px solid #333", marginBottom:"8px"}}/>
<textarea value={quadDesc} onChange={e=>setQuadDesc(e.target.value)} placeholder="What is this $QUAT$ about?" style={{width:"100%", background:"#222", color:"white", padding:"12px", borderRadius:"8px", border:"1px solid #333", marginBottom:"8px"}}/>
<div style={{display:"flex", gap:"8px", marginBottom:"8px"}}>
<button onClick={()=>setQuadPrivacy("public")} style={{flex:1, background:quadPrivacy==="public"?"#D4AF37":"#222", color:"white", padding:"10px", borderRadius:"8px", fontWeight:"900"}}>🌍 Public</button>
<button onClick={()=>setQuadPrivacy("private")} style={{flex:1, background:quadPrivacy==="private"?"#D4AF37":"#222", color:"white", padding:"10px", borderRadius:"8px", fontWeight:"900"}}>🔒 Private</button>
</div>
<div style={{display:"flex", gap:"8px", marginBottom:"8px"}}>
<button onClick={()=>setQuadWhoCanPost("everyone")} style={{flex:1, background:quadWhoCanPost==="everyone"?"#D4AF37":"#222", color:"white", padding:"10px", borderRadius:"8px", fontWeight:"900"}}>Everyone can post</button>
<button onClick={()=>setQuadWhoCanPost("admin_only")} style={{flex:1, background:quadWhoCanPost==="admin_only"?"#D4AF37":"#222", color:"white", padding:"10px", borderRadius:"8px", fontWeight:"900"}}>Admin only</button>
</div>
<label style={{display:"flex", gap:"8px", alignItems:"center", color:"white", fontSize:"13px", marginBottom:"12px"}}><input type="checkbox" checked={quadRequireApproval} onChange={e=>setQuadRequireApproval(e.target.checked)}/> Require Post Approval</label>
<button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("createQuad");try{await createQuad();}finally{setBusy(null);}}} style={{width:"100%", background:"#D4AF37", color:"black", padding:"12px", borderRadius:"8px", fontWeight:"900", border:"none"}}>{busy==="createQuad" ? (<DollarLoader />) : "CREATE GROUP"}</button>
</div>)}
{myQuads.map((s:any)=>(
<div key={s.id} onClick={()=>openQuadGroup(s)} style={{background:"#111", border:"1px solid #333", padding:"14px", borderRadius:"12px", marginBottom:"10px"}}>
<div style={{fontWeight:"900", fontSize:"16px"}}>{s.name} {quadNotifs.filter((n:any)=>n.sqat_id===s.id).length>0 && (<span style={{background:"#ff4444", color:"white", fontSize:"10px", padding:"2px 7px", borderRadius:"20px", fontWeight:"900", marginLeft:"6px"}}>● {quadNotifs.filter((n:any)=>n.sqat_id===s.id).length} NEW</span>)}</div>
<div style={{color:"#888", fontSize:"12px"}}>{s.privacy==="private"?"🔒 Private":"🌍 Public"} · {s.who_can_post==="admin_only"?"Admin only":"Everyone can post"} · {s.creator_handle}</div>
<div style={{color:"#D4AF37", fontSize:"11px", marginTop:"4px"}}>📅 Created {fmtDate(s.created_at)} · {ageText(s.created_at)}</div>
<div style={{color:"#aaa", fontSize:"13px", marginTop:"6px"}}>{s.description}</div>
<div style={{color:"#D4AF37", fontSize:"12px", marginTop:"8px"}}>Tap to open →</div>
</div>))}
{myQuads.length===0 && (<div style={{textAlign:"center", color:"#666", background:"#111", padding:"20px", borderRadius:"12px"}}>You haven't created a $QUAT$ yet</div>)}
</div>)}
{circleTab==="joinedquads" && (<div>
<div style={{position:"sticky", top:0, zIndex:20, margin:"-15px -15px 12px -15px", height:"150px", backgroundImage: circleCover.joinedquads ? `url(${circleCover.joinedquads})` : "linear-gradient(135deg,#111,#3a2a00)", backgroundSize:"cover", backgroundPosition:"center", borderRadius:"0 0 16px 16px", overflow:"hidden"}}>
<div style={{position:"absolute", inset:0, background:"rgba(0,0,0,0.55)"}}></div>
<div style={{position:"relative", display:"flex", alignItems:"center", gap:"10px", padding:"12px"}}>
<button onClick={()=>setCircleTab("hub")} style={{background:"#222", color:"white", padding:"8px 12px", borderRadius:"8px", border:"1px solid #333", fontWeight:"900"}}>← Circle</button>
<div><div style={{fontWeight:"900", fontSize:"20px", color:"white"}}>💬 JOINED $QUAT$</div><div style={{fontSize:"11px", color:"#D4AF37"}}>Groups you joined + public to join</div></div>
<button onClick={()=>changeCircleCover("joinedquads")} style={{marginLeft:"auto", background:"rgba(0,0,0,0.6)", color:"white", border:"1px solid #fff", padding:"8px 10px", borderRadius:"20px", fontSize:"11px", fontWeight:"900"}}>📷 Cover</button>
</div>
</div>
{joinedQuads.map((s:any)=>(
<div key={s.id} onClick={()=>openQuadGroup(s)} style={{background:"#111", border:"1px solid #333", padding:"14px", borderRadius:"12px", marginBottom:"10px"}}>
<div style={{fontWeight:"900", fontSize:"16px"}}>{s.name} {quadNotifs.filter((n:any)=>n.sqat_id===s.id).length>0 && (<span style={{background:"#ff4444", color:"white", fontSize:"10px", padding:"2px 7px", borderRadius:"20px", fontWeight:"900", marginLeft:"6px"}}>● {quadNotifs.filter((n:any)=>n.sqat_id===s.id).length} NEW</span>)}</div>
<div style={{color:"#888", fontSize:"12px"}}>{s.privacy==="private"?"🔒 Private":"🌍 Public"} · {s.who_can_post==="admin_only"?"Admin only":"Everyone can post"} · {s.creator_handle}</div>
<div style={{color:"#D4AF37", fontSize:"11px", marginTop:"4px"}}>📅 Created {fmtDate(s.created_at)} · {ageText(s.created_at)}</div>
<div style={{color:"#aaa", fontSize:"13px", marginTop:"6px"}}>{s.description}</div>
<div style={{color:"#D4AF37", fontSize:"12px", marginTop:"8px"}}>Tap to open →</div>
</div>))}
{pendingQuads.map((s:any)=>(
<div key={s.id} style={{background:"#1a1a00", border:"1px solid #D4AF37", padding:"14px", borderRadius:"12px", marginBottom:"10px"}}><div style={{fontWeight:"900"}}>{s.name} — ⏳ Request Pending</div></div>
))}
{publicQuadsToJoin.map((s:any)=>(
<div key={s.id} style={{background:"#111", border:"1px solid #333", padding:"14px", borderRadius:"12px", marginBottom:"10px"}}>
<div style={{fontWeight:"900"}}>{s.name} <span style={{color:"#888", fontSize:"11px"}}>🌍 Public · by {s.creator_handle}</span></div>
<div style={{color:"#D4AF37", fontSize:"11px", marginTop:"4px"}}>📅 Created {fmtDate(s.created_at)} · {ageText(s.created_at)}</div>
<button onClick={()=>joinQuad(s)} style={{background:"#00ff88", color:"black", padding:"10px 16px", borderRadius:"8px", fontWeight:"900", border:"none", marginTop:"8px"}}>JOIN $QUAT$</button>
</div>))}
{joinedQuads.length===0 && pendingQuads.length===0 && publicQuadsToJoin.length===0 && (<div style={{textAlign:"center", color:"#666", background:"#111", padding:"20px", borderRadius:"12px"}}>No joined $QUAT$ yet</div>)}
</div>)}

{/* ===== OPEN $QUAT$ ===== */}
{circleTab==="quads" && openQuad && (<div style={{width:"calc(100% + 30px)", maxWidth:"none", boxSizing:"border-box", margin:"-15px -15px 0 -15px", padding:"0 8px", background: theme.bg}}>
<div style={{position:"sticky", top:0, zIndex:30, margin:"-15px -15px 12px -15px", width:"calc(100% + 30px)", height:"170px", backgroundImage: quadCoverFor(openQuad.id) ? `url(${quadCoverFor(openQuad.id)})` : "linear-gradient(135deg,#111,#3a2a00)", backgroundSize:"cover", backgroundPosition:"center", overflow:"hidden"}}>
<div style={{position:"absolute", inset:0, background:"linear-gradient(to bottom, rgba(0,0,0,0.35), rgba(0,0,0,0.75))"}}></div>
<div style={{position:"relative", display:"flex", alignItems:"flex-start", gap:"10px", padding:"12px", paddingTop:"14px"}}>
<button onClick={()=>{ const back = openQuad.creator_handle===myHandle ? "myquads" : "joinedquads"; setOpenQuad(null); setCircleTab(back); }} style={{background:"rgba(0,0,0,0.6)", color:"white", padding:"10px 14px", borderRadius:"8px", border:"1px solid #fff", fontWeight:"900", flexShrink:0}}>← Back</button>
<div style={{flex:1, minWidth:0}}><div style={{fontWeight:"900", fontSize:"22px", color:"white", lineHeight:"1.1", wordBreak:"break-word"}}>{openQuad.name}</div><div style={{fontSize:"11px", color:"#D4AF37", marginTop:"4px"}}>{openQuad.privacy==="private"?"🔒 Private":"🌍 Public"} • {openQuad.who_can_post==="admin_only"?"Admin only":"Everyone can post"} • Code: {openQuad.invite_code || "—"}</div><div style={{fontSize:"11px", color:"#aaa", marginTop:"4px"}}>📅 Created {fmtDate(openQuad.created_at)} · {ageText(openQuad.created_at)} • by {openQuad.creator_handle}</div></div>
<button onClick={()=>changeQuadCover(openQuad.id)} style={{background:"rgba(0,0,0,0.6)", color:"white", border:"1px solid #fff", padding:"8px 10px", borderRadius:"20px", fontSize:"11px", fontWeight:"900", flexShrink:0}}>📷 Cover</button>
</div>
</div>
  
  
  <div style={{color:"#aaa", fontSize:"13px", margin:"8px 0"}}>{openQuad.description}</div>
  <button onClick={()=>{ if(navigator.clipboard) navigator.clipboard.writeText("Join my $QUAT$ "+openQuad.name+" Code: "+(openQuad.invite_code||"")); alert("Invite code copied!"); }} style={{background:"#222", color:"white", padding:"10px", borderRadius:"8px", border:"1px solid #333", fontWeight:"900", marginBottom:"12px"}}>📤 Invite by Link / Code</button>

  <div style={{display:"flex", gap:"6px", marginBottom:"12px", overflowX:"auto", maxWidth:"100%", boxSizing:"border-box", WebkitOverflowScrolling:"touch"}}>
    {["feed","media","events","polls","members", ...(isQuadAdminOrMod ? ["admin"] : [])].map((t:any)=>(<button key={t} onClick={()=>setQuadInnerTab(t)} style={{background:quadInnerTab===t?"#D4AF37":"#222", color:quadInnerTab===t?"black":"white", padding:"10px 12px", borderRadius:"20px", fontWeight:"900", border:"none", whiteSpace:"nowrap", textTransform:"capitalize"}}>{t}</button>
    ))}
  </div>

  {quadInnerTab==="feed" && (<input value={quadSearch} onChange={e=>setQuadSearch(e.target.value)} placeholder="🔍 Search in this $QUAT$..." style={{width:"100%", background:"#222", color:"white", padding:"12px", borderRadius:"20px", border:"1px solid #333", marginBottom:"12px"}}/>)}

  

  {/* POST BOX */}
  {quadInnerTab==="feed" && !isMuted && (<div style={{background:"#111", padding:"12px", borderRadius:"12px", border:"1px solid #333", marginBottom:"12px"}}>
    <div style={{display:"flex", gap:"8px"}}>
      <input value={quadPostText} onChange={e=>setQuadPostText(e.target.value)} placeholder="Post in this $QUAT$..." style={{flex:1, background:"#222", color:"white", padding:"12px", borderRadius:"20px", border:"1px solid #333"}}/>
      <label style={{background:"#222", color:"white", padding:"12px", borderRadius:"20px", border:"1px solid #333", cursor:"pointer"}}>📷<input type="file" accept="image/*" style={{display:"none"}} onChange={e=>handleQuadImage(e)}/></label>
      <button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("postQuad");try{await postInQuad();}finally{setBusy(null);}}} style={{background:"#D4AF37", color:"black", padding:"12px 16px", borderRadius:"20px", fontWeight:"900", border:"none"}}>{busy==="postQuad" ? (<DollarLoader />) : "POST"}</button>
    </div>
    {/* BACKGROUND PICKER - Facebook style */}
<div style={{display:"flex", gap:"6px", marginTop:"10px", flexWrap:"wrap", paddingBottom:"4px"}}>
  {Object.keys(QUAD_BGS).map((key:any)=>{
    const b = QUAD_BGS[key];
    return (<button key={key} onClick={()=>setQuadPostBg(key)} style={{width:"42px", height:"42px", borderRadius:"12px", border: quadPostBg===key ? "3px solid white" : "1px solid #333", background: b.bg, fontSize:"20px", cursor:"pointer"}}>{key==="none" ? "⬜" : b.emoji}</button>);
  })}
</div>
{quadPostBg!=="none" && (<div style={{color:"#888", fontSize:"11px", marginTop:"4px"}}>Background: {QUAD_BGS[quadPostBg].name}</div>)}
    {quadPostImage && (<div style={{marginTop:"8px"}}><img src={quadPostImage} style={{width:"100%", borderRadius:"8px"}}/><button onClick={()=>setQuadPostImage("")} style={{background:"red", color:"white", padding:"6px 10px", borderRadius:"8px", border:"none", marginTop:"6px"}}>Remove Photo ✕</button></div>)}
    {isQuadAdminOrMod && (<label style={{display:"flex", gap:"6px", alignItems:"center", color:"#aaa", fontSize:"12px", marginTop:"8px"}}><input type="checkbox" checked={quadPostAsAnnouncement} onChange={e=>setQuadPostAsAnnouncement(e.target.checked)}/> 📢 Post as Announcement</label>)}
  </div>)}
  {isMuted && (<div style={{background:"#3a0000", padding:"12px", borderRadius:"12px", marginBottom:"12px", color:"white"}}>🔇 You are muted until {isMuted}</div>)}

  {/* PENDING POSTS */}
  {isQuadAdminOrMod && pendingQuadPosts.length>0 && quadInnerTab==="feed" && (<div style={{background:"#1a1a00", padding:"12px", borderRadius:"12px", border:"1px solid #D4AF37", marginBottom:"12px"}}><div style={{fontWeight:"900"}}>⏳ Pending Posts ({pendingQuadPosts.length})</div>{pendingQuadPosts.map((p:any)=>(<div key={p.id} style={{background:"#111", padding:"10px", borderRadius:"8px", marginTop:"8px"}}><div style={{color:"white"}}>{p.text}</div><div style={{display:"flex", gap:"6px", marginTop:"8px"}}><button onClick={()=>approveQuadPost(p.id)} style={{background:"#00ff88", color:"black", padding:"8px", borderRadius:"8px", fontWeight:"900"}}>Approve</button><button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("deleteQuadPost");try{await deleteQuadPost(p.id);}finally{setBusy(null);}}} style={{background:"red", color:"white", padding:"8px", borderRadius:"8px", fontWeight:"900"}}>{busy==="deleteQuadPost" ? (<DollarLoader />) : "Decline"}</button></div></div>))}</div>)}

  {/* FEED */}
  {quadInnerTab==="feed" && filteredQuadPosts.map((p:any)=>(
    <div key={p.id} style={{background:"#111", border:p.is_pinned?"2px solid #D4AF37":"1px solid #333", padding:"12px", borderRadius:"12px", marginBottom:"10px"}}>
      {p.is_pinned && (<div style={{color:"#D4AF37", fontSize:"11px", fontWeight:"900"}}>📌 PINNED</div>)}
      {p.is_announcement && (<div style={{color:"#00ff88", fontSize:"11px", fontWeight:"900"}}>📢 ANNOUNCEMENT</div>)}
      <div style={{display:"flex", justifyContent:"space-between", alignItems:"center"}}><div onClick={(e)=>{e.stopPropagation(); if(p.author_handle===myHandle){setView("profile");} else { loadPublicUser(profiles.find((p2:any)=>p2.handle===p.author_handle) || {handle:p.author_handle}); }}} style={{display:"flex", gap:"8px", alignItems:"center", cursor:"pointer"}}><img src={profiles.find((p2:any)=>p2.handle===p.author_handle)?.avatar || "/avatar.png"} style={{width:"32px", height:"32px", borderRadius:"50%", objectFit:"cover", border:"1px solid #D4AF37"}}/><div><div style={{fontWeight:"900", color:"#D4AF37", fontSize:"13px"}}>{p.author_handle}</div></div></div><div style={{color:"#666", fontSize:"11px"}}>{p.created_at ? new Date(p.created_at).toLocaleDateString() : ""}</div></div>
            <div onClick={()=>openQuadPostViewer(p)} style={{cursor:"pointer"}}>
        {renderQuadBg(p.bg || "none", p.text, false)}
        {p.image_url && (<img src={p.image_url} style={{width:"100%", borderRadius:"8px", marginBottom:"8px"}}/>)}
        
      </div>
      <div style={{display:"flex", gap:"6px", marginBottom:"8px"}}>
        <button onClick={()=>reactQuadPost(p.id,"like")} style={{flex:1, background: myQuadPostReaction(p.id)==="like"?"#D4AF37":"#222", color:"white", padding:"8px", borderRadius:"20px", border:"none"}}>💪 {countQuadPostReaction(p.id,"like")}</button>
        <button onClick={()=>reactQuadPost(p.id,"love")} style={{flex:1, background: myQuadPostReaction(p.id)==="love"?"#D4AF37":"#222", color:"white", padding:"8px", borderRadius:"20px", border:"none"}}>❤️ {countQuadPostReaction(p.id,"love")}</button>
        <button onClick={()=>reactQuadPost(p.id,"laugh")} style={{flex:1, background: myQuadPostReaction(p.id)==="laugh"?"#D4AF37":"#222", color:"white", padding:"8px", borderRadius:"20px", border:"none"}}>😂 {countQuadPostReaction(p.id,"laugh")}</button>
        <button onClick={()=>{setOpenCommentsPostId(openCommentsPostId===p.id?null:p.id); loadQuadComments(p.id);}} style={{flex:1, background:"#222", color:"white", padding:"8px", borderRadius:"20px", border:"none"}}>💬 {quadComments.filter((c:any)=>c.sqat_post_id===p.id && !c.parent_comment_id).length}</button>
        <button onClick={()=>shareQuadPost(p)} style={{flex:1, background:"#222", color:"white", padding:"8px", borderRadius:"20px", border:"none"}}>↗️ {quadShares.filter((s:any)=>s.sqat_post_id===p.id).length}</button>
      </div>
      <div style={{display:"flex", gap:"6px"}}>
        {isQuadAdminOrMod && (<button onClick={()=>togglePinQuadPost(p)} style={{background:"#222", color:"white", padding:"6px 10px", borderRadius:"8px", border:"none", fontSize:"11px"}}>{p.is_pinned?"Unpin":"📌 Pin"}</button>)}
        {(isQuadAdminOrMod || p.author_handle===myHandle) && (<button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("deleteQuadPost");try{await deleteQuadPost(p.id);}finally{setBusy(null);}}} style={{background:"#222", color:"red", padding:"6px 10px", borderRadius:"8px", border:"none", fontSize:"11px"}}>{busy==="deleteQuadPost" ? (<DollarLoader />) : "Delete"}</button>)}
        <button onClick={()=>{const r=prompt("Report reason: spam / hate / scam"); if(r) reportQuadPost(p,r);}} style={{background:"#222", color:"#888", padding:"6px 10px", borderRadius:"8px", border:"none", fontSize:"11px"}}>🚩 Report</button>
      </div>
      {openCommentsPostId===p.id && (<div style={{marginTop:"12px", borderTop:"1px solid #222", paddingTop:"10px"}}>
        {quadComments.filter((c:any)=>c.sqat_post_id===p.id && !c.parent_comment_id).map((c:any)=>(
          <div key={c.id} style={{marginBottom:"10px"}}>
            <div style={{background:"#222", padding:"10px", borderRadius:"10px"}}><div onClick={(e)=>{e.stopPropagation(); if(c.author_handle===myHandle){setView("profile");} else { loadPublicUser(profiles.find((p:any)=>p.handle===c.author_handle) || {handle:c.author_handle}); }}} style={{display:"flex", gap:"6px", alignItems:"center", cursor:"pointer"}}><img src={profiles.find((p:any)=>p.handle===c.author_handle)?.avatar || "/avatar.png"} style={{width:"24px", height:"24px", borderRadius:"50%", objectFit:"cover", border:"1px solid #D4AF37"}}/><span style={{fontWeight:"900", fontSize:"12px", color:"#D4AF37"}}>{c.author_handle}</span></div><div style={{color:"white", fontSize:"13px"}}>{c.text}</div>{c.image_url && (<img src={c.image_url} style={{width:"100%", borderRadius:"8px", marginTop:"6px"}}/>)}
              <div style={{display:"flex", gap:"6px", marginTop:"8px", flexWrap:"wrap"}}>
                <button onClick={()=>reactQuadComment(c.id,"like")} style={{background:myQuadCommentReaction(c.id)==="like"?"#D4AF37":"#333", color:"white", padding:"4px 8px", borderRadius:"20px", border:"none", fontSize:"11px"}}>💪 {countQuadCommentReaction(c.id,"like")}</button>
                <button onClick={()=>reactQuadComment(c.id,"middle")} style={{background:myQuadCommentReaction(c.id)==="middle"?"#D4AF37":"#333", color:"white", padding:"4px 8px", borderRadius:"20px", border:"none", fontSize:"11px"}}>🖕 {countQuadCommentReaction(c.id,"middle")}</button>
                <button onClick={()=>reactQuadComment(c.id,"love")} style={{background:myQuadCommentReaction(c.id)==="love"?"#D4AF37":"#333", color:"white", padding:"4px 8px", borderRadius:"20px", border:"none", fontSize:"11px"}}>❤️ {countQuadCommentReaction(c.id,"love")}</button>
                <button onClick={()=>reactQuadComment(c.id,"laugh")} style={{background:myQuadCommentReaction(c.id)==="laugh"?"#D4AF37":"#333", color:"white", padding:"4px 8px", borderRadius:"20px", border:"none", fontSize:"11px"}}>😂 {countQuadCommentReaction(c.id,"laugh")}</button>
                <button onClick={()=>setReplyToCommentId(replyToCommentId===c.id?null:c.id)} style={{background:"transparent", color:"#888", border:"none", fontSize:"11px"}}>Reply</button>
                {(isQuadAdminOrMod || c.author_handle===myHandle) && (<button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("deleteQuadComment");try{await deleteQuadComment(c.id);}finally{setBusy(null);}}} style={{background:"transparent", color:"red", border:"none", fontSize:"11px"}}>{busy==="deleteQuadComment" ? (<DollarLoader />) : "Delete"}</button>)}
              </div>
            </div>
            {quadComments.filter((r:any)=>r.parent_comment_id===c.id).map((r:any)=>(
              <div key={r.id} style={{marginLeft:"20px", marginTop:"6px", background:"#1a1a1a", padding:"10px", borderRadius:"10px", borderLeft:"2px solid #D4AF37"}}>
                <div style={{fontWeight:"900", fontSize:"12px", color:"#D4AF37"}}>{r.author_handle} <span style={{color:"#888", fontWeight:"400"}}>replied</span></div>
                <div style={{color:"white", fontSize:"13px"}}>{r.text}</div>
                {r.image_url && (<img src={r.image_url} style={{width:"100%", borderRadius:"8px", marginTop:"6px"}}/>)}
                {(isQuadAdminOrMod || r.author_handle===myHandle) && (<button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("deleteQuadComment");try{await deleteQuadComment(r.id);}finally{setBusy(null);}}} style={{background:"transparent", color:"red", border:"none", fontSize:"11px"}}>{busy==="deleteQuadComment" ? (<DollarLoader />) : "Delete"}</button>)}
              </div>
            ))}
            {replyToCommentId===c.id && (<div style={{marginLeft:"20px", marginTop:"6px", display:"flex", gap:"6px"}}><input value={replyText} onChange={e=>setReplyText(e.target.value)} placeholder="Reply..." style={{flex:1, background:"#222", color:"white", padding:"10px", borderRadius:"20px", border:"1px solid #333"}}/><button onClick={()=>postQuadReply(p.id,c.id)} style={{background:"#D4AF37", color:"black", padding:"10px 14px", borderRadius:"20px", fontWeight:"900", border:"none"}}>Reply</button></div>)}
          </div>
        ))}
        <div style={{display:"flex", gap:"6px", marginTop:"10px"}}><input value={quadCommentText} onChange={e=>setQuadCommentText(e.target.value)} placeholder="Write a comment..." style={{flex:1, background:"#222", color:"white", padding:"10px", borderRadius:"20px", border:"1px solid #333"}}/><label style={{background:"#222", color:"white", padding:"10px", borderRadius:"20px", border:"1px solid #333", cursor:"pointer"}}>📷<input type="file" accept="image/*" style={{display:"none"}} onChange={e=>handleQuadCommentImage(e)}/></label><button onClick={()=>postQuadComment(p.id)} style={{background:"#D4AF37", color:"black", padding:"10px 14px", borderRadius:"20px", fontWeight:"900", border:"none"}}>Post</button></div>
        {quadCommentImage && (<img src={quadCommentImage} style={{width:"100%", borderRadius:"8px", marginTop:"6px"}}/>)}
        
      </div>)}
    </div>
  ))}

  {quadInnerTab==="media" && (<div><div style={{fontWeight:"900", marginBottom:"10px"}}>🖼️ Photos ({quadPosts.filter((x:any)=>x.image_url).length})</div><div style={{display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:"6px"}}>{quadPosts.filter((x:any)=>x.image_url).map((x:any)=>(<img key={x.id} src={x.image_url} style={{width:"100%", aspectRatio:"1", objectFit:"cover", borderRadius:"8px"}}/>))}</div></div>)}

  {quadInnerTab==="events" && (<div>
    {isQuadAdminOrMod && (<div style={{background:"#111", padding:"12px", borderRadius:"12px", border:"1px solid #333", marginBottom:"12px"}}><input value={eventTitle} onChange={e=>setEventTitle(e.target.value)} placeholder="Event title" style={{width:"100%", background:"#222", color:"white", padding:"10px", borderRadius:"8px", border:"1px solid #333", marginBottom:"6px"}}/><input type="date" value={eventDate} onChange={e=>setEventDate(e.target.value)} style={{width:"100%", background:"#222", color:"white", padding:"10px", borderRadius:"8px", border:"1px solid #333", marginBottom:"6px"}}/><input value={eventLocation} onChange={e=>setEventLocation(e.target.value)} placeholder="Location" style={{width:"100%", background:"#222", color:"white", padding:"10px", borderRadius:"8px", border:"1px solid #333", marginBottom:"8px"}}/><button onClick={createQuadEvent} style={{width:"100%", background:"#D4AF37", color:"black", padding:"12px", borderRadius:"8px", fontWeight:"900", border:"none"}}>CREATE EVENT</button></div>)}
    {quadEvents.map((ev:any)=>(<div key={ev.id} style={{background:"#111", padding:"12px", borderRadius:"12px", border:"1px solid #333", marginBottom:"10px"}}><div style={{fontWeight:"900"}}>{ev.title}</div><div style={{color:"#888", fontSize:"12px"}}>📅 {ev.event_date} · 📍 {ev.location}</div><div style={{display:"flex", gap:"6px", marginTop:"8px"}}><button onClick={()=>rsvpEvent(ev.id,"going")} style={{flex:1, background: myRsvp(ev.id)==="going"?"#00ff88":"#222", color:"white", padding:"8px", borderRadius:"8px", fontWeight:"900"}}>Going ({countRsvp(ev.id,"going")})</button><button onClick={()=>rsvpEvent(ev.id,"interested")} style={{flex:1, background: myRsvp(ev.id)==="interested"?"#D4AF37":"#222", color:"white", padding:"8px", borderRadius:"8px", fontWeight:"900"}}>Interested ({countRsvp(ev.id,"interested")})</button></div></div>))}
  </div>)}

  {quadInnerTab==="polls" && (<div>
    <div style={{background:"#111", padding:"12px", borderRadius:"12px", border:"1px solid #333", marginBottom:"12px"}}><input value={pollQuestion} onChange={e=>setPollQuestion(e.target.value)} placeholder="Poll question" style={{width:"100%", background:"#222", color:"white", padding:"10px", borderRadius:"8px", border:"1px solid #333", marginBottom:"6px"}}/><input value={pollOptions} onChange={e=>setPollOptions(e.target.value)} placeholder="Options comma separated: Yes, No, Maybe" style={{width:"100%", background:"#222", color:"white", padding:"10px", borderRadius:"8px", border:"1px solid #333", marginBottom:"8px"}}/><button onClick={createQuadPoll} style={{width:"100%", background:"#D4AF37", color:"black", padding:"12px", borderRadius:"8px", fontWeight:"900", border:"none"}}>CREATE POLL</button></div>
    {quadPolls.map((pl:any)=>(<div key={pl.id} style={{background:"#111", padding:"12px", borderRadius:"12px", border:"1px solid #333", marginBottom:"10px"}}><div style={{fontWeight:"900"}}>{pl.question}</div>{quadPollOptions.filter((o:any)=>o.poll_id===pl.id).map((o:any)=>{const votes=quadPollVotes.filter((v:any)=>v.option_id===o.id).length; const total=quadPollVotes.filter((v:any)=>v.poll_id===pl.id).length; const pct=total?Math.round(votes/total*100):0; return (<div key={o.id} onClick={()=>votePoll(pl.id,o.id)} style={{background: myPollVote(pl.id)===o.id?"#D4AF37":"#222", padding:"10px", borderRadius:"8px", marginTop:"6px", cursor:"pointer"}}><div style={{display:"flex", justifyContent:"space-between"}}><span>{o.option_text}</span><span>{votes} • {pct}%</span></div><div style={{height:"6px", background:"#333", borderRadius:"3px", marginTop:"6px"}}><div style={{width:pct+"%", height:"100%", background:"#00ff88", borderRadius:"3px"}}></div></div></div>);})}</div>))}
  </div>)}

  {quadInnerTab==="members" && (<div>
    <div style={{fontWeight:"900", marginBottom:"10px"}}>👥 Members ({approvedQuadMembers.length})</div>
    {approvedQuadMembers.map((m:any)=>(<div key={m.id} style={{background:"#111", padding:"12px", borderRadius:"12px", border:"1px solid #333", marginBottom:"8px", display:"flex", justifyContent:"space-between", alignItems:"center"}}><div><div style={{fontWeight:"900"}}>{m.member_handle} {m.role==="admin"?"👑 Admin":m.is_moderator?"🛡️ Mod":""}</div></div>{isQuadAdmin && m.member_handle!==myHandle && (<div style={{display:"flex", gap:"6px"}}><button onClick={()=>toggleModerator(m)} style={{background:"#222", color:"white", padding:"6px 10px", borderRadius:"8px", border:"none", fontSize:"11px"}}>{m.is_moderator?"Remove Mod":"Make Mod"}</button><button onClick={()=>muteQuadMember(m.member_handle)} style={{background:"#222", color:"white", padding:"6px 10px", borderRadius:"8px", border:"none", fontSize:"11px"}}>🔇 Mute</button><button onClick={()=>blockQuadMember(m.member_handle)} style={{background:"red", color:"white", padding:"6px 10px", borderRadius:"8px", border:"none", fontSize:"11px"}}>Block</button></div>)}</div>))}
    {isQuadAdminOrMod && pendingQuadMembers.length>0 && (<div style={{marginTop:"16px"}}><div style={{fontWeight:"900"}}>⏳ Join Requests ({pendingQuadMembers.length})</div>{pendingQuadMembers.map((m:any)=>(<div key={m.id} style={{background:"#1a1a00", padding:"12px", borderRadius:"12px", border:"1px solid #D4AF37", marginTop:"8px"}}><div style={{fontWeight:"900"}}>{m.member_handle}</div><div style={{display:"flex", gap:"6px", marginTop:"8px"}}><button onClick={()=>approveMember(m.id)} style={{background:"#00ff88", color:"black", padding:"8px", borderRadius:"8px", fontWeight:"900"}}>Approve</button><button onClick={()=>declineMember(m.id)} style={{background:"red", color:"white", padding:"8px", borderRadius:"8px", fontWeight:"900"}}>Decline</button></div></div>))}</div>)}
  </div>)}

  {quadInnerTab==="admin" && isQuadAdminOrMod && (<div>
      {/* RULES - moved from Feed, now in Admin tab */}
  <div style={{background:"#111", padding:"12px", borderRadius:"12px", border:"1px solid #333", marginBottom:"12px"}}>
    <div style={{fontWeight:"900", marginBottom:"8px"}}>📜 $quat Rule$</div>
    {quadRules.map((r:any)=>(<div key={r.id} style={{color:"#aaa", fontSize:"13px", marginBottom:"4px"}}>• <b style={{color:"white"}}>{r.title}</b> — {r.description} {isQuadAdminOrMod && (<button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("deleteQuadRule");try{await deleteQuadRule(r.id);}finally{setBusy(null);}}} style={{background:"none", border:"none", color:"red"}}>{busy==="deleteQuadRule" ? (<DollarLoader />) : "✕"}</button>)}</div>))}
    {isQuadAdminOrMod && (<div style={{display:"flex", gap:"6px", marginTop:"8px"}}><input value={newRuleTitle} onChange={e=>setNewRuleTitle(e.target.value)} placeholder="Rule title" style={{flex:1, minWidth:0, background:"#222", color:"white", padding:"10px", borderRadius:"8px", border:"1px solid #333"}}/><input value={newRuleDesc} onChange={e=>setNewRuleDesc(e.target.value)} placeholder="Desc" style={{flex:1, minWidth:0, background:"#222", color:"white", padding:"10px", borderRadius:"8px", border:"1px solid #333"}}/><button onClick={addQuadRule} style={{background:"#D4AF37", color:"black", padding:"10px", borderRadius:"8px", fontWeight:"900"}}>ADD</button></div>)}
  </div>
    {!isQuadAdminOrMod && (<div style={{color:"#888", textAlign:"center", padding:"20px"}}>Only Admin / Mod can see this.</div>)}
    {isQuadAdminOrMod && (<>
      <div style={{background:"#111", padding:"12px", borderRadius:"12px", border:"1px solid #333", marginBottom:"12px"}}><div style={{fontWeight:"900"}}>⚙️ Group Settings</div><div style={{display:"flex", gap:"6px", marginTop:"8px"}}><button onClick={()=>setQuadPrivacySetting("public")} style={{flex:1, background:openQuad.privacy==="public"?"#D4AF37":"#222", color:"white", padding:"10px", borderRadius:"8px", fontWeight:"900"}}>🌍 Public</button><button onClick={()=>setQuadPrivacySetting("private")} style={{flex:1, background:openQuad.privacy==="private"?"#D4AF37":"#222", color:"white", padding:"10px", borderRadius:"8px", fontWeight:"900"}}>🔒 Private</button></div><div style={{display:"flex", gap:"6px", marginTop:"6px"}}><button onClick={()=>setQuadWhoCanPostSetting("everyone")} style={{flex:1, background:openQuad.who_can_post==="everyone"?"#D4AF37":"#222", color:"white", padding:"10px", borderRadius:"8px", fontWeight:"900"}}>Everyone posts</button><button onClick={()=>setQuadWhoCanPostSetting("admin_only")} style={{flex:1, background:openQuad.who_can_post==="admin_only"?"#D4AF37":"#222", color:"white", padding:"10px", borderRadius:"8px", fontWeight:"900"}}>Admin only</button></div><label style={{display:"flex", gap:"6px", color:"white", fontSize:"13px", marginTop:"8px"}}><input type="checkbox" checked={!!openQuad.require_post_approval} onChange={e=>updateQuadSetting("require_post_approval", e.target.checked)}/> Require Post Approval</label></div>
      <div style={{background:"#111", padding:"12px", borderRadius:"12px", border:"1px solid #333", marginBottom:"12px"}}><div style={{fontWeight:"900", marginBottom:"8px"}}>❓ Join Questions</div>{quadJoinQuestions.map((q:any)=>(<div key={q.id} style={{color:"white", fontSize:"13px"}}>• {q.question} <button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("deleteJoinQuestion");try{await deleteJoinQuestion(q.id);}finally{setBusy(null);}}} style={{background:"none", border:"none", color:"red"}}>{busy==="deleteJoinQuestion" ? (<DollarLoader />) : "✕"}</button></div>))}<div style={{display:"flex", gap:"6px", marginTop:"8px"}}><input value={newJoinQuestion} onChange={e=>setNewJoinQuestion(e.target.value)} placeholder="e.g. Where you from?" style={{flex:1, background:"#222", color:"white", padding:"10px", borderRadius:"8px", border:"1px solid #333"}}/><button onClick={addJoinQuestion} style={{background:"#D4AF37", color:"black", padding:"10px", borderRadius:"8px", fontWeight:"900"}}>ADD</button></div></div>
      <div style={{background:"#111", padding:"12px", borderRadius:"12px", border:"1px solid #333", marginBottom:"12px"}}><div style={{fontWeight:"900"}}>🚩 Reports ({quadReports.filter((r:any)=>r.status==="pending").length})</div>{quadReports.filter((r:any)=>r.status==="pending").map((r:any)=>(<div key={r.id} style={{background:"#222", padding:"10px", borderRadius:"8px", marginTop:"8px"}}><div style={{color:"white", fontSize:"13px"}}>{r.reporter_handle} — {r.reason}</div><div style={{display:"flex", gap:"6px", marginTop:"8px"}}><button onClick={()=>resolveReport(r.id,"kept")} style={{background:"#222", color:"white", padding:"8px", borderRadius:"8px"}}>Keep</button><button onClick={()=>resolveReport(r.id,"deleted")} style={{background:"red", color:"white", padding:"8px", borderRadius:"8px"}}>Delete Post</button></div></div>))}</div>
      <div style={{background:"#111", padding:"12px", borderRadius:"12px", border:"1px solid #333"}}><div style={{fontWeight:"900"}}>📋 Activity Log</div>{quadLogs.slice(0,20).map((l:any)=>(<div key={l.id} style={{color:"#aaa", fontSize:"12px", padding:"6px 0", borderBottom:"1px solid #222"}}>{l.created_at ? new Date(l.created_at).toLocaleString() : ""} — <b style={{color:"white"}}>{l.actor_handle}</b> {l.action} {l.detail}</div>))}</div>
    </>)}
  </div>)}
</div>)}
</div>
)}
  {view==="simBanc" && (
<div style={{padding:"15px", paddingBottom:"90px"}}>
{simBancBlock==="hub" && (
<div>
  
<div style={{display:"flex", alignItems:"center", gap:"10px", marginBottom:"15px"}}>
<button onClick={()=>setView("profile")} style={{background:"#222", color:"white", border:"1px solid #333", padding:"8px 12px", borderRadius:"8px", fontWeight:"900"}}>← Back</button>
<h2 style={{color:"#D4AF37", margin:0, fontWeight:"900"}}>$IM ₿anc</h2>
</div>

  
<div style={{display:"grid", gridTemplateColumns:"1fr 1fr", gap:"12px", marginTop:"14px"}}>
{bancOrder.map((k:string)=> k==="gold" ? <button key="gold" onClick={()=>{setPolicyPlan("GOLD"); setSimBancBlock("gold");}} style={{background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", cursor:"pointer", minHeight:"110px", ...smoothGridStyle}}>Gold<br/>$tatu$<br/><span style={{fontSize:"11px"}}>({goldCount}/30)</span></button> : k==="silver" ? <button key="silver" onClick={()=>{setPolicyPlan("SILVER"); setSimBancBlock("silver");}} style={{background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", cursor:"pointer", minHeight:"110px", ...smoothGridStyle}}>$ilver<br/>$tatu$<br/><span style={{fontSize:"11px"}}>({silverCount}/60)</span></button> : k==="bronze" ? <button key="bronze" onClick={()=>{setPolicyPlan("BRONZE"); setSimBancBlock("bronze");}} style={{background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", cursor:"pointer", minHeight:"110px", ...smoothGridStyle}}>₿ron$<br/>$tatu$<br/><span style={{fontSize:"11px"}}>$OON</span></button> : k==="will" ? <button key="will" onClick={()=>setSimBancBlock("will")} style={{background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", cursor:"pointer", minHeight:"110px", ...smoothGridStyle}}>$IM<br/>Will<br/><span style={{fontSize:"11px"}}>({willRows.length})</span></button> : k==="memory" ? <button key="memory" onClick={()=>setSimBancBlock("memory")} style={{background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", cursor:"pointer", minHeight:"110px", ...smoothGridStyle}}>Memory<br/>CRO$$ ✝️</button> : k==="assets" ? <button key="assets" onClick={()=>setSimBancBlock("assets")} style={{background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", cursor:"pointer", minHeight:"110px", ...smoothGridStyle}}>A$$ET$<br/><span style={{fontSize:"11px"}}>({products.length})</span></button> : k==="balance" ? <button key="balance" onClick={()=>setSimBancBlock("balance")} style={{background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", cursor:"pointer", minHeight:"110px", ...smoothGridStyle}}>💰<br/>₿alance<br/><span style={{fontSize:"11px"}}>R{policyBalance}</span></button> : <button key="statement" onClick={()=>setSimBancBlock("statement")} style={{background:"#111", color:"white", border:"1px solid #D4AF37", borderRadius:"16px", padding:"28px 10px", fontWeight:"900", fontSize:"16px", cursor:"pointer", minHeight:"110px", ...smoothGridStyle}}>🧾<br/>$tatement<br/><span style={{fontSize:"11px"}}>({myApproved.length})</span></button>)}
</div>
    <div style={{display:"flex", justifyContent:"space-between", alignItems:"center", marginTop:"16px"}}><button onPointerDown={()=>startRotateHold("banc", -1)} onPointerUp={stopRotateHold} onPointerLeave={stopRotateHold} onContextMenu={(e:any)=>e.preventDefault()} style={{...rotateBtnStyle, background:"#222", color:"white", border:"2px solid #D4AF37"}}>↺</button><button onPointerDown={()=>startRotateHold("banc", 1)} onPointerUp={stopRotateHold} onPointerLeave={stopRotateHold} onContextMenu={(e:any)=>e.preventDefault()} style={{...rotateBtnStyle, background:"#D4AF37", color:"black", border:"none"}}>↻</button></div>
</div>
)}

{(simBancBlock==="gold" || simBancBlock==="silver" || simBancBlock==="bronze") && (
<div>
<div style={{display:"flex", alignItems:"center", gap:"10px", marginBottom:"15px"}}>
<button onClick={()=>setSimBancBlock("hub")} style={{background:"#222", color:"white", border:"1px solid #333", padding:"8px 12px", borderRadius:"8px", fontWeight:"900"}}>← Banc</button>
<h2 style={{color:"#D4AF37", margin:0, fontWeight:"900"}}>{policyPlan==="GOLD" ? "Gold $tatu$" : policyPlan==="SILVER" ? "$ilver $tatu$" : "Bron$ $tatu$"}</h2>
</div>
<div style={{marginTop:"16px", border:"1px solid #D4AF37", borderRadius:"12px", padding:"14px"}}>
  <div style={{fontWeight:"900", color:"#D4AF37", fontSize:"14px"}}>{policyPlan==="GOLD" ? "Gold $tatu$ • LIVE" : policyPlan==="SILVER" ? "$ilver $tatu$ • LIVE" : "Bron$ $tatu$ • LIVE"} • {POLICY_PLANS[policyPlan].label}</div>

<div style={{display:"flex", justifyContent:"space-between"}}>
<div><div style={{color:"#aaa", fontSize:"11px"}}>POLICY BALANCE</div><div style={{color:"white", fontSize:"32px", fontWeight:"900"}}>{myPolicy && myPlanPending ? "🔒 LOCKED" : "R"+policyBalance}</div><div style={{color:"#D4AF37", fontSize:"11px"}}>#{policyNumber} • {POLICY_PLANS[policyPlan].label}</div></div>
<div style={{textAlign:"right"}}><div style={{color:"#aaa", fontSize:"11px"}}>{policyPlan==="BRONZE" ? "COVER" : "PAYOUT"}</div><div style={{color:"#D4AF37", fontSize:"24px", fontWeight:"900"}}>{policyPlan==="BRONZE" ? "TCP" : "R"+POLICY_PLANS[policyPlan].payout}</div><div style={{color:"white", fontSize:"11px"}}>Signup R{POLICY_PLANS[policyPlan].signup} • R{POLICY_PLANS[policyPlan].monthly}/pm</div></div>
</div>
{!myPolicy && policyPage==="signup" && (
<div style={{marginTop:"12px", background:"#0a0a0a", padding:"12px", borderRadius:"12px", border:"1px solid #333"}}>
<div style={{fontWeight:"900", marginBottom:"8px"}}>Sign Up — Locked After Signup</div>
<input value={policyName} onChange={(e:any)=>setPolicyName(e.target.value)} placeholder="Full Real Name" style={{width:"100%", padding:"12px", background:"#111", color:"white", border:"1px solid #333", borderRadius:"10px", marginBottom:"8px"}} />
<input value={policyId} onChange={(e:any)=>setPolicyId(e.target.value)} placeholder="ID Number" style={{width:"100%", padding:"12px", background:"#111", color:"white", border:"1px solid #333", borderRadius:"10px", marginBottom:"8px"}} />
<input value={policyPhone} onChange={(e:any)=>setPolicyPhone(e.target.value)} placeholder="Phone" style={{width:"100%", padding:"12px", background:"#111", color:"white", border:"1px solid #333", borderRadius:"10px", marginBottom:"8px"}} />
<input value={policyAddress} onChange={(e:any)=>setPolicyAddress(e.target.value)} placeholder="Address" style={{width:"100%", padding:"12px", background:"#111", color:"white", border:"1px solid #333", borderRadius:"10px", marginBottom:"8px"}} />
<div style={{background:"#222", padding:"10px", borderRadius:"10px", fontSize:"13px", marginBottom:"10px"}}>Reference: <b style={{color:"#D4AF37"}}>{policyRef || "SIMPOLICY NAME 1234"}</b></div>
<div style={{display:"flex", gap:"8px"}}>
{policyPlan==="GOLD" && (<button onClick={()=>signupPolicy("GOLD",600)} disabled={goldCount>=30} style={{flex:1, padding:"14px", background:goldCount>=30?"#333":"#D4AF37", color:goldCount>=30?"#888":"black", border:"none", borderRadius:"12px", fontWeight:"900"}}>GOLD R600 • {30-goldCount} left</button>)}
{policyPlan==="SILVER" && (<button onClick={()=>signupPolicy("SILVER",300)} disabled={silverCount>=60} style={{flex:1, padding:"14px", background:silverCount>=60?"#333":"#c0c0c0", color:"black", border:"none", borderRadius:"12px", fontWeight:"900"}}>SILVER R300 • {60-silverCount} left</button>)}
  {policyPlan==="BRONZE" && (<button onClick={()=>signupPolicy("BRONZE",120)} style={{flex:1, padding:"14px", background:"#cd7f32", color:"black", border:"none", borderRadius:"12px", fontWeight:"900"}}>BRON$ R120 • {999-bronzeCount} left</button>)}
</div>
<div style={{fontSize:"11px", color:"#888", marginTop:"8px"}}>You get lowest freed number. If #4 lapsed, you become #4.</div>
</div>
)}
  
{myPolicy && myPlanApproved && policyPage==="statement" && (
<div style={{marginTop:"12px"}}>
<div style={{background:"#222", padding:"10px", borderRadius:"10px", fontSize:"13px"}}>PayShap Ref: <b style={{color:"#D4AF37"}}>{myPolicy.reference}</b> <button onClick={()=>navigator.clipboard?.writeText(myPolicy.reference)} style={{background:"#D4AF37", border:"none", padding:"6px 10px", borderRadius:"8px", fontWeight:"900"}}>Copy</button></div>
<div style={{display:"flex", gap:"6px", marginTop:"10px", flexWrap:"wrap"}}>
<button onClick={()=>payPolicy(myPolicy.plan==="GOLD"?100:50,"monthly")} style={{flex:1, padding:"12px", background:"#222", color:"white", border:"1px solid #333", borderRadius:"10px", fontWeight:"900"}}>{myPolicy.plan==="GOLD"?"R100 Monthly":"R50 Monthly"}</button>
<button onClick={()=>payPolicy(200,"final")} style={{flex:1, padding:"12px", background:"#222", color:"white", border:"1px solid #333", borderRadius:"10px", fontWeight:"900"}}>R200 Final</button>
<button onClick={()=>changePlan("SILVER",50,"downgrade")} style={{flex:1, padding:"12px", background:"#222", color:"white", border:"1px solid #333", borderRadius:"10px", fontWeight:"900"}}>R50 Downgrade</button>
<button onClick={()=>changePlan("GOLD",400,"upgrade")} style={{flex:1, padding:"12px", background:"#222", color:"white", border:"1px solid #333", borderRadius:"10px", fontWeight:"900"}}>R400 Upgrade</button>
</div>
<div style={{fontSize:"11px", color:"#888", marginTop:"6px"}}>If not approved after 2 days, call / WhatsApp SIM Banc. Leah checks real Capitec statement, not screenshot.</div>
</div>
)}
  {myPolicy && myPlanPending && policyPage==="pending" && (<div style={{marginTop:"16px", background:"#1a1200", border:"1px solid #ff9900", padding:"14px", borderRadius:"12px"}}><div style={{fontWeight:"900", color:"#ff9900"}}>🟠 PENDING — {myPolicy.plan} R{myPolicy.plan==="GOLD"?600:myPolicy.plan==="SILVER"?300:120}</div><div style={{fontSize:"12px", color:"#aaa", marginTop:"6px"}}>Leah checks real Capitec statement. No cancel, no edit. If not approved after 2 days, call / WhatsApp SIM Banc.</div><div style={{fontSize:"12px", color:"#D4AF37", marginTop:"6px"}}>Ref: {myPolicy.reference}</div></div>)}
{policyPage==="statement" && (<div style={{fontWeight:"900", marginTop:"16px", marginBottom:"8px"}}>Statement — Approved only counts</div>)}
{policyPayments.filter((p:any)=>p.handle===myHandle).map((p:any)=>(
<div key={p.id} style={{background:"#0a0a0a", padding:"12px", borderRadius:"12px", border:"1px solid #333", marginBottom:"8px"}}>
<div style={{display:"flex", justifyContent:"space-between"}}><div style={{fontWeight:"900"}}>R{p.amount} — {p.payment_type} • #{p.member_number}</div><div style={{fontWeight:"900", color:p.status==="approved"?"#2ecc71":p.status==="pending"?"#ff9900":"#ff4444"}}>{p.status==="approved"?"🟢 APPROVED / LOCKED":p.status==="pending"?"🟠 PENDING":"🔴 REJECTED"}</div></div>
<div style={{fontSize:"11px", color:"#888"}}>{new Date(p.created_at).toLocaleString()} • Ref: {p.reference}</div>
{p.admin_note && <div style={{fontSize:"12px", color:"#D4AF37", marginTop:"6px"}}>Correction: {p.admin_note}</div>}
{p.status==="pending" && <div style={{fontSize:"11px", color:"#888"}}>Locked — Cannot cancel / edit pending.</div>}
{myHandle==="leah" && p.status==="pending" && (<div style={{display:"flex", gap:"6px", marginTop:"8px"}}><button onClick={()=>approvePolicyPayment(p)} style={{flex:1, background:"#2ecc71", border:"none", padding:"10px", borderRadius:"10px", fontWeight:"900"}}>Approve</button><button onClick={()=>rejectPolicyPayment(p)} style={{flex:1, background:"#ff4444", border:"none", padding:"10px", borderRadius:"10px", fontWeight:"900", color:"white"}}>Reject</button></div>)}
{myHandle==="leah" && p.status==="approved" && (<div style={{display:"flex", gap:"6px", marginTop:"8px"}}><input value={correctionNote} onChange={(e:any)=>setCorrectionNote(e.target.value)} placeholder="Correction note below line only" style={{flex:1, padding:"10px", background:"#111", color:"white", border:"1px solid #333", borderRadius:"10px"}} /><button onClick={()=>addCorrection(p)} style={{background:"#D4AF37", border:"none", padding:"10px", borderRadius:"10px", fontWeight:"900"}}>Add Note</button></div>)}
</div>
))}
{policyPayments.filter((p:any)=>p.handle===myHandle).length===0 && <div style={{color:"#888", fontSize:"13px"}}>No policy payments yet.</div>}
<button onClick={()=>window.print()} style={{width:"100%", marginTop:"12px", background:"#222", color:"white", padding:"12px", borderRadius:"10px", border:"1px solid #333", fontWeight:"900"}}>Download / Print PDF Statement</button>
<div style={{color:"#888", fontSize:"11px", textAlign:"center", marginTop:"8px"}}>Claim = AT BRANCH ONLY • PayShap • Ref: SIMPOLICY NAME + ID last 4</div>
</div>
</div>
)}



{simBancBlock==="will" && (
<div>
<div style={{display:"flex", alignItems:"center", gap:"10px", marginBottom:"15px"}}>
<button onClick={()=>setSimBancBlock("hub")} style={{background:"#222", color:"white", border:"1px solid #333", padding:"8px 12px", borderRadius:"8px", fontWeight:"900"}}>← Banc</button>
<h2 style={{color:"#D4AF37", margin:0, fontWeight:"900"}}>$IM Will</h2>
</div>
<div style={{marginTop:"16px", border:"1px solid #333", borderRadius:"12px", padding:"14px"}}>
<div style={{color:"white", fontWeight:"900"}}>$IM Will • Columns, not just textbox</div>
<div style={{color:"#aaa", fontSize:"12px", marginTop:"6px"}}>Pick Private Asset → Pick Handle who gets it → Last Message. Will stays even if Policy lapses.</div>
<div style={{marginTop:"12px", fontWeight:"900"}}>Beneficiaries — Up to 6 • #1 first if alive</div>
{beneRows.map((b:any, idx:number)=>(
<div key={b.id} style={{display:"flex", justifyContent:"space-between", background:"#0a0a0a", padding:"10px", borderRadius:"10px", border:"1px solid #333", marginBottom:"6px"}}><div><div style={{fontWeight:"900"}}>#{idx+1} {b.real_name || b.handle}</div><div style={{fontSize:"11px", color:"#888"}}>{b.handle} • ID: {b.id_number || "-"}</div></div><button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("deleteBene");try{await deleteBene(b.id);}finally{setBusy(null);}}} style={{background:"#ff4444", border:"none", padding:"8px 12px", borderRadius:"10px", fontWeight:"900", color:"white"}}>{busy==="deleteBene" ? (<DollarLoader />) : "Delete"}</button></div>
))}
<div style={{display:"flex", gap:"6px", marginTop:"8px", flexWrap:"wrap"}}>
<input value={beneHandle} onChange={(e:any)=>setBeneHandle(e.target.value)} placeholder="Beneficiary handle" style={{flex:1, padding:"10px", background:"#111", color:"white", border:"1px solid #333", borderRadius:"10px"}} />
<input value={beneName} onChange={(e:any)=>setBeneName(e.target.value)} placeholder="Real Name" style={{flex:1, padding:"10px", background:"#111", color:"white", border:"1px solid #333", borderRadius:"10px"}} />
<input value={beneId} onChange={(e:any)=>setBeneId(e.target.value)} placeholder="ID" style={{flex:1, padding:"10px", background:"#111", color:"white", border:"1px solid #333", borderRadius:"10px"}} />
<button onClick={addBene} style={{background:"#D4AF37", border:"none", padding:"10px 16px", borderRadius:"10px", fontWeight:"900"}}>Add Beneficiary</button>
</div>
<div style={{fontWeight:"900", marginTop:"16px"}}>Will — Who Gets What</div>
<div style={{display:"flex", gap:"6px", marginTop:"8px", flexWrap:"wrap"}}>
<select value={willAsset} onChange={(e:any)=>setWillAsset(e.target.value)} style={{flex:1, padding:"10px", background:"#111", color:"white", border:"1px solid #333", borderRadius:"10px"}}>
<option value="">Pick Private Asset</option>
{products.filter((p:any)=>p.status==="not_for_sale").map((p:any)=>(<option key={p.id} value={p.title}>{p.title} — R{p.price}</option>))}
<option value="House">House</option><option value="Car">Car</option><option value="Farm">Farm</option>
</select>
<input value={willToHandle} onChange={(e:any)=>setWillToHandle(e.target.value)} placeholder="To handle — e.g. thabo" style={{flex:1, padding:"10px", background:"#111", color:"white", border:"1px solid #333", borderRadius:"10px"}} />
</div>
<input value={willMessage} onChange={(e:any)=>setWillMessage(e.target.value)} placeholder="Last message for family..." style={{width:"100%", padding:"10px", background:"#111", color:"white", border:"1px solid #333", borderRadius:"10px", marginTop:"8px"}} />
<button onClick={addWillRow} style={{width:"100%", background:"#D4AF37", border:"none", padding:"12px", borderRadius:"10px", fontWeight:"900", marginTop:"8px"}}>Add Will Row</button>
{willRows.map((w:any)=>(
<div key={w.id} style={{background:"#0a0a0a", padding:"12px", borderRadius:"12px", border:"1px solid #333", marginTop:"8px"}}>
<div style={{fontWeight:"900"}}>{w.asset_title} → {w.to_name || w.to_handle}</div>
{w.last_message && <div style={{fontSize:"12px", color:"#aaa", marginTop:"4px"}}>Message: {w.last_message}</div>}
<button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("deleteWill");try{await deleteWillRow(w.id);}finally{setBusy(null);}}} style={{background:"#ff4444", border:"none", padding:"8px 12px", borderRadius:"10px", fontWeight:"900", color:"white", marginTop:"8px"}}>{busy==="deleteWill" ? (<DollarLoader />) : "Delete"}</button>
</div>
))}
</div>
</div>
)}

{simBancBlock==="memory" && (
<div>
<div style={{display:"flex", alignItems:"center", gap:"10px", marginBottom:"15px"}}>
<button onClick={()=>setSimBancBlock("hub")} style={{background:"#222", color:"white", border:"1px solid #333", padding:"8px 12px", borderRadius:"8px", fontWeight:"900"}}>← Banc</button>
<h2 style={{color:"#D4AF37", margin:0, fontWeight:"900"}}>Memory Cross ✝️</h2>
</div>
<div style={{marginTop:"16px", border:"1px solid #333", borderRadius:"12px", padding:"14px"}}>

<div style={{color:"#aaa", fontSize:"12px", marginTop:"6px"}}>Tombstone donations</div>
</div>
</div>
)}
    {simBancBlock==="assets" && (
<div>
<div style={{display:"flex", alignItems:"center", gap:"10px", marginBottom:"15px"}}>
<button onClick={()=>setSimBancBlock("hub")} style={{background:"#222", color:"white", border:"1px solid #333", padding:"8px 12px", borderRadius:"8px", fontWeight:"900"}}>← Banc</button>
<h2 style={{color:"#D4AF37", margin:0, fontWeight:"900"}}>A$$ET$</h2>
</div>
<div style={{color:"#D4AF37", fontSize:"11px", fontWeight:"900", opacity:0.6}}>Your 12 A$$ET$ — Private only, no For Sale / $hop</div>
<div style={{display:"grid", gridTemplateColumns:"1fr 1fr", gap:"12px", marginTop:"14px"}}>
{splitAssets(products).privateAssets.map((p:any)=>(
<div key={p.id} onClick={()=>openImageModal(p.img, {id:p.id, img:p.img, price:p.price, title:p.title, owner_email:email, owner_handle:myHandle, isMine:true, status:p.status, drive_file_id:p.drive_file_id, ad_expires_at:p.ad_expires_at, adExpiresAt:p.ad_expires_at})} style={{background:"#111", borderRadius:"14px", overflow:"hidden", border:"1px solid #2a2a2a", position:"relative", height:"220px", cursor:"pointer"}}>
<img src={p.img} style={{position:"absolute", inset:0, width:"100%", height:"100%", objectFit:"cover"}}/>
<div style={{position:"absolute", inset:0, background:"linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.3) 35%, transparent 55%)"}}/>
<div style={{position:"absolute", bottom:0, left:0, right:0, padding:"10px 8px 8px", zIndex:3}}>
<div style={{fontSize:"12px", fontWeight:"bold", color:"white", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis"}}>{p.title}</div>
<div style={{fontWeight:"900", color:"#D4AF37", fontSize:"14px"}}>${Number(p.price).toFixed(2)}</div>
<div style={{fontSize:"9px", color:"#ccc"}}>{p.status || "for_sale"}</div>
</div>
</div>))}
</div>
{splitAssets(products).privateAssets.length===0 && (<div style={{textAlign:"center", color:"#666", background:"#111", padding:"20px", borderRadius:"12px", marginTop:"14px"}}>Limited to 12 Assets</div>)}
</div>
)}
 {simBancBlock==="balance" && (<div><div style={{display:"flex", alignItems:"center", gap:"10px", marginBottom:"15px"}}><button onClick={()=>setSimBancBlock("hub")} style={{background:"#222", color:"white", border:"1px solid #333", padding:"8px 12px", borderRadius:"8px", fontWeight:"900"}}>← Banc</button><h2 style={{color:"#D4AF37", margin:0, fontWeight:"900"}}>💰 Balance</h2></div>
<div style={{background:"#111", border:"1px solid #D4AF37", borderRadius:"16px", padding:"20px", textAlign:"center"}}><div style={{color:"#aaa", fontSize:"11px"}}>AVAILABLE BALANCE — YOUR 75% ONLY</div><div style={{color:"white", fontSize:"32px", fontWeight:"900"}}>R{walletBalance.toFixed(2)}</div><div style={{color:"#888", fontSize:"11px", marginTop:"6px"}}>Lifetime earned: R{walletLifetime.toFixed(2)} • This month: R{walletMonth.toFixed(2)}</div><div style={{color:"#D4AF37", fontSize:"11px"}}>All money sits in Peach • Balance = what Peach owes you</div></div>
{isAdmin && (<div style={{background:"#0a1a00", border:"1px solid #00ff88", borderRadius:"16px", padding:"16px", marginTop:"12px", textAlign:"center"}}><div style={{color:"#00ff88", fontSize:"11px"}}>🏛️ ADMIN — WORTH HUB 25% POT</div><div style={{color:"white", fontSize:"28px", fontWeight:"900"}}>R{adminPlatformBalance.toFixed(2)}</div><div style={{color:"#888", fontSize:"11px"}}>Sum of all 25% shares • Admin only</div></div>)}
<div style={{display:"flex", gap:"10px", marginTop:"14px"}}><button onClick={()=>setSimBancBlock("statement")} style={{flex:1, background:"#222", color:"white", padding:"14px", borderRadius:"12px", border:"1px solid #333", fontWeight:"900"}}>🧾 View $tatement</button><button disabled={!!busy} onClick={async()=>{ if(busy) return; setBusy("withdraw"); try{ await requestWithdraw(); }finally{ setBusy(null); } }} style={{flex:1, background: busy==="withdraw" ? "#333" : "#D4AF37", color: busy==="withdraw" ? "white" : "black", padding:"14px", borderRadius:"12px", border:"none", fontWeight:"900", cursor: busy==="withdraw" ? "wait" : "pointer"}}>{busy==="withdraw" ? (<DollarLoader />) : "💸 Withdraw"}</button></div>
<div style={{color:"#888", fontSize:"11px", textAlign:"center", marginTop:"10px"}}>Transfer from $IM Banc</div></div>)}
{simBancBlock==="statement" && (<div><div style={{display:"flex", alignItems:"center", gap:"10px", marginBottom:"15px"}}><button onClick={()=>setSimBancBlock("hub")} style={{background:"#222", color:"white", border:"1px solid #333", padding:"8px 12px", borderRadius:"8px", fontWeight:"900"}}>← Banc</button><h2 style={{color:"#D4AF37", margin:0, fontWeight:"900"}}>🧾 $tatement</h2><button onClick={downloadStatementPDF} style={{marginLeft:"auto", background:"#222", color:"white", border:"1px solid #D4AF37", padding:"8px 12px", borderRadius:"20px", fontSize:"11px", fontWeight:"900"}}>⬇️ PDF</button></div>
<div style={{display:"flex", gap:"8px", marginBottom:"12px"}}><input placeholder="🔍 Search by handle / category" value={stmtSearch} onChange={e=>setStmtSearch(e.target.value)} style={{flex:1, minWidth:0, boxSizing:"border-box", background:"#111", border:"1px solid #333", color:"white", padding:"10px", borderRadius:"12px"}}/><select value={stmtFilter} onChange={e=>setStmtFilter(e.target.value)} style={{background:"#111", color:"white", border:"1px solid #333", padding:"10px", borderRadius:"12px", flexShrink:0}}><option value="all">All</option><option value="in">Received</option><option value="out">Withdrawn</option></select></div>
{filteredWallet.length===0 ? (<div style={{color:"#666", textAlign:"center", background:"#111", padding:"20px", borderRadius:"12px"}}>No transactions yet — sell a sub, your Statement fills itself</div>) : filteredWallet.map((t:any)=>(<div key={t.id} style={{display:"flex", justifyContent:"space-between", background:"#111", padding:"12px", borderRadius:"12px", marginBottom:"8px", border:"1px solid #222"}}><div><div style={{fontWeight:"900", fontSize:"13px"}}>{t.type==="withdraw" ? "💸 Withdraw" : "💰 Sub — "+(t.category||"Worth Hub")}</div><div style={{fontSize:"11px", color:"#888"}}>{t.from_handle ? "From "+t.from_handle+" • " : ""}{new Date(t.created_at).toLocaleDateString()} • {t.peach_ref||"Peach"}</div></div><div style={{fontWeight:"900", color: t.type==="withdraw" ? "#ff4444" : "#00ff88"}}>{t.type==="withdraw" ? "- R"+Number(t.amount_creator||0).toFixed(2) : "+ R"+Number(t.amount_creator||0).toFixed(2)}</div></div>))}
</div>)} 
</div>
  )}
  {checkoutPage && (<div style={{position:"fixed", inset:0, background:"rgba(0,0,0,0.9)", zIndex:99999, display:"flex", alignItems:"center", justifyContent:"center", padding:"20px"}}><div style={{background:"#111", border:"2px solid #D4AF37", borderRadius:"20px", padding:"20px", width:"100%", maxWidth:"340px", textAlign:"center"}}>
<div style={{fontSize:"32px"}}>🧾</div><div style={{color:"#D4AF37", fontWeight:"900", fontSize:"18px", margin:"8px 0"}}>Worth Hub Checkout</div>
<div style={{textAlign:"left", background:"#222", borderRadius:"12px", padding:"12px", fontSize:"13px", color:"white"}}><div><b>Pay to:</b> {checkoutPage.creator_handle}</div><div><b>Page:</b> {checkoutPage.category}</div><div><b>Price:</b> R{Number(checkoutPage.price||0).toFixed(2)} / month</div><div style={{marginTop:"8px", color:"#888", fontSize:"11px"}}>Worth Hub (Pty) Ltd<br/>Checkout opens here</div><div style={{marginTop:"8px", color:"#00ff88", fontSize:"11px"}}>Creator gets 75% = R{(Number(checkoutPage.price||0)*0.75).toFixed(2)} • Worth Hub gets 25% = R{(Number(checkoutPage.price||0)*0.25).toFixed(2)}</div></div>
<div style={{display:"flex", gap:"10px", marginTop:"16px"}}><button onClick={()=>setCheckoutPage(null)} style={{flex:1, background:"#222", color:"white", padding:"14px", borderRadius:"12px", border:"1px solid #333", fontWeight:"700"}}>Cancel</button><button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("pay");try{await confirmPeachPayV1();}finally{setBusy(null);}}} style={{flex:1, background:"#D4AF37", color:"black", padding:"14px", borderRadius:"12px", border:"none", fontWeight:"900"}}>{busy==="pay" ? (<DollarLoader />) : `💳 Pay R${Number(checkoutPage.price||0).toFixed(2)}`}</button></div>
</div></div>)}
{showDriveGate && (<div style={{position:"fixed", inset:0, background:"#000", zIndex:999999, display:"flex", alignItems:"center", justifyContent:"center", padding:"20px", textAlign:"center"}}><div><div style={{fontSize:"40px"}}>💾</div><div style={{color:"#D4AF37", fontWeight:"900", fontSize:"20px", margin:"10px 0"}}>Connect Your Drive First</div><div style={{color:"#888", fontSize:"13px", marginBottom:"16px"}}>Signup = Gmail + Drive permission.<br/>Your Drive = Your $torage.<br/>Your Files.</div><button onClick={()=>connectDriveAuto(1, email)} style={{background:"#D4AF37", color:"black", padding:"14px 22px", borderRadius:"12px", border:"none", fontWeight:"900"}}>✅ Connect Drive 1 — {email}</button><div style={{color:"#888", fontSize:"11px", marginTop:"10px"}}>Allow Worth Hub $torage Acsess.</div><button onClick={()=>setView("feed")} style={{background:"#222", color:"white", padding:"12px 20px", borderRadius:"12px", border:"1px solid #333", fontWeight:"900", marginTop:"10px", width:"100%"}}>Skip for now — Browse Only</button></div></div>)}
        {nowPlaying && nowPlaying.id && getLiveDriveUrl(nowPlaying) && (<div style={{position:"fixed", top:0, left:0, right:0, height:"50vh", background:"rgba(0,0,0,0.95)", zIndex:999999, display:"flex", flexDirection:"column", padding:"16px", borderBottom:"2px solid #D4AF37", overflow:"auto"}}>
<div style={{display:"flex", justifyContent:"space-between", alignItems:"center"}}><b style={{color:"white"}}>{isLockedPreview(nowPlaying) ? "🔒 Preview — 30 sec" : "▶️ Now Playing"}</b><button onClick={closePlayer} style={{background:"#222", color:"white", border:"1px solid #333", padding:"8px 14px", borderRadius:"20px", fontWeight:"900"}}>✕ Close</button></div>
<div style={{color:"white", fontWeight:"900", marginTop:"8px"}}>{nowPlaying.title}</div>
<div style={{fontSize:"12px", color:"#888"}}>{displayNameOf(nowPlaying.owner_handle)} • {nowPlaying.owner_handle} • {nowPlaying.category}</div>
<div style={{fontSize:"11px", color:"#888", marginTop:"4px"}}>👁 {(worthCounts[nowPlaying.id]?.views || 0)} • ❤️ {(worthCounts[nowPlaying.id]?.loves || 0)} • 💪 {(worthCounts[nowPlaying.id]?.likes || 0)}</div>
{isLockedPreview(nowPlaying) && (<div style={{background:"#331a00", border:"1px solid #ffaa00", borderRadius:"12px", padding:"12px", marginTop:"10px", textAlign:"center"}}><div style={{color:"#ffaa00", fontWeight:"900", fontSize:"13px"}}>🔒 Locked — Subscribe to unlock full</div><button onClick={()=>{ const pg = {category:nowPlaying.category, price:worthPages.find((x:any)=>x.category===nowPlaying.category)?.price||0, creator_handle:nowPlaying.owner_handle}; closePlayer(); openCheckout(pg, nowPlaying.owner_handle); }} style={{background:"#D4AF37", color:"black", padding:"12px 20px", borderRadius:"12px", border:"none", fontWeight:"900", marginTop:"8px"}}>🔓 Subscribe — Unlock Full</button></div>)}
{nowPlaying.file_type==="video" ? (<video key={nowPlaying.id} src={getLiveDriveUrl(nowPlaying)} controls autoPlay playsInline onPlay={()=>addWorthView(nowPlaying.id)} style={{width:"100%", borderRadius:"16px", marginTop:"14px", background:"#000", height: hubCollapsed ? "50vh" : "85vh", objectFit:"contain", transform:`rotate(${hubRotate}deg)`}} onTimeUpdate={(e:any)=>{ if(isLockedPreview(nowPlaying) && e.target.currentTime>30){ e.target.currentTime=30; e.target.pause(); alert("Preview over — 30 sec only bro. Subscribe to hear full."); } }} onSeeked={(e:any)=>{ if(isLockedPreview(nowPlaying) && e.target.currentTime>30){ e.target.currentTime=30; e.target.pause(); } }} />)
: nowPlaying.file_type==="photo" ? (<img src={getLiveDriveUrl(nowPlaying)} alt={nowPlaying.title} style={{width:"100%", borderRadius:"16px", marginTop:"14px", height: hubCollapsed ? "50vh" : "85vh", objectFit:"contain", background:"#000", transform:`rotate(${hubRotate}deg)`}} />)
: (<div style={{background:"#111", borderRadius:"16px", padding:"20px", marginTop:"14px", textAlign:"center", transform:`rotate(${hubRotate}deg)`}}><div style={{fontSize:"48px"}}>🎵</div><audio key={nowPlaying.id} src={getLiveDriveUrl(nowPlaying)} controls autoPlay onPlay={()=>addWorthView(nowPlaying.id)} style={{width:"100%", marginTop:"12px"}} onTimeUpdate={(e:any)=>{ setPlayerPos(e.target.currentTime); if(isLockedPreview(nowPlaying) && e.target.currentTime>30){ e.target.currentTime=30; e.target.pause(); alert("Preview over — 30 sec only bro. Subscribe to hear full."); } }} onSeeked={(e:any)=>{ if(isLockedPreview(nowPlaying) && e.target.currentTime>30){ e.target.currentTime=30; e.target.pause(); } }} /><div style={{color:"#888", fontSize:"11px", marginTop:"8px"}}>{isLockedPreview(nowPlaying) ? "Preview: 0:00 — 0:30 • No seek past 30s • " : ""}Playing: {Math.floor(playerPos)}s • Stream: R2 → Phone</div><div style={{display:"flex", gap:"8px", marginTop:"12px"}}><button onClick={()=>{ const idx = worthProof.findIndex((x:any)=>x.id===nowPlaying.id); const next = worthProof[(idx+1)%worthProof.length]; if(next) openPlayer(next); }} style={{flex:1, background:"#222", color:"white", padding:"12px", borderRadius:"12px", border:"1px solid #333", fontWeight:"900"}}>⏭️ Next</button><button onClick={()=>{ const idx = worthProof.findIndex((x:any)=>x.id===nowPlaying.id); const prev = worthProof[(idx-1+worthProof.length)%worthProof.length]; if(prev) openPlayer(prev); }} style={{flex:1, background:"#222", color:"white", padding:"12px", borderRadius:"12px", border:"1px solid #333", fontWeight:"900"}}>⏮️ Prev</button></div></div>)}
<div style={{display:"flex", gap:"8px", marginTop:"12px"}}>
  <button onClick={()=>shareWorth(nowPlaying)} style={{flex:1, background:"#1877F2", color:"white", border:"none", padding:"12px", borderRadius:"12px", fontWeight:"900"}}>📤 Share to Facebook</button>
  {isLockedPreview(nowPlaying) && <button onClick={()=>{ const pg={category:nowPlaying.category, price:worthPages.find((x:any)=>x.category===nowPlaying.category)?.price||0, creator_handle:nowPlaying.owner_handle}; closePlayer(); openCheckout(pg, nowPlaying.owner_handle); }} style={{flex:1, background:"#D4AF37", color:"black", border:"none", padding:"12px", borderRadius:"12px", fontWeight:"900"}}>💰 Buy / Subscribe</button>}
</div>
<div style={{display:"flex", gap:"8px", marginTop:"12px"}}><button onClick={()=>startWorthVoiceComment(nowPlaying.id)} style={{flex:1, background: isRecordingVoice ? "#ff4444" : "#222", color:"white", border:"1px solid #333", padding:"12px", borderRadius:"12px", fontWeight:"900"}}>{isRecordingVoice ? "⏹️ "+voiceSecs+"s — tap to send" : "🎙️ Voice Comment"}</button></div>
<div style={{position:"fixed", right:"8px", top:"45%", zIndex:10000, display:"flex", flexDirection:"column", gap:"8px"}}>
  <button onClick={(e)=>{e.stopPropagation(); setHubCollapsed(!hubCollapsed);}} style={{width:"36px", height:"36px", borderRadius:"50%", background:"rgba(0,0,0,0.7)", color:"white", border:"1px solid #555", fontSize:"16px", display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", padding:0}}>{hubCollapsed ? "🔼" : "🔽"}</button>
  <button onClick={(e)=>{e.stopPropagation(); setHubRotate((hubRotate+90)%360);}} style={{width:"36px", height:"36px", borderRadius:"50%", background:"rgba(0,0,0,0.7)", color:"#D4AF37", border:"1px solid #D4AF37", fontSize:"16px", display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", padding:0}}>🔄</button>
  <button onClick={(e)=>{e.stopPropagation(); closePlayer();}} style={{width:"36px", height:"36px", borderRadius:"50%", background:"rgba(0,0,0,0.7)", color:"white", border:"1px solid #555", fontSize:"16px", display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", padding:0}}>✕</button>
</div>
</div>)}


<div style={{position:"fixed", bottom:0, left:0, right:0, width:"100%", maxWidth:"100%", margin:"0 auto", background: theme.navBg, borderTop:"2px solid #0a84ff", display:"flex", justifyContent:"space-around", padding:"10px", zIndex:5000, boxSizing:"border-box"}}>
<div onClick={()=>{ if(askPinForRoom("$IM", lockSim)){navStack.current=["feed","offers"];setSimBlock("hub");setView("offers");} }} style={{color: view==="offers" ? "#0a84ff" : "#888", cursor:"pointer", position:"relative", fontWeight: view==="offers" ? "900" : "400", background: view==="offers" ? (isLightMode ? "#e3f2fd" : "#0a1a2a") : "transparent", padding:"6px 12px", borderRadius:"20px", border: view==="offers" ? "1px solid #0a84ff" : "none"}}>💬 $IM {lockSim ? "🔒" : ""} {myOffersCount>0 && <span style={{position:"absolute", top:"-6px", right:"-8px", background:"red", color:"white", fontSize:"9px", padding:"2px 5px", borderRadius:"10px"}}>{myOffersCount}</span>} {isOfflineMode && <span style={{position:"absolute", top:"-6px", left:"-8px", background:"#0a84ff", color:"white", fontSize:"8px", padding:"2px 4px", borderRadius:"10px"}}>BT</span>}</div>
<div onClick={()=>{ if(askPinForRoom("Worth", lockWorth)){navStack.current=[];setView("feed");} }} style={{color: view==="feed" ? "#0a84ff" : "#888", cursor:"pointer", fontWeight: view==="feed" ? "900" : "400", background: view==="feed" ? (isLightMode ? "#e3f2fd" : "#0a1a2a") : "transparent", padding:"6px 12px", borderRadius:"20px", border: view==="feed" ? "1px solid #0a84ff" : "none"}}>👑 Worth {lockWorth ? "🔒" : ""}</div>
<div onClick={()=>{ if(askPinForRoom("$tore", lockShop)){navStack.current=["feed","accounts"];setView("accounts");} }} style={{color: view==="accounts" ? "#0a84ff" : "#888", cursor:"pointer", fontWeight: view==="accounts" ? "900" : "400", background: view==="accounts" ? (isLightMode ? "#e3f2fd" : "#0a1a2a") : "transparent", padding:"6px 12px", borderRadius:"20px", border: view==="accounts" ? "1px solid #0a84ff" : "none"}}>📦 $tore {lockShop ? "🔒" : ""} {isMarketRefreshing && "↻"}</div>
    <div onClick={()=>{ setCircleTab("hub"); navStack.current=["feed","circle"]; setView("circle"); }} style={{color: view==="circle" ? "#0a84ff" : "#888", cursor:"pointer", fontWeight: view==="circle" ? "900" : "400", background: view==="circle" ? (isLightMode ? "#e3f2fd" : "#0a1a2a") : "transparent", padding:"6px 12px", borderRadius:"20px", border: view==="circle" ? "1px solid #0a84ff" : "none"}}>⭕ Circle</div>
<div onClick={()=>{ if(askPinForRoom("Banc", lockBanc)){navStack.current=["feed","profile"];setView("profile");} }} style={{color: view==="profile" ? "#0a84ff" : "#888", cursor:"pointer", fontWeight: view==="profile" ? "900" : "400", background: view==="profile" ? (isLightMode ? "#e3f2fd" : "#0a1a2a") : "transparent", padding:"6px 12px", borderRadius:"20px", border: view==="profile" ? "1px solid #0a84ff" : "none"}}>🏛️ Banc {lockBanc ? "🔒" : ""}</div>
</div>
{adPopupId && (
<div style={{position:"fixed", inset:0, background:"rgba(0,0,0,0.9)", zIndex:99999, display:"flex", alignItems:"center", justifyContent:"center", padding:"20px"}}>
<div style={{background:"#111", border:"2px solid #D4AF37", borderRadius:"20px", padding:"20px", width:"100%", maxWidth:"340px", textAlign:"center"}}>
<div style={{fontSize:"32px"}}>⏳</div>
<div style={{color:"#D4AF37", fontWeight:"900", fontSize:"18px", margin:"8px 0"}}>How long should this ad run?</div>
<div style={{color:"white", fontSize:"28px", fontWeight:"900"}}>{adHours===168 ? "7 days" : adHours>=24 ? `${Math.round(adHours/24)} day${adHours>24 ? "s" : ""} (${adHours}h)` : `${adHours}h`}</div>
<div style={{color:"#888", fontSize:"11px", marginBottom:"12px"}}>Slide 24h to 7 days • Live countdown on every item</div>
<input type="range" min={24} max={168} step={1} value={adHours} onChange={e=>setAdHours(Number(e.target.value))} style={{width:"100%", accentColor:"#D4AF37"}} />
<div style={{display:"flex", justifyContent:"space-between", fontSize:"10px", color:"#888", marginBottom:"16px"}}><span>24h</span><span>3 days</span><span>7 days</span></div>
<div style={{display:"flex", gap:"10px"}}>
<button onClick={()=>setAdPopupId(null)} style={{flex:1, background:"#222", color:"white", padding:"14px", borderRadius:"12px", border:"1px solid #333", fontWeight:"700"}}>Cancel</button>
<button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("postAd");try{await confirmAdTimer();}finally{setBusy(null);}}} style={{flex:1, background:"#D4AF37", color:"black", padding:"14px", borderRadius:"12px", border:"none", fontWeight:"900"}}>{busy==="postAd" ? (<DollarLoader />) : "POST AD ✅"}</button>
</div>
</div>
</div>
)}
{adExpiredChoiceId && (
<div style={{position:"fixed", inset:0, background:"rgba(0,0,0,0.9)", zIndex:99999, display:"flex", alignItems:"center", justifyContent:"center", padding:"20px"}}>
<div style={{background:"#111", border:"2px solid #ff4444", borderRadius:"20px", padding:"20px", width:"100%", maxWidth:"340px", textAlign:"center"}}>
<div style={{fontSize:"32px"}}>⏰</div>
<div style={{color:"white", fontWeight:"900", fontSize:"18px", margin:"8px 0"}}>Your ad time is up</div>
<div style={{color:"#888", fontSize:"13px", marginBottom:"16px"}}>This item was removed from the $hop.<br/>Delete it, or re-post it with a new timer?</div>
<div style={{display:"flex", flexDirection:"column", gap:"10px"}}>
<button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("repostAd");try{await repostExpiredAd(adExpiredChoiceId);}finally{setBusy(null);}}} style={{background:"#D4AF37", color:"black", padding:"14px", borderRadius:"12px", border:"none", fontWeight:"900"}}>{busy==="repostAd" ? (<DollarLoader />) : "🔁 RE-POST WITH NEW TIMER"}</button>
<button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("deleteAd");try{await deleteExpiredAd(adExpiredChoiceId);}finally{setBusy(null);}}} style={{background:"#ff4444", color:"white", padding:"14px", borderRadius:"12px", border:"none", fontWeight:"900"}}>{busy==="deleteAd" ? (<DollarLoader />) : "🗑️ DELETE AD"}</button>
<button onClick={()=>setAdExpiredChoiceId(null)} style={{background:"#222", color:"white", padding:"12px", borderRadius:"12px", border:"1px solid #333", fontWeight:"700"}}>Keep in ₿anc for now</button>
</div>
</div>
</div>
)}
{showSideloadOpen && <SideloadApp myHandle={myHandle} displayName={displayNameOf(myHandle)} avatar={avatarPreview} isBluetoothEnabled={isBluetoothEnabled} gameMode={gameMode} onBack={()=>{setShowSideloadOpen(false);setStorePage(null);setSearchTab("");setSimBlock("hub");}}/>}
{showSplash && (
  <div style={{ height: '100vh', width: '100vw', background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', position: 'fixed', top: 0, left: 0, zIndex: 9999 }}>
    <img src="/splash.png" style={{ width: '100vw', height: '100vh', objectFit: 'cover' }} alt="splash" />
  </div>
)}
{showCommentsFull && (
<div style={{position:"fixed", inset:0, background: theme.bg, zIndex:10000, display:"flex", flexDirection:"column", width:"100%", maxWidth:"100%", margin:"0 auto", boxSizing:"border-box"}}>
<div style={{display:"flex", alignItems:"center", gap:"12px", padding:"14px", borderBottom:"1px solid #222", background: theme.cardBg}}>
<div onClick={()=>setShowCommentsFull(false)} style={{fontSize:"22px", cursor:"pointer"}}>←</div>
<div style={{fontWeight:"900", fontSize:"16px"}}>Comments ({comments.length})</div>
</div>
<div style={{flex:1, overflowY:"auto", padding:"12px"}}>
{comments.length===0 && <div style={{textAlign:"center", color:"#666", marginTop:"40px"}}>No comments yet. Be first! 💬</div>}
{comments.map((c:any)=>{
  const commenter = profiles.find((p:any)=> p.handle===c.commenter_handle);
  return (
  <div key={c.id} style={{background:"#111", padding:"12px", borderRadius:"12px", marginBottom:"10px", border:"1px solid #222"}}>
    <div style={{display:"flex", gap:"8px", alignItems:"center"}}>
      <img src={commenter?.avatar || "/avatar.png"} style={{width:"32px", height:"32px", borderRadius:"50%"}} />
      <div style={{flex:1}}>
        <div style={{display:"flex", gap:"6px", alignItems:"center"}}>
          <span style={{fontWeight:"900", fontSize:"13px", color:"#D4AF37", cursor:"pointer"}} onClick={()=>{ setShowCommentsFull(false); setShowImageModal(false); loadPublicUser(profiles.find((p:any)=>p.handle===c.commenter_handle) || {handle:c.commenter_handle}); }}>{displayNameOf(c.commenter_handle)} • @{c.commenter_handle}</span>
{c.commenter_handle!==myHandle && <BlockReportBtn u={{handle:c.commenter_handle, name:displayNameOf(c.commenter_handle), avatar:commenter?.avatar_url || commenter?.avatar || ""}} />}
          <span style={{fontSize:"10px", color:"#666"}}>{new Date(c.created_at).toLocaleDateString()}</span>
        </div>
        {c.voice_url ? <audio controls src={c.voice_url} style={{width:"100%", marginTop:"4px"}} /> : <div style={{fontSize:"13px", color:"white", marginTop:"4px", wordBreak:"break-word", whiteSpace:"pre-wrap"}}>{c.text}</div>}
{c.voice_duration_sec ? <div style={{fontSize:"10px", color:"#888"}}>🎙️ Voice • {c.voice_duration_sec}s</div> : null}
        <div style={{display:"flex", gap:"6px", marginTop:"8px"}}>
  {["💪","🖕","❤️","😂"].map((em:any)=>{
    const cr = commentReactions[c.id] || { counts:{}, mine:null };
    const count = cr.counts?.[em] || 0;
    const isMine = cr.mine===em;
    return (
      <button key={em} onClick={()=>handleCommentReaction(c.id, em)} style={{background: isMine ? "#D4AF37" : "#222", color: isMine ? "black" : "white", border:"1px solid #333", padding:"4px 8px", borderRadius:"20px", fontSize:"12px", fontWeight:"900"}}>
        {em} {count>0 ? count : ""}
      </button>
    );
  })}
</div>
      </div>
    </div>
  </div>
  );
})}
</div>
<div style={{flex:"none", padding:"12px", paddingBottom:"20px", borderTop:"1px solid #222", background: theme.cardBg, display:"flex", gap:"8px"}}>
<input value={commentText} onChange={e=>setCommentText(e.target.value)} placeholder="Add a comment... @handle" style={{flex:1, minWidth:0, boxSizing:"border-box", background:"#111", border:"1px solid #333", color:"white", padding:"12px", borderRadius:"20px"}} onKeyDown={(e:any)=> e.key==='Enter' && handleAddComment()} />
<button onClick={()=>startVoiceComment(modalInfo?.id)} style={{background: isRecordingVoice ? "#ff4444" : "#222", color:"white", border:"1px solid #333", padding:"12px", borderRadius:"20px", fontWeight:"900", flexShrink:0}}>{isRecordingVoice ? "⏹️ "+voiceSecs+"s" : "🎙️"}</button>
<button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("postComment");try{await handleAddComment();}finally{setBusy(null);}}} style={{background:"#D4AF37", color:"black", fontWeight:"900", padding:"12px 20px", borderRadius:"20px", border:"none", flexShrink:0}}>{busy==="postComment" ? (<DollarLoader />) : "Post"}</button>
</div>
</div>
)}
{showCalculator && (
<div style={{position:"fixed", inset:0, width:"100vw", height:"100dvh", boxSizing:"border-box", padding:"12px", paddingBottom:"calc(12px + env(safe-area-inset-bottom))", background:"#111", zIndex:10001, display:"flex", flexDirection:"column", gap:"10px", overflow:"hidden"}}>
<div style={{background:"#111", border:"none", borderRadius:"0", width:"100%", minHeight:0, flex:1, boxSizing:"border-box", display:"flex", flexDirection:"column", gap:"10px", overflow:"hidden"}}>
<div style={{display:"flex", width:"100%", justifyContent:"space-between", alignItems:"center", gap:"8px", flexShrink:0}}>
<div style={{fontWeight:"900", color:"#D4AF37", fontSize:"12px"}}>$1M Count • ${zarRate} • {["cm","mm","in","ft"][cmCycle]}</div>
<div onClick={()=>{setShowCalculator(false); setConvertedZAR(""); setCmCycle(0);}} style={{cursor:"pointer", color:"white", fontSize:"22px", fontWeight:"900", flexShrink:0, padding:"4px 2px"}}>❌</div>
</div>

<div style={{background:"black", color:"#D4AF37", width:"100%", boxSizing:"border-box", flexShrink:0, padding:"12px 16px 12px 12px", borderRadius:"10px", textAlign:"right", fontSize:"28px", fontWeight:"900", minHeight:"90px", display:"flex", alignItems:"center", justifyContent:"flex-end", overflow:"hidden", overflowWrap:"anywhere", border:"1px solid #222"}}>{calcDisplay}</div>

{convertedZAR && (
  <div style={{background:"#0a2a0a", color:"#00ff88", padding:"8px 12px", borderRadius:"8px", textAlign:"right", fontSize:"12px", fontWeight:"900", flexShrink:0, border:"1px solid #00ff88", whiteSpace:"pre-line", overflowWrap:"anywhere", lineHeight:"1.4"}}>
    {convertedZAR}
  </div>
)}

<div style={{display:"grid", gridTemplateColumns:"repeat(4, minmax(0, 1fr))", gridTemplateRows:"auto repeat(5, minmax(0, 1fr))", gap:"8px", width:"100%", flex:1, minHeight:0, minWidth:0}}>
{[
  {l:["cm→mm","mm→in","in→ft","ft→cm"][cmCycle], c:"#1a1a3a", v:"CM", t:"cycle"},
  {l:"lb→kg", c:"#1a1a3a", v:"LB"},
  {l:"kg→cup", c:"#1a1a3a", v:"KGCUP"},
  {l:"g→tsp", c:"#1a1a3a", v:"GTSP"},

  {l:"$→R", c:"#00c875", v:"$→R"}, {l:"0", c:"#222", v:"0"}, {l:"%", c:"#333", v:"%"}, {l:"➗", c:"#D4AF37", v:"/"},
  {l:"7", c:"#222", v:"7"}, {l:"8", c:"#222", v:"8"}, {l:"9", c:"#222", v:"9"}, {l:"✖️", c:"#D4AF37", v:"*"},
  {l:"4", c:"#222", v:"4"}, {l:"5", c:"#222", v:"5"}, {l:"6", c:"#222", v:"6"}, {l:"➖", c:"#D4AF37", v:"-"},
  {l:"1", c:"#222", v:"1"}, {l:"2", c:"#222", v:"2"}, {l:"3", c:"#222", v:"3"}, {l:"➕", c:"#D4AF37", v:"+"},
  {l:"⌫", c:"#333", v:"⌫"}, {l:"C", c:"#333", v:"C"}, {l:"●", c:"#222", v:"."}, {l:"🟰", c:"#D4AF37", v:"="},
].map((b,i)=>{
  return (
  <button key={i} onClick={async()=>{
    const num = parseFloat(calcDisplay);
    if(b.v==="C") { setCalcDisplay("0"); setConvertedZAR(""); setCmCycle(0); }
    else if(b.v==="⌫") { setCalcDisplay(p=> p.length>1 ? p.slice(0,-1) : "0"); setConvertedZAR(""); }
    else if(b.v==="="){ 
      try{ 
        let exp = calcDisplay.replace(/%/g,"/100"); 
        let r = Function('"use strict";return ('+exp+')')(); 
        let res = String(r).slice(0,10);
        setCalcDisplay(res);
        if(!isNaN(parseFloat(res))) {
          try {
            let resp = await fetch("https://api.exchangerate-api.com/v4/latest/USD");
            let data = await resp.json();
            let rate = data.rates.ZAR || 18.72;
            setZarRate(rate.toFixed(2));
            setConvertedZAR(`🇿🇦 R ${(parseFloat(res) * rate).toFixed(2)}`);
          } catch { setConvertedZAR(`🇿🇦 R ${(parseFloat(res) * zarRate).toFixed(2)}`); }
        }
      }catch{ setCalcDisplay("Error"); } 
    }
    else if(b.v==="CM"){
      if(isNaN(num)) return;
      if(cmCycle===0){ // cm -> mm
        setConvertedZAR(`📏 ${num} cm = ${num*10} mm`);
        setCmCycle(1);
      } else if(cmCycle===1){ // mm -> inch (assuming input was original cm, but now we show mm to inch logic)
        setConvertedZAR(`📏 ${num} cm = ${(num/2.54).toFixed(2)} inch\n= ${(num*10/25.4).toFixed(2)} inch (from mm)`);
        setCmCycle(2);
      } else if(cmCycle===2){ // inch -> feet
        let inch = num/2.54;
        setConvertedZAR(`📏 ${num} cm = ${inch.toFixed(2)} in = ${(inch/12).toFixed(3)} ft`);
        setCmCycle(3);
      } else { // ft -> cm (cycle back)
        let inch = num/2.54;
        let ft = inch/12;
        setConvertedZAR(`📏 ${num} cm = ${ft.toFixed(4)} ft\nCycle back → cm`);
        setCmCycle(0);
      }
    }
    else if(b.v==="LB"){ if(isNaN(num)) return; setConvertedZAR(`⚖️ ${num} lb = ${(num*0.453592).toFixed(3)} kg`); }
    else if(b.v==="KGCUP"){ if(isNaN(num)) return; setConvertedZAR(`🥣 ${num} kg ≈ ${(num*4.22675).toFixed(2)} cups`); }
    else if(b.v==="GTSP"){ if(isNaN(num)) return; setConvertedZAR(`🥄 ${num} g = ${(num/5).toFixed(1)} tsp = ${(num/15).toFixed(1)} tbsp`); }
    else if(b.v==="$→R"){
      if(isNaN(num)) return;
      try {
        let resp = await fetch("https://api.exchangerate-api.com/v4/latest/USD");
        let data = await resp.json();
        let rate = data.rates.ZAR || 18.72;
        setZarRate(rate.toFixed(2));
        setConvertedZAR(`🇿🇦 R ${(num * rate).toFixed(2)}`);
      } catch { setConvertedZAR(`🇿🇦 R ${(num * zarRate).toFixed(2)}`); }
    }
    else {
      setCalcDisplay(p=> { if(p==="0" && ![".", "%", "/", "*", "-", "+"].includes(b.v)) return b.v; if(p==="Error") return b.v; setConvertedZAR(""); return p + b.v; });
    }
  }} style={{
    background:b.c, color: b.c==="#D4AF37" || b.c==="#00c875" ? "black" : "white", 
    border: b.c==="#1a1a3a" ? "1px solid #5555ff" : "1px solid #333", 
    padding: b.v==="CM"||b.v==="LB"||b.v==="KGCUP"||b.v==="GTSP" ? "10px 0" : "14px 0", 
    borderRadius:"10px", fontWeight:"900", width:"100%", height:"100%", minWidth:0, minHeight:0, boxSizing:"border-box", fontSize: (b.v==="CM"||b.v==="LB"||b.v==="KGCUP"||b.v==="GTSP") ? "clamp(13px, 3.8vw, 18px)" : b.v==="$→R" ? "clamp(18px, 5vw, 26px)" : "clamp(20px, 6vw, 32px)", whiteSpace:"nowrap", overflow:"hidden", letterSpacing:"-0.5px", 
    cursor:"pointer"
  }}>{b.l}</button>
  );
})}
</div>
<div style={{textAlign:"center", color:"#666", fontSize:"9px", flexShrink:0, width:"100%", lineHeight:"1.3", paddingBottom:"2px"}}>Tap cm button to cycle: cm → mm → inch → feet • ❌ to close</div>
</div>
</div>
)}
{/* ===== PIN DOOR POPUP ===== */}
{showPinPrompt && (
  <div style={{position:"fixed", top:0, left:0, right:0, bottom:0, background:"rgba(0,0,0,0.9)", zIndex:9999, display:"flex", alignItems:"center", justifyContent:"center", padding:"20px"}}>
    <div style={{background:"#111", border:"1px solid #D4AF37", borderRadius:"16px", padding:"20px", width:"100%", maxWidth:"320px", textAlign:"center"}}>
      <div style={{fontSize:"40px"}}>🔒</div>
      <div style={{color:"#D4AF37", fontWeight:"900", fontSize:"16px", margin:"10px 0"}}>LOCKED ROOM</div>
      <div style={{color:"white", fontSize:"13px", marginBottom:"12px"}}>Enter WORTH PIN to open<br/><b>{pinPromptRoom}</b><br/><span style={{color:"#ff4444", fontSize:"11px"}}>Strikes: {pinFails}/3 - Strike 3 = YOU OUT</span></div>
      <input value={"$".repeat(pinInput.length)} onChange={(e)=>{const v=e.target.value.replace(/[^$0-9]/g,""); if(v.length>pinInput.length){const add=v.slice(pinInput.length).replace(/\$/g,""); setPinInput((pinInput+add).replace(/[^0-9]/g,"").slice(0,4));} else {setPinInput(pinInput.slice(0,v.length));}}} placeholder="****" inputMode="numeric" style={{width:"100%", padding:"14px", fontSize:"22px", textAlign:"center", letterSpacing:"8px", background:"#222", color:"white", border:"1px solid #333", borderRadius:"10px", marginBottom:"12px"}} />
      <button onClick={checkPinAndUnlock} style={{width:"100%", padding:"14px", background:"#00ff88", color:"black", border:"none", borderRadius:"10px", fontWeight:"900", fontSize:"14px", cursor:"pointer"}}>UNLOCK 🔓</button>
      <button onClick={()=>{setShowPinPrompt(false); setPinInput("");}} style={{width:"100%", padding:"12px", background:"transparent", color:"#888", border:"none", fontWeight:"700", fontSize:"12px", marginTop:"6px", cursor:"pointer"}}>Go Back</button>
    </div>
  </div>
)}
{/* ===== END PIN DOOR ===== */}
  {selectedQuadPost && (
    <div style={{position:"fixed", top:0, left:0, right:0, bottom:0, background:"#000", zIndex:9999, display:"flex", flexDirection:"column", height:"100dvh", overflow:"hidden"}}>
      {/* TOP BAR */}
      <div style={{flex:"none", display:"flex", alignItems:"center", justifyContent:"space-between", padding:"10px 12px", borderBottom:"1px solid #222"}}>
        <button onClick={()=>setSelectedQuadPost(null)} style={{background:"#222", color:"white", border:"none", borderRadius:"50%", width:"36px", height:"36px", fontSize:"16px"}}>✕</button>
        <div style={{fontWeight:"900", color:"#D4AF37", fontSize:"13px"}}>{openQuad?.name || "$QUAT$"}</div>
        <div style={{width:"36px"}}></div>
      </div>

      {/* POST - STUCK TOP ~30% - NEVER SCROLLS AWAY */}
      <div style={{flex:"none", maxHeight:"30dvh", overflowY:"auto", padding:"12px", borderBottom:"1px solid #222", background:"#0a0a0a"}}>
        <div style={{display:"flex", justifyContent:"space-between", alignItems:"center"}}><div onClick={()=>{ if(selectedQuadPost.author_handle===myHandle){setSelectedQuadPost(null); setView("profile");} else { loadPublicUser(profiles.find((p:any)=>p.handle===selectedQuadPost.author_handle) || {handle:selectedQuadPost.author_handle}); }}} style={{display:"flex", gap:"8px", alignItems:"center", cursor:"pointer"}}><img src={profiles.find((p:any)=>p.handle===selectedQuadPost.author_handle)?.avatar || "/avatar.png"} style={{width:"32px", height:"32px", borderRadius:"50%", objectFit:"cover", border:"1px solid #D4AF37"}}/><div><div style={{fontWeight:"900", color:"#D4AF37", fontSize:"13px"}}>{selectedQuadPost.author_handle}</div><div style={{fontSize:"10px", color:"#888"}}>Tap to view profile</div></div></div><div style={{color:"#666", fontSize:"11px"}}>{selectedQuadPost.created_at ? new Date(selectedQuadPost.created_at).toLocaleDateString() : ""}</div></div>
        {selectedQuadPost.is_pinned && (<div style={{color:"#D4AF37", fontSize:"11px", fontWeight:"900"}}>📌 PINNED</div>)}
        {selectedQuadPost.is_announcement && (<div style={{color:"#00ff88", fontSize:"11px", fontWeight:"900"}}>📢 ANNOUNCEMENT</div>)}
        {renderQuadBg(selectedQuadPost.bg || "none", selectedQuadPost.text, false)}
        {selectedQuadPost.image_url && (<img src={selectedQuadPost.image_url} style={{width:"100%", maxHeight:"22dvh", objectFit:"contain", borderRadius:"8px", background:"#111"}}/>)}
      </div>

      {/* REACTIONS ROW - STUCK UNDER POST */}
      <div style={{flex:"none", display:"flex", gap:"6px", padding:"8px 12px", borderBottom:"1px solid #222", background:"#000"}}>
        <button onClick={()=>reactQuadPost(selectedQuadPost.id,"like")} style={{flex:1, background: myQuadPostReaction(selectedQuadPost.id)==="like"?"#D4AF37":"#222", color:"white", padding:"8px", borderRadius:"20px", border:"none"}}>💪 {countQuadPostReaction(selectedQuadPost.id,"like")}</button>
        <button onClick={()=>reactQuadPost(selectedQuadPost.id,"love")} style={{flex:1, background: myQuadPostReaction(selectedQuadPost.id)==="love"?"#D4AF37":"#222", color:"white", padding:"8px", borderRadius:"20px", border:"none"}}>❤️ {countQuadPostReaction(selectedQuadPost.id,"love")}</button>
       <button onClick={()=>reactQuadPost(selectedQuadPost.id,"laugh")} style={{flex:1, background: myQuadPostReaction(selectedQuadPost.id)==="laugh"?"#D4AF37":"#222", color:"white", padding:"8px", borderRadius:"20px", border:"none"}}>😂 {countQuadPostReaction(selectedQuadPost.id,"laugh")}</button>
        <button onClick={()=>shareQuadPost(selectedQuadPost)} style={{flex:1, background:"#222", color:"white", padding:"8px", borderRadius:"20px", border:"none"}}>↗️ {quadShares.filter((s:any)=>s.sqat_post_id===selectedQuadPost.id).length}</button>
      </div>

      {/* COMMENTS - SCROLLS - ~70% IN VIEW */}
      <div style={{flex:1, overflowY:"auto", padding:"12px"}}>
        <div style={{fontWeight:"900", marginBottom:"10px"}}>💬 Comments ({quadComments.filter((c:any)=>c.sqat_post_id===selectedQuadPost.id && !c.parent_comment_id).length})</div>
        {quadComments.filter((c:any)=>c.sqat_post_id===selectedQuadPost.id && !c.parent_comment_id).map((c:any)=>(
          <div key={c.id} style={{marginBottom:"10px"}}>
            <div style={{background:"#222", padding:"10px", borderRadius:"10px"}}>
              <div onClick={(e)=>{e.stopPropagation(); if(c.author_handle===myHandle){setSelectedQuadPost(null); setView("profile");} else { const u=profiles.find((p:any)=>p.handle===c.author_handle); if(u) loadPublicUser(u); }}} style={{display:"flex", gap:"6px", alignItems:"center", cursor:"pointer"}}><img src={profiles.find((p:any)=>p.handle===c.author_handle)?.avatar || "/avatar.png"} style={{width:"24px", height:"24px", borderRadius:"50%", objectFit:"cover", border:"1px solid #D4AF37"}}/><span style={{fontWeight:"900", fontSize:"12px", color:"#D4AF37"}}>{c.author_handle}</span></div>
              <div style={{color:"white", fontSize:"13px"}}>{c.text}</div>
              {c.image_url && (<img src={c.image_url} style={{width:"100%", borderRadius:"8px", marginTop:"6px"}}/>)}
              <div style={{display:"flex", gap:"6px", marginTop:"8px", flexWrap:"wrap"}}>
                <button onClick={()=>reactQuadComment(c.id,"like")} style={{background:myQuadCommentReaction(c.id)==="like"?"#D4AF37":"#333", color:"white", padding:"4px 8px", borderRadius:"20px", border:"none", fontSize:"11px"}}>💪 {countQuadCommentReaction(c.id,"like")}</button>
                <button onClick={()=>reactQuadComment(c.id,"love")} style={{background:myQuadCommentReaction(c.id)==="love"?"#D4AF37":"#333", color:"white", padding:"4px 8px", borderRadius:"20px", border:"none", fontSize:"11px"}}>❤️ {countQuadCommentReaction(c.id,"love")}</button>
                <button onClick={()=>reactQuadComment(c.id,"laugh")} style={{background:myQuadCommentReaction(c.id)==="laugh"?"#D4AF37":"#333", color:"white", padding:"4px 8px", borderRadius:"20px", border:"none", fontSize:"11px"}}>😂 {countQuadCommentReaction(c.id,"laugh")}</button>
                <button onClick={()=>setReplyToCommentId(replyToCommentId===c.id?null:c.id)} style={{background:"transparent", color:"#888", border:"none", fontSize:"11px"}}>Reply</button>
                {(isQuadAdminOrMod || c.author_handle===myHandle) && (<button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("deleteQuadComment");try{await deleteQuadComment(c.id);}finally{setBusy(null);}}} style={{background:"transparent", color:"red", border:"none", fontSize:"11px"}}>{busy==="deleteQuadComment" ? (<DollarLoader />) : "Delete"}</button>)}
              </div>
            </div>
            {quadComments.filter((r:any)=>r.parent_comment_id===c.id).map((r:any)=>(
              <div key={r.id} style={{marginLeft:"20px", marginTop:"6px", background:"#1a1a1a", padding:"10px", borderRadius:"10px", borderLeft:"2px solid #D4AF37"}}>
                <div style={{fontWeight:"900", fontSize:"12px", color:"#D4AF37"}}>{r.author_handle} <span style={{color:"#888", fontWeight:"400"}}>replied</span></div>
                <div style={{color:"white", fontSize:"13px"}}>{r.text}</div>
                {r.image_url && (<img src={r.image_url} style={{width:"100%", borderRadius:"8px", marginTop:"6px"}}/>)}
                {(isQuadAdminOrMod || r.author_handle===myHandle) && (<button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("deleteQuadComment");try{await deleteQuadComment(r.id);}finally{setBusy(null);}}} style={{background:"transparent", color:"red", border:"none", fontSize:"11px"}}>{busy==="deleteQuadComment" ? (<DollarLoader />) : "Delete"}</button>)}
              </div>
            ))}
            {replyToCommentId===c.id && (<div style={{marginLeft:"20px", marginTop:"6px", display:"flex", gap:"6px"}}><input value={replyText} onChange={e=>setReplyText(e.target.value)} placeholder="Reply..." style={{flex:1, minWidth:0, background:"#222", color:"white", padding:"10px", borderRadius:"20px", border:"1px solid #333"}}/><button onClick={()=>postQuadReply(selectedQuadPost.id,c.id)} style={{background:"#D4AF37", color:"black", padding:"10px 14px", borderRadius:"20px", fontWeight:"900", border:"none"}}>Reply</button></div>)}
          </div>
        ))}
        {quadComments.filter((c:any)=>c.sqat_post_id===selectedQuadPost.id && !c.parent_comment_id).length===0 && (<div style={{color:"#666", textAlign:"center", padding:"20px"}}>No comments yet — be first 💬</div>)}
      </div>

      {/* COMMENT BOX - STUCK TO PHONE BOTTOM */}
      <div style={{flex:"none", padding:"10px 12px", paddingBottom:"max(10px, env(safe-area-inset-bottom))", borderTop:"1px solid #333", background:"#111"}}>
        <div style={{display:"flex", gap:"6px"}}>
          <input value={quadCommentText} onChange={e=>setQuadCommentText(e.target.value)} placeholder="Write a comment..." style={{flex:1, minWidth:0, background:"#222", color:"white", padding:"12px", borderRadius:"20px", border:"1px solid #333"}}/>
          <label style={{background:"#222", color:"white", padding:"12px", borderRadius:"20px", border:"1px solid #333", cursor:"pointer"}}>📷<input type="file" accept="image/*" style={{display:"none"}} onChange={e=>handleQuadCommentImage(e)}/></label>
          <button onClick={()=>postQuadComment(selectedQuadPost.id)} style={{background:"#D4AF37", color:"black", padding:"12px 16px", borderRadius:"20px", fontWeight:"900", border:"none"}}>Send</button>
        </div>
        {quadCommentImage && (<img src={quadCommentImage} style={{width:"100%", borderRadius:"8px", marginTop:"6px"}}/>)}
        
      </div>
    </div>
  )}
{personalPage && PERSONAL_FIELDS[personalPage] && (
  <div onClick={()=>setPersonalPage(null)} style={{position:"fixed", inset:0, zIndex:100000, background:"rgba(0,0,0,0.82)", display:"flex", alignItems:"flex-end", justifyContent:"center", padding:"10px"}}>
    <div onClick={(e)=>e.stopPropagation()} style={{width:"100%", maxWidth:"480px", maxHeight:"85dvh", overflowY:"auto", background:"black", border:"2px solid #00ff88", borderRadius:"18px 18px 12px 12px", padding:"14px", boxSizing:"border-box", boxShadow:"0 0 28px rgba(0,255,136,0.18)"}}>
      <div style={{display:"flex", alignItems:"center", justifyContent:"space-between", gap:"10px", marginBottom:"12px"}}>
        <div style={{color:"#00ff88", fontSize:"17px", fontWeight:"900"}}>{personalPage.toUpperCase()}</div>
        <button onClick={()=>setPersonalPage(null)} style={{background:"#222", color:"white", border:"1px solid #D4AF37", borderRadius:"50%", width:"34px", height:"34px", fontWeight:"900"}}>✕</button>
      </div>
      <div style={{background:"#0b160f", border:"1px solid #00ff88", borderRadius:"12px", padding:"10px", marginBottom:"12px"}}>
        <div style={{color:"#00ff88", fontSize:"11px", fontWeight:"900", marginBottom:"8px"}}>Set all to:</div>
        <div style={{display:"flex", gap:"6px"}}>
          {PERSONAL_PRIVACY.map((p:any)=><button key={p.value} title={p.title} onClick={()=>setPersonalPagePrivacy(personalPage,p.value)} style={{flex:1, background:"#111", color:"#fff", border:"1px solid #00ff88", borderRadius:"9px", padding:"9px 4px", fontSize:"11px", fontWeight:"900"}}>{p.label}</button>)}
        </div>
      </div>
      {(PERSONAL_FIELDS[personalPage] || []).filter((field:any)=>!field.adult || isPersonalAdult()).map((field:any)=>{
        const saved = getPersonalField(field.key, field);
        const selected = Array.isArray(saved.value) ? saved.value : (saved.value ? [saved.value] : []);
        const pickValue = (option:string)=>{
          if(field.multi){
            const next = selected.includes(option) ? selected.filter((v:any)=>v!==option) : [...selected,option];
            void updatePersonalField(field.key,field,next);
          } else {
            void updatePersonalField(field.key,field,saved.value===option ? "" : option);
          }
        };
        const addCustom = ()=>{
          const raw = window.prompt("Enter your custom value (maximum 30 characters):");
          const custom = String(raw || "").trim().slice(0,30);
          if(!custom) return;
          if(field.date && (!/^\d{4}-\d{2}-\d{2}$/.test(custom) || Number.isNaN(new Date(`${custom}T00:00:00`).getTime()))){ alert("Enter the date as YYYY-MM-DD."); return; }
          if(field.multi){
            if(!selected.includes(custom)) void updatePersonalField(field.key,field,[...selected,custom]);
          } else void updatePersonalField(field.key,field,custom);
        };
        return (
          <div key={field.key} style={{background:"#101010", border:"1px solid #292929", borderRadius:"12px", padding:"11px", marginBottom:"10px"}}>
            <div style={{display:"flex", alignItems:"center", justifyContent:"space-between", gap:"8px", flexWrap:"wrap"}}>
              <div style={{color:"#D4AF37", fontSize:"12px", fontWeight:"900"}}>{field.label}</div>
              <div style={{display:"flex", gap:"4px"}}>
                {PERSONAL_PRIVACY.map((p:any)=><button key={p.value} title={p.title} onClick={()=>updatePersonalField(field.key,field,saved.value,p.value)} style={{background:saved.privacy===p.value?"#D4AF37":"#222", color:saved.privacy===p.value?"black":"white", border:"1px solid #555", borderRadius:"8px", padding:"5px 7px", fontSize:"11px", fontWeight:"900"}}>{p.label}</button>)}
              </div>
            </div>
            {field.date ? (
              <>
                <input type="date" value={typeof saved.value==="string"?saved.value:""} onChange={e=>updatePersonalField(field.key,field,e.target.value)} style={{width:"100%", boxSizing:"border-box", marginTop:"9px", background:"#222", color:"white", border:"1px solid #444", borderRadius:"9px", padding:"10px"}} />
                <button onClick={addCustom} style={{marginTop:"9px", background:"#102018", color:"#00ff88", border:"1px solid #00ff88", borderRadius:"18px", padding:"7px 12px", fontSize:"11px", fontWeight:"900"}}>+ Custom</button>
              </>
            ) : (
              <>
                {field.text && (
                  <input key={field.key} type="text" maxLength={30} value={typeof saved.value==="string"?saved.value:""} placeholder="Type your value (max 30 characters)" onChange={e=>updatePersonalField(field.key,field,e.target.value.slice(0,30))} onBlur={e=>updatePersonalField(field.key,field,e.target.value.trim().slice(0,30))} style={{width:"100%", boxSizing:"border-box", marginTop:"9px", marginBottom:"8px", background:"#222", color:"white", border:"1px solid #444", borderRadius:"9px", padding:"10px"}} />
                )}
                {field.options && (
                  <div style={{display:"flex", flexWrap:"wrap", gap:"6px", marginTop:"9px"}}>
                    {field.options.map((option:string)=><button key={option} onClick={()=>pickValue(option)} style={{background:selected.includes(option)?"#D4AF37":"#222", color:selected.includes(option)?"black":"white", border:"1px solid #555", borderRadius:"18px", padding:"7px 10px", fontSize:"11px", fontWeight:"900"}}>{option}</button>)}
                  </div>
                )}
                <button onClick={addCustom} style={{marginTop:"9px", background:"#102018", color:"#00ff88", border:"1px solid #00ff88", borderRadius:"18px", padding:"7px 12px", fontSize:"11px", fontWeight:"900"}}>+ Custom</button>
              </>
            )}
          </div>
        );
      })}
      <div style={{color:"#777", fontSize:"10px", textAlign:"center", padding:"4px 0 2px"}}>Changes save automatically. Friends & Family details stay private to other viewers until an approved access system is connected.</div>
    </div>
  </div>
)}
{avInvite && <div style={{position:"fixed",inset:0,zIndex:100000,background:"#000b",display:"flex",alignItems:"center",justifyContent:"center",padding:"20px"}}><div style={{width:"100%",maxWidth:"360px",background:"#111",border:"1px solid #D4AF37",borderRadius:"16px",padding:"18px",textAlign:"center"}}><div style={{fontSize:"20px",fontWeight:"900",color:avInvite.type==="eyes-invite"?"#D4AF37":"#00ff88"}}>{avInvite.type==="eyes-invite"?"👁️":"👂"} @{String(avInvite.from).replace(/^@/,"")} invites you to {avInvite.type==="eyes-invite"?"EYE$":"EAR$"}</div><div style={{display:"flex",gap:"10px",marginTop:"16px"}}><button onClick={()=>{const inv=avInvite;setAvInvite(null);void avStartRoom(inv.type==="eyes-invite"?"eyes":"ears",inv.roomId,!!inv.cctv);}} style={{flex:1,padding:"12px",background:"#00ff88",color:"black",border:0,borderRadius:"10px",fontWeight:"900"}}>Accept</button><button onClick={()=>setAvInvite(null)} style={{flex:1,padding:"12px",background:"#222",color:"white",border:"1px solid #555",borderRadius:"10px",fontWeight:"900"}}>Decline</button></div></div></div>}
{avMode && <div style={{position:"fixed",inset:0,zIndex:99990,background:"#050505",color:"white",display:"flex",flexDirection:"column",padding:"10px"}}>
<div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:"8px",padding:"6px 2px 10px"}}><div style={{color:avMode==="eyes"?"#D4AF37":"#00ff88",fontWeight:"900"}}>{avMode==="eyes"?"👁️ EYE$":"👂 EAR$"} · {avMembers.length}/6 <span style={{color:"#999",fontSize:"11px"}}> {avStatus}</span></div><button onClick={()=>setAvShowAdd(v=>!v)} style={{background:"#171717",color:"#D4AF37",border:"1px solid #D4AF37",borderRadius:"20px",padding:"8px 13px",fontWeight:"900"}}>＋ Add</button></div>
{avShowAdd&&<div style={{background:"#111",border:"1px solid #333",borderRadius:"12px",padding:"10px",marginBottom:"8px"}}><input value={avInviteSearch} onChange={e=>setAvInviteSearch(e.target.value)} placeholder="Search @handle" style={{width:"100%",background:"#050505",color:"white",border:"1px solid #555",padding:"10px",borderRadius:"8px"}}/>{avCandidates.map((p:any)=><button key={p.handle} onClick={()=>void avInviteMember(p.handle)} style={{display:"block",width:"100%",textAlign:"left",background:"#1a1a1a",color:"white",border:"1px solid #333",padding:"10px",marginTop:"5px",borderRadius:"8px"}}>{p.handle}</button>)}</div>}
{avMode==="eyes" ? <div style={{flex:1,minHeight:0,display:"grid",gridTemplateColumns:avCctv?"1fr":avMembers.length===1?"1fr":avMembers.length===2?"1fr": "repeat(2,minmax(0,1fr))",gridTemplateRows:avCctv?"1fr":avMembers.length===1?"1fr":avMembers.length<=4?"repeat(2,minmax(0,1fr))":"repeat(3,minmax(0,1fr))",gap:"6px"}}>{(avCctv?avMembers.filter((m:any)=>m.stream.getVideoTracks().length>0):avMembers).map((m:any,i:number)=><div key={m.handle} style={{position:"relative",overflow:"hidden",borderRadius:"12px",border:"1px solid #333",gridColumn:avCctv?"1 / -1":avMembers.length===3&&i===0?"1 / -1":undefined,background:"#151515"}}><video autoPlay playsInline muted={!!m.isMe} ref={(el)=>{if(el&&el.srcObject!==m.stream)el.srcObject=m.stream;}} style={{width:"100%",height:"100%",objectFit:"cover"}}/><div style={{position:"absolute",left:8,bottom:8,background:"#0009",padding:"4px 8px",borderRadius:"10px",fontWeight:"900",fontSize:"11px"}}>{m.handle}{i===0?" · HOST":""}</div></div>)}</div> : <div style={{flex:1,minHeight:0,display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",alignContent:"center",gap:"14px",overflowY:"auto"}}>{avMembers.map((m:any)=><div key={m.handle} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:"8px"}}><div style={{width:"min(26vw,110px)",height:"min(26vw,110px)",borderRadius:"100%",background:"#1b1b1b",border:"3px solid #00ff88",boxShadow:m.speaking?"0 0 24px #00ff88":"0 0 8px #00ff8844",display:"flex",alignItems:"center",justifyContent:"center",fontSize:"34px"}}>👤</div><div style={{fontWeight:"900",fontSize:"12px"}}>{m.handle}</div><audio autoPlay playsInline muted={!!m.isMe} ref={(el)=>{if(el&&el.srcObject!==m.stream)el.srcObject=m.stream;}}/></div>)}</div>}
<div style={{display:"flex",gap:"7px",justifyContent:"center",flexWrap:"wrap",padding:"10px 0 4px"}}><button onClick={avToggleMute} style={{background:avMuted?"#633":"#222",color:"white",border:"1px solid #555",borderRadius:"20px",padding:"10px 13px",fontWeight:"900"}}>{avMuted?"🔇 Unmute":"🎙️ Mute"}</button>{avMode==="eyes"&&<><button onClick={()=>void avFlipCamera()} style={{background:"#222",color:"white",border:"1px solid #555",borderRadius:"20px",padding:"10px 13px",fontWeight:"900"}}>🔄 Flip</button><button onClick={()=>setAvCctv(v=>{avCctvRef.current=!v;return !v;})} style={{background:avCctv?"#D4AF37":"#222",color:avCctv?"black":"white",border:"1px solid #D4AF37",borderRadius:"20px",padding:"10px 13px",fontWeight:"900"}}>📹 CCTV {avCctv?"ON":"OFF"}</button></>}{avMode==="ears"&&<button onClick={()=>setAvSpeakerMic(v=>!v)} style={{background:avSpeakerMic?"#00ff88":"#222",color:avSpeakerMic?"black":"white",border:"1px solid #00ff88",borderRadius:"20px",padding:"10px 13px",fontWeight:"900"}}>🔊 Speaker Mic {avSpeakerMic?"ON":"OFF"}</button>}<button onClick={avEndCall} style={{background:"#b00020",color:"white",border:"1px solid #ff5555",borderRadius:"20px",padding:"10px 18px",fontWeight:"900"}}>END</button></div>{avSpeakerMic&&<audio autoPlay ref={avPlayOwnAudio}/>}<div style={{color:"#777",fontSize:"10px",textAlign:"center"}}>WebRTC over Wi-Fi/internet · Some networks may need TURN for reliable connection.</div>{avSpeakerMic&&<div style={{color:"#ffcc66",fontSize:"10px",textAlign:"center"}}>Speaker Mic plays your microphone through the selected system output; keep volume low to prevent echo/feedback.</div>}</div>}
{showNotes && <WorthNotepad myUserId={myId} onClose={() => setShowNotes(false)} />}
  {/* ===== ADDRESS BOOK - SAVED | RECENT - STEP 1 BOTTOM ===== */}
{showAddressBook && (
  <div style={{position:"fixed", inset:0, background:"black", zIndex:99999, overflowY:"auto", padding:"16px"}}>
    <div style={{display:"flex", justifyContent:"space-between", alignItems:"center"}}>
      <div style={{color:"gold", fontWeight:"900", fontSize:"18px"}}>📖 Address Book</div>
      <button onClick={()=>setShowAddressBook(false)} style={{background:"#222", color:"white", border:"1px solid gold", padding:"6px 12px", borderRadius:"20px", fontWeight:"900"}}>✕ Close</button>
    </div>
    <div style={{color:"#aaa", fontSize:"11px", margin:"8px 0 12px"}}>Tap Visit Me on anyone’s profile = auto-saved to Recently Visited with live Supabase date.</div>

    {/* 2 TABS NEXT TO EACH OTHER */}
    <div style={{display:"flex", gap:"8px", marginBottom:"12px"}}>
      <button onClick={()=>setBookTab("saved")} style={{flex:1, background: bookTab==="saved" ? "#D4AF37" : "#222", color: bookTab==="saved" ? "black" : "white", fontWeight:"900", padding:"12px", borderRadius:"12px", border:"none"}}>📖 Saved Addresses ({savedList.length})</button>
      <button onClick={()=>setBookTab("recent")} style={{flex:1, background: bookTab==="recent" ? "#D4AF37" : "#222", color: bookTab==="recent" ? "black" : "white", fontWeight:"900", padding:"12px", borderRadius:"12px", border:"none"}}>🕒 Recently Visited ({recentList.length})</button>
    </div>

    {/* SAVED LIST */}
    {bookTab==="saved" && (
      <div>
        {savedList.length===0 ? <div style={{color:"#888", textAlign:"center", padding:"20px"}}>No saved addresses yet.<br/>Tap 📖 Save on a Recent visit to pin it here.</div> :
        savedList.map((p:any)=>(
          <div key={p.id} style={{border:"1px solid #333", borderRadius:"12px", padding:"12px", marginBottom:"10px", background:"#111"}}>
            <div style={{color:"white", fontWeight:"900"}}>{p.visited_name || p.visited_handle}</div>
            <div style={{color:"#aaa", fontSize:"12px", margin:"4px 0"}}>{p.address}</div>
            <div style={{color:"#D4AF37", fontSize:"11px"}}>🕒 {p.created_at ? new Date(p.created_at).toLocaleString("en-ZA",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"}) : "—"}</div>
            <div style={{display:"flex", gap:"8px", marginTop:"8px"}}>
              <button onClick={()=>openBookAddress(p.address)} style={{flex:1, background:"#D4AF37", color:"black", fontWeight:"900", padding:"10px", borderRadius:"8px", border:"none"}}>📍 Open in $IM Maps</button>
              <button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("deleteVisitSaved");try{await deleteVisit(p.id,"saved");}finally{setBusy(null);}}} style={{background:"#222", color:"#ff6666", border:"1px solid #444", padding:"10px 14px", borderRadius:"8px", fontWeight:"900"}}>{busy==="deleteVisitSaved" ? (<DollarLoader />) : "🗑️"}</button>
            </div>
          </div>
        ))}
      </div>
    )}

    {/* RECENT LIST */}
    {bookTab==="recent" && (
      <div>
        {recentList.length===0 ? <div style={{color:"#888", textAlign:"center", padding:"20px"}}>No visits yet.<br/>All Visits — logs here automatically.</div> :
        recentList.map((p:any)=>(
          <div key={p.id} style={{border:"1px solid #333", borderRadius:"12px", padding:"12px", marginBottom:"10px", background:"#111"}}>
            <div style={{color:"white", fontWeight:"900"}}>{p.visited_name || p.visited_handle}</div>
            <div style={{color:"#aaa", fontSize:"12px", margin:"4px 0"}}>{p.address}</div>
            <div style={{color:"#D4AF37", fontSize:"11px"}}>🕒 {p.created_at ? new Date(p.created_at).toLocaleString("en-ZA",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"}) : "—"}</div>
            <div style={{display:"flex", gap:"8px", marginTop:"8px"}}>
              <button onClick={()=>openBookAddress(p.address)} style={{flex:1, background:"#D4AF37", color:"black", fontWeight:"900", padding:"10px", borderRadius:"8px", border:"none"}}>📍 Open in $IM Maps</button>
              <button onClick={()=>saveRecentToSaved(p)} style={{background:"#222", color:"#D4AF37", border:"1px solid #D4AF37", padding:"10px 12px", borderRadius:"8px", fontWeight:"900"}}>📖 Save</button>
              <button disabled={!!busy} onClick={async()=>{if(busy)return;setBusy("deleteVisitRecent");try{await deleteVisit(p.id,"recent");}finally{setBusy(null);}}} style={{background:"#222", color:"#ff6666", border:"1px solid #444", padding:"10px 14px", borderRadius:"8px", fontWeight:"900"}}>{busy==="deleteVisitRecent" ? (<DollarLoader />) : "🗑️"}</button>
            </div>
          </div>
        ))}
      </div>
    )}
  </div>
)}
</div>
);
}
