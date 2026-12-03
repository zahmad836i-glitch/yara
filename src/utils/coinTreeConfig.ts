import { CoinTreeTaskId } from '../types';

export interface CoinTreeMilestone {
  key: string;
  target: number;
  reward: number;
  label: string;
  unitLabel?: string;
}

export interface CoinTreeTaskDef {
  id: CoinTreeTaskId;
  tab: 'personal' | 'owner';
  title: string;
  icon: 'gamepad' | 'coins' | 'room' | 'mic' | 'gift' | 'convene' | 'activity';
  maxTarget: number;
  singleReward?: boolean;
  actionType:
    | 'games'
    | 'recharge'
    | 'room_stay'
    | 'mic'
    | 'gift'
    | 'convene'
    | 'activity';
  milestones: CoinTreeMilestone[];
}

export const COIN_TREE_TASKS: CoinTreeTaskDef[] = [
  // Personal Tasks (9 items matching reference)
  {
    id: 'game_consumption',
    tab: 'personal',
    title: 'Game consumption',
    icon: 'gamepad',
    maxTarget: 4_050_000,
    actionType: 'games',
    milestones: [
      { key: 'game_consumption:81000', target: 81_000, reward: 1_800, label: '81000', unitLabel: 'piece' },
      { key: 'game_consumption:162000', target: 162_000, reward: 4_200, label: '162000', unitLabel: 'piece' },
      { key: 'game_consumption:4050000', target: 4_050_000, reward: 5_400, label: '4050000', unitLabel: 'piece' },
    ],
  },
  {
    id: 'recharge_coins',
    tab: 'personal',
    title: 'Recharge coins',
    icon: 'coins',
    maxTarget: 5_400_000,
    actionType: 'recharge',
    milestones: [
      { key: 'recharge_coins:810000', target: 810_000, reward: 16_200, label: '810000', unitLabel: 'piece' },
      { key: 'recharge_coins:2700000', target: 2_700_000, reward: 32_400, label: '2700000', unitLabel: 'piece' },
      { key: 'recharge_coins:5400000', target: 5_400_000, reward: 54_000, label: '5400000', unitLabel: 'piece' },
    ],
  },
  {
    id: 'active_room',
    tab: 'personal',
    title: 'Active in the room',
    icon: 'room',
    maxTarget: 30,
    actionType: 'room_stay',
    milestones: [
      { key: 'active_room:10', target: 10, reward: 10_800, label: '10 minute' },
      { key: 'active_room:30', target: 30, reward: 27_000, label: '30 minute' },
    ],
  },
  {
    id: 'active_new_room',
    tab: 'personal',
    title: 'Active in the new room',
    icon: 'room',
    maxTarget: 15,
    actionType: 'room_stay',
    milestones: [
      { key: 'active_new_room:5', target: 5, reward: 10_800, label: '5 minute' },
      { key: 'active_new_room:15', target: 15, reward: 27_000, label: '15 minute' },
    ],
  },
  {
    id: 'mic_room',
    tab: 'personal',
    title: 'Use mic in the room',
    icon: 'mic',
    maxTarget: 15,
    actionType: 'mic',
    milestones: [
      { key: 'mic_room:5', target: 5, reward: 10_800, label: '5 minute' },
      { key: 'mic_room:15', target: 15, reward: 27_000, label: '15 minute' },
    ],
  },
  {
    id: 'mic_new_room',
    tab: 'personal',
    title: 'Use mic in the new room',
    icon: 'mic',
    maxTarget: 6,
    actionType: 'mic',
    milestones: [
      { key: 'mic_new_room:3', target: 3, reward: 10_800, label: '3 minute' },
      { key: 'mic_new_room:6', target: 6, reward: 27_000, label: '6 minute' },
    ],
  },
  {
    id: 'gifts_users',
    tab: 'personal',
    title: 'Gifts to users',
    icon: 'gift',
    maxTarget: 10,
    actionType: 'gift',
    milestones: [
      { key: 'gifts_users:2', target: 2, reward: 13_800, label: '2 person' },
      { key: 'gifts_users:5', target: 5, reward: 21_600, label: '5 person' },
      { key: 'gifts_users:10', target: 10, reward: 40_800, label: '10 person' },
    ],
  },
  {
    id: 'gifts_new_users',
    tab: 'personal',
    title: 'Gifts to the new users',
    icon: 'gift',
    maxTarget: 10,
    actionType: 'gift',
    milestones: [
      { key: 'gifts_new_users:1', target: 1, reward: 13_800, label: '1 person' },
      { key: 'gifts_new_users:5', target: 5, reward: 27_000, label: '5 person' },
      { key: 'gifts_new_users:10', target: 10, reward: 40_800, label: '10 person' },
    ],
  },
  {
    id: 'gift_coins',
    tab: 'personal',
    title: 'Number of gift coins',
    icon: 'gift',
    maxTarget: 1_080_000,
    actionType: 'gift',
    milestones: [
      { key: 'gift_coins:162000', target: 162_000, reward: 3_000, label: '162000', unitLabel: 'piece' },
      { key: 'gift_coins:540000', target: 540_000, reward: 7_200, label: '540000', unitLabel: 'piece' },
      { key: 'gift_coins:1080000', target: 1_080_000, reward: 10_800, label: '1080000', unitLabel: 'piece' },
    ],
  },

  // Roomowner Tasks (4 items matching reference)
  {
    id: 'owner_active_room',
    tab: 'owner',
    title: 'The roomowner is active in the room',
    icon: 'room',
    maxTarget: 30,
    actionType: 'room_stay',
    milestones: [
      { key: 'owner_active_room:10', target: 10, reward: 17_400, label: '10 minute' },
      { key: 'owner_active_room:30', target: 30, reward: 27_000, label: '30 minute' },
    ],
  },
  {
    id: 'owner_mic',
    tab: 'owner',
    title: 'The roomowner on the mic',
    icon: 'mic',
    maxTarget: 20,
    actionType: 'mic',
    milestones: [
      { key: 'owner_mic:5', target: 5, reward: 17_400, label: '5 minute' },
      { key: 'owner_mic:10', target: 10, reward: 35_400, label: '10 minute' },
      { key: 'owner_mic:20', target: 20, reward: 54_000, label: '20 minute' },
    ],
  },
  {
    id: 'owner_convene',
    tab: 'owner',
    title: 'Initiate one convene',
    icon: 'convene',
    maxTarget: 1,
    singleReward: true,
    actionType: 'convene',
    milestones: [
      { key: 'owner_convene:1', target: 1, reward: 16_200, label: '+16200' },
    ],
  },
  {
    id: 'owner_activity',
    tab: 'owner',
    title: 'Post 1 room activity',
    icon: 'activity',
    maxTarget: 1,
    singleReward: true,
    actionType: 'activity',
    milestones: [
      { key: 'owner_activity:1', target: 1, reward: 16_200, label: '+16200' },
    ],
  },
];

export function getCoinTreeMilestoneByKey(
  milestoneKey: string
): { task: CoinTreeTaskDef; milestone: CoinTreeMilestone } | null {
  for (const task of COIN_TREE_TASKS) {
    const found = task.milestones.find((m) => m.key === milestoneKey);
    if (found) {
      return { task, milestone: found };
    }
  }
  return null;
}

export function getClaimableCoinTreeMilestonesCount(
  progress: Record<CoinTreeTaskId, number>,
  claimedMilestones: string[],
  isRoomOwner: boolean
): number {
  let count = 0;
  for (const task of COIN_TREE_TASKS) {
    if (task.tab === 'owner' && !isRoomOwner) continue;
    const current = progress[task.id] ?? 0;
    for (const m of task.milestones) {
      if (current >= m.target && !claimedMilestones.includes(m.key)) {
        count += 1;
      }
    }
  }
  return count;
}
