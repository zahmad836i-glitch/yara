export type VoiceEffectId = 'normal' | 'helium' | 'deep' | 'echo' | 'robot' | 'radio';

export interface VoiceEffectPreset {
  id: VoiceEffectId;
  name: string;
  emoji: string;
  tagline: string;
  accentClass: string;
}

export const VOICE_EFFECT_PRESETS: VoiceEffectPreset[] = [
  {
    id: 'normal',
    name: 'Original',
    emoji: '🎙️',
    tagline: 'Natural crystal voice',
    accentClass: 'from-slate-500/25 to-slate-700/25 border-white/20',
  },
  {
    id: 'helium',
    name: 'Helium',
    emoji: '🎈',
    tagline: 'High squeaky chipmunk',
    accentClass: 'from-pink-500/30 to-fuchsia-500/25 border-pink-400/50',
  },
  {
    id: 'deep',
    name: 'Deep Bass',
    emoji: '🦁',
    tagline: 'Heavy bold boss tone',
    accentClass: 'from-amber-500/30 to-orange-600/25 border-amber-400/50',
  },
  {
    id: 'echo',
    name: 'Concert Echo',
    emoji: '🏟️',
    tagline: 'Wide studio hall echo',
    accentClass: 'from-cyan-500/30 to-blue-600/25 border-cyan-400/50',
  },
  {
    id: 'robot',
    name: 'Cyber Robot',
    emoji: '🤖',
    tagline: 'Futuristic synth voice',
    accentClass: 'from-violet-500/30 to-indigo-600/25 border-violet-400/50',
  },
  {
    id: 'radio',
    name: 'FM Radio',
    emoji: '📻',
    tagline: 'Crisp retro broadcast',
    accentClass: 'from-emerald-500/30 to-teal-600/25 border-emerald-400/50',
  },
];

export function getVoiceEffectPreset(id: VoiceEffectId): VoiceEffectPreset {
  return VOICE_EFFECT_PRESETS.find((preset) => preset.id === id) || VOICE_EFFECT_PRESETS[0];
}

export interface VoiceEffectPipeline {
  outputStream: MediaStream;
  analyser: AnalyserNode;
  applyEffect: (effectId: VoiceEffectId) => void;
  setMonitorSelf: (enabled: boolean) => void;
  dispose: () => void;
}

function makeSoftClipCurve(drive = 3.5): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = Math.tanh(x * drive) / Math.tanh(drive);
  }
  return curve;
}

interface ActiveChainNodes {
  nodes: AudioNode[];
  sources: Array<AudioBufferSourceNode | OscillatorNode>;
}

/**
 * Dual-tap crossfaded Hann-window Doppler delay pitch shifter.
 * Runs 100% on the native Web Audio thread with zero CSP issues or clicks.
 */
function buildPitchShifterChain(
  ctx: AudioContext,
  input: AudioNode,
  output: AudioNode,
  pitchRatio: number,
  sweepSec = 0.08
): ActiveChainNodes {
  const nodes: AudioNode[] = [];
  const sources: Array<AudioBufferSourceNode | OscillatorNode> = [];

  const rate = Math.max(0.05, Math.abs(1 - pitchRatio));
  const periodSec = sweepSec / rate;
  const numSamples = Math.max(256, Math.round(ctx.sampleRate * periodSec));
  const pitchUp = pitchRatio > 1;

  const startAt = ctx.currentTime + 0.01;

  for (let tap = 0; tap < 2; tap++) {
    const phaseOffset = tap === 0 ? 0 : 0.5;

    const delayBuffer = ctx.createBuffer(1, numSamples, ctx.sampleRate);
    const delayData = delayBuffer.getChannelData(0);
    const gainBuffer = ctx.createBuffer(1, numSamples, ctx.sampleRate);
    const gainData = gainBuffer.getChannelData(0);

    for (let i = 0; i < numSamples; i++) {
      const phase = (i / numSamples + phaseOffset) % 1;
      delayData[i] = pitchUp
        ? 0.005 + sweepSec * (1 - phase)
        : 0.005 + sweepSec * phase;
      const w = Math.sin(Math.PI * phase);
      gainData[i] = w * w;
    }

    const delayNode = ctx.createDelay(0.5);
    delayNode.delayTime.value = 0;

    const gainNode = ctx.createGain();
    gainNode.gain.value = 0;

    const delayLfo = ctx.createBufferSource();
    delayLfo.buffer = delayBuffer;
    delayLfo.loop = true;

    const gainLfo = ctx.createBufferSource();
    gainLfo.buffer = gainBuffer;
    gainLfo.loop = true;

    delayLfo.connect(delayNode.delayTime);
    gainLfo.connect(gainNode.gain);

    input.connect(delayNode);
    delayNode.connect(gainNode);
    gainNode.connect(output);

    delayLfo.start(startAt);
    gainLfo.start(startAt);

    nodes.push(delayNode, gainNode, delayLfo, gainLfo);
    sources.push(delayLfo, gainLfo);
  }

  return { nodes, sources };
}

export function createVoiceEffectPipeline(
  ctx: AudioContext,
  rawStream: MediaStream
): VoiceEffectPipeline {
  const source = ctx.createMediaStreamSource(rawStream);
  const effectOutput = ctx.createGain();
  effectOutput.gain.value = 1;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -16;
  compressor.knee.value = 14;
  compressor.ratio.value = 5;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.16;

  const masterGain = ctx.createGain();
  masterGain.gain.value = 1.05;

  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.65;

  const destination = ctx.createMediaStreamDestination();

  const monitorGain = ctx.createGain();
  monitorGain.gain.value = 0;

  effectOutput.connect(compressor);
  compressor.connect(masterGain);
  masterGain.connect(analyser);
  masterGain.connect(destination);
  masterGain.connect(monitorGain);
  monitorGain.connect(ctx.destination);

  let activeChain: ActiveChainNodes = { nodes: [], sources: [] };
  let disposed = false;

  const clearActiveChain = () => {
    try {
      source.disconnect();
    } catch {
      // ignore if already disconnected
    }
    activeChain.sources.forEach((src) => {
      try {
        src.stop();
      } catch {
        // ignore if already stopped
      }
      try {
        src.disconnect();
      } catch {
        // ignore
      }
    });
    activeChain.nodes.forEach((node) => {
      try {
        node.disconnect();
      } catch {
        // ignore
      }
    });
    activeChain = { nodes: [], sources: [] };
  };

  const applyEffect = (effectId: VoiceEffectId) => {
    if (disposed) return;
    clearActiveChain();

    if (effectId === 'normal') {
      const pass = ctx.createGain();
      pass.gain.value = 1;
      source.connect(pass);
      pass.connect(effectOutput);
      activeChain = { nodes: [pass], sources: [] };
      return;
    }

    if (effectId === 'helium') {
      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = 150;

      const brightShelf = ctx.createBiquadFilter();
      brightShelf.type = 'highshelf';
      brightShelf.frequency.value = 2100;
      brightShelf.gain.value = 4.5;

      const mixGain = ctx.createGain();
      mixGain.gain.value = 1.15;

      source.connect(highpass);
      const shifter = buildPitchShifterChain(ctx, highpass, brightShelf, 1.48, 0.075);
      brightShelf.connect(mixGain);
      mixGain.connect(effectOutput);

      activeChain = {
        nodes: [highpass, brightShelf, mixGain, ...shifter.nodes],
        sources: shifter.sources,
      };
      return;
    }

    if (effectId === 'deep') {
      const bassShelf = ctx.createBiquadFilter();
      bassShelf.type = 'lowshelf';
      bassShelf.frequency.value = 230;
      bassShelf.gain.value = 6.5;

      const warmLowpass = ctx.createBiquadFilter();
      warmLowpass.type = 'lowpass';
      warmLowpass.frequency.value = 3400;

      const mixGain = ctx.createGain();
      mixGain.gain.value = 1.2;

      const shifter = buildPitchShifterChain(ctx, source, bassShelf, 0.72, 0.085);
      bassShelf.connect(warmLowpass);
      warmLowpass.connect(mixGain);
      mixGain.connect(effectOutput);

      activeChain = {
        nodes: [bassShelf, warmLowpass, mixGain, ...shifter.nodes],
        sources: shifter.sources,
      };
      return;
    }

    if (effectId === 'echo') {
      const dryGain = ctx.createGain();
      dryGain.gain.value = 0.88;

      const preFilter = ctx.createBiquadFilter();
      preFilter.type = 'highpass';
      preFilter.frequency.value = 180;

      const mainDelay = ctx.createDelay(1.0);
      mainDelay.delayTime.value = 0.23;

      const echoTone = ctx.createBiquadFilter();
      echoTone.type = 'lowpass';
      echoTone.frequency.value = 2500;

      const feedback = ctx.createGain();
      feedback.gain.value = 0.44;

      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.62;

      const slapDelay = ctx.createDelay(0.5);
      slapDelay.delayTime.value = 0.11;
      const slapGain = ctx.createGain();
      slapGain.gain.value = 0.28;

      source.connect(dryGain);
      dryGain.connect(effectOutput);

      source.connect(preFilter);
      preFilter.connect(mainDelay);
      mainDelay.connect(echoTone);
      echoTone.connect(feedback);
      feedback.connect(mainDelay);
      echoTone.connect(wetGain);
      wetGain.connect(effectOutput);

      preFilter.connect(slapDelay);
      slapDelay.connect(slapGain);
      slapGain.connect(effectOutput);

      activeChain = {
        nodes: [
          dryGain,
          preFilter,
          mainDelay,
          echoTone,
          feedback,
          wetGain,
          slapDelay,
          slapGain,
        ],
        sources: [],
      };
      return;
    }

    if (effectId === 'robot') {
      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.value = 1150;
      bandpass.Q.value = 0.65;

      const ringVca = ctx.createGain();
      ringVca.gain.value = 0.35;

      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 54;

      const oscDepth = ctx.createGain();
      oscDepth.gain.value = 0.65;

      const shaper = ctx.createWaveShaper();
      shaper.curve = makeSoftClipCurve(4.0);
      shaper.oversample = '2x';

      const robotMix = ctx.createGain();
      robotMix.gain.value = 1.05;

      // Keep crisp high consonants slightly audible so speech stays intelligible
      const clarityHp = ctx.createBiquadFilter();
      clarityHp.type = 'highpass';
      clarityHp.frequency.value = 1900;
      const clarityGain = ctx.createGain();
      clarityGain.gain.value = 0.22;

      osc.connect(oscDepth);
      oscDepth.connect(ringVca.gain);
      osc.start(ctx.currentTime);

      source.connect(bandpass);
      bandpass.connect(ringVca);
      ringVca.connect(shaper);
      shaper.connect(robotMix);
      robotMix.connect(effectOutput);

      source.connect(clarityHp);
      clarityHp.connect(clarityGain);
      clarityGain.connect(effectOutput);

      activeChain = {
        nodes: [bandpass, ringVca, osc, oscDepth, shaper, robotMix, clarityHp, clarityGain],
        sources: [osc],
      };
      return;
    }

    // 'radio' preset
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 460;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2550;
    lp.Q.value = 2.2;

    const midPeak = ctx.createBiquadFilter();
    midPeak.type = 'peaking';
    midPeak.frequency.value = 1550;
    midPeak.Q.value = 1.6;
    midPeak.gain.value = 5.5;

    const shaper = ctx.createWaveShaper();
    shaper.curve = makeSoftClipCurve(2.8);
    shaper.oversample = '2x';

    const radioGain = ctx.createGain();
    radioGain.gain.value = 1.05;

    source.connect(hp);
    hp.connect(lp);
    lp.connect(midPeak);
    midPeak.connect(shaper);
    shaper.connect(radioGain);
    radioGain.connect(effectOutput);

    activeChain = {
      nodes: [hp, lp, midPeak, shaper, radioGain],
      sources: [],
    };
  };

  applyEffect('normal');

  return {
    outputStream: destination.stream,
    analyser,
    applyEffect,
    setMonitorSelf: (enabled: boolean) => {
      if (disposed) return;
      monitorGain.gain.setTargetAtTime(enabled ? 0.65 : 0, ctx.currentTime, 0.02);
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      clearActiveChain();
      try {
        effectOutput.disconnect();
        compressor.disconnect();
        masterGain.disconnect();
        analyser.disconnect();
        destination.disconnect();
        monitorGain.disconnect();
      } catch {
        // ignore cleanup errors
      }
    },
  };
}
