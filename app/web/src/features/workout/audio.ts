export const tones = {
  soft: 'Campana suave',
  clear: 'Toque claro',
  deep: 'Pulso grave',
} as const;

export type Tone = keyof typeof tones | 'custom';
export type CustomAudio = { name: string; buffer: AudioBuffer };

const presets = {
  soft: { frequency: 660, duration: 0.8, volume: 0.11 },
  clear: { frequency: 880, duration: 0.38, volume: 0.08 },
  deep: { frequency: 330, duration: 0.6, volume: 0.15 },
};

export class AlertAudio {
  private context?: AudioContext;
  private sources: AudioScheduledSourceNode[] = [];
  private playRequest = 0;

  async unlock() {
    this.context ??= new AudioContext();
    if (this.context.state !== 'running') await this.context.resume();
    return this.context;
  }

  async decode(file: File): Promise<CustomAudio> {
    if (file.size > 10 * 1024 * 1024) throw new Error('El archivo debe pesar máximo 10 MB.');
    const context = await this.unlock();
    let buffer: AudioBuffer;
    try {
      buffer = await context.decodeAudioData(await file.arrayBuffer());
    } catch {
      throw new Error('No se pudo leer el audio. Prueba con un archivo MP3, WAV u OGG.');
    }
    if (buffer.duration > 3) throw new Error('El audio debe durar máximo 3 segundos.');
    return { name: file.name, buffer };
  }

  stop() {
    this.playRequest += 1;
    for (const source of this.sources) source.stop();
    this.sources = [];
  }

  async play(tone: Tone, custom: CustomAudio | null, repeats: number) {
    this.stop();
    const request = this.playRequest;
    const context = await this.unlock();
    if (request !== this.playRequest) return;

    let start = context.currentTime + 0.02;
    for (let index = 0; index < repeats; index += 1) {
      if (tone === 'custom' && custom) {
        const source = context.createBufferSource();
        source.buffer = custom.buffer;
        source.connect(context.destination);
        source.start(start);
        this.track(source);
        start += custom.buffer.duration + 0.3;
      } else {
        const preset = presets[tone === 'custom' ? 'soft' : tone];
        const source = context.createOscillator();
        const gain = context.createGain();
        source.frequency.value = preset.frequency;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(preset.volume, start + 0.045);
        gain.gain.exponentialRampToValueAtTime(0.001, start + preset.duration);
        source.connect(gain).connect(context.destination);
        source.start(start);
        source.stop(start + preset.duration);
        this.track(source);
        start += preset.duration + 0.3;
      }
    }
  }

  private track(source: AudioScheduledSourceNode) {
    this.sources.push(source);
    source.onended = () => {
      source.disconnect();
      this.sources = this.sources.filter((current) => current !== source);
    };
  }
}
