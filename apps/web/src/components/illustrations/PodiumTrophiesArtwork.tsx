import React from 'react';

export const PodiumTrophiesArtwork: React.FC<{ className?: string }> = ({ className = 'w-48 h-36' }) => {
  return (
    <div className={`relative flex items-center justify-center select-none pointer-events-none ${className}`}>
      {/* Warm Institutional Gold & Crimson Halo */}
      <div className="absolute inset-0 bg-gradient-to-t from-amber-500/15 via-rose-500/10 to-transparent rounded-full blur-xl" />

      <svg
        viewBox="0 0 220 160"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-[0_8px_18px_rgba(245,158,11,0.22)]"
      >
        <defs>
          {/* Gold Trophy Gradients */}
          <linearGradient id="goldCup" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFBEB" />
            <stop offset="30%" stopColor="#FBBF24" />
            <stop offset="70%" stopColor="#D97706" />
            <stop offset="100%" stopColor="#78350F" />
          </linearGradient>

          {/* Silver Trophy Gradients */}
          <linearGradient id="silverCup" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="40%" stopColor="#E2E8F0" />
            <stop offset="80%" stopColor="#94A3B8" />
            <stop offset="100%" stopColor="#475569" />
          </linearGradient>

          {/* Bronze Trophy Gradients */}
          <linearGradient id="bronzeCup" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FED7AA" />
            <stop offset="40%" stopColor="#FB923C" />
            <stop offset="80%" stopColor="#C2410C" />
            <stop offset="100%" stopColor="#7C2D12" />
          </linearGradient>

          {/* Pedestal Cylinder Gradients */}
          <linearGradient id="pedestalSide" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#1E293B" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>

          <linearGradient id="pedestalTop" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="100%" stopColor="#1E293B" />
          </linearGradient>
        </defs>

        {/* Ambient Ring Glows on Ground */}
        <ellipse cx="110" cy="148" rx="90" ry="10" stroke="#3B82F6" strokeWidth="1.2" opacity="0.45" />
        <ellipse cx="110" cy="148" rx="75" ry="7" stroke="#94A3B8" strokeWidth="1" strokeDasharray="3 3" opacity="0.35" />

        {/* --- PEDESTAL 2: Silver Stand (Left) --- */}
        <g transform="translate(0, 5)">
          {/* Cylinder Body */}
          <path d="M 30 115 L 30 140 C 30 146 66 146 66 140 L 66 115 Z" fill="url(#pedestalSide)" />
          {/* Top Rim / Ellipse */}
          <ellipse cx="48" cy="115" rx="18" ry="6" fill="url(#pedestalTop)" stroke="#60A5FA" strokeWidth="1.2" />
          {/* Neon Base Ring */}
          <ellipse cx="48" cy="140" rx="18" ry="6" stroke="#60A5FA" strokeWidth="1" opacity="0.6" />
        </g>

        {/* --- PEDESTAL 3: Bronze Stand (Right) --- */}
        <g transform="translate(0, 15)">
          {/* Cylinder Body */}
          <path d="M 154 115 L 154 135 C 154 141 190 141 190 135 L 190 115 Z" fill="url(#pedestalSide)" />
          {/* Top Rim / Ellipse */}
          <ellipse cx="172" cy="115" rx="18" ry="6" fill="url(#pedestalTop)" stroke="#F59E0B" strokeWidth="1.2" />
          {/* Neon Base Ring */}
          <ellipse cx="172" cy="135" rx="18" ry="6" stroke="#F59E0B" strokeWidth="1" opacity="0.5" />
        </g>

        {/* --- PEDESTAL 1: Gold Stand (Center Highest) --- */}
        <g transform="translate(0, -10)">
          {/* Cylinder Body */}
          <path d="M 88 105 L 88 145 C 88 152 132 152 132 145 L 132 105 Z" fill="url(#pedestalSide)" />
          {/* Top Rim / Ellipse */}
          <ellipse cx="110" cy="105" rx="22" ry="7" fill="url(#pedestalTop)" stroke="#FBBF24" strokeWidth="1.6" />
          {/* Neon Base Ring */}
          <ellipse cx="110" cy="145" rx="22" ry="7" stroke="#60A5FA" strokeWidth="1.1" opacity="0.7" />
        </g>

        {/* --- SILVER TROPHY (Rank 2) --- */}
        <g transform="translate(36, 85) scale(0.65)">
          <path d="M 18 10 C 18 25 32 30 36 30 C 40 30 54 25 54 10 Z" fill="url(#silverCup)" />
          <path d="M 18 12 C 10 12 10 24 20 25 M 54 12 C 62 12 62 24 52 25" stroke="url(#silverCup)" strokeWidth="3" fill="none" />
          <path d="M 33 30 L 33 38 L 26 44 L 46 44 L 39 38 L 39 30" fill="url(#silverCup)" />
        </g>

        {/* --- BRONZE TROPHY (Rank 3) --- */}
        <g transform="translate(160, 95) scale(0.65)">
          <path d="M 18 10 C 18 25 32 30 36 30 C 40 30 54 25 54 10 Z" fill="url(#bronzeCup)" />
          <path d="M 18 12 C 10 12 10 24 20 25 M 54 12 C 62 12 62 24 52 25" stroke="url(#bronzeCup)" strokeWidth="3" fill="none" />
          <path d="M 33 30 L 33 38 L 26 44 L 46 44 L 39 38 L 39 30" fill="url(#bronzeCup)" />
        </g>

        {/* --- GOLD TROPHY (Rank 1 - Large with handles) --- */}
        <g transform="translate(88, 48) scale(1)">
          {/* Glow Behind Cup */}
          <circle cx="22" cy="22" r="18" fill="#FDE047" opacity="0.15" filter="blur(4px)" />

          {/* Cup Body */}
          <path d="M 5 5 C 5 28 17 34 22 34 C 27 34 39 28 39 5 Z" fill="url(#goldCup)" />
          {/* Top Rim */}
          <ellipse cx="22" cy="5" rx="17" ry="4" fill="#FEF08A" />

          {/* Left Handle */}
          <path d="M 6 8 C -6 8 -6 24 8 26" stroke="url(#goldCup)" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          {/* Right Handle */}
          <path d="M 38 8 C 50 8 50 24 36 26" stroke="url(#goldCup)" strokeWidth="3.5" fill="none" strokeLinecap="round" />

          {/* Stem & Base */}
          <path d="M 19 34 L 19 44 L 11 50 L 33 50 L 25 44 L 25 34 Z" fill="url(#goldCup)" />
          <rect x="9" y="50" width="26" height="4" rx="2" fill="#78350F" />

          {/* Sparkles */}
          <polygon points="12,14 13.5,17.5 17,19 13.5,20.5 12,24 10.5,20.5 7,19 10.5,17.5" fill="#FFFFFF" />
          <polygon points="30,8 31,10.5 33.5,11.5 31,12.5 30,15 29,12.5 26.5,11.5 29,10.5" fill="#FFFFFF" />
        </g>
      </svg>
    </div>
  );
};
