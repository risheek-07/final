import React, { useRef } from 'react';

export default function ShineButton({
  children,
  variant = 'bloodstone',
  className = '',
  onClick,
  type = 'button',
  disabled = false,
  ...props
}) {
  const btnRef = useRef(null);
  const fadeTimer = useRef(null);

  const handlePointerMove = (e) => {
    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    el.style.setProperty('--mx', `${x}px`);
    el.style.setProperty('--my', `${y}px`);
    el.style.setProperty('--shine-opacity', '1');

    if (fadeTimer.current) clearTimeout(fadeTimer.current);
    fadeTimer.current = setTimeout(() => {
      if (btnRef.current) {
        btnRef.current.style.setProperty('--shine-opacity', '0');
      }
    }, 320);
  };

  const handlePointerLeave = () => {
    if (btnRef.current) {
      btnRef.current.style.setProperty('--shine-opacity', '0');
    }
  };

  const variants = {
    bloodstone:
      'bg-[#7A1C1C] hover:bg-[#992424] text-[#FAF2D6] shadow-md shadow-[#7A1C1C]/25 border border-[#561111]',
    custard:
      'bg-[#FAF2D6] hover:bg-[#F2E4B7] text-[#3D5547] border-2 border-[#5A7865]/40 hover:border-[#7A1C1C]',
    sage:
      'bg-[#5A7865] hover:bg-[#3D5547] text-[#FAF2D6] shadow-md shadow-[#5A7865]/20 border border-[#3D5547]',
    ghost:
      'bg-transparent hover:bg-[#F2E4B7]/70 text-[#3D5547] border border-transparent'
  };

  return (
    <button
      ref={btnRef}
      type={type}
      disabled={disabled}
      onClick={onClick}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`shine-btn inline-flex items-center justify-center gap-2 rounded-2xl font-bold cursor-pointer disabled:opacity-60 disabled:cursor-wait ${variants[variant] || variants.bloodstone} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
