import giftBirthdayCakeImg from '../assets/images/gift_birthday_cake_1795253285240.jpg';
import giftCatClawCupImg from '../assets/images/gift_cat_claw_cup_1795253286062.jpg';
import giftCloakGirlImg from '../assets/images/gift_cloak_girl_1795253285824.jpg';
import giftLordDesertImg from '../assets/images/gift_lord_desert_1795253286014.jpg';
import giftLuckyPackageImg from '../assets/images/gift_lucky_package_1795253285409.jpg';
import giftLuxuryAirplaneImg from '../assets/images/gift_luxury_airplane_1795253285934.jpg';
import giftLuxuryTruckImg from '../assets/images/gift_luxury_truck_1795253285785.jpg';
import giftRollsRoyceImg from '../assets/images/gift_rolls_royce_1795253285791.jpg';
import {
  DailyTaskItem,
  DirectThread,
  GiftItem,
  HostSpotlight,
  MicSeat,
  RoomCategory,
  RoomParticipant,
  VoiceRoom,
} from '../types';

export const ROOM_CATEGORIES: RoomCategory[] = [
  'All',
  'Music',
  'Gaming',
  'Chatting',
  'Poetry',
  'Funny',
];

export const AVATAR_PRESETS = [
  { id: 'violet-rose', label: 'Royal Rose', gradient: 'from-violet-600 to-pink-500' },
  { id: 'fuchsia-amber', label: 'Mehfil Gold', gradient: 'from-pink-500 to-amber-400' },
  { id: 'indigo-cyan', label: 'Midnight Sky', gradient: 'from-indigo-600 to-sky-400' },
  { id: 'plum-coral', label: 'Sunset Plum', gradient: 'from-purple-700 to-rose-400' },
  { id: 'emerald-teal', label: 'Emerald Vibe', gradient: 'from-emerald-500 to-teal-400' },
  { id: 'crimson-pink', label: 'Dil Ruby', gradient: 'from-rose-600 to-pink-400' },
];

export const GIFT_CATALOG: GiftItem[] = [
  // Page 1 Featured 4K 3D Luxury Gifts (Matching Screenshot Grid)
  {
    id: 'cat-claw-cup',
    name: 'cat claw cup',
    urduTag: 'Sweet Crystal',
    coins: 600_000,
    emoji: '🍹',
    image: giftCatClawCupImg,
    badgeType: 'star',
    accentGradient: 'from-amber-400 to-purple-600',
    category: 'normal',
  },
  {
    id: 'cloak-girl',
    name: 'Cloak girl',
    urduTag: 'Starry Mage',
    coins: 15_000_000,
    emoji: '🧙‍♀️',
    image: giftCloakGirlImg,
    badgeType: 'star',
    accentGradient: 'from-sky-400 to-indigo-600',
    category: 'normal',
  },
  {
    id: 'luxury-airplane',
    name: 'Luxury Airplane',
    urduTag: 'Gold Jet',
    coins: 18_000_000,
    emoji: '✈️',
    image: giftLuxuryAirplaneImg,
    badgeType: 'star',
    accentGradient: 'from-amber-400 to-orange-600',
    category: 'normal',
  },
  {
    id: 'luxury-truck',
    name: 'Luxury Truck',
    urduTag: 'Gold Hauler',
    coins: 9_000_000,
    emoji: '🚛',
    image: giftLuxuryTruckImg,
    badgeType: 'star',
    accentGradient: 'from-yellow-400 to-amber-600',
    category: 'normal',
  },
  {
    id: 'lucky-package',
    name: 'Lucky Package',
    urduTag: '10x·20x·50x·100x·700x',
    coins: 100_000,
    emoji: '🧧',
    image: giftLuckyPackageImg,
    accentGradient: 'from-rose-500 to-teal-500',
    category: 'normal',
    maxMultiplier: 700,
    isLuckyRebate: true,
    multiplierLabel: '10x-700x',
  },
  {
    id: 'rolls-royce',
    name: 'Rolls-Royce',
    urduTag: 'Royal Entry',
    coins: 9_000_000,
    emoji: '🚘',
    image: giftRollsRoyceImg,
    badgeType: 'star',
    accentGradient: 'from-yellow-400 via-amber-500 to-orange-600',
    category: 'normal',
  },
  {
    id: 'lord-desert',
    name: 'The Lord of the Desert',
    urduTag: '3D Royal Sultan',
    coins: 10_800_000,
    emoji: '🦁',
    image: giftLordDesertImg,
    badgeType: '3d-music',
    accentGradient: 'from-emerald-400 to-amber-500',
    category: 'normal',
  },
  {
    id: 'birthday-cake',
    name: 'Birthday Royal Cake',
    urduTag: 'Party Anthem',
    coins: 810_000,
    emoji: '🎂',
    image: giftBirthdayCakeImg,
    badgeType: 'music',
    accentGradient: 'from-rose-500 to-amber-400',
    category: 'normal',
  },
  // Page 2 Classic & Starter Gifts
  {
    id: 'rose',
    name: 'Rose',
    urduTag: 'Gulab',
    coins: 10,
    emoji: '🌹',
    accentGradient: 'from-rose-500 to-pink-500',
    category: 'normal',
  },
  {
    id: 'heart',
    name: 'Heart',
    urduTag: 'Dil',
    coins: 50,
    emoji: '💖',
    accentGradient: 'from-pink-500 to-fuchsia-500',
    category: 'normal',
  },
  {
    id: 'crown',
    name: 'Crown',
    urduTag: 'Taaj',
    coins: 500,
    emoji: '👑',
    accentGradient: 'from-amber-400 to-orange-500',
    category: 'normal',
  },
  {
    id: 'car',
    name: 'Sports Car',
    urduTag: 'Supercar',
    coins: 10_000,
    emoji: '🏎️',
    accentGradient: 'from-violet-500 to-pink-500',
    category: 'normal',
  },
  {
    id: 'yacht',
    name: 'Royal Yacht',
    urduTag: 'Shahi Yacht',
    coins: 100_000,
    emoji: '🛥️',
    accentGradient: 'from-sky-500 to-indigo-600',
    category: 'normal',
  },
  {
    id: 'jet',
    name: 'Private Jet',
    urduTag: 'Star Jet',
    coins: 1_000_000,
    emoji: '🛩️',
    accentGradient: 'from-indigo-500 to-purple-600',
    category: 'normal',
  },
  {
    id: 'castle',
    name: 'Golden Castle',
    urduTag: 'Sona Mahal',
    coins: 5_000_000,
    emoji: '🏰',
    accentGradient: 'from-amber-400 to-yellow-600',
    category: 'normal',
  },
  {
    id: 'palace',
    name: 'Diamond Palace',
    urduTag: '10M Grand Gift',
    coins: 10_000_000,
    emoji: '💎',
    accentGradient: 'from-cyan-400 via-violet-500 to-pink-500',
    category: 'normal',
  },
  // Lucky Gifts (10x / 20x / 50x / 100x / rare 700x)
  {
    id: 'lucky-clover',
    name: 'Lucky Clover',
    urduTag: '10x·20x·50x·100x·700x',
    coins: 500,
    emoji: '🍀',
    accentGradient: 'from-emerald-400 to-teal-600',
    category: 'lucky',
    maxMultiplier: 700,
    isLuckyRebate: true,
    multiplierLabel: '10x-700x',
  },
  {
    id: 'lucky-star',
    name: 'Lucky Star',
    urduTag: '10x·20x·50x·100x·700x',
    coins: 2_500,
    emoji: '🌟',
    accentGradient: 'from-amber-400 to-orange-500',
    category: 'lucky',
    maxMultiplier: 700,
    isLuckyRebate: true,
    multiplierLabel: '10x-700x',
  },
  {
    id: 'lucky-spider',
    name: 'Magic Spider',
    urduTag: '10x·20x·50x·100x·700x',
    coins: 10_000,
    emoji: '🕷️',
    accentGradient: 'from-fuchsia-500 to-purple-700',
    category: 'lucky',
    maxMultiplier: 700,
    isLuckyRebate: true,
    multiplierLabel: '10x-700x',
  },
  {
    id: 'lucky-dragon',
    name: 'Lucky Dragon',
    urduTag: '10x·20x·50x·100x·700x',
    coins: 50_000,
    emoji: '🐉',
    accentGradient: 'from-rose-500 via-amber-500 to-yellow-400',
    category: 'lucky',
    maxMultiplier: 700,
    isLuckyRebate: true,
    multiplierLabel: '10x-700x',
  },
  // Rebate & Lucky Pro Gifts (10x / 20x / 50x / 100x / rare 700x)
  {
    id: 'lucky-package',
    name: 'Lucky Package',
    urduTag: '10x·20x·50x·100x·700x',
    coins: 100_000,
    emoji: '🧧',
    image: giftLuckyPackageImg,
    accentGradient: 'from-rose-500 via-amber-500 to-teal-500',
    category: 'rebate',
    maxMultiplier: 700,
    isLuckyRebate: true,
    multiplierLabel: '10x-700x',
  },
  {
    id: 'lucky-clover',
    name: 'Lucky Clover',
    urduTag: '10x·20x·50x·100x·700x',
    coins: 500,
    emoji: '🍀',
    accentGradient: 'from-emerald-400 to-teal-600',
    category: 'rebate',
    maxMultiplier: 700,
    isLuckyRebate: true,
    multiplierLabel: '10x-700x',
  },
  {
    id: 'lucky-star',
    name: 'Lucky Star',
    urduTag: '10x·20x·50x·100x·700x',
    coins: 2_500,
    emoji: '🌟',
    accentGradient: 'from-amber-400 to-orange-500',
    category: 'rebate',
    maxMultiplier: 700,
    isLuckyRebate: true,
    multiplierLabel: '10x-700x',
  },
  {
    id: 'lucky-spider',
    name: 'Magic Spider',
    urduTag: '10x·20x·50x·100x·700x',
    coins: 10_000,
    emoji: '🕷️',
    accentGradient: 'from-fuchsia-500 to-purple-700',
    category: 'rebate',
    maxMultiplier: 700,
    isLuckyRebate: true,
    multiplierLabel: '10x-700x',
  },
  {
    id: 'lucky-dragon',
    name: 'Lucky Dragon',
    urduTag: '10x·20x·50x·100x·700x',
    coins: 50_000,
    emoji: '🐉',
    accentGradient: 'from-rose-500 via-amber-500 to-yellow-400',
    category: 'rebate',
    maxMultiplier: 700,
    isLuckyRebate: true,
    multiplierLabel: '10x-700x',
  },
  {
    id: 'galaxy-bow',
    name: 'Galaxy Bow',
    urduTag: 'Rebate Luxury',
    coins: 199_999,
    emoji: '🎀',
    badgeType: 'star',
    accentGradient: 'from-violet-500 via-fuchsia-500 to-cyan-400',
    category: 'rebate',
  },
  {
    id: 'colorful-crown',
    name: 'Colorful Crown',
    urduTag: 'Rebate King',
    coins: 499_999,
    emoji: '🦚',
    badgeType: '3d',
    accentGradient: 'from-amber-400 via-pink-500 to-violet-600',
    category: 'rebate',
  },
  {
    id: 'rolls-royce',
    name: 'Rolls-Royce',
    urduTag: 'Royal Entry',
    coins: 9_000_000,
    emoji: '🚘',
    image: giftRollsRoyceImg,
    badgeType: 'star',
    accentGradient: 'from-yellow-400 via-amber-500 to-orange-600',
    category: 'rebate',
  },
  {
    id: 'luxury-air',
    name: 'Luxury Air',
    urduTag: 'Grand Charter',
    coins: 18_000_000,
    emoji: '✈️',
    image: giftLuxuryAirplaneImg,
    badgeType: '3d-music',
    accentGradient: 'from-sky-400 via-indigo-500 to-purple-700',
    category: 'rebate',
  },
  // Events Tab Featured Gifts
  {
    id: 'lord-desert',
    name: 'The Lord of the Desert',
    urduTag: 'Event Throne',
    coins: 10_800_000,
    emoji: '🦁',
    image: giftLordDesertImg,
    badgeType: '3d-music',
    accentGradient: 'from-emerald-400 to-amber-500',
    category: 'events',
  },
  {
    id: 'birthday-cake',
    name: 'Birthday Royal Cake',
    urduTag: 'Celebration',
    coins: 810_000,
    emoji: '🎂',
    image: giftBirthdayCakeImg,
    badgeType: 'music',
    accentGradient: 'from-rose-500 to-amber-400',
    category: 'events',
  },
  {
    id: 'luxury-truck',
    name: 'Luxury Truck',
    urduTag: 'Convoy Event',
    coins: 9_000_000,
    emoji: '🚛',
    image: giftLuxuryTruckImg,
    badgeType: 'star',
    accentGradient: 'from-yellow-400 to-amber-600',
    category: 'events',
  },
  {
    id: 'cloak-girl',
    name: 'Cloak girl',
    urduTag: 'Starlight Event',
    coins: 15_000_000,
    emoji: '🧙‍♀️',
    image: giftCloakGirlImg,
    badgeType: 'star',
    accentGradient: 'from-sky-400 to-indigo-600',
    category: 'events',
  },
  // CP Gifts
  {
    id: 'cat-claw-cup',
    name: 'cat claw cup',
    urduTag: 'Sweet Pair',
    coins: 600_000,
    emoji: '🍹',
    image: giftCatClawCupImg,
    badgeType: 'star',
    accentGradient: 'from-pink-500 to-purple-600',
    category: 'cp',
  },
  {
    id: 'heart',
    name: 'Heart',
    urduTag: 'CP Love',
    coins: 50,
    emoji: '💖',
    accentGradient: 'from-pink-500 to-fuchsia-500',
    category: 'cp',
  },
  {
    id: 'rose',
    name: 'Rose',
    urduTag: 'CP Rose',
    coins: 10,
    emoji: '🌹',
    accentGradient: 'from-rose-500 to-pink-500',
    category: 'cp',
  },
  {
    id: 'rolls-royce',
    name: 'Rolls-Royce',
    urduTag: 'CP Ride',
    coins: 9_000_000,
    emoji: '🚘',
    image: giftRollsRoyceImg,
    badgeType: 'star',
    accentGradient: 'from-amber-400 to-rose-500',
    category: 'cp',
  },
];

export const QUICK_EMOJIS = ['❤️', '🔥', '🎤', '🌹', '👏', '😂', '🎶', '✨', '💯', '☕', '👑', '🙌'];

export const GOOGLE_LOCAL_ACCOUNTS: Array<{ name: string; email: string; avatar: string }> = [];

export const DEFAULT_ROOM_PARTICIPANTS: RoomParticipant[] = [];

export function buildInitialSeats(
  hostId: string,
  hostName: string,
  hostAvatar: string,
  guests: Array<{
    id: string;
    name: string;
    avatar: string;
    speaking?: boolean;
    muted?: boolean;
    isAdmin?: boolean;
  }> = []
): MicSeat[] {
  const seats: MicSeat[] = [
    {
      seatNumber: 1,
      occupantId: hostId,
      occupantName: hostName,
      occupantAvatar: hostAvatar,
      isHost: true,
      isAdmin: true,
      isMuted: false,
      isSpeaking: true,
      isLocked: false,
    },
  ];

  for (let i = 2; i <= 16; i++) {
    const guest = guests[i - 2];
    seats.push({
      seatNumber: i,
      occupantId: guest ? guest.id : null,
      occupantName: guest ? guest.name : null,
      occupantAvatar: guest ? guest.avatar : null,
      isHost: false,
      isAdmin: guest ? Boolean(guest.isAdmin) : false,
      isMuted: guest ? Boolean(guest.muted) : false,
      isSpeaking: guest ? Boolean(guest.speaking) : false,
      isLocked: false,
    });
  }

  return seats;
}

// All rooms start closed on fresh app launch; newly created or reopened rooms show live.
export const INITIAL_ROOMS: VoiceRoom[] = [];

export const DEFAULT_DAILY_TASKS: DailyTaskItem[] = [
  {
    id: 'checkin',
    title: 'Daily Check-In',
    subtitle: 'Open Yami Star today & claim reward',
    reward: 20000,
    progress: 1,
    target: 1,
    claimed: false,
  },
  {
    id: 'room',
    title: 'Host or Join a Room',
    subtitle: 'Create a live room or sit on mic',
    reward: 30000,
    progress: 0,
    target: 1,
    claimed: false,
  },
  {
    id: 'game',
    title: 'Play Party Games',
    subtitle: 'Play Fruit Party, Rocket, Teen Patti, or GatesOfOlympus',
    reward: 25000,
    progress: 0,
    target: 1,
    claimed: false,
  },
  {
    id: 'gift',
    title: 'Send Gift or Chat',
    subtitle: 'Interact in any live voice room',
    reward: 25000,
    progress: 0,
    target: 1,
    claimed: false,
  },
];

export const SPOTLIGHT_HOSTS: HostSpotlight[] = [];

export const INITIAL_THREADS: DirectThread[] = [];

export const COUNTRY_OPTIONS: Array<{ code: string; label: string; flag: string }> = [
  { code: 'Global', label: 'Global', flag: '🌐' },
  { code: 'UAE', label: 'UAE', flag: '🇦🇪' },
  { code: 'Pakistan', label: 'Pakistan', flag: '🇵🇰' },
  { code: 'Saudi Arabia', label: 'Saudi Arabia', flag: '🇸🇦' },
  { code: 'United Kingdom', label: 'United Kingdom', flag: '🇬🇧' },
  { code: 'United States', label: 'United States', flag: '🇺🇸' },
  { code: 'Turkey', label: 'Turkey', flag: '🇹🇷' },
  { code: 'France', label: 'France', flag: '🇫🇷' },
];

export const LANGUAGE_OPTIONS: Array<{ code: string; nativeLabel: string; flag: string }> = [
  { code: 'English', nativeLabel: 'English', flag: '🇺🇸' },
  { code: 'Arabic', nativeLabel: 'العربية', flag: '🇸🇦' },
  { code: 'Urdu', nativeLabel: 'اردو', flag: '🇵🇰' },
  { code: 'French', nativeLabel: 'Français', flag: '🇫🇷' },
  { code: 'German', nativeLabel: 'Deutsch', flag: '🇩🇪' },
  { code: 'Spanish', nativeLabel: 'Español', flag: '🇪🇸' },
];

export const AUREVO_EVENTS = [
  {
    id: 'evt-global-party',
    title: 'Global Party Gala',
    subtitle: '16-Seat Royal Stage · Live DJ & Gift Showdown',
    scheduleLabel: 'Tonight 9:00 PM UTC',
    rewardLabel: '5,000,000 Coin Pool',
    category: 'Music' as const,
    country: 'Global',
    accent: 'from-amber-400/25 via-amber-500/10 to-transparent',
  },
  {
    id: 'evt-vip-crown-cup',
    title: 'VIP Crown Cup',
    subtitle: 'Daily & Monthly Wealth & Charm Leaderboard Finals',
    scheduleLabel: 'Live All Week',
    rewardLabel: 'Exclusive Crown Frame',
    category: 'Chatting' as const,
    country: 'UAE',
    accent: 'from-yellow-400/20 via-amber-500/10 to-transparent',
  },
  {
    id: 'evt-poetry-majlis',
    title: 'Midnight Velvet Majlis',
    subtitle: 'Acoustic Poetry, Arabic & Urdu Classics Lounge',
    scheduleLabel: 'Daily 11:00 PM UTC',
    rewardLabel: '1,200,000 Diamonds',
    category: 'Poetry' as const,
    country: 'Pakistan',
    accent: 'from-amber-300/20 via-stone-700/20 to-transparent',
  },
];

export const AUREVO_ACHIEVEMENTS: Array<{
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  target: number;
  metric: 'level' | 'vip' | 'coinsSent' | 'charm';
}> = [
  { id: 'ach-lv1', title: 'First Spark', subtitle: 'Reach Sender Level 1', icon: '✨', target: 1, metric: 'level' },
  { id: 'ach-vip1', title: 'Noble Patron', subtitle: 'Unlock VIP 1 or higher', icon: '👑', target: 1, metric: 'vip' },
  { id: 'ach-gift1m', title: 'Gold Rain', subtitle: 'Send 1,000,000 Gift Coins', icon: '🪙', target: 1_000_000, metric: 'coinsSent' },
  { id: 'ach-charm100k', title: 'Voice Star', subtitle: 'Earn 100,000 Charm', icon: '🎤', target: 100_000, metric: 'charm' },
  { id: 'ach-lv10', title: 'AUREVO Legend', subtitle: 'Reach Sender Level 10', icon: '🏆', target: 10, metric: 'level' },
];

