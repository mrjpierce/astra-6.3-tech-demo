// The short loops run at different rates, independently of the animation clock.
// All sound generation after initialization stays on the Web Audio graph.
const rate = 24000

function noiseBuffer(ctx) {
  const buffer = ctx.createBuffer(2, rate * 9, rate)
  const left = buffer.getChannelData(0), right = buffer.getChannelData(1)
  for (let i = 0; i < left.length; ++i) {
    const common = Math.random() - .5
    left[i] = common + Math.random() - .5
    right[i] = common + Math.random() - .5
  }
  return buffer
}

// Individual impacts on the water and metalwork. A short broadband attack
// excites a damped, slightly rising tone, with larger drops ringing lower.
function dropBuffer(ctx) {
  const buffer = ctx.createBuffer(2, Math.floor(rate * 17.43), rate)
  const left = buffer.getChannelData(0), right = buffer.getChannelData(1)
  for (let j = 0; j < 1280; ++j) {
    const start = Math.floor(Math.random() * buffer.length)
    const size = Math.random() ** 8
    const pan = Math.random(), l = Math.sqrt(1-pan), r = Math.sqrt(pan)
    const w = 2 * Math.PI * (880 + 3600 * Math.random()) / ((1 + size) * rate)
    const decay = Math.exp(-1 / (rate * (.003 + .008 * size)))
    for (let i = 0, env = .16 + size; env > .001; ++i, env *= decay) {
      const k = (start + i) % buffer.length
      const splash = Math.random() - .5 + .4 * Math.sin(i * w * (1 + i * .00026))
      const v = env * Math.min(i / 9, 1) * splash
      left[k] += l * v
      right[k] += r * v
    }
  }
  return buffer
}

export class HarborAudio {
  constructor() {
    this.rain = this.wind = 1
    this.enabled = false
  }

  async setEnabled(on) {
    clearTimeout(this.sleep)
    this.enabled = on
    if (on) {
      if (!this.ctx) {
        const Audio = window.AudioContext || window.webkitAudioContext
        this.ctx = new Audio()
        this.build()
      }
      await this.ctx.resume()
      if (this.enabled) this.master.gain.setTargetAtTime(.84, this.ctx.currentTime, .22)
    } else if (this.ctx) {
      this.master.gain.setTargetAtTime(0, this.ctx.currentTime, .045)
      this.sleep = setTimeout(() => {
        if (!this.enabled && this.ctx.state === 'running') this.ctx.suspend()
      }, 460)
    }
  }

  update(rain, wind) {
    this.rain = rain
    this.wind = wind
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.shower.gain.setTargetAtTime(.062 * Math.sqrt(rain), t, .28)
    this.drops.gain.setTargetAtTime(.108 * Math.sqrt(rain), t, .24)
    this.sea.gain.setTargetAtTime(.26 + .17 * wind, t, .64)
    this.foam.gain.setTargetAtTime(.044 + .065 * wind, t, .5)
    this.gust.gain.setTargetAtTime(.19 * wind, t, .5)
  }

  build() {
    const ctx = this.ctx, noise = noiseBuffer(ctx)
    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(ctx.destination)

    // Each band has a separate slow envelope. Weather controls scale these
    // envelopes, so turning down the wind also removes its fluctuations.
    const layer = (buffer, speed, low, high, sway, depth) => {
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.playbackRate.value = speed
      let end = source
      for (const [type, hz] of [['highpass',low], ['lowpass',high]]) {
        const filter = ctx.createBiquadFilter()
        filter.type = type
        filter.frequency.value = hz
        filter.Q.value = -3
        end = end.connect(filter)
      }
      const lfo = ctx.createOscillator(), amount = ctx.createGain()
      lfo.frequency.value = sway
      amount.gain.value = depth
      const swell = end.connect(ctx.createGain())
      lfo.connect(amount).connect(swell.gain)
      const volume = swell.connect(ctx.createGain())
      volume.gain.value = 0
      volume.connect(this.master)
      source.start(0, Math.random() * buffer.duration)
      lfo.start()
      return volume
    }
    this.shower = layer(noise, 1, 340, 6200, .135, .08)
    this.drops = layer(dropBuffer(ctx), 1, 440, 8000, .072, .15)
    this.sea = layer(noise, .81, 43, 205, .125, .28)
    this.foam = layer(noise, .62, 210, 1290, .173, .49)
    this.gust = layer(noise, .94, 360, 445, .068, .64)
    this.update(this.rain, this.wind)
    this.horn(ctx.currentTime + 14)
  }

  // A low ship's horn, followed by a quieter return from across the basin.
  // Scheduling from onended keeps its interval tied to the running audio clock.
  horn(start) {
    const ctx = this.ctx
    const wave = ctx.createPeriodicWave(new Float32Array(6),
      new Float32Array([0, 1, .62, .29, .11, .042]))
    const duration = 1.8 + Math.random() * 1.5
    let last
    for (const [delay, pan, gain] of [[0, .32, .055], [.63, -.48, .019]]) {
      const t = start + delay
      const envelope = ctx.createGain(), position = ctx.createStereoPanner()
      position.pan.value = pan
      envelope.gain.setValueAtTime(0, t)
      envelope.gain.linearRampToValueAtTime(gain, t + .65)
      envelope.gain.linearRampToValueAtTime(gain * .83, t + duration)
      envelope.gain.exponentialRampToValueAtTime(.00002, t + duration + 2.6)
      envelope.connect(position).connect(this.master)
      for (const f of [108.3, 163.6]) {
        const tone = ctx.createOscillator()
        tone.setPeriodicWave(wave)
        tone.frequency.setValueAtTime(f - 2.2, t)
        tone.frequency.setTargetAtTime(f, t, .16)
        tone.frequency.setTargetAtTime(f - 1.2, t + duration, .26)
        tone.connect(envelope)
        tone.start(t)
        tone.stop(t + duration + 2.65)
        last = tone
      }
    }
    last.onended = () => this.horn(ctx.currentTime + 42 + Math.random() * 36)
  }
}
