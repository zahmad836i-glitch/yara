import dilDaVolumeImg from '../assets/images/room_dil_da_volume_1794727397715.jpg';
import gamingLoungeImg from '../assets/images/room_gaming_lounge_1794727398621.jpg';
import hasnaManaHaiImg from '../assets/images/room_hasna_mana_hai_1794727399798.jpg';
import lateNightTalksImg from '../assets/images/room_late_night_talks_1794727398092.jpg';
import mehfilShayariImg from '../assets/images/room_mehfil_shayari_1794727397914.jpg';
import { ExcludeAllCategory } from '../types';

export const TOPIC_COVER_MAP: Record<ExcludeAllCategory, string> = {
  Music: dilDaVolumeImg,
  Poetry: mehfilShayariImg,
  Chatting: lateNightTalksImg,
  Gaming: gamingLoungeImg,
  Funny: hasnaManaHaiImg,
};

export const ROOM_COVER_PRESETS: Array<{
  id: ExcludeAllCategory;
  label: string;
  src: string;
}> = [
  { id: 'Music', label: 'Music Stage', src: dilDaVolumeImg },
  { id: 'Gaming', label: 'Gaming', src: gamingLoungeImg },
  { id: 'Chatting', label: 'Night Talk', src: lateNightTalksImg },
  { id: 'Poetry', label: 'Shayari', src: mehfilShayariImg },
  { id: 'Funny', label: 'Comedy', src: hasnaManaHaiImg },
];
