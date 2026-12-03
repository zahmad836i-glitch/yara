import { useId } from 'react';
import { VIP_CENTER_DETAILS, VipCrestBeast } from '../utils/vip';
import { AvatarBadge } from './AvatarBadge';

interface CrestProps {
  level: number;
}

function BeastGlyph({
  beast,
  primary,
  accent,
  secondary,
}: {
  beast: VipCrestBeast;
  primary: string;
  accent: string;
  secondary: string;
}) {
  switch (beast) {
    case 'stag':
      return (
        <g>
          {/* Antlers */}
          <path
            d="M167 48 C156 34, 152 24, 159 14 M160 32 L150 26 M163 40 L153 38"
            stroke={accent}
            strokeWidth="2.6"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M193 48 C204 34, 208 24, 201 14 M200 32 L210 26 M197 40 L207 38"
            stroke={accent}
            strokeWidth="2.6"
            strokeLinecap="round"
            fill="none"
          />
          {/* Stag head shield */}
          <path
            d="M180 44 L194 54 L189 75 L180 84 L171 75 L166 54 Z"
            fill={secondary}
            stroke={accent}
            strokeWidth="1.6"
          />
          <path d="M172 56 L180 62 L188 56 L180 76 Z" fill={primary} />
          <circle cx="174.5" cy="60" r="1.7" fill="#FFF7D6" />
          <circle cx="185.5" cy="60" r="1.7" fill="#FFF7D6" />
        </g>
      );
    case 'wolf':
      return (
        <g>
          {/* Wolf ears */}
          <path d="M165 56 L163 36 L175 49 Z" fill={primary} stroke={accent} strokeWidth="1.3" />
          <path d="M195 56 L197 36 L185 49 Z" fill={primary} stroke={accent} strokeWidth="1.3" />
          {/* Crown */}
          <path
            d="M172 44 L175 35 L180 41 L185 35 L188 44 Z"
            fill={accent}
            stroke={secondary}
            strokeWidth="1"
          />
          {/* Wolf snout */}
          <path
            d="M180 46 L195 57 L190 77 L180 85 L170 77 L165 57 Z"
            fill="#14293A"
            stroke={primary}
            strokeWidth="1.8"
          />
          <path d="M171 58 L180 66 L189 58 L180 79 Z" fill={primary} opacity="0.88" />
          <circle cx="174" cy="61" r="1.8" fill="#E0FFFF" />
          <circle cx="186" cy="61" r="1.8" fill="#E0FFFF" />
        </g>
      );
    case 'lion':
      return (
        <g>
          {/* Crown */}
          <path
            d="M168 41 L171 29 L177 36 L180 26 L183 36 L189 29 L192 41 Z"
            fill="#FFE082"
            stroke="#9E6E14"
            strokeWidth="1.1"
          />
          {/* Mane rays */}
          <polygon
            points="180,39 190,46 200,45 196,57 203,66 193,73 190,84 180,87 170,84 167,73 157,66 164,57 160,45 170,46"
            fill={primary}
            stroke={accent}
            strokeWidth="1.4"
          />
          {/* Lion face */}
          <path
            d="M180 49 L190 57 L187 74 L180 80 L173 74 L170 57 Z"
            fill="#2B1C06"
            stroke={accent}
            strokeWidth="1.3"
          />
          <path d="M174 60 L180 65 L186 60" stroke={accent} strokeWidth="1.6" fill="none" />
          <circle cx="175.5" cy="59" r="1.7" fill="#FFF3B0" />
          <circle cx="184.5" cy="59" r="1.7" fill="#FFF3B0" />
        </g>
      );
    case 'bear':
      return (
        <g>
          {/* Laurel Crown */}
          <path
            d="M170 40 L173 30 L180 35 L187 30 L190 40 Z"
            fill="#FFE082"
            stroke={secondary}
            strokeWidth="1.2"
          />
          {/* Round bear ears */}
          <circle cx="166" cy="51" r="5.5" fill={secondary} stroke={accent} strokeWidth="1.3" />
          <circle cx="194" cy="51" r="5.5" fill={secondary} stroke={accent} strokeWidth="1.3" />
          {/* Guardian Bear Head */}
          <path
            d="M180 44 C192 44, 197 56, 194 72 C192 80, 185 85, 180 86 C175 85, 168 80, 166 72 C163 56, 168 44, 180 44 Z"
            fill="#0D291C"
            stroke={primary}
            strokeWidth="2"
          />
          <path d="M172 60 L180 67 L188 60 L180 78 Z" fill={primary} opacity="0.85" />
          <circle cx="174.5" cy="57.5" r="1.8" fill="#A7F3D0" />
          <circle cx="185.5" cy="57.5" r="1.8" fill="#A7F3D0" />
        </g>
      );
    case 'winged_lion':
      return (
        <g>
          <path
            d="M167 39 L172 27 L180 33 L188 27 L193 39 Z"
            fill="#FDE68A"
            stroke={secondary}
            strokeWidth="1.2"
          />
          <polygon
            points="180,38 192,45 202,49 197,60 202,71 190,78 180,88 170,78 158,71 163,60 158,49 168,45"
            fill={secondary}
            stroke="#FDE68A"
            strokeWidth="1.5"
          />
          <path
            d="M180 48 L191 58 L187 75 L180 82 L173 75 L169 58 Z"
            fill="#230E3C"
            stroke={accent}
            strokeWidth="1.4"
          />
          <circle cx="175" cy="59" r="1.8" fill="#FDE68A" />
          <circle cx="185" cy="59" r="1.8" fill="#FDE68A" />
        </g>
      );
    case 'phoenix':
      return (
        <g>
          {/* Imperial Crown */}
          <path
            d="M168 38 L173 25 L180 32 L187 25 L192 38 Z"
            fill="#FFE082"
            stroke="#1D4ED8"
            strokeWidth="1.1"
          />
          {/* Phoenix Crest Feathers */}
          <path
            d="M180 36 C172 44, 165 56, 168 72 L180 86 L192 72 C195 56, 188 44, 180 36 Z"
            fill={secondary}
            stroke="#FFE082"
            strokeWidth="1.8"
          />
          {/* Beak & eyes */}
          <path d="M173 56 L180 68 L187 56 L180 51 Z" fill="#FCD34D" />
          <circle cx="174.5" cy="54.5" r="1.8" fill="#93C5FD" />
          <circle cx="185.5" cy="54.5" r="1.8" fill="#93C5FD" />
        </g>
      );
    case 'fire_lion':
    default:
      return (
        <g>
          {/* Flame Crown */}
          <path
            d="M164 41 L169 25 L176 34 L180 20 L184 34 L191 25 L196 41 Z"
            fill="#FFE082"
            stroke="#991B1B"
            strokeWidth="1.2"
          />
          {/* Blazing Mane */}
          <polygon
            points="180,37 192,43 205,42 199,56 207,68 195,76 191,87 180,91 169,87 165,76 153,68 161,56 155,42 168,43"
            fill="url(#fireManeGrad)"
            stroke="#FFE082"
            strokeWidth="1.6"
          />
          <path
            d="M180 48 L191 58 L187 76 L180 82 L173 76 L169 58 Z"
            fill="#3B0808"
            stroke="#FDE047"
            strokeWidth="1.4"
          />
          <circle cx="175" cy="59.5" r="1.9" fill="#FEF08A" />
          <circle cx="185" cy="59.5" r="1.9" fill="#FEF08A" />
        </g>
      );
  }
}

export function VipHeroWingedCrest({ level }: CrestProps) {
  const uid = useId().replace(/:/g, '');
  const detail = VIP_CENTER_DETAILS[level] ?? VIP_CENTER_DETAILS[1];
  const { primaryHex, secondaryHex, accentHex, beast } = detail;
  const wingGradId = `wing-${uid}`;
  const goldTrimId = `trim-${uid}`;

  return (
    <div className="relative mx-auto flex w-full max-w-[340px] items-center justify-center select-none">
      <svg
        viewBox="0 0 360 128"
        className="h-auto w-full drop-shadow-[0_10px_28px_rgba(0,0,0,0.75)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={wingGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={accentHex} />
            <stop offset="48%" stopColor={primaryHex} />
            <stop offset="100%" stopColor={secondaryHex} />
          </linearGradient>
          <linearGradient id={goldTrimId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFF5CC" />
            <stop offset="50%" stopColor="#F5C451" />
            <stop offset="100%" stopColor="#9A6B16" />
          </linearGradient>
          <linearGradient id="fireManeGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FDE047" />
            <stop offset="55%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#B91C1C" />
          </linearGradient>
        </defs>

        {/* Left Multi-Layer Swept Wing */}
        <g>
          <path
            d="M158 76 C125 66, 78 52, 34 32 C49 52, 74 66, 108 75 C82 70, 56 64, 38 56 C58 75, 89 84, 124 85 C98 85, 76 83, 62 79 C84 93, 118 96, 152 91 Z"
            fill={`url(#${wingGradId})`}
            stroke={accentHex}
            strokeOpacity="0.65"
            strokeWidth="1.2"
          />
          <path
            d="M156 69 C130 58, 95 45, 62 27 C78 46, 102 61, 134 71 Z"
            fill={`url(#${goldTrimId})`}
            opacity="0.72"
          />
          <path
            d="M150 86 C122 86, 98 84, 78 78 C98 92, 128 96, 154 93 Z"
            fill={secondaryHex}
            opacity="0.85"
          />
        </g>

        {/* Right Multi-Layer Swept Wing */}
        <g>
          <path
            d="M202 76 C235 66, 282 52, 326 32 C311 52, 286 66, 252 75 C278 70, 304 64, 322 56 C302 75, 271 84, 236 85 C262 85, 284 83, 298 79 C276 93, 242 96, 208 91 Z"
            fill={`url(#${wingGradId})`}
            stroke={accentHex}
            strokeOpacity="0.65"
            strokeWidth="1.2"
          />
          <path
            d="M204 69 C230 58, 265 45, 298 27 C282 46, 258 61, 226 71 Z"
            fill={`url(#${goldTrimId})`}
            opacity="0.72"
          />
          <path
            d="M210 86 C238 86, 262 84, 282 78 C262 92, 232 96, 206 93 Z"
            fill={secondaryHex}
            opacity="0.85"
          />
        </g>

        {/* Central Medallion Halo & Crest Shield */}
        <circle
          cx="180"
          cy="66"
          r="31"
          fill="#111117"
          stroke={`url(#${goldTrimId})`}
          strokeWidth="2.4"
        />
        <circle
          cx="180"
          cy="66"
          r="26"
          fill={secondaryHex}
          fillOpacity="0.32"
          stroke={primaryHex}
          strokeOpacity="0.65"
          strokeWidth="1.1"
        />

        <BeastGlyph
          beast={beast}
          primary={primaryHex}
          accent={accentHex}
          secondary={secondaryHex}
        />

        {/* Lower Diamond Gem & Ribbon */}
        <polygon
          points="180,90 189,99 180,108 171,99"
          fill={`url(#${wingGradId})`}
          stroke="#FFF5CC"
          strokeWidth="1.3"
        />
        <polygon points="180,93 185,99 180,105 175,99" fill={accentHex} opacity="0.85" />
      </svg>
    </div>
  );
}

export function VipTitlePillPreview({ level }: CrestProps) {
  const detail = VIP_CENTER_DETAILS[level] ?? VIP_CENTER_DETAILS[1];
  return (
    <div
      className="relative flex h-8 w-full max-w-[92px] items-center justify-center rounded-full px-2.5 shadow-md"
      style={{
        background: `linear-gradient(135deg, ${detail.secondaryHex} 0%, ${detail.primaryHex} 55%, ${detail.secondaryHex} 100%)`,
        border: `1.5px solid ${detail.accentHex}`,
        boxShadow: `0 4px 14px ${detail.spotlightRgba}`,
      }}
    >
      <span
        className="mr-1.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-black shadow-inner"
        style={{
          background: detail.accentHex,
          color: '#1A1105',
        }}
      >
        ✦
      </span>
      <span className="font-mono text-[11px] font-black tracking-wide text-white drop-shadow">
        VIP{level}
      </span>
    </div>
  );
}

export function VipAvatarFramePreview({
  level,
  avatarId,
  userName,
}: CrestProps & { avatarId: string; userName: string }) {
  const detail = VIP_CENTER_DETAILS[level] ?? VIP_CENTER_DETAILS[1];
  return (
    <div className="relative flex h-14 w-14 items-center justify-center">
      {/* Outer winged metallic ring glow */}
      <div
        className="absolute inset-0 rounded-full opacity-85"
        style={{
          background: `conic-gradient(from 180deg, ${detail.accentHex}, ${detail.primaryHex}, ${detail.secondaryHex}, ${detail.primaryHex}, ${detail.accentHex})`,
          padding: '2.5px',
          boxShadow: `0 0 18px ${detail.spotlightRgba}`,
        }}
      >
        <div className="h-full w-full rounded-full bg-[#14141A]" />
      </div>
      <div className="relative z-10 scale-[0.82]">
        <AvatarBadge name={userName} avatarId={avatarId} size="md" vipLevel={level} />
      </div>
      <span
        className="absolute -top-1.5 z-20 rounded-full px-1.5 py-[1px] font-mono text-[8px] font-black tracking-tight shadow"
        style={{
          background: `linear-gradient(90deg, ${detail.secondaryHex}, ${detail.primaryHex})`,
          color: '#FFFFFF',
          border: `1px solid ${detail.accentHex}`,
        }}
      >
        VIP{level}
      </span>
    </div>
  );
}

export function VipChatBubblePreview({ level }: CrestProps) {
  const detail = VIP_CENTER_DETAILS[level] ?? VIP_CENTER_DETAILS[1];
  return (
    <div className="relative flex h-10 w-full max-w-[78px] items-center justify-center">
      <div
        className="relative h-8 w-full rounded-xl"
        style={{
          background: `linear-gradient(145deg, rgba(18, 22, 30, 0.96), ${detail.secondaryHex}55)`,
          border: `1.5px solid ${detail.primaryHex}`,
          boxShadow: `inset 0 0 10px ${detail.spotlightRgba}, 0 4px 12px rgba(0,0,0,0.45)`,
        }}
      >
        <span
          className="absolute -top-1 -left-1 h-2 w-2 rotate-45 rounded-[2px]"
          style={{ background: detail.accentHex }}
        />
        <span
          className="absolute -right-1.5 -bottom-1.5 flex h-4 w-4 items-center justify-center rounded-full text-[8px] font-black shadow"
          style={{
            background: `linear-gradient(135deg, ${detail.accentHex}, ${detail.primaryHex})`,
            color: '#191206',
          }}
        >
          ★
        </span>
      </div>
    </div>
  );
}
