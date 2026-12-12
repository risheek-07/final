import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Sparkles, X, RotateCcw } from 'lucide-react';
import ShineButton from './ShineButton';

/* Cute Civic Hazard Scene for the Login Page */
export function LoginHazardMascot() {
  return (
    <div className="mt-7 rounded-3xl bg-[#7A1C1C] p-5 text-[#FAF2D6] shadow-xl shadow-[#7A1C1C]/20 border-2 border-[#561111] relative overflow-hidden">
      <div className="flex items-center justify-between mb-3">
        <span className="inline-flex items-center gap-2 rounded-full bg-[#FAF2D6]/15 px-3 py-1 text-xs font-extrabold tracking-wider uppercase text-[#FAF2D6]">
          <span className="h-2 w-2 rounded-full bg-[#FAF2D6] animate-ping" />
          Live Civic Hazard Radar
        </span>
        <span className="text-xs font-semibold text-[#D5E2DA]">AI Triage Ready</span>
      </div>

      <div className="grid grid-cols-3 gap-3 items-center">
        {/* Scene 1: Cute Cone & Pothole */}
        <div className="rounded-2xl bg-[#FAF2D6] p-3 text-center border border-[#5A7865]/30">
          <svg viewBox="0 0 110 90" className="w-full h-20 mx-auto" aria-hidden="true">
            <ellipse cx="55" cy="72" rx="34" ry="10" fill="#5A7865" opacity="0.28" />
            <ellipse className="anim-ripple" cx="55" cy="72" rx="22" ry="6" fill="none" stroke="#7A1C1C" strokeWidth="2.5" />
            <g className="anim-bob">
              <polygon points="55,18 38,66 72,66" fill="#7A1C1C" />
              <polygon points="48,38 62,38 65,48 45,48" fill="#FAF2D6" />
              <rect x="32" y="64" width="46" height="6" rx="3" fill="#3D5547" />
              <circle cx="51" cy="54" r="2" fill="#FAF2D6" />
              <circle cx="59" cy="54" r="2" fill="#FAF2D6" />
              <path d="M52 58 Q55 61 58 58" stroke="#FAF2D6" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            </g>
          </svg>
          <p className="mt-1 text-xs font-extrabold text-[#7A1C1C]">Road &amp; Pothole</p>
        </div>

        {/* Scene 2: Cute Sparking Wire Cut */}
        <div className="rounded-2xl bg-[#FAF2D6] p-3 text-center border border-[#5A7865]/30">
          <svg viewBox="0 0 110 90" className="w-full h-20 mx-auto" aria-hidden="true">
            <rect x="24" y="14" width="7" height="64" rx="3" fill="#5A7865" />
            <rect x="16" y="22" width="24" height="5" rx="2.5" fill="#3D5547" />
            <path d="M36 25 Q54 44 64 36" fill="none" stroke="#7A1C1C" strokeWidth="3.5" strokeLinecap="round" className="anim-wire" />
            <g className="anim-spark">
              <polygon points="68,26 72,35 81,35 74,41 76,50 68,45 60,50 62,41 55,35 64,35" fill="#7A1C1C" />
              <circle cx="68" cy="38" r="4" fill="#FAF2D6" />
            </g>
            <rect x="14" y="76" width="82" height="5" rx="2.5" fill="#5A7865" opacity="0.35" />
          </svg>
          <p className="mt-1 text-xs font-extrabold text-[#7A1C1C]">Live Wire Cut</p>
        </div>

        {/* Scene 3: Cute Flood / Waterlogging */}
        <div className="rounded-2xl bg-[#FAF2D6] p-3 text-center border border-[#5A7865]/30">
          <svg viewBox="0 0 110 90" className="w-full h-20 mx-auto" aria-hidden="true">
            <g className="anim-bob">
              <path d="M55 16 C55 16 37 38 37 50 A18 18 0 0 0 73 50 C73 38 55 16 55 16 Z" fill="#5A7865" />
              <circle cx="49" cy="49" r="2.2" fill="#FAF2D6" />
              <circle cx="61" cy="49" r="2.2" fill="#FAF2D6" />
              <path d="M51 55 Q55 58 59 55" stroke="#FAF2D6" strokeWidth="2" fill="none" strokeLinecap="round" />
            </g>
            <path className="anim-wave" d="M16 72 Q35 65 55 72 T94 72" fill="none" stroke="#7A1C1C" strokeWidth="3.5" strokeLinecap="round" />
            <path className="anim-wave" d="M22 80 Q40 74 58 80 T90 80" fill="none" stroke="#5A7865" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          <p className="mt-1 text-xs font-extrabold text-[#7A1C1C]">Waterlogging</p>
        </div>
      </div>
    </div>
  );
}

const SLIDES = [
  {
    id: 'wire',
    tag: 'AI Hazard Detector · BESCOM',
    title: 'Snapped Wire Cut & Live Sparking',
    priority: 'CRITICAL PRIORITY',
    desc: 'Detects dangling conductors & transformer arcs from a single photo and alerts BESCOM line crews immediately.',
    renderArt: () => (
      <svg viewBox="0 0 220 150" className="w-48 h-36 mx-auto" aria-hidden="true">
        {/* Scanner Frame */}
        <rect x="20" y="12" width="180" height="126" rx="18" fill="#FAF2D6" stroke="#7A1C1C" strokeWidth="3" />
        {/* Utility Pole */}
        <rect x="52" y="24" width="10" height="102" rx="4" fill="#5A7865" />
        <rect x="38" y="38" width="38" height="7" rx="3.5" fill="#3D5547" />
        {/* Hanging Snapped Wire */}
        <path d="M72 42 Q105 78 126 66" fill="none" stroke="#7A1C1C" strokeWidth="4.5" strokeLinecap="round" className="anim-wire" />
        {/* Cute Spark Burst */}
        <g className="anim-spark">
          <polygon points="134,46 140,60 155,60 143,69 147,83 134,74 121,83 125,69 113,60 128,60" fill="#7A1C1C" />
          <circle cx="134" cy="64" r="6" fill="#FAF2D6" />
        </g>
        {/* AI Scanner Beam */}
        <line x1="28" y1="75" x2="192" y2="75" stroke="#5A7865" strokeWidth="3" strokeDasharray="6 4" className="anim-scan" />
      </svg>
    )
  },
  {
    id: 'pothole',
    tag: 'AI Road Scanner · BBMP',
    title: 'Deep Pothole & Road Surface Crater',
    priority: 'HIGH PRIORITY',
    desc: 'Measures road crater hazards, flags commuter danger zones, and dispatches BBMP road repair teams.',
    renderArt: () => (
      <svg viewBox="0 0 220 150" className="w-48 h-36 mx-auto" aria-hidden="true">
        <rect x="20" y="12" width="180" height="126" rx="18" fill="#FAF2D6" stroke="#7A1C1C" strokeWidth="3" />
        {/* Road surface */}
        <rect x="30" y="88" width="160" height="36" rx="10" fill="#5A7865" opacity="0.24" />
        {/* Pothole crater + ripple */}
        <ellipse cx="112" cy="106" rx="42" ry="12" fill="#3D5547" />
        <ellipse cx="112" cy="108" rx="30" ry="8" fill="#7A1C1C" />
        <ellipse className="anim-ripple" cx="112" cy="106" rx="36" ry="10" fill="none" stroke="#7A1C1C" strokeWidth="2.5" />
        {/* Cute Safety Cone Mascot */}
        <g className="anim-bob">
          <polygon points="68,46 54,88 82,88" fill="#7A1C1C" />
          <polygon points="62,64 74,64 77,73 59,73" fill="#FAF2D6" />
          <rect x="49" y="86" width="38" height="6" rx="3" fill="#3D5547" />
          <circle cx="64" cy="78" r="2" fill="#FAF2D6" />
          <circle cx="72" cy="78" r="2" fill="#FAF2D6" />
        </g>
        <line x1="28" y1="75" x2="192" y2="75" stroke="#7A1C1C" strokeWidth="3" strokeDasharray="6 4" className="anim-scan" />
      </svg>
    )
  },
  {
    id: 'waste',
    tag: 'AI Sanitation Scanner · BBMP / BWSSB',
    title: 'Overflowing Waste & Blocked Drain',
    priority: 'HIGH PRIORITY',
    desc: 'Spots blocked storm drains and overflowing garbage blackspots before they trigger street flooding.',
    renderArt: () => (
      <svg viewBox="0 0 220 150" className="w-48 h-36 mx-auto" aria-hidden="true">
        <rect x="20" y="12" width="180" height="126" rx="18" fill="#FAF2D6" stroke="#7A1C1C" strokeWidth="3" />
        <g className="anim-bob">
          {/* Cute Bin Body */}
          <rect x="82" y="54" width="56" height="62" rx="10" fill="#5A7865" />
          <rect x="76" y="44" width="68" height="10" rx="5" fill="#7A1C1C" />
          {/* Cute Eyes */}
          <circle cx="101" cy="78" r="3" fill="#FAF2D6" />
          <circle cx="119" cy="78" r="3" fill="#FAF2D6" />
          <path d="M104 88 Q110 93 116 88" stroke="#FAF2D6" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          {/* Floating waste puffs */}
          <circle cx="94" cy="34" r="6" fill="#7A1C1C" opacity="0.85" />
          <circle cx="112" cy="30" r="8" fill="#5A7865" />
          <circle cx="128" cy="36" r="5" fill="#7A1C1C" opacity="0.7" />
        </g>
        <line x1="28" y1="75" x2="192" y2="75" stroke="#7A1C1C" strokeWidth="3" strokeDasharray="6 4" className="anim-scan" />
      </svg>
    )
  },
  {
    id: 'flood',
    tag: 'AI Flood Monitor · BBMP & Fire Rescue',
    title: 'Severe Underpass Waterlogging',
    priority: 'CRITICAL PRIORITY',
    desc: 'Identifies submerged roads and pipe bursts so traffic diversion and emergency pumps deploy fast.',
    renderArt: () => (
      <svg viewBox="0 0 220 150" className="w-48 h-36 mx-auto" aria-hidden="true">
        <rect x="20" y="12" width="180" height="126" rx="18" fill="#FAF2D6" stroke="#7A1C1C" strokeWidth="3" />
        {/* Cute Water Drop Mascot */}
        <g className="anim-bob">
          <path d="M110 26 C110 26 84 56 84 73 A26 26 0 0 0 136 73 C136 56 110 26 110 26 Z" fill="#5A7865" />
          <circle cx="102" cy="72" r="3" fill="#FAF2D6" />
          <circle cx="118" cy="72" r="3" fill="#FAF2D6" />
          <path d="M104 81 Q110 86 116 81" stroke="#FAF2D6" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </g>
        {/* Animated Flood Waves */}
        <path className="anim-wave" d="M34 106 Q72 96 110 106 T186 106" fill="none" stroke="#7A1C1C" strokeWidth="5" strokeLinecap="round" />
        <path className="anim-wave" d="M40 118 Q76 110 112 118 T180 118" fill="none" stroke="#5A7865" strokeWidth="4" strokeLinecap="round" />
      </svg>
    )
  }
];

/* Post-Login Interactive Hazard Slideshow */
export function PostLoginHazardSlideshow({ userName }) {
  const [idx, setIdx] = useState(0);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (collapsed) return;
    const timer = setInterval(() => {
      setIdx((prev) => (prev + 1) % SLIDES.length);
    }, 3800);
    return () => clearInterval(timer);
  }, [collapsed]);

  if (collapsed) {
    return (
      <div className="mb-6 flex items-center justify-between rounded-2xl bg-[#7A1C1C] px-4 py-3 text-[#FAF2D6] shadow-md">
        <div className="flex items-center gap-2 text-sm font-bold">
          <Sparkles className="w-4 h-4 text-[#FAF2D6]" />
          <span>Welcome{userName ? `, ${userName}` : ''}! AI Civic Hazard Guide is ready.</span>
        </div>
        <ShineButton
          variant="custard"
          onClick={() => setCollapsed(false)}
          className="px-3 py-1.5 text-xs"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Replay Hazard Guide
        </ShineButton>
      </div>
    );
  }

  const slide = SLIDES[idx];

  return (
    <div className="card-pop mb-7 rounded-3xl bg-[#7A1C1C] p-5 md:p-6 text-[#FAF2D6] shadow-xl shadow-[#7A1C1C]/20 border-2 border-[#561111]">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#FAF2D6]/15">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF2D6] px-3 py-1 text-xs font-extrabold text-[#7A1C1C]">
            <Sparkles className="w-3.5 h-3.5" /> {slide.tag}
          </span>
          <span className="rounded-full bg-[#5A7865] px-3 py-1 text-xs font-extrabold text-[#FAF2D6]">
            {slide.priority}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed(true)}
          className="inline-flex items-center gap-1 rounded-xl bg-[#FAF2D6]/15 hover:bg-[#FAF2D6]/25 px-3 py-1.5 text-xs font-bold text-[#FAF2D6] cursor-pointer transition"
        >
          <X className="w-3.5 h-3.5" /> Hide Slideshow
        </button>
      </div>

      <div key={slide.id} className="tab-enter grid md:grid-cols-[220px_1fr] gap-5 items-center pt-4">
        <div className="flex items-center justify-center">{slide.renderArt()}</div>

        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#D5E2DA]">
            Case {idx + 1} of {SLIDES.length} · Instant Photo AI Triage
          </p>
          <h3 className="text-2xl font-extrabold text-[#FAF2D6] mt-1">{slide.title}</h3>
          <p className="text-sm md:text-base text-[#FAF2D6]/90 mt-2 leading-relaxed">{slide.desc}</p>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {SLIDES.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setIdx(i)}
                  aria-label={`Slide ${i + 1}`}
                  className={`h-2.5 rounded-full transition-all cursor-pointer ${
                    i === idx ? 'w-8 bg-[#FAF2D6]' : 'w-2.5 bg-[#FAF2D6]/40 hover:bg-[#FAF2D6]/70'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              <ShineButton
                variant="custard"
                onClick={() => setIdx((prev) => (prev - 1 + SLIDES.length) % SLIDES.length)}
                className="px-3 py-1.5 text-xs"
              >
                <ChevronLeft className="w-4 h-4" /> Prev
              </ShineButton>
              <ShineButton
                variant="custard"
                onClick={() => setIdx((prev) => (prev + 1) % SLIDES.length)}
                className="px-3 py-1.5 text-xs"
              >
                Next <ChevronRight className="w-4 h-4" />
              </ShineButton>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


/* Non-overlapping Ambient Live Wire Cut + Sparkles & Half-Visible Tree Simulation */
export function AmbientHazardSimulation({ variant = 'auth' }) {
  const isDashboard = variant === 'dashboard';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0 select-none"
    >
      {/* Top Hanging Wire Suspended Between Two Utility Poles (Drops & Sparks in 2s, Keeps Swinging & Sparking) */}
      <div
        className={`absolute left-0 right-0 ${
          isDashboard ? 'top-[54px]' : 'top-0'
        } h-44 opacity-80`}
      >
        <svg
          viewBox="0 0 1440 190"
          preserveAspectRatio="none"
          className="w-full h-full overflow-visible"
        >
          {/* Left Utility Pole (far left margin, away from center text/buttons) */}
          <g opacity="0.65">
            <rect x="26" y="0" width="8" height="175" rx="3" fill="#5A7865" />
            <rect x="14" y="18" width="32" height="5" rx="2.5" fill="#3D5547" />
            <circle cx="20" cy="16" r="3" fill="#7A1C1C" />
            <circle cx="40" cy="16" r="3" fill="#7A1C1C" />
          </g>

          {/* Right Utility Pole (far right margin, away from center text/buttons) */}
          <g opacity="0.65">
            <rect x="1406" y="0" width="8" height="175" rx="3" fill="#5A7865" />
            <rect x="1394" y="18" width="32" height="5" rx="2.5" fill="#3D5547" />
            <circle cx="1400" cy="16" r="3" fill="#7A1C1C" />
            <circle cx="1420" cy="16" r="3" fill="#7A1C1C" />
          </g>

          {/* Right intact short wire stub on right pole */}
          <path
            d="M 1400 18 Q 1345 34 1295 28"
            fill="none"
            stroke="#5A7865"
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.55"
          />

          {/* Main Hanging Wire from Left Pole: Gets cut, drops over 2s, and keeps swinging + sparking */}
          <g className="anim-live-wire-drop">
            <path
              d="M 32 18 Q 140 54 245 34"
              fill="none"
              stroke="#7A1C1C"
              strokeWidth="3"
              strokeLinecap="round"
            />

            {/* Live Spark Cluster at the Cut Tip (moves with the wire as it drops & swings) */}
            <g transform="translate(245, 34)">
              {/* Core electric burst */}
              <g className="anim-live-spark-tip">
                <polygon
                  points="0,-13 3,-4 12,-4 5,2 8,11 0,6 -8,11 -5,2 -12,-4 -3,-4"
                  fill="#D97706"
                />
                <polygon
                  points="0,-8 2,-2 8,-2 3,1 5,7 0,3 -5,7 -3,1 -8,-2 -2,-2"
                  fill="#FEF08A"
                />
                <circle cx="0" cy="0" r="3" fill="#FFFFFF" />
              </g>

              {/* Falling Spark Particles on the way down & while swinging */}
              <circle cx="-3" cy="4" r="2.3" fill="#F59E0B" className="anim-spark-p1" />
              <circle cx="4" cy="5" r="2" fill="#7A1C1C" className="anim-spark-p2" />
              <circle cx="0" cy="6" r="2.2" fill="#FBBF24" className="anim-spark-p3" />
              <line
                x1="-6"
                y1="-6"
                x2="-13"
                y2="-12"
                stroke="#F59E0B"
                strokeWidth="1.8"
                strokeLinecap="round"
                className="anim-live-spark-tip"
              />
              <line
                x1="7"
                y1="-5"
                x2="14"
                y2="-11"
                stroke="#7A1C1C"
                strokeWidth="1.8"
                strokeLinecap="round"
                className="anim-live-spark-tip"
              />
            </g>
          </g>
        </svg>
      </div>

      {/* Half-Visible Tree at Bottom-Left Corner Edge (Bends/Cuts in 2s, then swings very subtly as if barely visible) */}
      <div className="absolute -left-14 bottom-2 w-44 h-56 opacity-55">
        <svg viewBox="0 0 180 220" className="w-full h-full overflow-visible">
          {/* Base Stump (anchored off-screen edge) */}
          <path
            d="M 38 220 L 44 176 L 62 178 L 66 220 Z"
            fill="#5A7865"
          />
          {/* Cut notch mark */}
          <polygon points="56,176 64,173 62,181" fill="#7A1C1C" />

          {/* Upper Tree Trunk + Canopy that bends/cuts in 2s and swings very little */}
          <g className="anim-live-tree-cut">
            {/* Upper trunk */}
            <path
              d="M 45 177 L 48 92 L 60 92 L 61 177 Z"
              fill="#5A7865"
            />
            {/* Branch */}
            <path
              d="M 56 125 L 84 104 L 87 109 L 58 132 Z"
              fill="#3D5547"
            />
            {/* Layered Sage Foliage (half off-screen on left) */}
            <circle cx="44" cy="84" r="36" fill="#5A7865" />
            <circle cx="74" cy="92" r="28" fill="#3D5547" />
            <circle cx="52" cy="54" r="30" fill="#5A7865" />
            <circle cx="28" cy="68" r="26" fill="#3D5547" />
          </g>
        </svg>
      </div>
    </div>
  );
}
