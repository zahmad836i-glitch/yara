import { AnimatePresence, motion } from 'motion/react';
import { Camera, Globe, Languages, Lock, Mic, Radio, RotateCcw, Upload, X } from 'lucide-react';
import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { COUNTRY_OPTIONS, LANGUAGE_OPTIONS } from '../data/seedData';
import { ExcludeAllCategory, VoiceRoom } from '../types';
import { processRoomCoverFile } from '../utils/imageUpload';
import { ROOM_COVER_PRESETS, TOPIC_COVER_MAP } from '../utils/roomCovers';
import { SafeImage } from './SafeImage';

interface CreateRoomModalProps {
  isOpen: boolean;
  existingLiveRoom?: VoiceRoom | null;
  onEnterExistingRoom?: (room: VoiceRoom) => void;
  onClose: () => void;
  onCreate: (payload: {
    name: string;
    topic: ExcludeAllCategory;
    country: string;
    language: string;
    isPrivate: boolean;
    password?: string;
    coverImage?: string;
  }) => void;
}

const TOPICS: ExcludeAllCategory[] = ['Music', 'Gaming', 'Chatting', 'Poetry', 'Funny'];

export function CreateRoomModal({
  isOpen,
  existingLiveRoom = null,
  onEnterExistingRoom,
  onClose,
  onCreate,
}: CreateRoomModalProps) {
  const [roomName, setRoomName] = useState('');
  const [topic, setTopic] = useState<ExcludeAllCategory>('Music');
  const [country, setCountry] = useState('Global');
  const [language, setLanguage] = useState('English');
  const [isPrivate, setIsPrivate] = useState(false);
  const [password, setPassword] = useState('');
  const [coverImage, setCoverImage] = useState<string>(TOPIC_COVER_MAP.Music);
  const [hasCustomCover, setHasCustomCover] = useState(false);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const initialTopic = existingLiveRoom?.topic ?? 'Music';
    setRoomName('');
    setTopic(initialTopic);
    setCountry(existingLiveRoom?.country || 'Global');
    setLanguage(existingLiveRoom?.language || 'English');
    setIsPrivate(false);
    setPassword('');
    setCoverImage(existingLiveRoom?.coverImage || TOPIC_COVER_MAP[initialTopic]);
    setHasCustomCover(Boolean(existingLiveRoom?.coverImage));
    setIsUploadingCover(false);
    setErrorMsg('');
  }, [isOpen, existingLiveRoom?.topic, existingLiveRoom?.coverImage, existingLiveRoom?.country, existingLiveRoom?.language]);

  const handleCoverFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingCover(true);
    try {
      const compressed = await processRoomCoverFile(file);
      setCoverImage(compressed);
      setHasCustomCover(true);
      setErrorMsg('');
    } catch {
      setErrorMsg('Could not load cover photo. Please try another image.');
    } finally {
      setIsUploadingCover(false);
      e.target.value = '';
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const resolvedName = roomName.trim();
    if (!resolvedName) {
      setErrorMsg('Please enter a Room Name.');
      return;
    }
    if (isPrivate && password.trim().length < 2) {
      setErrorMsg('Please set a password for your private room.');
      return;
    }

    onCreate({
      name: resolvedName,
      topic,
      country,
      language,
      isPrivate,
      password: isPrivate ? password.trim() : undefined,
      coverImage: coverImage || TOPIC_COVER_MAP[topic],
    });

    setRoomName('');
    setTopic('Music');
    setIsPrivate(false);
    setPassword('');
    setCoverImage(TOPIC_COVER_MAP.Music);
    setHasCustomCover(false);
    setErrorMsg('');
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="glass-elevated max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-amber-400/25 bg-[#0F0E13] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:pb-6"
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-amber-300/25 sm:hidden" />

            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="aurevo-gold-btn flex h-11 w-11 items-center justify-center rounded-2xl">
                  <Mic className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    Create 16-Seat Voice Room
                  </h2>
                  <p className="text-xs text-amber-200/75">
                    16 live seats · Country &amp; Language global discovery
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close create room modal"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {existingLiveRoom && (
              <div className="mb-4 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-[#F5CF74]">
                      <Radio className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">Already Open: {existingLiveRoom.name}</span>
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                      Each account keeps 1 live room active. Creating a new room replaces the previous one.
                    </p>
                  </div>
                </div>
                {onEnterExistingRoom && (
                  <button
                    type="button"
                    onClick={() => onEnterExistingRoom(existingLiveRoom)}
                    className="mt-2.5 inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-amber-300/35 bg-amber-400/20 px-3 text-xs font-bold text-amber-100 transition-colors hover:bg-amber-400/30"
                  >
                    <Radio className="h-3.5 w-3.5" />
                    <span>Enter Open Room ({existingLiveRoom.name})</span>
                  </button>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Custom Room DP Selector */}
              <div className="rounded-2xl border border-amber-400/15 bg-[#15131B] p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-xs font-semibold text-amber-100">Room Cover Photo</span>
                  {hasCustomCover && (
                    <button
                      type="button"
                      onClick={() => {
                        setCoverImage(TOPIC_COVER_MAP[topic]);
                        setHasCustomCover(false);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-white"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Reset Default</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3.5">
                  <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-amber-400/30 bg-[#0D0C10] shadow-lg">
                    <SafeImage
                      src={coverImage}
                      alt="Room DP preview"
                      fallbackTitle={roomName || 'Room'}
                      className="h-full w-full object-cover"
                    />
                    <label
                      htmlFor="create-room-dp-upload"
                      className="absolute inset-x-0 bottom-0 flex cursor-pointer items-center justify-center gap-1 bg-black/75 py-1 text-[10px] font-bold text-[#F5CF74] backdrop-blur-xs hover:bg-black/90"
                    >
                      <Camera className="h-3 w-3" />
                      <span>Edit</span>
                    </label>
                  </div>

                  <div className="min-w-0 flex-1 space-y-2">
                    <label
                      htmlFor="create-room-dp-upload"
                      className="inline-flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-400/12 px-3 text-xs font-bold text-[#F5CF74] transition hover:bg-amber-400/20"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>{isUploadingCover ? 'Uploading...' : 'Upload Custom Cover'}</span>
                      <input
                        id="create-room-dp-upload"
                        type="file"
                        accept="image/*"
                        onChange={handleCoverFileChange}
                        className="sr-only"
                      />
                    </label>

                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      {ROOM_COVER_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setCoverImage(preset.src);
                            setHasCustomCover(true);
                          }}
                          title={preset.label}
                          className={`relative h-9 w-9 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                            coverImage === preset.src
                              ? 'border-[#F5CF74] ring-2 ring-amber-400/35'
                              : 'border-white/15 opacity-75 hover:opacity-100'
                          }`}
                        >
                          <img src={preset.src} alt={preset.label} className="h-full w-full object-cover" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="create-room-name"
                  className="mb-1.5 block text-xs font-medium text-amber-100/80"
                >
                  Room Name
                </label>
                <input
                  id="create-room-name"
                  type="text"
                  maxLength={36}
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder="e.g. Global Midnight Lounge"
                  className="min-h-[46px] w-full rounded-xl border border-amber-400/20 bg-[#141319] px-4 text-sm text-white placeholder:text-slate-500 focus:border-[#F5CF74] focus:outline-none"
                />
              </div>

              <div>
                <span className="mb-2 block text-xs font-medium text-amber-100/80">Room Topic</span>
                <div className="flex flex-wrap gap-2">
                  {TOPICS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        setTopic(item);
                        if (!hasCustomCover) {
                          setCoverImage(TOPIC_COVER_MAP[item]);
                        }
                      }}
                      className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all ${
                        topic === item
                          ? 'aurevo-gold-btn'
                          : 'border border-white/12 bg-[#141319] text-slate-300 hover:text-white'
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              {/* Country & Language Selectors */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1.5 flex items-center gap-1 text-xs font-medium text-amber-100/80">
                    <Globe className="h-3.5 w-3.5 text-[#F5CF74]" />
                    <span>Country</span>
                  </label>
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="min-h-[42px] w-full rounded-xl border border-amber-400/20 bg-[#141319] px-3 text-xs font-semibold text-white focus:border-[#F5CF74] focus:outline-none"
                  >
                    {COUNTRY_OPTIONS.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.flag} {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 flex items-center gap-1 text-xs font-medium text-amber-100/80">
                    <Languages className="h-3.5 w-3.5 text-[#F5CF74]" />
                    <span>Language</span>
                  </label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="min-h-[42px] w-full rounded-xl border border-amber-400/20 bg-[#141319] px-3 text-xs font-semibold text-white focus:border-[#F5CF74] focus:outline-none"
                  >
                    {LANGUAGE_OPTIONS.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.flag} {l.nativeLabel}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <span className="mb-2 block text-xs font-medium text-amber-100/80">Room Privacy</span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsPrivate(false)}
                    className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-3 text-xs font-semibold transition-colors ${
                      !isPrivate
                        ? 'border-[#F5CF74] bg-amber-400/15 text-[#F5CF74]'
                        : 'border-white/10 bg-[#141319] text-slate-300'
                    }`}
                  >
                    <Globe className="h-4 w-4" />
                    <span>Public</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPrivate(true)}
                    className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-3 text-xs font-semibold transition-colors ${
                      isPrivate
                        ? 'border-[#F5CF74] bg-amber-400/15 text-[#F5CF74]'
                        : 'border-white/10 bg-[#141319] text-slate-300'
                    }`}
                  >
                    <Lock className="h-4 w-4" />
                    <span>Private</span>
                  </button>
                </div>
              </div>

              {isPrivate && (
                <div>
                  <label
                    htmlFor="create-room-password"
                    className="mb-1.5 block text-xs font-medium text-amber-100/80"
                  >
                    Room Password
                  </label>
                  <input
                    id="create-room-password"
                    type="password"
                    maxLength={16}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Set a room password"
                    className="min-h-[46px] w-full rounded-xl border border-amber-400/20 bg-[#141319] px-4 text-sm text-white placeholder:text-slate-500 focus:border-[#F5CF74] focus:outline-none"
                  />
                </div>
              )}

              {errorMsg && <p className="text-xs text-rose-400">{errorMsg}</p>}

              <button
                type="submit"
                disabled={isUploadingCover}
                className="aurevo-gold-btn min-h-[48px] w-full rounded-2xl px-5 py-3 text-sm font-extrabold shadow-lg shadow-amber-500/20 transition-transform active:scale-[0.98] hover:brightness-110 disabled:opacity-60"
              >
                {existingLiveRoom ? 'Close Previous & Open 16-Seat Room' : 'Launch 16-Seat Room'}
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
