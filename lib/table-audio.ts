export type TableCue = 'deal' | 'card' | 'hand' | 'chip' | 'exchange' | 'stolen' | 'turn' | 'success' | 'alarm' | 'finalAlarm' | 'chipStack'

export type ChipCue = { cue: 'chip' | 'exchange' | 'stolen'; remote: boolean }

const SAMPLE_RATE = 24_000
const MASTER_GAIN = 0.21
const CHIP_SPACING = 0.055
const MAX_CHIP_DELAY = 0.25

type Layer = {
  at: number
  level: number
  decay: number
  attack: number
  tone?: number
  endTone?: number
  grain?: number
}

function grain(at: number, level: number, decay: number, color: number, attack = 0.003): Layer {
  return { at, level, decay, attack, grain: color }
}

function resonance(at: number, level: number, decay: number, tone: number, endTone = tone, attack = 0.005): Layer {
  return { at, level, decay, attack, tone, endTone }
}

function chip(at: number, level: number, pitch = 1): Layer[] {
  return [
    grain(at, level * 0.46, 0.008, 0.28),
    resonance(at, level * 0.73, 0.018, 510 * pitch),
    resonance(at, level * 0.32, 0.013, 1390 * pitch),
    resonance(at, level * 0.13, 0.009, 2160 * pitch),
  ]
}

const latch = (at: number, level: number) => [
  grain(at, level * 0.48, 0.022, 0.16),
  resonance(at, level, 0.038, 265, 172, 0.012),
  resonance(at + 0.028, level * 0.30, 0.031, 710, 620),
]

const warning = [
  ...latch(0.012, 0.32),
  resonance(0.06, 0.4, 0.084, 330, 225, 0.035),
  resonance(0.075, 0.19, 0.078, 495, 361, 0.03),
  resonance(0.225, 0.22, 0.058, 240, 198, 0.023),
]

const sounds: Record<TableCue, { duration: number; layers: Layer[] }> = {
  deal: {
    duration: 0.29,
    layers: [
      grain(0, 0.43, 0.067, 0.33, 0.027),
      grain(0.018, 0.19, 0.025, 0.48), grain(0.053, 0.26, 0.021, 0.53),
      grain(0.089, 0.27, 0.026, 0.41), grain(0.131, 0.34, 0.028, 0.34),
      resonance(0.143, 0.40, 0.038, 230, 150, 0.01),
    ],
  },
  card: {
    duration: 0.145,
    layers: [grain(0, 0.46, 0.036, 0.46, 0.016), grain(0.041, 0.33, 0.017, 0.35), resonance(0.043, 0.39, 0.019, 282, 181)],
  },
  hand: {
    duration: 0.19,
    layers: [
      grain(0, 0.47, 0.034, 0.53, 0.018), grain(0.036, 0.31, 0.018, 0.40),
      grain(0.078, 0.29, 0.012, 0.32), resonance(0.079, 0.46, 0.028, 305, 184),
    ],
  },
  chip: { duration: 0.09, layers: chip(0, 0.59) },
  exchange: { duration: 0.125, layers: [...chip(0, 0.35, 1.09), ...chip(0.041, 0.51, 0.94)] },
  chipStack: { duration: 0.15, layers: [...chip(0, 0.33), ...chip(0.026, 0.26, 0.91), ...chip(0.058, 0.23, 1.07)] },
  stolen: {
    duration: 0.23,
    layers: [
      grain(0, 0.46, 0.068, 0.27, 0.019), resonance(0.017, 0.30, 0.061, 560, 235, 0.016),
      ...chip(0.103, 0.38, 0.77),
    ],
  },
  turn: { duration: 0.15, layers: [...chip(0, 0.21, 0.72), resonance(0.015, 0.14, 0.036, 640)] },
  success: {
    duration: 0.68,
    layers: [
      ...latch(0, 0.42),
      resonance(0.102, 0.39, 0.113, 392, 392, 0.025), resonance(0.102, 0.09, 0.056, 785),
      resonance(0.235, 0.36, 0.159, 523.25, 523.25, 0.027), resonance(0.235, 0.065, 0.076, 1047),
    ],
  },
  alarm: { duration: 0.49, layers: warning },
  finalAlarm: { duration: 0.66, layers: [...warning, ...latch(0.422, 0.44)] },
}

function renderCue(context: AudioContext, cue: TableCue) {
  const { duration, layers } = sounds[cue]
  const buffer = context.createBuffer(1, Math.ceil(duration * SAMPLE_RATE), SAMPLE_RATE)
  const samples = buffer.getChannelData(0)
  let noiseState = 271828

  for (const layer of layers) {
    const start = Math.round(layer.at * SAMPLE_RATE)
    const end = Math.min(samples.length, start + Math.ceil(layer.decay * 7 * SAMPLE_RATE))
    let phase = 0
    let filtered = 0
    for (let index = start; index < end; index++) {
      const time = (index - start) / SAMPLE_RATE
      const envelope = Math.min(1, time / layer.attack) * Math.exp(-time / layer.decay)
      let wave: number
      if (layer.grain !== undefined) {
        noiseState = (Math.imul(noiseState, 1664525) + 1013904223) >>> 0
        filtered += (noiseState / 0x80000000 - 1 - filtered) * layer.grain
        wave = filtered
      } else {
        const tone = layer.tone ?? 0
        const frequency = (layer.endTone ?? tone) + (tone - (layer.endTone ?? tone)) * Math.exp(-time / layer.decay)
        phase += 2 * Math.PI * frequency / SAMPLE_RATE
        wave = Math.sin(phase)
      }
      samples[index] += wave * layer.level * envelope
    }
  }

  const fade = Math.ceil(0.015 * SAMPLE_RATE)
  for (let index = 0; index < samples.length; index++) {
    const tail = Math.min(1, (samples.length - 1 - index) / fade)
    samples[index] = Math.tanh(samples[index] * 1.35) * tail
  }
  return buffer
}

export class TableAudio {
  private context?: AudioContext
  private master?: GainNode
  private buffers = new Map<TableCue, AudioBuffer>()
  private sources = new Set<{ source: AudioBufferSourceNode; gain: GainNode; at: number }>()
  private nextChip = 0
  private stackUntil = 0

  resume() {
    if (document.hidden) return
    try {
      if (!this.context) {
        if (typeof AudioContext === 'undefined') return
        const context = new AudioContext()
        this.context = context
        this.master = context.createGain()
        this.master.gain.value = MASTER_GAIN
        this.master.connect(context.destination)
        context.onstatechange = () => {
          if (context.state !== 'running') this.stop()
        }
      }
      if (this.context.state !== 'running') void this.context.resume().catch(() => {})
    } catch {
      // Audio availability is independent of gameplay.
    }
  }

  resumeIfStarted() {
    if (this.context) this.resume()
  }

  private get running() {
    return this.context?.state === 'running' && !document.hidden ? this.context : undefined
  }

  play(cue: TableCue, delay = 0, level = 1) {
    const context = this.running
    if (context) this.schedule(context, cue, context.currentTime + delay, level)
  }

  playChips(chips: ChipCue[]) {
    const context = this.running
    if (!context) return 0
    const now = context.currentTime
    for (const chip of chips) {
      const at = Math.max(now, this.nextChip)
      if (at <= now + MAX_CHIP_DELAY) {
        this.schedule(context, chip.cue, at, chip.remote ? 0.4 : 1)
        this.nextChip = at + CHIP_SPACING
      } else if (!chip.remote) {
        // A busy table should never bury feedback for your own chip.
        this.schedule(context, chip.cue, now, 1)
      } else if (this.stackUntil <= now) {
        this.schedule(context, 'chipStack', now + MAX_CHIP_DELAY, 0.4)
        this.stackUntil = now + MAX_CHIP_DELAY + 0.15
      }
    }
    return Math.max(0, Math.min(MAX_CHIP_DELAY, this.nextChip - now))
  }

  private schedule(context: AudioContext, cue: TableCue, at: number, level: number) {
    if (!this.master) return
    let buffer = this.buffers.get(cue)
    if (!buffer) {
      buffer = renderCue(context, cue)
      this.buffers.set(cue, buffer)
    }
    const source = context.createBufferSource()
    const gain = context.createGain()
    const voice = { source, gain, at }
    source.buffer = buffer
    gain.gain.value = level
    source.connect(gain)
    gain.connect(this.master)
    this.sources.add(voice)
    source.onended = () => {
      source.disconnect()
      gain.disconnect()
      this.sources.delete(voice)
    }
    source.start(at)
  }

  stop() {
    const context = this.context
    for (const { source, gain, at } of this.sources) {
      if (context?.state === 'running' && at <= context.currentTime && !document.hidden) {
        gain.gain.setTargetAtTime(0, context.currentTime, 0.003)
        source.stop(context.currentTime + 0.015)
      } else {
        gain.disconnect()
        source.stop()
      }
    }
    this.sources.clear()
    this.nextChip = 0
    this.stackUntil = 0
  }

  close() {
    this.stop()
    const context = this.context
    this.context = undefined
    this.master = undefined
    this.buffers.clear()
    if (context) {
      context.onstatechange = null
      void context.close().catch(() => {})
    }
  }
}
