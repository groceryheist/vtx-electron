// AudioWorklet that batches the 128-frame render quanta into ~46 ms frames
// (2048 samples at 44.1 kHz), matching the original WaveIn buffer size.
class CaptureProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.frameSize = options?.processorOptions?.frameSize ?? 2048;
    this.buffer = new Float32Array(this.frameSize);
    this.fill = 0;
  }

  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel) return true;
    let offset = 0;
    while (offset < channel.length) {
      const take = Math.min(channel.length - offset, this.frameSize - this.fill);
      this.buffer.set(channel.subarray(offset, offset + take), this.fill);
      this.fill += take;
      offset += take;
      if (this.fill === this.frameSize) {
        const out = this.buffer;
        this.buffer = new Float32Array(this.frameSize);
        this.fill = 0;
        this.port.postMessage(out, [out.buffer]);
      }
    }
    return true;
  }
}

registerProcessor('vtx-capture', CaptureProcessor);
