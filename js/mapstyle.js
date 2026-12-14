// The art spec for each place, in data (docs/ART_SPEC.md explains it). The game reads the mood here:
//  grade:    a colour laid over the scene in soft-light (warm, cold, sickly...) and how strongly
//  vignette: how dark the screen corners get (0 none .. 0.5 heavy)
//  air:      ambient particles drifting in the air, [kind, how many per screen]
//            kinds: petals leaves maple snow embers ash motes fireflies wisps dust mist
// The ground mix, plants and signature props listed in ART_SPEC.md are what the maps are (and will be) built from.
export const STYLE = {
  world: { grade: ['#ffe6b8', 0.10], vignette: 0.22, air: [['petals', 6], ['mist', 2]] },
  xipeng: { grade: ['#ffd9a0', 0.16], vignette: 0.25, air: [['petals', 14]] },
  dukou: { grade: ['#ffe2b0', 0.12], vignette: 0.22, air: [['petals', 8], ['dust', 4]] },
  wanxiang: { grade: ['#ffd8a8', 0.14], vignette: 0.24, air: [['petals', 10], ['motes', 6]] },
  liuli: { grade: ['#cfe4ff', 0.18], vignette: 0.26, air: [['motes', 18], ['petals', 8], ['mist', 3]] },
  kuangren: { grade: ['#f0c890', 0.18], vignette: 0.3, air: [['dust', 16]] },
  tianyu: { grade: ['#d6f0e0', 0.14], vignette: 0.26, air: [['leaves', 10], ['mist', 3]] },
  yunlu: { grade: ['#e2ecf4', 0.16], vignette: 0.26, air: [['mist', 6], ['leaves', 6]] },
  shulou: { grade: ['#ffc890', 0.18], vignette: 0.28, air: [['maple', 16]] },
  huoran: { grade: ['#e8f4d0', 0.14], vignette: 0.22, air: [['fireflies', 10], ['petals', 6], ['mist', 2]] },
  beiwulin: { grade: ['#c8d4e8', 0.22], vignette: 0.32, air: [['snow', 26]] },
  changcheng: { grade: ['#ffb070', 0.22], vignette: 0.34, air: [['dust', 12], ['ash', 6]] },
  yinjie: { grade: ['#8090d0', 0.26], vignette: 0.42, air: [['wisps', 10], ['mist', 4]] },
  moyu: { grade: ['#c04050', 0.26], vignette: 0.42, air: [['embers', 18], ['ash', 10]] },
  kuilei: { grade: ['#a080c0', 0.24], vignette: 0.4, air: [['ash', 12], ['wisps', 5]] },
  wuxiang: { grade: ['#e0b060', 0.2], vignette: 0.45, air: [['motes', 16], ['embers', 6]] },
};
