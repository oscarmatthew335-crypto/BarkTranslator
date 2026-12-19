import { Asset } from 'expo-asset';

export const SIDE_ANCHORS = require('../../../assets/sprites/side/anchors.json');

export const SIDE_PET_FRAMES = {
  dog_golden: {
    ride: require('../../../assets/sprites/side/dog_golden_ride.png'),
    push: require('../../../assets/sprites/side/dog_golden_push.png'),
    ollie: require('../../../assets/sprites/side/dog_golden_ollie.png'),
    duck: require('../../../assets/sprites/side/dog_golden_duck.png'),
    bonked: require('../../../assets/sprites/side/dog_golden_bonked.png'),
    wave: require('../../../assets/sprites/side/dog_golden_wave.png')
  },
  dog_dalmatian: {
    ride: require('../../../assets/sprites/side/dog_dalmatian_ride.png'),
    push: require('../../../assets/sprites/side/dog_dalmatian_push.png'),
    ollie: require('../../../assets/sprites/side/dog_dalmatian_ollie.png'),
    duck: require('../../../assets/sprites/side/dog_dalmatian_duck.png'),
    bonked: require('../../../assets/sprites/side/dog_dalmatian_bonked.png'),
    wave: require('../../../assets/sprites/side/dog_dalmatian_wave.png')
  },
  dog_tan_cream: {
    ride: require('../../../assets/sprites/side/dog_tan_cream_ride.png'),
    push: require('../../../assets/sprites/side/dog_tan_cream_push.png'),
    ollie: require('../../../assets/sprites/side/dog_tan_cream_ollie.png'),
    duck: require('../../../assets/sprites/side/dog_tan_cream_duck.png'),
    bonked: require('../../../assets/sprites/side/dog_tan_cream_bonked.png'),
    wave: require('../../../assets/sprites/side/dog_tan_cream_wave.png')
  },
  dog_black_lab: {
    ride: require('../../../assets/sprites/side/dog_black_lab_ride.png'),
    push: require('../../../assets/sprites/side/dog_black_lab_push.png'),
    ollie: require('../../../assets/sprites/side/dog_black_lab_ollie.png'),
    duck: require('../../../assets/sprites/side/dog_black_lab_duck.png'),
    bonked: require('../../../assets/sprites/side/dog_black_lab_bonked.png'),
    wave: require('../../../assets/sprites/side/dog_black_lab_wave.png')
  },
  dog_gold: {
    ride: require('../../../assets/sprites/side/dog_gold_ride.png'),
    push: require('../../../assets/sprites/side/dog_gold_push.png'),
    ollie: require('../../../assets/sprites/side/dog_gold_ollie.png'),
    duck: require('../../../assets/sprites/side/dog_gold_duck.png'),
    bonked: require('../../../assets/sprites/side/dog_gold_bonked.png'),
    wave: require('../../../assets/sprites/side/dog_gold_wave.png')
  },
  cat_grey_tabby: {
    ride: require('../../../assets/sprites/side/cat_grey_tabby_ride.png'),
    push: require('../../../assets/sprites/side/cat_grey_tabby_push.png'),
    ollie: require('../../../assets/sprites/side/cat_grey_tabby_ollie.png'),
    duck: require('../../../assets/sprites/side/cat_grey_tabby_duck.png'),
    bonked: require('../../../assets/sprites/side/cat_grey_tabby_bonked.png'),
    wave: require('../../../assets/sprites/side/cat_grey_tabby_wave.png')
  },
  cat_ginger_tabby: {
    ride: require('../../../assets/sprites/side/cat_ginger_tabby_ride.png'),
    push: require('../../../assets/sprites/side/cat_ginger_tabby_push.png'),
    ollie: require('../../../assets/sprites/side/cat_ginger_tabby_ollie.png'),
    duck: require('../../../assets/sprites/side/cat_ginger_tabby_duck.png'),
    bonked: require('../../../assets/sprites/side/cat_ginger_tabby_bonked.png'),
    wave: require('../../../assets/sprites/side/cat_ginger_tabby_wave.png')
  },
  cat_calico: {
    ride: require('../../../assets/sprites/side/cat_calico_ride.png'),
    push: require('../../../assets/sprites/side/cat_calico_push.png'),
    ollie: require('../../../assets/sprites/side/cat_calico_ollie.png'),
    duck: require('../../../assets/sprites/side/cat_calico_duck.png'),
    bonked: require('../../../assets/sprites/side/cat_calico_bonked.png'),
    wave: require('../../../assets/sprites/side/cat_calico_wave.png')
  },
  cat_tuxedo: {
    ride: require('../../../assets/sprites/side/cat_tuxedo_ride.png'),
    push: require('../../../assets/sprites/side/cat_tuxedo_push.png'),
    ollie: require('../../../assets/sprites/side/cat_tuxedo_ollie.png'),
    duck: require('../../../assets/sprites/side/cat_tuxedo_duck.png'),
    bonked: require('../../../assets/sprites/side/cat_tuxedo_bonked.png'),
    wave: require('../../../assets/sprites/side/cat_tuxedo_wave.png')
  },
  cat_gold: {
    ride: require('../../../assets/sprites/side/cat_gold_ride.png'),
    push: require('../../../assets/sprites/side/cat_gold_push.png'),
    ollie: require('../../../assets/sprites/side/cat_gold_ollie.png'),
    duck: require('../../../assets/sprites/side/cat_gold_duck.png'),
    bonked: require('../../../assets/sprites/side/cat_gold_bonked.png'),
    wave: require('../../../assets/sprites/side/cat_gold_wave.png')
  }
};

export const SIDE_BACKGROUNDS = {
  home: {
    back: require('../../../assets/sprites/side/bg_lounge_wall.jpg'),
    floor: require('../../../assets/sprites/side/bg_lounge_floor.png'),
    backSize: SIDE_ANCHORS._backgrounds?.bg_lounge_wall || { w: 920, h: 420 },
    floorSize: SIDE_ANCHORS._backgrounds?.bg_lounge_floor || { w: 1200, h: 180 }
  },
  park: {
    back: require('../../../assets/sprites/side/bg_park_sky.png'),
    floor: require('../../../assets/sprites/side/bg_park_floor.png'),
    backSize: SIDE_ANCHORS._backgrounds?.bg_park_sky || { w: 1200, h: 420 },
    floorSize: SIDE_ANCHORS._backgrounds?.bg_park_floor || { w: 1200, h: 180 }
  }
};

export const SIDE_PROPS = {
  home_sideboard: require('../../../assets/sprites/side/props/home_sideboard.png'),
  home_armchair: require('../../../assets/sprites/side/props/home_armchair.png'),
  home_sofa_table: require('../../../assets/sprites/side/props/home_sofa_table.png'),
  home_basket: require('../../../assets/sprites/side/props/home_basket.png'),
  home_bed: require('../../../assets/sprites/side/props/home_bed.png'),
  home_heater: require('../../../assets/sprites/side/props/home_heater.png'),
  home_lamp: require('../../../assets/sprites/side/props/home_lamp.png'),
  park_bench_slat: require('../../../assets/sprites/side/props/park_bench_slat.png'),
  park_bin_wood: require('../../../assets/sprites/side/props/park_bin_wood.png'),
  park_aloe: require('../../../assets/sprites/side/props/park_aloe.png'),
  park_bench_flat: require('../../../assets/sprites/side/props/park_bench_flat.png'),
  park_sign: require('../../../assets/sprites/side/props/park_sign.png'),
  park_birdbath: require('../../../assets/sprites/side/props/park_birdbath.png'),
  park_bench_straight: require('../../../assets/sprites/side/props/park_bench_straight.png'),
  park_bin_green: require('../../../assets/sprites/side/props/park_bin_green.png'),
  park_bikerack: require('../../../assets/sprites/side/props/park_bikerack.png')
};

// Props drawn gently as parallax midground scenery per place
export const SCENERY_PROPS_BY_PLACE = {
  home: ['home_sideboard', 'home_armchair', 'home_sofa_table', 'home_heater', 'home_lamp'],
  park: ['park_bench_slat', 'park_sign', 'park_bikerack', 'park_bench_straight', 'park_aloe', 'park_birdbath']
};

export const PROP_META = (() => {
  const map = {};
  for (const list of Object.values(SIDE_ANCHORS._props || {})) {
    for (const item of list) map[item.id] = item;
  }
  return map;
})();

const preloadedKeys = new Set();

// Preload all images for a place + active pet before the countdown starts.
export async function preloadPlaceArt(place = 'home', petId = 'dog_golden') {
  const mods = [];
  const pFrames = SIDE_PET_FRAMES[petId];
  if (pFrames) mods.push(...Object.values(pFrames));
  const bg = SIDE_BACKGROUNDS[place];
  if (bg) {
    mods.push(bg.back, bg.floor);
  }
  for (const pid of SCENERY_PROPS_BY_PLACE[place] || []) {
    if (SIDE_PROPS[pid]) mods.push(SIDE_PROPS[pid]);
  }
  const propList = SIDE_ANCHORS._props?.[place] || [];
  for (const p of propList) {
    if (SIDE_PROPS[p.id]) mods.push(SIDE_PROPS[p.id]);
  }
  const uniq = mods.filter((m) => {
    if (!m || preloadedKeys.has(m)) return false;
    preloadedKeys.add(m);
    return true;
  });
  await Promise.all(
    uniq.map((mod) =>
      Asset.fromModule(mod)
        .downloadAsync()
        .catch(() => null)
    )
  );
}
