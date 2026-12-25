import type { VideoLecture } from '../types';

interface LectureDiagramProps {
  type: VideoLecture['diagramType'];
  progress: number;
}

export function LectureDiagram({ type, progress }: LectureDiagramProps) {
  const t = Math.min(1, Math.max(0, progress));

  if (type === 'bohr') {
    const shift = t < 0.35 ? 0 : t < 0.78 ? ((t - 0.35) / 0.43) * 36 : 36 - ((t - 0.78) / 0.22) * 58;
    const label =
      t < 0.35
        ? 'सामान्य रक्त (pH 7.4)'
        : t < 0.78
        ? 'बोहर दाईं शिफ्ट (pH 7.2 · उच्च CO₂)'
        : 'भ्रूण HbF (बाईं शिफ्ट · उच्च बंधुता)';
    const color = t < 0.35 ? '#0F766E' : t < 0.78 ? '#B91C1C' : '#1D4ED8';
    const markerX = 80 + t * 280;

    return (
      <svg viewBox="0 0 460 220" className="w-full h-full" aria-label="ऑक्सीहीमोग्लोबिन वियोजन वक्र">
        <rect width="460" height="220" fill="#0F172A" />
        {[50, 95, 140, 185].map((y) => (
          <line key={y} x1="60" y1={y} x2="420" y2={y} stroke="#1E293B" strokeWidth="1" />
        ))}
        {[120, 200, 280, 360].map((x) => (
          <line key={x} x1={x} y1="30" x2={x} y2="185" stroke="#1E293B" strokeWidth="1" />
        ))}
        <line x1="60" y1="185" x2="425" y2="185" stroke="#64748B" strokeWidth="1.5" />
        <line x1="60" y1="28" x2="60" y2="185" stroke="#64748B" strokeWidth="1.5" />
        <path d="M 60 185 C 110 183, 140 120, 195 72 C 250 38, 320 38, 415 35" fill="none" stroke="#475569" strokeWidth="1.5" strokeDasharray="5 5" />
        <path
          d={`M 60 185 C ${110 + shift * 0.5} 183, ${140 + shift} 120, ${195 + shift} 72 C ${250 + shift * 0.8} 38, ${320 + shift * 0.5} 38, 415 35`}
          fill="none"
          stroke={color}
          strokeWidth="3"
        />
        <line x1={markerX} y1="35" x2={markerX} y2="185" stroke={color} strokeWidth="1" strokeDasharray="3 3" opacity="0.7" />
        <text x="240" y="210" fill="#94A3B8" fontSize="11" textAnchor="middle" fontFamily="Noto Sans Devanagari, sans-serif">
          pO₂ (mmHg) — 20 · 40 · 60 · 80 · 100
        </text>
        <text x="24" y="108" fill="#94A3B8" fontSize="11" textAnchor="middle" transform="rotate(-90 24 108)" fontFamily="Noto Sans Devanagari, sans-serif">
          HbO₂ संतृप्ति (%)
        </text>
        <text x="72" y="22" fill="#E2E8F0" fontSize="11.5" fontFamily="Noto Sans Devanagari, sans-serif">
          {label}
        </text>
      </svg>
    );
  }

  if (type === 'cardiac') {
    const scanX = 55 + t * 365;
    return (
      <svg viewBox="0 0 460 220" className="w-full h-full" aria-label="ECG और निलय दाब आरेख">
        <rect width="460" height="220" fill="#0F172A" />
        {[55, 100, 145, 185].map((y) => (
          <line key={y} x1="50" y1={y} x2="425" y2={y} stroke="#1E293B" strokeWidth="1" />
        ))}
        <path
          d="M 55 168 L 115 166 Q 130 160 140 164 L 160 100 C 175 45, 250 42, 275 88 L 300 166 L 420 168"
          fill="none"
          stroke="#14B8A6"
          strokeWidth="2.5"
        />
        <path
          d="M 55 140 L 95 140 Q 108 124 121 140 L 145 140 L 152 148 L 161 95 L 170 156 L 178 140 L 235 140 Q 258 116 282 140 L 420 140"
          fill="none"
          stroke="#38BDF8"
          strokeWidth="2"
        />
        <line x1={scanX} y1="26" x2={scanX} y2="188" stroke="#F8FAFC" strokeWidth="1.25" opacity="0.65" />
        <text x="108" y="120" fill="#38BDF8" fontSize="11" fontFamily="IBM Plex Mono, monospace">P</text>
        <text x="152" y="88" fill="#38BDF8" fontSize="11" fontFamily="IBM Plex Mono, monospace">QRS</text>
        <text x="255" y="114" fill="#38BDF8" fontSize="11" fontFamily="IBM Plex Mono, monospace">T</text>
        <text x="180" y="38" fill="#14B8A6" fontSize="11" fontFamily="Noto Sans Devanagari, sans-serif">प्रकुंचन शिखर (120 mmHg)</text>
        <text x="240" y="208" fill="#94A3B8" fontSize="11" textAnchor="middle" fontFamily="Noto Sans Devanagari, sans-serif">
          हृदय चक्र: 0.0 s → 0.8 s (आलिंद 0.1s · निलय 0.3s · अनुशिथिलन 0.4s)
        </text>
      </svg>
    );
  }

  if (type === 'prism') {
    const devShift = Math.sin(t * Math.PI) * 18;
    return (
      <svg viewBox="0 0 460 220" className="w-full h-full" aria-label="काँच प्रिज़्म किरण अपवर्तन">
        <rect width="460" height="220" fill="#0F172A" />
        <polygon points="230,36 140,180 320,180" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.5" />
        <line x1="40" y1={148 - devShift * 0.4} x2="177" y2="120" stroke="#F8FAFC" strokeWidth="2.5" />
        <line x1="177" y1="120" x2="283" y2="120" stroke="#38BDF8" strokeWidth="2.5" />
        <line x1="283" y1="120" x2="420" y2={140 + devShift * 0.4} stroke="#EF4444" strokeWidth="2" />
        <line x1="283" y1="120" x2="420" y2={156 + devShift * 0.6} stroke="#FACC15" strokeWidth="2" />
        <line x1="283" y1="120" x2="420" y2={174 + devShift * 0.8} stroke="#60A5FA" strokeWidth="2" />
        <text x="230" y="68" fill="#E2E8F0" fontSize="11" textAnchor="middle" fontFamily="IBM Plex Mono, monospace">A = 60°</text>
        <text x="230" y="138" fill="#38BDF8" fontSize="11" textAnchor="middle" fontFamily="IBM Plex Mono, monospace">r₁ = r₂ = A/2</text>
        <text x="230" y="206" fill="#94A3B8" fontSize="11" textAnchor="middle" fontFamily="Noto Sans Devanagari, sans-serif">
          न्यूनतम विचलन: n = sin((A + Dm)/2) / sin(A/2)
        </text>
      </svg>
    );
  }

  if (type === 'capacitor') {
    const px = 60 + t * 340;
    const py = 175 - 125 * (1 - Math.exp(-t * 4.2));
    return (
      <svg viewBox="0 0 460 220" className="w-full h-full" aria-label="RC आवेशन घातांकी वक्र">
        <rect width="460" height="220" fill="#0F172A" />
        {[50, 92, 134, 175].map((y) => (
          <line key={y} x1="60" y1={y} x2="415" y2={y} stroke="#1E293B" strokeWidth="1" />
        ))}
        <line x1="60" y1="50" x2="415" y2="50" stroke="#64748B" strokeWidth="1" strokeDasharray="4 4" />
        <line x1="60" y1="175" x2="420" y2="175" stroke="#64748B" strokeWidth="1.5" />
        <line x1="60" y1="30" x2="60" y2="175" stroke="#64748B" strokeWidth="1.5" />
        <path d="M 60 175 Q 115 74, 210 56 T 410 51" fill="none" stroke="#3B82F6" strokeWidth="3" />
        <line x1="140" y1="50" x2="140" y2="175" stroke="#14B8A6" strokeWidth="1" strokeDasharray="4 4" />
        <circle cx={px} cy={py} r="5.5" fill="#F8FAFC" stroke="#3B82F6" strokeWidth="2" />
        <text x="145" y="168" fill="#14B8A6" fontSize="10.5" fontFamily="IBM Plex Mono, monospace">t = τ (63.2% Q₀)</text>
        <text x="240" y="206" fill="#94A3B8" fontSize="11" textAnchor="middle" fontFamily="Noto Sans Devanagari, sans-serif">
          समय (τ = RC के गुणजों में)
        </text>
        <text x="72" y="42" fill="#E2E8F0" fontSize="11" fontFamily="IBM Plex Mono, monospace">q(t) = Q₀(1 − e^(−t/RC))</text>
      </svg>
    );
  }

  if (type === 'sn-curve') {
    const showSn1 = t >= 0.3;
    return (
      <svg viewBox="0 0 460 220" className="w-full h-full" aria-label="SN1 बनाम SN2 अभिक्रिया निर्देशांक वक्र">
        <rect width="460" height="220" fill="#0F172A" />
        <line x1="55" y1="180" x2="420" y2="180" stroke="#64748B" strokeWidth="1.5" />
        <line x1="55" y1="30" x2="55" y2="180" stroke="#64748B" strokeWidth="1.5" />
        <path d="M 70 130 C 145 130, 190 52, 235 52 C 280 52, 315 152, 405 152" fill="none" stroke="#F59E0B" strokeWidth="2.5" />
        <path
          d="M 70 130 C 115 130, 140 44, 170 44 C 198 44, 212 108, 240 108 C 268 108, 282 70, 308 70 C 335 70, 355 152, 405 152"
          fill="none"
          stroke="#14B8A6"
          strokeWidth={showSn1 ? '3' : '1.5'}
          strokeDasharray={showSn1 ? undefined : '5 5'}
        />
        <text x="166" y="34" fill="#14B8A6" fontSize="10.5" textAnchor="middle" fontFamily="IBM Plex Mono, monospace">SN1 RDS</text>
        <text x="240" y="124" fill="#14B8A6" fontSize="10.5" textAnchor="middle" fontFamily="Noto Sans Devanagari, sans-serif">कार्बधनायन</text>
        <text x="248" y="42" fill="#F59E0B" fontSize="10.5" textAnchor="middle" fontFamily="IBM Plex Mono, monospace">SN2 TS</text>
        <text x="240" y="206" fill="#94A3B8" fontSize="11" textAnchor="middle" fontFamily="Noto Sans Devanagari, sans-serif">
          अभिक्रिया निर्देशांक (स्थितिज ऊर्जा बनाम प्रगति)
        </text>
      </svg>
    );
  }

  const eqX = 60 + t * 350;
  return (
    <svg viewBox="0 0 460 220" className="w-full h-full" aria-label="अग्र व पश्च अभिक्रिया वेग अभिसरण">
      <rect width="460" height="220" fill="#0F172A" />
      <line x1="60" y1="180" x2="420" y2="180" stroke="#64748B" strokeWidth="1.5" />
      <line x1="60" y1="30" x2="60" y2="180" stroke="#64748B" strokeWidth="1.5" />
      <path d="M 60 44 C 130 56, 170 105, 255 110 L 415 110" fill="none" stroke="#14B8A6" strokeWidth="2.5" />
      <path d="M 60 176 C 130 162, 170 115, 255 110 L 415 110" fill="none" stroke="#F59E0B" strokeWidth="2.5" />
      <line x1="255" y1="36" x2="255" y2="180" stroke="#94A3B8" strokeWidth="1" strokeDasharray="4 4" />
      <line x1={eqX} y1="36" x2={eqX} y2="180" stroke="#F8FAFC" strokeWidth="1" opacity="0.5" />
      <text x="84" y="42" fill="#14B8A6" fontSize="11" fontFamily="Noto Sans Devanagari, sans-serif">अग्र वेग (r_f)</text>
      <text x="84" y="168" fill="#F59E0B" fontSize="11" fontFamily="Noto Sans Devanagari, sans-serif">पश्च वेग (r_r)</text>
      <text x="335" y="98" fill="#E2E8F0" fontSize="11" textAnchor="middle" fontFamily="Noto Sans Devanagari, sans-serif">r_f = r_r (गतिक साम्य)</text>
      <text x="240" y="206" fill="#94A3B8" fontSize="11" textAnchor="middle" fontFamily="Noto Sans Devanagari, sans-serif">
        अभिक्रिया समय → साम्यावस्था
      </text>
    </svg>
  );
}
