import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { useCallback, useEffect, useRef, useState } from 'react';
import { auth, db } from '../firebase';
import { UserProfile, VoiceRoom } from '../types';
import { ensureRoomDocInFirestore } from './firestoreSync';
import {
  createVoiceEffectPipeline,
  VoiceEffectId,
  VoiceEffectPipeline,
} from './voiceEffects';

export type MicCaptureStatus = 'idle' | 'requesting' | 'active' | 'denied' | 'unsupported';
export type MicPermissionState = 'prompt' | 'granted' | 'denied' | 'unsupported';

export interface FirebaseVoicePeer {
  peerId: string;
  roomId: string;
  authUid: string;
  yamiUid: string;
  name: string;
  seatNumber: number;
  onMic: boolean;
  isMuted: boolean;
  isSpeaking: boolean;
  heartbeatMs?: number;
}

interface UseFirebaseRoomVoiceOptions {
  room: VoiceRoom;
  user: UserProfile;
  firebaseAuthUid: string | null;
  isSeated: boolean;
  seatNumber: number;
  isMuted: boolean;
  speakerMuted: boolean;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

export function makeSafePeerId(authUid: string, yamiUid: string): string {
  const cleanAuth = authUid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 56);
  const cleanUid = yamiUid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  return `peer_${cleanAuth}_${cleanUid}`.slice(0, 120);
}

function makeSignalId(): string {
  return `sig_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function useFirebaseRoomVoice({
  room,
  user,
  firebaseAuthUid,
  isSeated,
  seatNumber,
  isMuted,
  speakerMuted,
}: UseFirebaseRoomVoiceOptions) {
  const [micStatus, setMicStatus] = useState<MicCaptureStatus>('idle');
  const [micPermissionState, setMicPermissionState] = useState<MicPermissionState>(() =>
    typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function'
      ? 'prompt'
      : 'unsupported'
  );
  const [micError, setMicError] = useState('');
  const [micLevel, setMicLevel] = useState(0);
  const [isSpeakingLocally, setIsSpeakingLocally] = useState(false);
  const [remotePeers, setRemotePeers] = useState<FirebaseVoicePeer[]>([]);
  const [connectedAudioCount, setConnectedAudioCount] = useState(0);
  const [roomDocReady, setRoomDocReady] = useState(false);
  const [voiceEffect, setVoiceEffectState] = useState<VoiceEffectId>('normal');
  const [monitorSelf, setMonitorSelfState] = useState(false);

  const localStreamRef = useRef<MediaStream | null>(null);
  const broadcastStreamRef = useRef<MediaStream | null>(null);
  const voicePipelineRef = useRef<VoiceEffectPipeline | null>(null);
  const voiceEffectRef = useRef<VoiceEffectId>('normal');
  const monitorSelfRef = useRef(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserIntervalRef = useRef<number | null>(null);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const remoteAudiosRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const remotePeersMapRef = useRef<Map<string, FirebaseVoicePeer>>(new Map());
  const offeredPeersRef = useRef<Set<string>>(new Set());
  const processedSignalIdsRef = useRef<Set<string>>(new Set());
  const speakerMutedRef = useRef(speakerMuted);
  const isMutedRef = useRef(isMuted);
  const isSeatedRef = useRef(isSeated);

  speakerMutedRef.current = speakerMuted;
  isMutedRef.current = isMuted;
  isSeatedRef.current = isSeated;

  const myPeerId = firebaseAuthUid ? makeSafePeerId(firebaseAuthUid, user.uid) : null;

  const setVoiceEffect = useCallback((nextEffect: VoiceEffectId) => {
    voiceEffectRef.current = nextEffect;
    setVoiceEffectState(nextEffect);
    voicePipelineRef.current?.applyEffect(nextEffect);
  }, []);

  const setMonitorSelf = useCallback((enabled: boolean) => {
    monitorSelfRef.current = enabled;
    setMonitorSelfState(enabled);
    if (enabled && audioContextRef.current?.state === 'suspended') {
      void audioContextRef.current.resume().catch(() => {});
    }
    voicePipelineRef.current?.setMonitorSelf(enabled);
  }, []);

  const updateConnectedCount = useCallback(() => {
    let count = 0;
    peerConnectionsRef.current.forEach((pc) => {
      if (pc.connectionState === 'connected' || pc.iceConnectionState === 'connected') {
        count += 1;
      }
    });
    setConnectedAudioCount(count);
  }, []);

  const attachLocalTrackToPeers = useCallback((stream: MediaStream | null) => {
    const audioTrack = stream ? stream.getAudioTracks()[0] || null : null;
    if (audioTrack) {
      audioTrack.enabled = isSeatedRef.current && !isMutedRef.current;
    }

    peerConnectionsRef.current.forEach((pc) => {
      const sender = pc.getSenders().find((s) => s.track?.kind === 'audio' || !s.track);
      if (sender) {
        void sender.replaceTrack(audioTrack).catch(() => {});
      } else if (audioTrack && stream) {
        try {
          pc.addTrack(audioTrack, stream);
        } catch {
          // ignore duplicate track errors
        }
      }
    });
  }, []);

  const stopLocalMic = useCallback(() => {
    if (analyserIntervalRef.current !== null) {
      window.clearInterval(analyserIntervalRef.current);
      analyserIntervalRef.current = null;
    }
    if (voicePipelineRef.current) {
      voicePipelineRef.current.dispose();
      voicePipelineRef.current = null;
    }
    if (audioContextRef.current) {
      void audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    broadcastStreamRef.current = null;
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }
    attachLocalTrackToPeers(null);
    monitorSelfRef.current = false;
    setMonitorSelfState(false);
    setMicLevel(0);
    setIsSpeakingLocally(false);
    setMicStatus('idle');
  }, [attachLocalTrackToPeers]);

  const isEmbeddedIframe =
    typeof window !== 'undefined' &&
    (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

  const clearMicError = useCallback(() => {
    setMicError('');
  }, []);

  // Track browser microphone permission state and recover immediately when user allows mic
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicPermissionState('unsupported');
      return;
    }
    let mounted = true;
    let permStatus: PermissionStatus | null = null;
    if (navigator.permissions?.query) {
      void navigator.permissions
        .query({ name: 'microphone' as PermissionName })
        .then((status) => {
          if (!mounted) return;
          permStatus = status;
          const nextState = status.state as MicPermissionState;
          setMicPermissionState(nextState);
          if (nextState === 'granted') {
            setMicError('');
            setMicStatus((prev) => (prev === 'denied' ? 'idle' : prev));
          }
          status.onchange = () => {
            if (!mounted) return;
            const updatedState = status.state as MicPermissionState;
            setMicPermissionState(updatedState);
            if (updatedState === 'granted') {
              setMicError('');
              setMicStatus((prev) => (prev === 'denied' ? 'idle' : prev));
            }
          };
        })
        .catch(() => {
          // Permissions API for microphone may be unsupported in some browsers
        });
    }
    return () => {
      mounted = false;
      if (permStatus) {
        permStatus.onchange = null;
      }
    };
  }, []);

  const enableMic = useCallback(async (): Promise<boolean> => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicStatus('unsupported');
      setMicPermissionState('unsupported');
      setMicError('This browser does not support live microphone capture.');
      return false;
    }

    if (localStreamRef.current) {
      const track = localStreamRef.current.getAudioTracks()[0];
      if (track) {
        track.enabled = !isMutedRef.current;
        const outgoing = broadcastStreamRef.current || localStreamRef.current;
        const outTrack = outgoing.getAudioTracks()[0];
        if (outTrack) {
          outTrack.enabled = !isMutedRef.current;
        }
        if (audioContextRef.current?.state === 'suspended') {
          void audioContextRef.current.resume().catch(() => {});
        }
        setMicStatus('active');
        setMicPermissionState('granted');
        setMicError('');
        attachLocalTrackToPeers(outgoing);
        return true;
      }
    }

    setMicStatus('requesting');
    setMicError('');
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });
      } catch (primaryErr) {
        const primaryName = primaryErr instanceof Error ? primaryErr.name : '';
        // Retry with minimal constraints on devices/browsers that reject strict audio processing options
        if (
          primaryName === 'OverconstrainedError' ||
          primaryName === 'AbortError' ||
          primaryName === 'NotReadableError' ||
          primaryName === 'TypeError'
        ) {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        } else {
          throw primaryErr;
        }
      }

      localStreamRef.current = stream;
      const track = stream.getAudioTracks()[0];
      if (track) {
        track.enabled = !isMutedRef.current;
      }

      let outgoingStream: MediaStream = stream;

      // Real-time Web Audio Voice Changer DSP + Volume & Voice Activity Detection
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        try {
          const ctx = new AudioCtx();
          if (ctx.state === 'suspended') {
            await ctx.resume().catch(() => {});
          }
          const pipeline = createVoiceEffectPipeline(ctx, stream);
          pipeline.applyEffect(voiceEffectRef.current);
          pipeline.setMonitorSelf(monitorSelfRef.current);
          voicePipelineRef.current = pipeline;
          audioContextRef.current = ctx;

          const processedTrack = pipeline.outputStream.getAudioTracks()[0];
          if (processedTrack) {
            processedTrack.enabled = !isMutedRef.current;
            outgoingStream = pipeline.outputStream;
          }

          const analyser = pipeline.analyser;
          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          if (analyserIntervalRef.current !== null) {
            window.clearInterval(analyserIntervalRef.current);
          }
          analyserIntervalRef.current = window.setInterval(() => {
            if (!localStreamRef.current || isMutedRef.current || !isSeatedRef.current) {
              setMicLevel(0);
              setIsSpeakingLocally(false);
              return;
            }
            analyser.getByteFrequencyData(dataArray);
            let sum = 0;
            for (let i = 0; i < dataArray.length; i++) {
              sum += dataArray[i];
            }
            const avg = sum / Math.max(1, dataArray.length);
            const normalized = Math.min(100, Math.round((avg / 64) * 100));
            setMicLevel(normalized);
            setIsSpeakingLocally(normalized > 8);
          }, 120);
        } catch {
          // ignore WebAudio restrictions and fall back to raw stream
        }
      }

      broadcastStreamRef.current = outgoingStream;
      attachLocalTrackToPeers(outgoingStream);
      setMicPermissionState('granted');
      setMicStatus('active');

      return true;
    } catch (err) {
      const errName = err instanceof Error ? err.name : '';
      const msg = err instanceof Error ? err.message : String(err);
      const isPermDenied =
        errName === 'NotAllowedError' ||
        errName === 'PermissionDeniedError' ||
        msg.toLowerCase().includes('permission') ||
        msg.toLowerCase().includes('denied');

      if (isPermDenied) {
        setMicPermissionState('denied');
        setMicStatus('denied');
        setMicError(
          isEmbeddedIframe
            ? 'Mic blocked in preview frame. Open in a full browser tab or allow Microphone in browser settings.'
            : 'Mic permission blocked. Allow Microphone in browser site settings and tap Retry.'
        );
      } else if (errName === 'NotFoundError') {
        setMicStatus('denied');
        setMicError('No microphone detected on this device.');
      } else if (errName === 'NotReadableError') {
        setMicStatus('denied');
        setMicError('Microphone is busy in another app or tab.');
      } else {
        setMicStatus('denied');
        setMicError('Could not start microphone. Check mic permission and try again.');
      }
      return false;
    }
  }, [attachLocalTrackToPeers, isEmbeddedIframe]);

  // Automatically start mic if seated, unmuted, and browser permission is already granted
  useEffect(() => {
    if (
      isSeated &&
      !isMuted &&
      micPermissionState === 'granted' &&
      micStatus === 'idle' &&
      !localStreamRef.current
    ) {
      void enableMic();
    }
  }, [isSeated, isMuted, micPermissionState, micStatus, enableMic]);

  // Sync mute state immediately to both raw & processed audio tracks
  useEffect(() => {
    const enabled = isSeated && !isMuted;
    const rawTrack = localStreamRef.current?.getAudioTracks()[0];
    if (rawTrack) {
      rawTrack.enabled = enabled;
    }
    const broadcastTrack = broadcastStreamRef.current?.getAudioTracks()[0];
    if (broadcastTrack) {
      broadcastTrack.enabled = enabled;
    }
    if (!enabled) {
      setMicLevel(0);
      setIsSpeakingLocally(false);
    }
  }, [isSeated, isMuted]);

  // Stop local mic if user leaves mic seat
  useEffect(() => {
    if (!isSeated && localStreamRef.current) {
      stopLocalMic();
    }
  }, [isSeated, stopLocalMic]);

  // Sync room speaker mute immediately to all remote <audio> elements
  useEffect(() => {
    remoteAudiosRef.current.forEach((audioEl) => {
      audioEl.muted = speakerMuted;
    });
  }, [speakerMuted]);

  // Ensure Firestore room document exists before attaching voice signaling listeners
  useEffect(() => {
    let active = true;
    if (!firebaseAuthUid || !auth.currentUser) {
      setRoomDocReady(false);
      return;
    }
    void ensureRoomDocInFirestore(room, firebaseAuthUid).then((ok) => {
      if (active) setRoomDocReady(ok);
    });
    return () => {
      active = false;
    };
  }, [room.id, firebaseAuthUid]);

  const sendSignal = useCallback(
    async (
      targetPeer: FirebaseVoicePeer,
      kind: 'offer' | 'answer' | 'candidate',
      extra: {
        sdpType?: string;
        sdp?: string;
        candidate?: string;
        sdpMid?: string | null;
        sdpMLineIndex?: number | null;
      }
    ) => {
      if (!firebaseAuthUid || !myPeerId || !auth.currentUser) return;
      const signalId = makeSignalId();
      try {
        await setDoc(doc(db, 'rooms', room.id, 'voiceSignals', signalId), {
          id: signalId,
          roomId: room.id,
          fromPeerId: myPeerId,
          fromAuthUid: firebaseAuthUid,
          toPeerId: targetPeer.peerId,
          toAuthUid: targetPeer.authUid,
          kind,
          sdpType: extra.sdpType ?? null,
          sdp: extra.sdp ?? null,
          candidate: extra.candidate ?? null,
          sdpMid: extra.sdpMid ?? null,
          sdpMLineIndex: extra.sdpMLineIndex ?? null,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Voice signal send warning:', err);
      }
    },
    [firebaseAuthUid, myPeerId, room.id]
  );

  const getOrCreatePeerConnection = useCallback(
    (remotePeer: FirebaseVoicePeer): RTCPeerConnection => {
      const existing = peerConnectionsRef.current.get(remotePeer.peerId);
      if (existing && existing.signalingState !== 'closed') {
        return existing;
      }

      const pc = new RTCPeerConnection(RTC_CONFIG);

      // Attach processed audio track or pre-allocate sendrecv audio transceiver
      const activeStream = broadcastStreamRef.current || localStreamRef.current;
      const localTrack = activeStream?.getAudioTracks()[0] || null;
      if (localTrack && activeStream) {
        localTrack.enabled = isSeatedRef.current && !isMutedRef.current;
        pc.addTrack(localTrack, activeStream);
      } else {
        pc.addTransceiver('audio', { direction: 'sendrecv' });
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          void sendSignal(remotePeer, 'candidate', {
            candidate: event.candidate.candidate,
            sdpMid: event.candidate.sdpMid ?? null,
            sdpMLineIndex: event.candidate.sdpMLineIndex ?? null,
          });
        }
      };

      pc.ontrack = (event) => {
        const stream = event.streams[0] || new MediaStream([event.track]);
        let audioEl = remoteAudiosRef.current.get(remotePeer.peerId);
        if (!audioEl) {
          audioEl = document.createElement('audio');
          audioEl.autoplay = true;
          audioEl.setAttribute('playsinline', 'true');
          remoteAudiosRef.current.set(remotePeer.peerId, audioEl);
        }
        audioEl.muted = speakerMutedRef.current;
        audioEl.srcObject = stream;
        void audioEl.play().catch(() => {});
        updateConnectedCount();
      };

      pc.onconnectionstatechange = () => {
        updateConnectedCount();
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          offeredPeersRef.current.delete(remotePeer.peerId);
        }
      };

      pc.oniceconnectionstatechange = () => {
        updateConnectedCount();
      };

      peerConnectionsRef.current.set(remotePeer.peerId, pc);
      return pc;
    },
    [sendSignal, updateConnectedCount]
  );

  // Publish / update local peer presence in Firestore + periodic 25s heartbeat
  useEffect(() => {
    if (!roomDocReady || !firebaseAuthUid || !myPeerId || !auth.currentUser) return;

    const publishPresence = () => {
      if (!auth.currentUser) return;
      void setDoc(
        doc(db, 'rooms', room.id, 'voicePeers', myPeerId),
        {
          peerId: myPeerId,
          roomId: room.id,
          authUid: firebaseAuthUid,
          yamiUid: user.uid,
          name: user.name.slice(0, 60),
          seatNumber: isSeated ? Math.min(16, Math.max(1, seatNumber)) : 0,
          onMic: isSeated && micStatus === 'active',
          isMuted,
          isSpeaking: isSeated && !isMuted && isSpeakingLocally,
          heartbeatMs: Date.now(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ).catch((err) => {
        console.warn('Voice peer sync warning:', err);
      });
    };

    publishPresence();
    const hbInterval = window.setInterval(publishPresence, 25_000);
    return () => window.clearInterval(hbInterval);
  }, [
    roomDocReady,
    firebaseAuthUid,
    myPeerId,
    room.id,
    user.uid,
    user.name,
    isSeated,
    seatNumber,
    micStatus,
    isMuted,
    isSpeakingLocally,
  ]);

  // Subscribe to voicePeers & voiceSignals in Firestore
  useEffect(() => {
    if (!roomDocReady || !firebaseAuthUid || !myPeerId || !auth.currentUser) return;

    const unsubPeers = onSnapshot(
      collection(db, 'rooms', room.id, 'voicePeers'),
      (snap) => {
        const nowMs = Date.now();
        const activePeers: FirebaseVoicePeer[] = [];
        const nextMap = new Map<string, FirebaseVoicePeer>();

        snap.docs.forEach((docSnap) => {
          const data = docSnap.data();
          const hb = typeof data.heartbeatMs === 'number' ? data.heartbeatMs : undefined;
          if (hb !== undefined && nowMs - hb > 65_000) {
            return;
          }
          const peer: FirebaseVoicePeer = {
            peerId: String(data.peerId || docSnap.id),
            roomId: String(data.roomId || room.id),
            authUid: String(data.authUid || ''),
            yamiUid: String(data.yamiUid || ''),
            name: String(data.name || 'Speaker'),
            seatNumber: typeof data.seatNumber === 'number' ? data.seatNumber : 0,
            onMic: Boolean(data.onMic),
            isMuted: Boolean(data.isMuted),
            isSpeaking: Boolean(data.isSpeaking),
            heartbeatMs: hb,
          };
          if (peer.peerId !== myPeerId && peer.authUid) {
            activePeers.push(peer);
            nextMap.set(peer.peerId, peer);
          }
        });

        remotePeersMapRef.current = nextMap;
        setRemotePeers(activePeers);

        // Close stale peer connections for peers who left
        peerConnectionsRef.current.forEach((pc, peerId) => {
          if (!nextMap.has(peerId)) {
            pc.close();
            peerConnectionsRef.current.delete(peerId);
            offeredPeersRef.current.delete(peerId);
            const audioEl = remoteAudiosRef.current.get(peerId);
            if (audioEl) {
              audioEl.srcObject = null;
              remoteAudiosRef.current.delete(peerId);
            }
          }
        });

        // Deterministic offerer: lexicographically smaller peerId initiates WebRTC offer
        activePeers.forEach((remotePeer) => {
          const pc = getOrCreatePeerConnection(remotePeer);
          if (myPeerId < remotePeer.peerId && !offeredPeersRef.current.has(remotePeer.peerId)) {
            offeredPeersRef.current.add(remotePeer.peerId);
            void (async () => {
              try {
                const offer = await pc.createOffer({ offerToReceiveAudio: true });
                await pc.setLocalDescription(offer);
                if (offer.sdp) {
                  await sendSignal(remotePeer, 'offer', {
                    sdpType: offer.type,
                    sdp: offer.sdp,
                  });
                }
              } catch (err) {
                offeredPeersRef.current.delete(remotePeer.peerId);
                console.warn('WebRTC offer error:', err);
              }
            })();
          }
        });

        updateConnectedCount();
      },
      (err) => {
        console.warn('Voice peers listener warning:', err.message);
      }
    );

    const signalsQuery = query(
      collection(db, 'rooms', room.id, 'voiceSignals'),
      where('toAuthUid', '==', firebaseAuthUid)
    );

    const unsubSignals = onSnapshot(
      signalsQuery,
      (snap) => {
        snap.docs.forEach((docSnap) => {
          if (processedSignalIdsRef.current.has(docSnap.id)) return;
          processedSignalIdsRef.current.add(docSnap.id);

          const data = docSnap.data();
          const fromPeerId = String(data.fromPeerId || '');
          const fromAuthUid = String(data.fromAuthUid || '');
          const kind = String(data.kind || '');

          if (!fromPeerId || !fromAuthUid || fromPeerId === myPeerId) return;

          const remotePeer: FirebaseVoicePeer = remotePeersMapRef.current.get(fromPeerId) || {
            peerId: fromPeerId,
            roomId: room.id,
            authUid: fromAuthUid,
            yamiUid: '',
            name: 'Speaker',
            seatNumber: 0,
            onMic: true,
            isMuted: false,
            isSpeaking: false,
          };

          const pc = getOrCreatePeerConnection(remotePeer);

          void (async () => {
            try {
              if (kind === 'offer' && typeof data.sdp === 'string') {
                await pc.setRemoteDescription(
                  new RTCSessionDescription({
                    type: (data.sdpType as RTCSdpType) || 'offer',
                    sdp: data.sdp,
                  })
                );
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                if (answer.sdp) {
                  await sendSignal(remotePeer, 'answer', {
                    sdpType: answer.type,
                    sdp: answer.sdp,
                  });
                }
                const queued = pendingIceRef.current.get(fromPeerId) || [];
                for (const cand of queued) {
                  await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
                }
                pendingIceRef.current.delete(fromPeerId);
              } else if (kind === 'answer' && typeof data.sdp === 'string') {
                if (pc.signalingState === 'have-local-offer') {
                  await pc.setRemoteDescription(
                    new RTCSessionDescription({
                      type: (data.sdpType as RTCSdpType) || 'answer',
                      sdp: data.sdp,
                    })
                  );
                  const queued = pendingIceRef.current.get(fromPeerId) || [];
                  for (const cand of queued) {
                    await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
                  }
                  pendingIceRef.current.delete(fromPeerId);
                }
              } else if (kind === 'candidate' && typeof data.candidate === 'string') {
                const candidateInit: RTCIceCandidateInit = {
                  candidate: data.candidate,
                  sdpMid: typeof data.sdpMid === 'string' ? data.sdpMid : undefined,
                  sdpMLineIndex:
                    typeof data.sdpMLineIndex === 'number' ? data.sdpMLineIndex : undefined,
                };
                if (pc.remoteDescription) {
                  await pc.addIceCandidate(new RTCIceCandidate(candidateInit)).catch(() => {});
                } else {
                  const arr = pendingIceRef.current.get(fromPeerId) || [];
                  arr.push(candidateInit);
                  pendingIceRef.current.set(fromPeerId, arr);
                }
              }
            } catch (err) {
              console.warn('Voice signal handle warning:', err);
            } finally {
              void deleteDoc(doc(db, 'rooms', room.id, 'voiceSignals', docSnap.id)).catch(() => {});
            }
          })();
        });
      },
      (err) => {
        console.warn('Voice signals listener warning:', err.message);
      }
    );

    return () => {
      unsubPeers();
      unsubSignals();
      if (auth.currentUser) {
        void deleteDoc(doc(db, 'rooms', room.id, 'voicePeers', myPeerId)).catch(() => {});
      }
      peerConnectionsRef.current.forEach((pc) => pc.close());
      peerConnectionsRef.current.clear();
      remoteAudiosRef.current.forEach((audioEl) => {
        audioEl.srcObject = null;
      });
      remoteAudiosRef.current.clear();
      offeredPeersRef.current.clear();
      pendingIceRef.current.clear();
      processedSignalIdsRef.current.clear();
      setConnectedAudioCount(0);
    };
  }, [
    roomDocReady,
    firebaseAuthUid,
    myPeerId,
    room.id,
    getOrCreatePeerConnection,
    sendSignal,
    updateConnectedCount,
  ]);

  // Cleanup local mic stream when leaving room view
  useEffect(() => {
    return () => {
      stopLocalMic();
    };
  }, [stopLocalMic]);

  const speakingPeerUids = new Set<string>();
  if (isSeated && !isMuted && isSpeakingLocally) {
    speakingPeerUids.add(user.uid);
  }
  remotePeers.forEach((p) => {
    if (p.onMic && !p.isMuted && p.isSpeaking && p.yamiUid) {
      speakingPeerUids.add(p.yamiUid);
    }
  });

  return {
    micStatus,
    micPermissionState,
    micError,
    isEmbeddedIframe,
    micLevel,
    isSpeakingLocally,
    remotePeers,
    connectedAudioCount,
    speakingPeerUids,
    voiceEffect,
    setVoiceEffect,
    monitorSelf,
    setMonitorSelf,
    enableMic,
    stopLocalMic,
    clearMicError,
  };
}
