import React, { useState, useEffect, useCallback } from 'react';
import {
  AlertTriangle,
  Camera,
  MapPin,
  Shield,
  User,
  LogIn,
  UserPlus,
  LogOut,
  Send,
  LayoutGrid,
  List,
  X,
  Crosshair,
  Image as ImageIcon,
  Building2,
  Zap,
  Droplets,
  Flame,
  CheckCircle2,
  ExternalLink
} from 'lucide-react';
import ShineButton from './components/ShineButton';
import { LoginHazardMascot, PostLoginHazardSlideshow, AmbientHazardSimulation } from './components/HazardAnimations';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:5000';

const STATUSES = ['Received', 'Acknowledged', 'Assigned', 'In Progress', 'Resolved', 'Rejected'];

const DEPARTMENTS = [
  { name: 'BBMP', slug: 'bbmp', icon: Building2, sub: 'Civic, Roads & Flooding', examples: ['Flooded underpass', 'Tree fall blocking road', 'Wall or building collapse'] },
  { name: 'BESCOM', slug: 'bescom', icon: Zap, sub: 'Power, Wires & Transformers', examples: ['Live wire hanging or sparking', 'Transformer fire or blast', 'Fallen electric pole'] },
  { name: 'BWSSB', slug: 'bwssb', icon: Droplets, sub: 'Water Supply & Sewage', examples: ['Main water pipe burst', 'Sewage overflow from manhole', 'Contaminated water supply'] },
  { name: 'Fire Department', slug: 'fire', icon: Flame, sub: 'Fire, Gas & Rescue', examples: ['Building or shop fire', 'Gas leak or cylinder fire', 'Road accident with injuries'] }
];

const SLUG_TO_DEPT = {
  bbmp: 'BBMP',
  bescom: 'BESCOM',
  bwssb: 'BWSSB',
  fire: 'Fire Department'
};

function resolveHazardCategory(rawCategory, summaryText) {
  const raw = String(rawCategory || '').trim();
  const summary = String(summaryText || '').toLowerCase();

  if (!raw || /^fallen[_\s-]?tree$/i.test(raw)) {
    if (/(pothole|asphalt|carriageway|crater|roadway|road damage)/i.test(summary)) {
      return 'Deep Pothole & Road Hazard';
    }
    if (/(live wire|electric|transformer|sparking|power line|cable)/i.test(summary)) {
      return 'Live Wire / Electrical Hazard';
    }
    if (/(waterlogging|flood|sewage|pipe burst|manhole|drain)/i.test(summary)) {
      return 'Waterlogging / Drain Hazard';
    }
    if (/(fire|smoke|gas leak|blaze|rescue)/i.test(summary)) {
      return 'Fire / Gas Emergency';
    }
    if (!raw) return 'Civic Emergency';
  }

  return raw
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function mapApiReport(r) {
  const depts = Array.isArray(r.departments) ? r.departments : [];
  let primaryDept = depts.length ? depts[0] : 'BBMP';
  if (/^fire/i.test(primaryDept)) primaryDept = 'Fire Department';
  else if (/^bbmp/i.test(primaryDept)) primaryDept = 'BBMP';
  else if (/^bescom/i.test(primaryDept)) primaryDept = 'BESCOM';
  else if (/^bwssb/i.test(primaryDept)) primaryDept = 'BWSSB';

  const imgs = Array.isArray(r.imageUrls) && r.imageUrls.length ? r.imageUrls : r.imageUrl ? [r.imageUrl] : [];
  const statusLabel = r.status || 'Received';
  const statusIdx = STATUSES.findIndex((s) => s.toLowerCase() === statusLabel.toLowerCase());
  const descText = r.aiSummary || r.description || 'Incident reported.';

  return {
    id: r.id || r._id || '',
    code: r.trackingCode || 'SOS-0000',
    ts: r.submittedAt ? new Date(r.submittedAt).getTime() : Date.now(),
    type: resolveHazardCategory(r.category, descText),
    pri: r.severity || 'High',
    desc: descText,
    imgs,
    loc: {
      mode: r.locationMode || (r.latitude != null ? 'gps' : 'manual'),
      lat: r.latitude,
      lng: r.longitude,
      area: r.area || '',
      street: r.street || r.location || '',
      pin: r.pincode || '',
      land: r.landmark || ''
    },
    status: statusIdx >= 0 ? statusIdx : 0,
    statusLabel: statusIdx >= 0 ? STATUSES[statusIdx] : 'Received',
    dept: primaryDept,
    rank: r.rank || 0,
    by: r.reporter || { name: r.name || 'Citizen', phone: '', email: '' }
  };
}

function timeAgo(ts) {
  const s = (Date.now() - ts) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} hr ago`;
  return `${Math.floor(s / 86400)} days ago`;
}

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('csos_session_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [inApp, setInApp] = useState(Boolean(user));
  const [activeTab, setActiveTab] = useState(user?.role === 'authority' ? 'dash' : 'report');
  const [exitingTab, setExitingTab] = useState(false);

  const [authMode, setAuthMode] = useState('login');
  const [authRole, setAuthRole] = useState('civilian');
  const [authDept, setAuthDept] = useState('BBMP');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [officialId, setOfficialId] = useState('');
  const [password, setPassword] = useState('');
  const [consent, setConsent] = useState(false);
  const [authMsg, setAuthMsg] = useState({ text: '', ok: false });
  const [authBusy, setAuthBusy] = useState(false);

  const [photos, setPhotos] = useState([]);
  const [note, setNote] = useState('');
  const [locMode, setLocMode] = useState('gps');
  const [gps, setGps] = useState(null);
  const [gpsMsg, setGpsMsg] = useState({ text: '', ok: true });
  const [area, setArea] = useState('');
  const [street, setStreet] = useState('');
  const [pin, setPin] = useState('');
  const [land, setLand] = useState('');
  const [repName, setRepName] = useState(user?.name || '');
  const [repPhone, setRepPhone] = useState(user?.phone || '');
  const [repEmail, setRepEmail] = useState(user?.email || '');
  const [repOpinion, setRepOpinion] = useState('');
  const [stepReadyForReporter, setStepReadyForReporter] = useState(false);
  const [repMsg, setRepMsg] = useState({ text: '', ok: false });
  const [submitting, setSubmitting] = useState(false);
  const [dispatchedReport, setDispatchedReport] = useState(null);

  const [publicReports, setPublicReports] = useState([]);
  const [searchQ, setSearchQ] = useState('');
  const [pubFilter, setPubFilter] = useState('-1');

  const [activeDashDept, setActiveDashDept] = useState(user?.dept || 'BBMP');
  const [adminReports, setAdminReports] = useState([]);
  const [deptCounts, setDeptCounts] = useState({});
  const [dashFilter, setDashFilter] = useState('-1');
  const [dashError, setDashError] = useState('');

  const switchTab = (nextTab) => {
    if (nextTab === activeTab) return;
    setExitingTab(true);
    setTimeout(() => {
      setActiveTab(nextTab);
      setExitingTab(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 200);
  };

  const loadPublicReports = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/public/reports?limit=100`);
      const data = await res.json();
      if (res.ok && data.success) {
        setPublicReports((data.reports || []).map(mapApiReport));
      }
    } catch {
      // keep existing cache if offline
    }
  }, []);

  const loadAdminReports = useCallback(async () => {
    if (!user?.token) return;
    const deptObj = DEPARTMENTS.find((d) => d.name === activeDashDept) || DEPARTMENTS[0];
    let viewParam = 'all';
    if (dashFilter === '3') viewParam = 'resolved';
    else if (['0', '1', '2'].includes(dashFilter)) viewParam = 'open';

    try {
      const res = await fetch(
        `${API_BASE}/api/admin/reports?department=${encodeURIComponent(deptObj.slug)}&view=${viewParam}`,
        { headers: { Authorization: `Bearer ${user.token}` } }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setDashError(data.message || 'Could not load department reports.');
        return;
      }
      setDashError('');
      setAdminReports((data.reports || []).map(mapApiReport));
      if (data.summary?.byDepartment) {
        setDeptCounts(data.summary.byDepartment);
      }
    } catch {
      setDashError(`Cannot reach backend server at ${API_BASE}`);
    }
  }, [user, activeDashDept, dashFilter]);

  useEffect(() => {
    if (!inApp) return;
    if (activeTab === 'track') loadPublicReports();
    if (activeTab === 'dash') loadAdminReports();
  }, [inApp, activeTab, loadPublicReports, loadAdminReports]);

  useEffect(() => {
    if (!inApp) return;
    const id = setInterval(() => {
      if (activeTab === 'track') loadPublicReports();
      if (activeTab === 'dash') loadAdminReports();
    }, 8000);
    return () => clearInterval(id);
  }, [inApp, activeTab, loadPublicReports, loadAdminReports]);

  const enterSession = (u) => {
    setUser(u);
    localStorage.setItem('csos_session_user', JSON.stringify(u));
    setInApp(true);
    if (u.role === 'civilian') {
      setRepName(u.name || '');
      setRepPhone(u.phone || '');
      setRepEmail(u.email || '');
      setActiveTab('report');
    } else {
      if (u.dept) setActiveDashDept(u.dept);
      setActiveTab('dash');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('csos_session_user');
    setUser(null);
    setInApp(false);
    setPassword('');
    setDispatchedReport(null);
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthMsg({ text: '', ok: false });

    if (authRole === 'civilian') {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !password) {
        return setAuthMsg({ text: 'Please enter your email and password.', ok: false });
      }
      const payload = { mode: authMode, email: cleanEmail, password };
      if (authMode === 'register') {
        if (!fullName.trim()) return setAuthMsg({ text: 'Please enter your full name.', ok: false });
        if (password.length < 6) return setAuthMsg({ text: 'Password needs at least 6 characters.', ok: false });
        if (!/^\d{10}$/.test(phone.trim())) return setAuthMsg({ text: 'Enter a valid 10-digit phone number.', ok: false });
        if (!consent) return setAuthMsg({ text: 'Please tick the consent box to register.', ok: false });
        payload.name = fullName.trim();
        payload.phone = phone.trim();
      }

      setAuthBusy(true);
      try {
        const res = await fetch(`${API_BASE}/api/auth/civilian`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          return setAuthMsg({ text: data.message || 'Authentication failed.', ok: false });
        }
        enterSession({
          role: 'civilian',
          id: data.user.id || data.user._id || '',
          name: data.user.name,
          email: data.user.email,
          phone: data.user.phone || ''
        });
      } catch {
        setAuthMsg({ text: `Cannot reach backend server at ${API_BASE}`, ok: false });
      } finally {
        setAuthBusy(false);
      }
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanOid = officialId.trim().toUpperCase();
    if (!cleanEmail && !cleanOid) {
      return setAuthMsg({ text: 'Enter your authority email or Official Authority ID.', ok: false });
    }
    const deptObj = DEPARTMENTS.find((d) => d.name === authDept) || DEPARTMENTS[0];

    setAuthBusy(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/authority`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          department: deptObj.slug,
          email: cleanEmail,
          authorityId: cleanOid,
          name: fullName.trim(),
          password
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return setAuthMsg({ text: data.message || 'Authority login failed.', ok: false });
      }
      const mappedDept = SLUG_TO_DEPT[(data.user.department || '').toLowerCase()] || authDept;
      enterSession({
        role: 'authority',
        id: data.user.id || data.user._id || '',
        name: data.user.name || `${mappedDept} Officer`,
        email: data.user.email || cleanEmail,
        dept: mappedDept,
        oid: data.user.authorityId || cleanOid,
        token: data.token
      });
    } catch {
      setAuthMsg({ text: `Cannot reach backend server at ${API_BASE}`, ok: false });
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePhotoChange = (e) => {
    const selected = Array.from(e.target.files || []).slice(0, 5 - photos.length);
    e.target.value = '';
    const mapped = selected.map((file) => ({
      file,
      name: file.name,
      preview: URL.createObjectURL(file)
    }));
    setPhotos((prev) => [...prev, ...mapped]);
  };

  const removePhoto = (index) => {
    setPhotos((prev) => {
      const copy = [...prev];
      if (copy[index]?.preview) URL.revokeObjectURL(copy[index].preview);
      copy.splice(index, 1);
      return copy;
    });
  };

  const handleFetchGps = () => {
    setGpsMsg({ text: 'Fetching your current GPS coordinates...', ok: true });
    if (!navigator.geolocation) {
      setGpsMsg({ text: 'GPS unavailable. Switching to manual location entry...', ok: false });
      setTimeout(() => setLocMode('manual'), 800);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5))
        };
        setGps(coords);
        setGpsMsg({ text: `GPS Locked: ${coords.lat}, ${coords.lng}`, ok: true });
      },
      () => {
        setGpsMsg({ text: 'GPS permission denied. Switching to manual location entry...', ok: false });
        setTimeout(() => setLocMode('manual'), 800);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleReportSubmit = (e) => {
    e.preventDefault();
    setRepMsg({ text: '', ok: false });

    if (!photos.length) {
      return setRepMsg({ text: 'Please upload at least 1 photo of the emergency scene.', ok: false });
    }

    if (locMode === 'gps') {
      if (!gps) {
        return setRepMsg({ text: "Click 'Fetch My Current Location' or switch to manual entry.", ok: false });
      }
    } else {
      if (!area.trim() || !street.trim()) {
        return setRepMsg({ text: 'Please enter both Area and Street.', ok: false });
      }
      if (!/^\d{6}$/.test(pin.trim())) {
        return setRepMsg({ text: 'Please enter a valid 6-digit pincode.', ok: false });
      }
    }

    setDispatchedReport(null);
    setStepReadyForReporter(true);
    switchTab('reporter');
  };

  const handleFinalReportSubmit = async (e) => {
    e.preventDefault();
    setRepMsg({ text: '', ok: false });

    if (!photos.length || !stepReadyForReporter) {
      return setRepMsg({ text: 'Please select photos and location first, then click Submit.', ok: false });
    }
    if (!repName.trim()) {
      return setRepMsg({ text: 'Please enter your name.', ok: false });
    }
    if (!/^\d{10}$/.test(repPhone.trim())) {
      return setRepMsg({ text: 'Please enter a valid 10-digit phone number.', ok: false });
    }

    const fd = new FormData();
    photos.forEach((p) => fd.append('photos', p.file, p.name || 'incident.jpg'));

    if (locMode === 'gps' && gps) {
      fd.append('latitude', String(gps.lat));
      fd.append('longitude', String(gps.lng));
    } else {
      fd.append('area', area.trim());
      fd.append('street', street.trim());
      fd.append('pincode', pin.trim());
      if (land.trim()) fd.append('landmark', land.trim());
    }

    fd.append('name', repName.trim());
    fd.append('phone', repPhone.trim());
    if (repEmail.trim()) fd.append('email', repEmail.trim());
    if (user?.id) fd.append('userId', user.id);

    const combinedNotes = [
      note.trim(),
      repOpinion.trim() ? `Opinion: ${repOpinion.trim()}` : ''
    ]
      .filter(Boolean)
      .join(' | ');
    if (combinedNotes) fd.append('notes', combinedNotes);

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/reports`, {
        method: 'POST',
        body: fd
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return setRepMsg({ text: data.message || 'Failed to submit emergency report.', ok: false });
      }
      setDispatchedReport(mapApiReport(data.report));
      setStepReadyForReporter(false);
    } catch {
      setRepMsg({ text: `Network error: could not reach ${API_BASE}/api/reports`, ok: false });
    } finally {
      setSubmitting(false);
    }
  };

  const resetReportForm = () => {
    setDispatchedReport(null);
    setStepReadyForReporter(false);
    setPhotos([]);
    setNote('');
    setGps(null);
    setGpsMsg({ text: '', ok: true });
    setArea('');
    setStreet('');
    setPin('');
    setLand('');
    setRepOpinion('');
    setRepMsg({ text: '', ok: false });
    switchTab('report');
  };

  const handleStatusChange = async (reportId, nextStatus) => {
    if (!user?.token) return;
    try {
      const res = await fetch(`${API_BASE}/api/admin/reports/${encodeURIComponent(reportId)}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.token}`
        },
        body: JSON.stringify({ status: nextStatus })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data.message || 'Failed to update status.');
      }
      loadAdminReports();
    } catch {
      alert('Could not reach backend to update status.');
    }
  };

  const filteredPublic = publicReports.filter((r) => {
    const q = searchQ.trim().toUpperCase();
    const matchQ =
      !q ||
      r.code.toUpperCase().includes(q) ||
      (r.loc.area && r.loc.area.toUpperCase().includes(q)) ||
      (r.type && r.type.toUpperCase().includes(q));
    const st = Number(pubFilter);
    const matchS = st < 0 || (st === 3 ? r.statusLabel === 'Resolved' : r.status === st);
    return matchQ && matchS;
  });

  const filteredAdmin = adminReports.filter((r) => {
    const f = Number(dashFilter);
    if (f < 0) return true;
    if (f === 3) return r.statusLabel === 'Resolved';
    if (f === 2) return r.statusLabel === 'In Progress';
    if (f === 1) return r.statusLabel === 'Assigned' || r.statusLabel === 'Acknowledged';
    if (f === 0) return r.statusLabel === 'Received';
    return true;
  });

  const activeDeptInfo = DEPARTMENTS.find((d) => d.name === activeDashDept) || DEPARTMENTS[0];

  const renderIncidentCard = (r, isAuth, index, rank = 0) => {
    const isClosed = r.statusLabel === 'Resolved' || r.statusLabel === 'Rejected';
    const tlSteps = ['Received', 'Acknowledged', 'Assigned', 'In Progress', 'Resolved'];
    const curStep = tlSteps.indexOf(r.statusLabel);

    return (
      <article
        key={r.id || r.code}
        style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
        className="card-pop mt-4 grid md:grid-cols-[175px_1fr] gap-4 rounded-3xl bg-[#FFF9E6] border-2 border-[#5A7865]/30 p-4 shadow-sm hover:shadow-md hover:border-[#7A1C1C]/60 transition"
      >
        <div>
          {r.imgs.length > 0 ? (
            <div className="space-y-2">
              <img
                src={r.imgs[0]}
                alt="Incident scene"
                className="w-full h-36 object-cover rounded-2xl border border-[#5A7865]/30"
              />
              {r.imgs.length > 1 && (
                <div className="flex gap-1.5 flex-wrap">
                  {r.imgs.slice(1, 5).map((imgUrl, idx) => (
                    <img
                      key={idx}
                      src={imgUrl}
                      alt="Additional angle"
                      className="w-9 h-9 rounded-lg object-cover border border-[#5A7865]/30"
                    />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="w-full h-36 rounded-2xl bg-[#F2E4B7] text-[#7A1C1C] grid place-items-center">
              <ImageIcon className="w-10 h-10" />
            </div>
          )}
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            {rank > 0 && !isClosed && (
              <span className="rounded-full bg-[#3D5547] px-3 py-0.5 text-xs font-extrabold text-[#FAF2D6]">
                Priority #{rank}
              </span>
            )}
            <h3 className="text-lg font-extrabold text-[#3D5547]">{r.type}</h3>
            <span className="rounded-full bg-[#7A1C1C] px-3 py-0.5 text-xs font-extrabold text-[#FAF2D6]">
              {r.pri}
            </span>
            <span className="rounded-full bg-[#F2E4B7] border border-[#5A7865]/30 px-3 py-0.5 text-xs font-bold text-[#3D5547]">
              {r.statusLabel}
            </span>
          </div>

          <div className="grid grid-cols-5 gap-1.5 my-3">
            {tlSteps.map((step, k) => {
              const active = curStep >= 0 && k <= curStep;
              return (
                <div key={step} className="text-[11px]">
                  <div
                    className={`h-1.5 rounded-full mb-1 transition-all ${
                      active ? 'bg-[#7A1C1C]' : 'bg-[#5A7865]/20'
                    }`}
                  />
                  <span className={active ? 'font-bold text-[#7A1C1C]' : 'text-[#5A7865]'}>{step}</span>
                </div>
              );
            })}
          </div>

          <p className="text-sm text-[#3D5547] flex items-start gap-2 my-1.5">
            <MapPin className="w-4 h-4 text-[#7A1C1C] shrink-0 mt-0.5" />
            <span>
              {r.loc.mode === 'gps' && r.loc.lat != null && r.loc.lng != null ? (
                <>
                  Live GPS Pin ({r.loc.lat}, {r.loc.lng}) ·{' '}
                  <a
                    href={`https://www.google.com/maps?q=${r.loc.lat},${r.loc.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-[#7A1C1C] underline inline-flex items-center gap-1"
                  >
                    Open in Maps <ExternalLink className="w-3 h-3" />
                  </a>
                </>
              ) : (
                [r.loc.street, r.loc.area].filter(Boolean).join(', ') +
                (r.loc.pin ? ` – ${r.loc.pin}` : '') +
                (r.loc.land ? ` (${r.loc.land})` : '')
              )}
            </span>
          </p>

          <p className="text-sm text-[#3D5547] flex items-start gap-2 my-1.5">
            <List className="w-4 h-4 text-[#5A7865] shrink-0 mt-0.5" />
            <span>{r.desc}</span>
          </p>

          <p className="text-xs text-[#5A7865] flex items-center gap-2 mt-2">
            <AlertTriangle className="w-3.5 h-3.5 text-[#7A1C1C]" />
            <span>
              <b className="text-[#7A1C1C]">{r.code}</b> · {timeAgo(r.ts)} · Dept:{' '}
              <b className="text-[#3D5547]">{r.dept}</b>
            </span>
          </p>

          {isAuth && (
            <div className="mt-3 pt-3 border-t border-[#5A7865]/20 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#3D5547] flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#7A1C1C]" />
                <span>
                  Reporter: <b>{r.by?.name || 'Citizen'}</b> · {r.by?.phone || 'N/A'}
                  {r.by?.email ? ` (${r.by.email})` : ''}
                </span>
              </p>

              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-[#5A7865]">Status:</label>
                <select
                  value={r.statusLabel}
                  onChange={(e) => handleStatusChange(r.id, e.target.value)}
                  className="rounded-xl border-2 border-[#7A1C1C]/40 bg-[#FAF2D6] px-3 py-1.5 text-xs font-bold text-[#3D5547] focus:border-[#7A1C1C] focus:outline-none"
                >
                  {STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      </article>
    );
  };

  if (!inApp) {
    return (
      <div className="relative min-h-screen bg-[#FAF2D6] text-[#3D5547] px-5 py-8 flex items-center overflow-x-hidden">
        <AmbientHazardSimulation variant="auth" />
        <div className="relative z-10 max-w-6xl mx-auto w-full grid lg:grid-cols-[1.1fr_1fr] gap-10 items-center">
          <div className="tab-enter">
            <div className="inline-flex items-center gap-3 font-display text-2xl font-extrabold text-[#3D5547]">
              <span className="p-2.5 rounded-2xl bg-[#7A1C1C] text-[#FAF2D6] shadow-lg shadow-[#7A1C1C]/25">
                <AlertTriangle className="w-6 h-6" />
              </span>
              CivicSOS
            </div>

            <h1 className="mt-5 text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#7A1C1C] leading-[1.08]">
              Emergency? Report it in seconds.
            </h1>

            <p className="mt-4 text-lg text-[#5A7865] max-w-xl leading-relaxed">
              AI-powered instant incident triage, live GPS dispatch, and real-time public tracking across Bengaluru civic emergency departments.
            </p>

            <div className="mt-5 flex flex-wrap gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#7A1C1C] px-3.5 py-1.5 text-xs font-bold text-[#FAF2D6]">
                <Zap className="w-3.5 h-3.5" /> AI Auto-Classification
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#5A7865] px-3.5 py-1.5 text-xs font-bold text-[#FAF2D6]">
                <Crosshair className="w-3.5 h-3.5" /> Live GPS &amp; Manual Pin
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F2E4B7] border border-[#5A7865]/40 px-3.5 py-1.5 text-xs font-bold text-[#3D5547]">
                <Shield className="w-3.5 h-3.5 text-[#7A1C1C]" /> 4 Dept Command Centers
              </span>
            </div>

            <LoginHazardMascot />
          </div>

          <div className="tab-enter rounded-3xl bg-[#FFF9E6] border-2 border-[#7A1C1C]/25 p-7 sm:p-8 shadow-xl shadow-[#7A1C1C]/10">
            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#F2E4B7] p-1.5 mb-3">
              <ShineButton
                variant={authMode === 'login' ? 'bloodstone' : 'ghost'}
                onClick={() => { setAuthMode('login'); setAuthMsg({ text: '', ok: false }); }}
                className="py-2.5 text-sm"
              >
                <LogIn className="w-4 h-4" /> Login
              </ShineButton>
              <ShineButton
                variant={authMode === 'register' ? 'bloodstone' : 'ghost'}
                onClick={() => { setAuthMode('register'); setAuthMsg({ text: '', ok: false }); }}
                className="py-2.5 text-sm"
              >
                <UserPlus className="w-4 h-4" /> Sign up
              </ShineButton>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#F2E4B7] p-1.5 mb-5">
              <ShineButton
                variant={authRole === 'civilian' ? 'bloodstone' : 'ghost'}
                onClick={() => { setAuthRole('civilian'); setAuthMsg({ text: '', ok: false }); }}
                className="py-2.5 text-sm"
              >
                <User className="w-4 h-4" /> Civilian
              </ShineButton>
              <ShineButton
                variant={authRole === 'authority' ? 'bloodstone' : 'ghost'}
                onClick={() => { setAuthRole('authority'); setAuthMsg({ text: '', ok: false }); }}
                className="py-2.5 text-sm"
              >
                <Shield className="w-4 h-4" /> Authority
              </ShineButton>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3.5">
              {authRole === 'authority' && (
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-[#5A7865] mb-1.5">
                    Select Authority Department
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {DEPARTMENTS.map((d) => {
                      const Icon = d.icon;
                      const active = authDept === d.name;
                      return (
                        <ShineButton
                          key={d.name}
                          variant={active ? 'bloodstone' : 'custard'}
                          onClick={() => setAuthDept(d.name)}
                          className="py-2 px-3 text-xs justify-start"
                        >
                          <Icon className="w-4 h-4 shrink-0" /> {d.name}
                        </ShineButton>
                      );
                    })}
                  </div>
                </div>
              )}

              {authMode === 'register' && (
                <div>
                  <label className="block text-sm font-bold text-[#3D5547] mb-1">Full Name</label>
                  <input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full rounded-xl border-2 border-[#5A7865]/30 bg-[#FAF2D6] px-3.5 py-2.5 text-sm text-[#3D5547] focus:border-[#7A1C1C] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-bold text-[#3D5547] mb-1">
                  Email {authRole === 'authority' && authMode === 'login' ? '(or leave blank if using Official ID)' : ''}
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border-2 border-[#5A7865]/30 bg-[#FAF2D6] px-3.5 py-2.5 text-sm text-[#3D5547] focus:border-[#7A1C1C] focus:outline-none"
                />
              </div>

              {authMode === 'register' && authRole === 'civilian' && (
                <div>
                  <label className="block text-sm font-bold text-[#3D5547] mb-1">Phone Number</label>
                  <input
                    maxLength={10}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="w-full rounded-xl border-2 border-[#5A7865]/30 bg-[#FAF2D6] px-3.5 py-2.5 text-sm text-[#3D5547] focus:border-[#7A1C1C] focus:outline-none"
                  />
                </div>
              )}

              {authRole === 'authority' && (
                <div>
                  <label className="block text-sm font-bold text-[#3D5547] mb-1">
                    Official Authority ID {authMode === 'login' ? '(optional if using demo email)' : ''}
                  </label>
                  <input
                    value={officialId}
                    onChange={(e) => setOfficialId(e.target.value)}
                    placeholder="e.g. BBMP-BLR-8421"
                    className="w-full rounded-xl border-2 border-[#5A7865]/30 bg-[#FAF2D6] px-3.5 py-2.5 text-sm text-[#3D5547] focus:border-[#7A1C1C] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-bold text-[#3D5547] mb-1">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border-2 border-[#5A7865]/30 bg-[#FAF2D6] px-3.5 py-2.5 text-sm text-[#3D5547] focus:border-[#7A1C1C] focus:outline-none"
                />
              </div>

              {authMode === 'register' && authRole === 'civilian' && (
                <label className="flex items-start gap-2.5 text-xs text-[#5A7865] pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 accent-[#7A1C1C]"
                  />
                  <span>
                    I agree that my name and phone number can be shared with city authorities to resolve my emergency reports.
                  </span>
                </label>
              )}

              <ShineButton type="submit" disabled={authBusy} className="w-full py-3.5 text-base mt-2">
                {authMode === 'login' ? <LogIn className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
                {authMode === 'login' ? `Login as ${authRole}` : `Create ${authRole} account`}
              </ShineButton>
            </form>

            {authMsg.text && (
              <p className={`mt-3 text-sm font-bold ${authMsg.ok ? 'text-[#5A7865]' : 'text-[#7A1C1C]'}`}>
                {authMsg.text}
              </p>
            )}

            <div className="mt-4 pt-4 border-t border-[#5A7865]/20 flex flex-col gap-3">
              <ShineButton
                variant="custard"
                onClick={() => {
                  setUser(null);
                  setInApp(true);
                  setActiveTab('track');
                }}
                className="w-full py-2.5 text-sm"
              >
                <List className="w-4 h-4 text-[#7A1C1C]" /> View Public Reports (Guest)
              </ShineButton>

              <div className="rounded-2xl bg-[#F2E4B7] p-3 text-xs text-[#3D5547] leading-relaxed">
                <b className="text-[#7A1C1C]">Demo Authority Logins:</b>
                <br />
                BBMP: <code>officer@city.gov</code> · BESCOM: <code>bescom@city.gov</code>
                <br />
                BWSSB: <code>bwssb@city.gov</code> · Fire: <code>fire@city.gov</code>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-[#FAF2D6] text-[#3D5547] pb-20 overflow-x-hidden">
      <AmbientHazardSimulation variant="dashboard" />
      <header className="sticky top-0 z-20 bg-[#FAF2D6]/90 backdrop-blur-md border-b-2 border-[#5A7865]/25 px-4 sm:px-6 py-3">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2.5 font-display text-xl font-extrabold text-[#3D5547]">
            <span className="p-2 rounded-xl bg-[#7A1C1C] text-[#FAF2D6]">
              <AlertTriangle className="w-5 h-5" />
            </span>
            CivicSOS
          </div>

          <nav className="flex flex-wrap items-center gap-2">
            {user?.role === 'civilian' && (
              <>
                <ShineButton
                  variant={activeTab === 'report' ? 'bloodstone' : 'custard'}
                  onClick={() => switchTab('report')}
                  className="px-4 py-2 text-sm"
                >
                  <Camera className="w-4 h-4" /> Report Emergency
                </ShineButton>
                <ShineButton
                  variant={activeTab === 'reporter' ? 'bloodstone' : 'custard'}
                  onClick={() => switchTab('reporter')}
                  className="px-4 py-2 text-sm"
                >
                  <User className="w-4 h-4" /> Reporter Contact Details
                </ShineButton>
              </>
            )}

            {user?.role === 'authority' && (
              <ShineButton
                variant={activeTab === 'dash' ? 'bloodstone' : 'custard'}
                onClick={() => switchTab('dash')}
                className="px-4 py-2 text-sm"
              >
                <LayoutGrid className="w-4 h-4" /> Authority Dashboards
              </ShineButton>
            )}

            <ShineButton
              variant={activeTab === 'track' ? 'bloodstone' : 'custard'}
              onClick={() => switchTab('track')}
              className="px-4 py-2 text-sm"
            >
              <List className="w-4 h-4" /> Public Track
            </ShineButton>

            <ShineButton variant="sage" onClick={handleLogout} className="px-4 py-2 text-sm">
              <LogOut className="w-4 h-4" /> {user ? 'Log out' : 'Login'}
            </ShineButton>
          </nav>
        </div>
      </header>

      <main className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 pt-6">
        <PostLoginHazardSlideshow userName={user?.name} />

        <div className={exitingTab ? 'tab-exit' : 'tab-enter'}>
          {activeTab === 'report' && (
            <section className="rounded-3xl bg-[#FFF9E6] border-2 border-[#7A1C1C]/25 p-6 sm:p-8 shadow-lg">
              {dispatchedReport ? (
                <div className="tab-enter rounded-3xl bg-[#7A1C1C] p-6 sm:p-8 text-[#FAF2D6] shadow-xl">
                  <div className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-[#D5E2DA]">
                    <CheckCircle2 className="w-5 h-5 text-[#FAF2D6]" /> Emergency Report Dispatched!
                  </div>
                  <div className="font-display text-4xl sm:text-5xl font-extrabold tracking-wide my-3 text-[#FAF2D6]">
                    {dispatchedReport.code}
                  </div>

                  <div className="rounded-2xl bg-[#FAF2D6] p-5 text-[#3D5547] my-4">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <span className="rounded-full bg-[#5A7865] px-3 py-0.5 text-xs font-extrabold text-[#FAF2D6]">
                        AI Detected Type
                      </span>
                      <b className="text-lg text-[#7A1C1C]">{dispatchedReport.type}</b>
                      <span className="rounded-full bg-[#7A1C1C] px-3 py-0.5 text-xs font-extrabold text-[#FAF2D6]">
                        {dispatchedReport.pri} Priority
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed">{dispatchedReport.desc}</p>
                    <p className="mt-3 text-xs font-bold text-[#5A7865]">
                      Assigned Authority: <span className="text-[#7A1C1C]">{dispatchedReport.dept}</span> · Reporter:{' '}
                      {repName} ({repPhone})
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3 mt-5">
                    <ShineButton
                      variant="custard"
                      onClick={() => switchTab('track')}
                      className="px-5 py-2.5 text-sm"
                    >
                      <List className="w-4 h-4 text-[#7A1C1C]" /> View on Public Track
                    </ShineButton>
                    <ShineButton
                      variant="sage"
                      onClick={resetReportForm}
                      className="px-5 py-2.5 text-sm"
                    >
                      <Camera className="w-4 h-4" /> Report Another Emergency
                    </ShineButton>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleReportSubmit} className="space-y-6">
                  <div>
                    <h2 className="text-2xl font-extrabold text-[#7A1C1C] flex items-center gap-2">
                      <Camera className="w-6 h-6" /> 1. Upload Scene Photos (Up to 5)
                    </h2>
                    <p className="text-sm text-[#5A7865] mt-1">
                      Photos upload directly to Supabase Storage and trigger automatic AI hazard classification.
                    </p>

                    <label className="mt-3 flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#7A1C1C]/50 bg-[#FAF2D6] p-7 text-center cursor-pointer hover:border-[#7A1C1C] hover:bg-[#F2E4B7]/60 transition">
                      <ImageIcon className="w-9 h-9 text-[#7A1C1C]" />
                      <span className="font-bold text-[#3D5547]">Click to select incident scene photos</span>
                      <span className="text-xs text-[#5A7865]">JPG, PNG or WEBP · Max 5 photos (5 MB each)</span>
                      <input type="file" accept="image/*" multiple onChange={handlePhotoChange} className="hidden" />
                    </label>

                    {photos.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-3">
                        {photos.map((p, i) => (
                          <div
                            key={i}
                            className="card-pop relative w-24 h-24 rounded-2xl overflow-hidden border-2 border-[#7A1C1C]"
                          >
                            <img src={p.preview} alt={`Scene ${i + 1}`} className="w-full h-full object-cover" />
                            <button
                              type="button"
                              onClick={() => removePhoto(i)}
                              className="absolute top-1 right-1 w-6 h-6 rounded-full bg-[#7A1C1C] text-[#FAF2D6] grid place-items-center cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="mt-4 rounded-2xl bg-[#F2E4B7] border border-[#5A7865]/30 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-extrabold text-[#7A1C1C] flex items-center gap-1.5">
                          <Zap className="w-4 h-4" /> AI Auto-Detection &amp; Summary
                        </span>
                        <span className="rounded-full bg-[#5A7865] px-3 py-0.5 text-xs font-bold text-[#FAF2D6]">
                          Automatic · No manual type needed
                        </span>
                      </div>
                      <textarea
                        rows={2}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Optional: add extra context if you wish, or leave blank for 100% AI description..."
                        className="mt-3 w-full rounded-xl border-2 border-[#5A7865]/30 bg-[#FAF2D6] px-3.5 py-2 text-sm text-[#3D5547] focus:border-[#7A1C1C] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xl font-extrabold text-[#7A1C1C] flex items-center gap-2">
                      <MapPin className="w-5 h-5" /> 2. Incident Location (Choose One)
                    </h3>

                    <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#F2E4B7] p-1.5 mt-3">
                      <ShineButton
                        variant={locMode === 'gps' ? 'bloodstone' : 'ghost'}
                        onClick={() => setLocMode('gps')}
                        className="py-2.5 text-sm"
                      >
                        <Crosshair className="w-4 h-4" /> Fetch Current Location
                      </ShineButton>
                      <ShineButton
                        variant={locMode === 'manual' ? 'bloodstone' : 'ghost'}
                        onClick={() => setLocMode('manual')}
                        className="py-2.5 text-sm"
                      >
                        <MapPin className="w-4 h-4" /> Enter Location Manually
                      </ShineButton>
                    </div>

                    {locMode === 'gps' ? (
                      <div className="mt-3 rounded-2xl bg-[#F2E4B7]/70 border border-[#5A7865]/30 p-4">
                        <ShineButton variant="sage" onClick={handleFetchGps} className="px-5 py-2.5 text-sm">
                          <Crosshair className="w-4 h-4" /> Fetch My Current Location (GPS)
                        </ShineButton>
                        {gpsMsg.text && (
                          <p className={`mt-2 text-sm font-bold ${gpsMsg.ok ? 'text-[#3D5547]' : 'text-[#7A1C1C]'}`}>
                            {gpsMsg.text}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="mt-3 rounded-2xl bg-[#F2E4B7]/70 border border-[#5A7865]/30 p-4 space-y-3">
                        <div className="grid sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-[#3D5547] mb-1">Area / Locality *</label>
                            <input
                              value={area}
                              onChange={(e) => setArea(e.target.value)}
                              placeholder="e.g. Indiranagar"
                              className="w-full rounded-xl border-2 border-[#5A7865]/30 bg-[#FAF2D6] px-3.5 py-2 text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-[#3D5547] mb-1">Street / Main Road *</label>
                            <input
                              value={street}
                              onChange={(e) => setStreet(e.target.value)}
                              placeholder="e.g. 12th Main Road"
                              className="w-full rounded-xl border-2 border-[#5A7865]/30 bg-[#FAF2D6] px-3.5 py-2 text-sm"
                            />
                          </div>
                        </div>
                        <div className="grid sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-[#3D5547] mb-1">Pincode *</label>
                            <input
                              maxLength={6}
                              value={pin}
                              onChange={(e) => setPin(e.target.value)}
                              placeholder="560038"
                              className="w-full rounded-xl border-2 border-[#5A7865]/30 bg-[#FAF2D6] px-3.5 py-2 text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-[#3D5547] mb-1">Landmark (Optional)</label>
                            <input
                              value={land}
                              onChange={(e) => setLand(e.target.value)}
                              placeholder="e.g. Near Metro Station"
                              className="w-full rounded-xl border-2 border-[#5A7865]/30 bg-[#FAF2D6] px-3.5 py-2 text-sm"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <ShineButton type="submit" className="w-full py-4 text-lg">
                    <Send className="w-5 h-5" /> Submit
                  </ShineButton>

                  {repMsg.text && (
                    <p className={`text-sm font-bold ${repMsg.ok ? 'text-[#5A7865]' : 'text-[#7A1C1C]'}`}>
                      {repMsg.text}
                    </p>
                  )}
                </form>
              )}
            </section>
          )}

          {activeTab === 'reporter' && (
            <section className="rounded-3xl bg-[#FFF9E6] border-2 border-[#7A1C1C]/25 p-6 sm:p-8 shadow-lg">
              {dispatchedReport ? (
                <div className="tab-enter rounded-3xl bg-[#7A1C1C] p-6 sm:p-8 text-[#FAF2D6] shadow-xl">
                  <div className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-[#D5E2DA]">
                    <CheckCircle2 className="w-5 h-5 text-[#FAF2D6]" /> Emergency Report Dispatched!
                  </div>
                  <div className="font-display text-4xl sm:text-5xl font-extrabold tracking-wide my-3 text-[#FAF2D6]">
                    {dispatchedReport.code}
                  </div>

                  <div className="rounded-2xl bg-[#FAF2D6] p-5 text-[#3D5547] my-4">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <span className="rounded-full bg-[#5A7865] px-3 py-0.5 text-xs font-extrabold text-[#FAF2D6]">
                        AI Detected Type
                      </span>
                      <b className="text-lg text-[#7A1C1C]">{dispatchedReport.type}</b>
                      <span className="rounded-full bg-[#7A1C1C] px-3 py-0.5 text-xs font-extrabold text-[#FAF2D6]">
                        {dispatchedReport.pri} Priority
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed">{dispatchedReport.desc}</p>
                    <p className="mt-3 text-xs font-bold text-[#5A7865]">
                      Assigned Authority: <span className="text-[#7A1C1C]">{dispatchedReport.dept}</span> · Reporter:{' '}
                      {repName} ({repPhone})
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3 mt-5">
                    <ShineButton
                      variant="custard"
                      onClick={() => switchTab('track')}
                      className="px-5 py-2.5 text-sm"
                    >
                      <List className="w-4 h-4 text-[#7A1C1C]" /> View on Public Track
                    </ShineButton>
                    <ShineButton
                      variant="sage"
                      onClick={resetReportForm}
                      className="px-5 py-2.5 text-sm"
                    >
                      <Camera className="w-4 h-4" /> Report Another Emergency
                    </ShineButton>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleFinalReportSubmit} className="space-y-5">
                  <div>
                    <h2 className="text-2xl font-extrabold text-[#7A1C1C] flex items-center gap-2">
                      <User className="w-6 h-6" /> Reporter Contact Details
                    </h2>
                    <p className="text-sm text-[#5A7865] mt-1">
                      Enter your contact details below to finish submitting your emergency report.
                    </p>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#3D5547] mb-1">Full Name *</label>
                      <input
                        value={repName}
                        onChange={(e) => setRepName(e.target.value)}
                        placeholder="Your full name"
                        className="w-full rounded-xl border-2 border-[#5A7865]/30 bg-[#FAF2D6] px-3.5 py-2 text-sm text-[#3D5547]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#3D5547] mb-1">Phone Number (10 digits) *</label>
                      <input
                        maxLength={10}
                        value={repPhone}
                        onChange={(e) => setRepPhone(e.target.value)}
                        placeholder="9876543210"
                        className="w-full rounded-xl border-2 border-[#5A7865]/30 bg-[#FAF2D6] px-3.5 py-2 text-sm text-[#3D5547]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#3D5547] mb-1">Email (Optional)</label>
                    <input
                      type="email"
                      value={repEmail}
                      onChange={(e) => setRepEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border-2 border-[#5A7865]/30 bg-[#FAF2D6] px-3.5 py-2 text-sm text-[#3D5547]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#3D5547] mb-1">Opinion (Optional)</label>
                    <textarea
                      rows={3}
                      value={repOpinion}
                      onChange={(e) => setRepOpinion(e.target.value)}
                      placeholder="Your opinion (optional)..."
                      className="w-full rounded-xl border-2 border-[#5A7865]/30 bg-[#FAF2D6] px-3.5 py-2 text-sm text-[#3D5547] focus:border-[#7A1C1C] focus:outline-none"
                    />
                  </div>

                  <ShineButton type="submit" disabled={submitting} className="w-full py-4 text-lg">
                    <Send className="w-5 h-5" />
                    {submitting
                      ? 'Uploading Photos to Supabase & Running AI Triage...'
                      : 'Submit Emergency Report'}
                  </ShineButton>

                  {repMsg.text && (
                    <p className={`text-sm font-bold ${repMsg.ok ? 'text-[#5A7865]' : 'text-[#7A1C1C]'}`}>
                      {repMsg.text}
                    </p>
                  )}
                </form>
              )}
            </section>
          )}

          {activeTab === 'track' && (
            <section className="rounded-3xl bg-[#FFF9E6] border-2 border-[#7A1C1C]/25 p-6 sm:p-8 shadow-lg">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-extrabold text-[#7A1C1C] flex items-center gap-2">
                    <List className="w-6 h-6" /> Public Live Emergency Feed
                  </h2>
                  <p className="text-sm text-[#5A7865] mt-1">
                    Real-time civic incident board displaying Supabase scene photos, locations, and response timelines.
                  </p>
                </div>
                <span className="inline-flex items-center gap-2 rounded-full bg-[#7A1C1C] px-3.5 py-1 text-xs font-extrabold text-[#FAF2D6]">
                  <span className="h-2 w-2 rounded-full bg-[#FAF2D6] animate-ping" /> LIVE FEED
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-5">
                {[
                  ['Total Reported', publicReports.length],
                  ['Active / Open', publicReports.filter((r) => !['Resolved', 'Rejected'].includes(r.statusLabel)).length],
                  ['In Progress', publicReports.filter((r) => r.statusLabel === 'In Progress').length],
                  ['Resolved', publicReports.filter((r) => r.statusLabel === 'Resolved').length]
                ].map(([label, count]) => (
                  <div key={label} className="rounded-2xl bg-[#7A1C1C] p-4 text-[#FAF2D6] shadow-sm">
                    <b className="font-display text-3xl font-extrabold block">{count}</b>
                    <span className="text-xs font-semibold text-[#D5E2DA]">{label}</span>
                  </div>
                ))}
              </div>

              <div className="grid sm:grid-cols-2 gap-3 mb-2">
                <div>
                  <label className="block text-xs font-bold text-[#3D5547] mb-1">Search Tracking Code or Area</label>
                  <input
                    value={searchQ}
                    onChange={(e) => setSearchQ(e.target.value)}
                    placeholder="e.g. SOS- or Indiranagar"
                    className="w-full rounded-xl border-2 border-[#5A7865]/30 bg-[#FAF2D6] px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#3D5547] mb-1">Filter by Status</label>
                  <select
                    value={pubFilter}
                    onChange={(e) => setPubFilter(e.target.value)}
                    className="w-full rounded-xl border-2 border-[#5A7865]/30 bg-[#FAF2D6] px-3.5 py-2 text-sm font-semibold"
                  >
                    <option value="-1">All statuses</option>
                    <option value="0">Received</option>
                    <option value="2">Assigned</option>
                    <option value="3">Resolved</option>
                  </select>
                </div>
              </div>

              {filteredPublic.length > 0 ? (
                filteredPublic.map((r, i) => renderIncidentCard(r, false, i))
              ) : (
                <p className="mt-6 text-center text-sm font-bold text-[#5A7865]">
                  No matching public reports found.
                </p>
              )}
            </section>
          )}

          {activeTab === 'dash' && (
            <section className="rounded-3xl bg-[#FFF9E6] border-2 border-[#7A1C1C]/25 p-6 sm:p-8 shadow-lg">
              <h2 className="text-2xl font-extrabold text-[#7A1C1C] flex items-center gap-2">
                <LayoutGrid className="w-6 h-6" /> {activeDashDept} Authority Dashboard
              </h2>
              <p className="text-sm text-[#5A7865] mt-1">
                Prioritized response queues across BBMP, BESCOM, BWSSB, and Fire Department.
              </p>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 my-5">
                {DEPARTMENTS.map((d) => {
                  const Icon = d.icon;
                  const isOn = activeDashDept === d.name;
                  const openCnt = deptCounts[d.name] ?? 0;
                  return (
                    <ShineButton
                      key={d.name}
                      variant={isOn ? 'bloodstone' : 'custard'}
                      onClick={() => setActiveDashDept(d.name)}
                      className="flex-col items-start p-4 text-left"
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="inline-flex items-center gap-1.5 font-display font-extrabold text-base">
                          <Icon className="w-4 h-4" /> {d.name}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                            isOn ? 'bg-[#FAF2D6] text-[#7A1C1C]' : 'bg-[#7A1C1C] text-[#FAF2D6]'
                          }`}
                        >
                          {openCnt} open
                        </span>
                      </div>
                      <small className={`text-xs mt-1 ${isOn ? 'text-[#D5E2DA]' : 'text-[#5A7865]'}`}>
                        {d.sub}
                      </small>
                    </ShineButton>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-2 mb-4">
                {activeDeptInfo.examples.map((ex) => (
                  <span
                    key={ex}
                    className="rounded-full bg-[#F2E4B7] border border-[#5A7865]/30 px-3 py-1 text-xs font-bold text-[#3D5547]"
                  >
                    {ex}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-4">
                {[
                  ['Open Queue', adminReports.filter((r) => !['Resolved', 'Rejected'].includes(r.statusLabel)).length],
                  [
                    'Critical',
                    adminReports.filter(
                      (r) => r.pri === 'Critical' && !['Resolved', 'Rejected'].includes(r.statusLabel)
                    ).length
                  ],
                  ['In Progress', adminReports.filter((r) => r.statusLabel === 'In Progress').length],
                  ['Resolved', adminReports.filter((r) => r.statusLabel === 'Resolved').length]
                ].map(([label, val]) => (
                  <div key={label} className="rounded-2xl bg-[#7A1C1C] p-4 text-[#FAF2D6]">
                    <b className="font-display text-3xl font-extrabold block">{val}</b>
                    <span className="text-xs font-semibold text-[#D5E2DA]">{label}</span>
                  </div>
                ))}
              </div>

              <div className="mb-3">
                <label className="block text-xs font-bold text-[#3D5547] mb-1">Filter Priority Queue</label>
                <select
                  value={dashFilter}
                  onChange={(e) => setDashFilter(e.target.value)}
                  className="w-full sm:w-72 rounded-xl border-2 border-[#5A7865]/30 bg-[#FAF2D6] px-3.5 py-2 text-sm font-semibold"
                >
                  <option value="-1">All reports (Priority Order)</option>
                  <option value="0">Received</option>
                  <option value="1">Acknowledged / Assigned</option>
                  <option value="2">In Progress</option>
                  <option value="3">Resolved</option>
                </select>
              </div>

              {dashError ? (
                <p className="mt-4 text-sm font-bold text-[#7A1C1C]">{dashError}</p>
              ) : filteredAdmin.length > 0 ? (
                (() => {
                  let rk = 0;
                  return filteredAdmin.map((r, i) => {
                    const isOpen = !['Resolved', 'Rejected'].includes(r.statusLabel);
                    return renderIncidentCard(r, true, i, isOpen ? ++rk : 0);
                  });
                })()
              ) : (
                <p className="mt-6 text-center text-sm font-bold text-[#5A7865]">
                  No incidents in {activeDashDept} for this filter.
                </p>
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  );
}