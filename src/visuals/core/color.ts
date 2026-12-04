import { getPalette } from '../palettes'
export function sceneColors(palette: string, tint: number) {
  const colors = getPalette(palette).colors
  if (tint === undefined || tint < 0) return colors
  return [
    '#' + Math.round(tint).toString(16).padStart(6, '0'),
    colors[1],
    colors[2],
  ]
}
