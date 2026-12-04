/** Reusable radix-2 FFT with a Hann window and coherent-gain normalization. */
export class FFT {
  private re: Float32Array
  private im: Float32Array
  private rev: Uint32Array
  private win: Float32Array
  private cos: Float32Array
  private sin: Float32Array
  readonly magnitudes: Float32Array
  constructor(readonly size = 2048) {
    if (size < 2 || (size & (size - 1)) !== 0)
      throw new Error('FFT size must be a power of two')
    this.re = new Float32Array(size)
    this.im = new Float32Array(size)
    this.rev = new Uint32Array(size)
    this.win = Float32Array.from(
      { length: size },
      (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1)),
    )
    this.cos = Float32Array.from({ length: size / 2 }, (_, i) =>
      Math.cos((-2 * Math.PI * i) / size),
    )
    this.sin = Float32Array.from(this.cos, (_, i) =>
      Math.sin((-2 * Math.PI * i) / size),
    )
    this.magnitudes = new Float32Array(size / 2)
    for (let i = 1; i < size; i++)
      this.rev[i] = (this.rev[i >> 1] >> 1) | ((i & 1) * (size >> 1))
  }
  transform(data: Float32Array) {
    const { size, re, im } = this
    im.fill(0)
    for (let i = 0; i < size; i++) re[this.rev[i]] = data[i] * this.win[i]
    for (let len = 2; len <= size; len *= 2) {
      const half = len / 2,
        step = size / len
      for (let start = 0; start < size; start += len)
        for (let j = 0; j < half; j++) {
          const lo = start + j,
            hi = lo + half,
            c = this.cos[j * step],
            s = this.sin[j * step],
            r = c * re[hi] - s * im[hi],
            m = s * re[hi] + c * im[hi]
          re[hi] = re[lo] - r
          im[hi] = im[lo] - m
          re[lo] += r
          im[lo] += m
        }
    }
    for (let i = 0; i < size / 2; i++)
      this.magnitudes[i] = (Math.hypot(re[i], im[i]) * 4) / size
    return this.magnitudes
  }
}
