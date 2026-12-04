export const palettes = [
  {
    id: 'ember',
    name: 'Ember',
    zh: '余烬',
    colors: ['#ff612e', '#ff9c43', '#ffd489'],
  },
  {
    id: 'aurora',
    name: 'Aurora',
    zh: '极光',
    colors: ['#36ccb0', '#77f4ae', '#c2ffe4'],
  },
  {
    id: 'ultraviolet',
    name: 'Ultraviolet',
    zh: '紫外光',
    colors: ['#821df5', '#b66dff', '#ebc4ff'],
  },
  {
    id: 'glacier',
    name: 'Glacier',
    zh: '冰川',
    colors: ['#2564fa', '#52b3ff', '#a7f4fa'],
  },
  {
    id: 'rose',
    name: 'Rose',
    zh: '玫瑰',
    colors: ['#d82d7b', '#ff669b', '#ffb6c7'],
  },
  {
    id: 'solar',
    name: 'Solar',
    zh: '日光',
    colors: ['#d98c14', '#ffd541', '#ffefa7'],
  },
  {
    id: 'mono',
    name: 'Monochrome',
    zh: '单色',
    colors: ['#707986', '#bbc2cb', '#ffffff'],
  },
  {
    id: 'cyber',
    name: 'Cyberpunk',
    zh: '赛博朋克',
    colors: ['#2a8dbe', '#ac53ef', '#ff69c3'],
  },
] as const
export const getPalette = (id: string) =>
  palettes.find((p) => p.id === id) || palettes[0]
