import React from 'react';

export const BookGraduationCapArtwork: React.FC<{ className?: string }> = ({ className = 'w-48 h-32' }) => {
  return (
    <div className={`relative flex items-center justify-center select-none pointer-events-none ${className}`}>
      {/* Background Radial Glow */}
      <div className="absolute inset-0 bg-gradient-to-tr from-[#9F1239]/25 via-[#1E3A8A]/20 to-[#38BDF8]/25 rounded-full blur-2xl scale-110" />

      <svg
        viewBox="0 0 240 160"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-[0_10px_24px_rgba(37,99,235,0.35)]"
      >
        <defs>
          {/* Orbital Ring Gradients */}
          <linearGradient id="ringGrad1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#60A5FA" stopOpacity="0.9" />
            <stop offset="50%" stopColor="#BE123C" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#1E3A8A" stopOpacity="0.3" />
          </linearGradient>

          <linearGradient id="ringGrad2" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#BE123C" stopOpacity="0.8" />
            <stop offset="50%" stopColor="#60A5FA" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.4" />
          </linearGradient>

          {/* Book Spine & Pages Gradients */}
          <linearGradient id="bookCover" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#9F1239" />
            <stop offset="100%" stopColor="#1E293B" />
          </linearGradient>

          <linearGradient id="pageGradLeft" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="70%" stopColor="#F1F5F9" />
            <stop offset="100%" stopColor="#CBD5E1" />
          </linearGradient>

          <linearGradient id="pageGradRight" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="70%" stopColor="#F1F5F9" />
            <stop offset="100%" stopColor="#CBD5E1" />
          </linearGradient>

          {/* Graduation Cap Gradients */}
          <linearGradient id="capGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1E293B" />
            <stop offset="50%" stopColor="#0F172A" />
            <stop offset="100%" stopColor="#020617" />
          </linearGradient>

          <linearGradient id="capHighlight" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#BE123C" />
            <stop offset="50%" stopColor="#60A5FA" />
            <stop offset="100%" stopColor="#BE123C" />
          </linearGradient>

          <linearGradient id="goldTassel" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FDE047" />
            <stop offset="100%" stopColor="#EAB308" />
          </linearGradient>
        </defs>

        {/* Outer Orbital Neon Rings */}
        <ellipse
          cx="120"
          cy="85"
          rx="105"
          ry="32"
          stroke="url(#ringGrad1)"
          strokeWidth="2.5"
          transform="rotate(-12 120 85)"
        />
        <ellipse
          cx="120"
          cy="85"
          rx="90"
          ry="25"
          stroke="url(#ringGrad2)"
          strokeWidth="1.8"
          strokeDasharray="6 4"
          transform="rotate(8 120 85)"
        />

        {/* Floating Sparks */}
        <circle cx="45" cy="45" r="2.5" fill="#38BDF8" opacity="0.9" />
        <circle cx="195" cy="65" r="2" fill="#E11D48" opacity="0.95" />
        <circle cx="180" cy="35" r="2.5" fill="#FDE047" opacity="0.9" />
        <circle cx="70" cy="110" r="1.5" fill="#38BDF8" opacity="0.8" />

        {/* Open Book Base / Platform */}
        <g transform="translate(0, 15)">
          {/* Book Shadow & Cover */}
          <path
            d="M 48 116 Q 120 130 192 116 L 188 125 Q 120 137 52 125 Z"
            fill="url(#bookCover)"
          />
          {/* Left Pages Edge Thickness */}
          <path
            d="M 120 112 Q 80 102 52 110 L 52 100 Q 80 92 120 102 Z"
            fill="#CBD5E1"
          />
          {/* Right Pages Edge Thickness */}
          <path
            d="M 120 112 Q 160 102 188 110 L 188 100 Q 160 92 120 102 Z"
            fill="#CBD5E1"
          />

          {/* Main Left Page Surface */}
          <path
            d="M 120 104 C 88 92 62 96 46 102 C 52 86 84 82 120 94 Z"
            fill="url(#pageGradLeft)"
          />
          {/* Main Right Page Surface */}
          <path
            d="M 120 104 C 152 92 178 96 194 102 C 188 86 156 82 120 94 Z"
            fill="url(#pageGradRight)"
          />
          {/* Glowing Spine */}
          <line x1="120" y1="94" x2="120" y2="108" stroke="#E11D48" strokeWidth="2.5" strokeLinecap="round" />
        </g>

        {/* Floating 3D Graduation Cap */}
        <g transform="translate(0, -6)">
          {/* Cap Skull Underneath */}
          <path
            d="M 102 52 C 102 65 138 65 138 52 L 138 59 C 138 72 102 72 102 59 Z"
            fill="#0F0A24"
          />
          <path
            d="M 103 58 C 103 67 137 67 137 58"
            stroke="url(#capHighlight)"
            strokeWidth="2"
            fill="none"
          />

          {/* Cap Top Rhombus Diamond */}
          <polygon
            points="120,20 172,39 120,58 68,39"
            fill="url(#capGrad)"
            stroke="url(#capHighlight)"
            strokeWidth="2.5"
          />

          {/* Cap Top Button */}
          <ellipse cx="120" cy="39" rx="4.5" ry="2.5" fill="url(#goldTassel)" />

          {/* Gold Tassel Ribbon & Fringe */}
          <path
            d="M 120 39 C 138 41 150 52 152 64"
            fill="none"
            stroke="url(#goldTassel)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <polygon points="150,64 154,64 156,76 148,76" fill="url(#goldTassel)" />
        </g>
      </svg>
    </div>
  );
};
