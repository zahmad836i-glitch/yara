import { MicOff } from 'lucide-react';
import { useState } from 'react';
import { AVATAR_PRESETS } from '../data/seedData';

interface AvatarBadgeProps {
  name: string;
  avatarId: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  vipLevel?: number;
  isSpeaking?: boolean;
  isMuted?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarBadgeProps['size']>, string> = {
  xs: 'w-7 h-7 text-xs',
  sm: 'w-9 h-9 text-sm',
  md: 'w-11 h-11 text-base',
  lg: 'w-14 h-14 text-lg',
  xl: 'w-20 h-20 text-2xl',
};

function getVipRingClass(vipLevel = 0): string {
  if (vipLevel >= 7) {
    return 'ring-2 ring-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.65)]';
  }
  if (vipLevel >= 6) {
    return 'ring-2 ring-cyan-300 shadow-[0_0_14px_rgba(56,189,248,0.55)]';
  }
  if (vipLevel >= 5) {
    return 'ring-2 ring-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.45)]';
  }
  if (vipLevel >= 3) {
    return 'ring-2 ring-violet-400/90 shadow-md';
  }
  if (vipLevel >= 1) {
    return 'ring-2 ring-pink-400/80 shadow-md';
  }
  return 'ring-2 ring-white/15 shadow-md';
}

export function AvatarBadge({
  name,
  avatarId,
  size = 'md',
  vipLevel = 0,
  isSpeaking = false,
  isMuted = false,
  className = '',
}: AvatarBadgeProps) {
  const [imgError, setImgError] = useState(false);
  const safeName = typeof name === 'string' && name.trim() ? name : 'User';
  const safeAvatarId = typeof avatarId === 'string' && avatarId.trim() ? avatarId : 'violet-rose';
  const preset = AVATAR_PRESETS.find((item) => item.id === safeAvatarId) || AVATAR_PRESETS[0];
  const isCustomImage =
    !imgError &&
    (safeAvatarId.startsWith('data:image/') ||
      safeAvatarId.startsWith('http://') ||
      safeAvatarId.startsWith('https://'));

  const initials = safeName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className={`relative inline-flex shrink-0 items-center justify-center ${className}`}>
      {isSpeaking && !isMuted && (
        <span
          aria-hidden="true"
          className="animate-voice-ring absolute -inset-1 rounded-full bg-gradient-to-tr from-violet-500 via-pink-500 to-rose-400 opacity-70 blur-[1px]"
        />
      )}
      {vipLevel >= 6 && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-[3px] rounded-full opacity-75 blur-[2px] ${
            vipLevel >= 7
              ? 'bg-gradient-to-tr from-amber-300 via-orange-400 to-rose-500'
              : 'bg-gradient-to-tr from-cyan-300 via-indigo-400 to-fuchsia-400'
          }`}
        />
      )}
      <div
        className={`relative flex items-center justify-center overflow-hidden rounded-full bg-gradient-to-br ${preset.gradient} font-display font-bold text-white ${getVipRingClass(
          vipLevel
        )} ${SIZE_CLASSES[size]}`}
      >
        {isCustomImage ? (
          <img
            src={safeAvatarId}
            alt={safeName}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <span>{initials || 'Y'}</span>
        )}
      </div>
      {isMuted && (
        <span
          aria-label="Muted"
          className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#140E28] text-rose-400 ring-1 ring-white/20"
        >
          <MicOff className="h-3 w-3" />
        </span>
      )}
    </div>
  );
}
