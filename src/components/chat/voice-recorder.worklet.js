class VoiceRecorder extends AudioWorkletProcessor {
  samples = new Uint8Array(80000);
  length = 0;
  sum = 0;
  count = 0;
  phase = 0;

  constructor() {
    super();
    this.port.onmessage = () => this.finish();
  }

  finish() {
    if (!this.samples) return;
    const audio = this.samples.slice(0, this.length);
    this.samples = null;
    this.port.postMessage(audio, [audio.buffer]);
  }

  process(inputs) {
    if (!this.samples) return false;
    const input = inputs[0]?.[0];
    if (!input) return true;
    for (const sample of input) {
      this.sum += sample;
      this.count++;
      this.phase += 8000;
      if (this.phase < sampleRate) continue;
      this.phase -= sampleRate;
      this.samples[this.length++] = Math.round((Math.max(-1, Math.min(1, this.sum / this.count)) + 1) * 127.5);
      this.sum = 0;
      this.count = 0;
      if (this.length === this.samples.length) {
        this.finish();
        return false;
      }
    }
    return true;
  }
}

registerProcessor("voice-recorder", VoiceRecorder);
