// The colours. Each palette names the inks the renderer prints with, and the colours the page uses for words.
// Ink order: paper, line, red, shade, gold, bright, violet, then 10 light, 11 dark, 12 lip, 13-16 skin and its lines, 17-20 hair, 21-22 eyes, 23-27 the same for Hana.
// flip: on light paper the lines are cut in the shadows instead of the light. weight: how much is hatched at all.
const pal = (id, name, about, seven, people, page, more = {}) => ({ id, name, about, inks: [...seven, '#000', '#000', '#000', ...people], page, ...more })
export const PALETTES = [
  pal('noir', 'Neon noir', 'The first printing', ['#1f1f1f', '#00d070', '#cf009b', '#0a66d0', '#d08a00', '#dedede', '#6b58d8'],
    ['#f4efe8', '#17100f', '#d8234f', '#eeb596', '#a04a3f', '#a9643f', '#4f2320', '#d9932b', '#7a3c10', '#241313', '#b8643a', '#00a862', '#7a4a1c', '#f3caa6', '#b3684c', '#0c0d15', '#6677bd', '#3a2015'],
    { paper: '#1f1f1f', ink: '#dedede', strong: '#ffffff', green: '#00d070', pink: '#cf009b', blue: '#0a66d0', gold: '#d08a00', rose: '#ff5fcf', dim: '#9b9b9b', on: '#0b2417' }),
  pal('luxury', 'Luxury', 'Gold leaf, oxblood and emerald', ['#100d0c', '#c39a4a', '#a81f38', '#1d7358', '#f1d491', '#f6ecd9', '#8b6a3c'],
    ['#fbf3e6', '#140b09', '#b3152f', '#e9b591', '#94483a', '#9c5b38', '#43201b', '#5a2f1c', '#d09a58', '#1c0f0d', '#a8743c', '#2f8f6d', '#8a5a22', '#efc7a0', '#9c5a40', '#050404', '#8d7f74', '#3a2015'],
    { paper: '#100d0c', ink: '#efe4cf', strong: '#fffaf0', green: '#c9a254', pink: '#c2304b', blue: '#2b8f6f', gold: '#f1d491', rose: '#ef6a7e', dim: '#a2947e', on: '#1a1208' }),
  pal('retro', 'Retro', 'A 1974 paperback', ['#f1e2c0', '#17615f', '#d2451e', '#8a5a34', '#e09a1c', '#3a1f14', '#8c8f3a'],
    ['#fdf6e3', '#2c1610', '#c4301c', '#f0b48a', '#a5532f', '#a8663c', '#54291b', '#d98a1f', '#8a4312', '#3a1d12', '#c06a30', '#17615f', '#6a3f16', '#f7d2a8', '#b0683c', '#1d1414', '#8a5a4a', '#3a2015'],
    { paper: '#f1e2c0', ink: '#3a1f14', strong: '#1f0e08', green: '#17615f', pink: '#c23c18', blue: '#8a5a34', gold: '#a94a08', rose: '#b93214', dim: '#74593f', on: '#fdf6e3' }, { flip: true, light: true }),
  pal('minimal', 'Minimal', 'White paper, black line, one red', ['#f7f7f5', '#1b1b1b', '#e2231a', '#a3a3a0', '#1b1b1b', '#1b1b1b', '#c9c9c5'],
    ['#ffffff', '#1b1b1b', '#e2231a', '#f3dccd', '#c79b86', '#b98563', '#7c5038', '#e6d6bd', '#a88f6c', '#2a2422', '#8d8078', '#6d7f78', '#5a4030', '#f8e6d6', '#cfa78e', '#141414', '#77777a', '#2c211c'],
    { paper: '#f7f7f5', ink: '#1b1b1b', strong: '#000000', green: '#1b1b1b', pink: '#c9190f', blue: '#6a6a67', gold: '#c9190f', rose: '#c9190f', dim: '#686866', on: '#ffffff' }, { flip: true, light: true, weight: .62 }),
  pal('film', 'Black and white', 'Black, greys and white', ['#0b0b0b', '#8b8b8b', '#c9c9c9', '#4d4d4d', '#f4f4f4', '#ffffff', '#6d6d6d'],
    ['#ffffff', '#0b0b0b', '#3f3f3f', '#d6d6d6', '#6a6a6a', '#8f8f8f', '#333333', '#b9b9b9', '#5a5a5a', '#191919', '#8c8c8c', '#7b7b7b', '#4b4b4b', '#e6e6e6', '#7b7b7b', '#000000', '#7f7f7f', '#262626'],
    { paper: '#0b0b0b', ink: '#e6e6e6', strong: '#ffffff', green: '#b5b5b5', pink: '#c9c9c9', blue: '#7d7d7d', gold: '#ffffff', rose: '#d6d6d6', dim: '#979797', on: '#0b0b0b' }),
]
export const palette = id => PALETTES.find(p => p.id === id) || PALETTES[0]
