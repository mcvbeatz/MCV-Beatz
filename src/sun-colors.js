// The three body weights can feather together. Hair has exclusive pixels,
// encoded as (255,255,weight), a combination impossible for body weights.
export function sunFramePixels(source, mask, width, frame, choices) {
  const result = source.slice();
  const targets = choices.map(choice => {
    if (!choice?.color) return null;
    const [r, g, b] = [1, 3, 5].map(i => parseInt(choice.color.slice(i, i + 2), 16));
    return { rgb: [r, g, b], luma: .2126*r + .7152*g + .0722*b };
  });
  const whiteHeat = choices[0]?.tone === 'white';
  for (let y = 0; y < frame.h; y++) {
    let m = ((frame.y + y) * width + frame.x) * 3;
    let p = y * frame.w * 4;
    for (let x = 0; x < frame.w; x++, m += 3, p += 4) {
      if (!source[p + 3]) continue;
      const hair = mask[m] === 255 && mask[m + 1] === 255;
      const r = source[p], g = source[p + 1], b = source[p + 2];
      const lum = .2126*r + .7152*g + .0722*b;
      let red = r, green = g, blue = b;
      for (let i = hair ? 3 : 0; i < (hair ? 4 : 3); i++) {
        const target = targets[i];
        const weight = mask[m + (hair ? 2 : i)] / 255;
        if (!target || !weight) continue;
        // Always blend against the original, never the previous selection.
        if (i === 0 && whiteHeat) {
          const v = 255 * ((.76 * Math.max(r, g, b) + .24 * lum) / 255) ** .72;
          red += weight * (.99*v - r);
          green += weight * (.995*v - g);
          blue += weight * (v - b);
        } else {
          const { rgb, luma } = target;
          const scale = lum < luma ? lum/luma : (255-lum)/(255-luma);
          const lift = lum < luma ? 0 : 255*(1-scale);
          red += weight * (rgb[0]*scale + lift - r);
          green += weight * (rgb[1]*scale + lift - g);
          blue += weight * (rgb[2]*scale + lift - b);
        }
      }
      result[p] = red;
      result[p + 1] = green;
      result[p + 2] = blue;
    }
  }
  return result;
}
