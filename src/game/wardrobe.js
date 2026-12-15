// The game's wardrobe: body colours (free) and cosmetic accessories bought
// with treats collected while playing. Nothing is paid, nothing is random,
// and nothing changes how the game plays.

export const BODY_COLOURS = [
  { id: 'golden', hex: '#E8B04B' },
  { id: 'cream', hex: '#F3E3C3' },
  { id: 'brown', hex: '#9A6338' },
  { id: 'black', hex: '#3A3340' },
  { id: 'grey', hex: '#9C9AAE' },
  { id: 'ginger', hex: '#F08A3C' },
  { id: 'white', hex: '#FBF8F2' },
  { id: 'spotty', hex: '#FFFFFF', spots: '#3A3340' }
];

// slot: where it goes on the pet. price in treats.
// The runner shows the pet on its skateboard, so boards are what you collect.
// Hats, glasses, neckwear and collars are retired (kept so old saves load and
// can be refunded; see migrateWardrobe).
export const ITEMS = [
  { id: 'board-coral', slot: 'board', price: 0, colour: '#FF7A6B', art: 'coral' },
  { id: 'board-ocean', slot: 'board', price: 0, colour: '#3F6FE0', art: 'ocean' },
  { id: 'board-grape', slot: 'board', price: 80, colour: '#8E5BE8', art: 'grape' },
  { id: 'board-mint', slot: 'board', price: 120, colour: '#2BC48A', art: 'mint' },
  { id: 'board-candy', slot: 'board', price: 160, colour: '#FF5FA2', art: 'candy' },
  { id: 'board-lime', slot: 'board', price: 220, colour: '#9BD33B', art: 'lime' },
  { id: 'board-sky', slot: 'board', price: 300, colour: '#5CC8FF', art: 'sky' },
  { id: 'board-midnight', slot: 'board', price: 450, colour: '#26305C', art: 'midnight', rare: true },
  { id: 'board-gold', slot: 'board', price: 0, colour: '#FFC23B', art: 'gold', streakOnly: true },
  { id: 'collar-red', slot: 'collar', price: 0, colour: '#FF5A5F' },
  { id: 'collar-blue', slot: 'collar', price: 40, colour: '#5CC8FF' },
  { id: 'collar-bell', slot: 'collar', price: 80, colour: '#FFD43B', bell: true },
  { id: 'collar-emerald', slot: 'collar', price: 220, colour: '#2BC48A', gem: true },
  { id: 'collar-diamond', slot: 'collar', price: 600, colour: '#7EE8FA', gem: true, rare: true },
  { id: 'hat-party', slot: 'hat', price: 60, colour: '#FF5FA2' },
  { id: 'hat-beanie', slot: 'hat', price: 90, colour: '#2BC48A' },
  { id: 'hat-sun', slot: 'hat', price: 120, colour: '#FFD43B' },
  { id: 'hat-cap', slot: 'hat', price: 130, colour: '#5CC8FF' },
  { id: 'hat-chef', slot: 'hat', price: 200, colour: '#FBF8F2' },
  { id: 'hat-crown', slot: 'hat', price: 250, colour: '#FFC23B' },
  { id: 'hat-wizard', slot: 'hat', price: 400, colour: '#6C4CE6', rare: true },
  { id: 'hat-halo', slot: 'hat', price: 550, colour: '#FFE066', rare: true },
  { id: 'bandana-pink', slot: 'neck', price: 50, colour: '#FF5FA2' },
  { id: 'bandana-rainbow', slot: 'neck', price: 140, colour: '#FF8A5B', rainbow: true },
  { id: 'bandana-sa', slot: 'neck', price: 150, colour: '#007A4D' },
  { id: 'bowtie-red', slot: 'neck', price: 240, colour: '#FF5A5F', bowtie: true },
  { id: 'cape-hero', slot: 'neck', price: 500, colour: '#E63946', cape: true, rare: true },
  { id: 'bandana-champ', slot: 'neck', price: 0, colour: '#FFD43B', streakOnly: true },
  { id: 'glasses-round', slot: 'glasses', price: 70, colour: '#24164A' },
  { id: 'glasses-sun', slot: 'glasses', price: 110, colour: '#24164A', dark: true },
  { id: 'glasses-star', slot: 'glasses', price: 160, colour: '#FFD43B', star: true },
  { id: 'glasses-heart', slot: 'glasses', price: 180, colour: '#FF5A5F', heart: true },
  { id: 'glasses-monocle', slot: 'glasses', price: 300, colour: '#E8B04B', monocle: true },
  { id: 'glasses-cyber', slot: 'glasses', price: 450, colour: '#00F5D4', cyber: true, rare: true }
];

export const SLOTS = ['board'];
export const RETIRED_SLOTS = ['hat', 'glasses', 'neck', 'collar'];
export const isRetired = (item) => Boolean(item && RETIRED_SLOTS.includes(item.slot));
export const defaultBoard = (pet) => (pet?.species === 'cat' ? 'board-coral' : 'board-ocean');
export const getItem = (id) => ITEMS.find((i) => i.id === id) || null;
export const getColour = (id) => BODY_COLOURS.find((c) => c.id === id) || BODY_COLOURS[0];

// Prices for unlockable side-scroller pets (in treats); editable in one place.
export const PET_PRICES = {
  tier1: 300,
  tier2: 600,
  tier3: 900
};

// Side-scroller pets per species (v4.0). The first breed is free; 3 unlock with
// treats; Gold stays paid under the existing `char_gold` product id.
export const SIDE_PETS = [
  { id: 'dog_golden', species: 'dog', nameKey: 'game.pet.dog_golden', price: 0, productId: null },
  { id: 'dog_dalmatian', species: 'dog', nameKey: 'game.pet.dog_dalmatian', price: PET_PRICES.tier1, productId: null },
  { id: 'dog_tan_cream', species: 'dog', nameKey: 'game.pet.dog_tan_cream', price: PET_PRICES.tier2, productId: null },
  { id: 'dog_black_lab', species: 'dog', nameKey: 'game.pet.dog_black_lab', price: PET_PRICES.tier3, productId: null },
  { id: 'dog_gold', species: 'dog', nameKey: 'game.pet.dog_gold', price: null, productId: 'char_gold', characterId: 'char-gold' },

  { id: 'cat_grey_tabby', species: 'cat', nameKey: 'game.pet.cat_grey_tabby', price: 0, productId: null },
  { id: 'cat_ginger_tabby', species: 'cat', nameKey: 'game.pet.cat_ginger_tabby', price: PET_PRICES.tier1, productId: null },
  { id: 'cat_calico', species: 'cat', nameKey: 'game.pet.cat_calico', price: PET_PRICES.tier2, productId: null },
  { id: 'cat_tuxedo', species: 'cat', nameKey: 'game.pet.cat_tuxedo', price: PET_PRICES.tier3, productId: null },
  { id: 'cat_gold', species: 'cat', nameKey: 'game.pet.cat_gold', price: null, productId: 'char_gold', characterId: 'char-gold' }
];

const COLOUR_TO_SIDE_PET = {
  dog: {
    golden: 'dog_golden',
    cream: 'dog_tan_cream',
    brown: 'dog_tan_cream',
    black: 'dog_black_lab',
    grey: 'dog_golden',
    ginger: 'dog_golden',
    white: 'dog_dalmatian',
    spotty: 'dog_dalmatian'
  },
  cat: {
    golden: 'cat_ginger_tabby',
    cream: 'cat_ginger_tabby',
    brown: 'cat_ginger_tabby',
    black: 'cat_tuxedo',
    grey: 'cat_grey_tabby',
    ginger: 'cat_ginger_tabby',
    white: 'cat_calico',
    spotty: 'cat_calico'
  }
};

export const RETIRED_CHARACTER_PRICES = {
  'char-cyber': 1500,
  'char-royal': 1200,
  'char-astro': 2000,
  'char-ninja': 1800,
  'char-zebra': 900
};

export const petsForSpecies = (species) => SIDE_PETS.filter((p) => p.species === (species === 'cat' ? 'cat' : 'dog'));
export const getSidePet = (id) => SIDE_PETS.find((p) => p.id === id) || null;
export const freeSidePetFor = (species) => (species === 'cat' ? 'cat_grey_tabby' : 'dog_golden');
export const goldSidePetFor = (species) => (species === 'cat' ? 'cat_gold' : 'dog_gold');

export function defaultSidePetForColour(species, colourId) {
  const sp = species === 'cat' ? 'cat' : 'dog';
  return COLOUR_TO_SIDE_PET[sp][colourId] || freeSidePetFor(sp);
}

// A starting colour that fits the breed when it's obvious, else golden (dogs)
// or grey (cats).
const BREED_COLOUR = { boerboel: 'golden', gsd: 'brown', golden: 'golden', frenchie: 'cream', staffie: 'grey', dachshund: 'brown', chihuahua: 'cream' };
export function defaultColour(pet) {
  if (pet?.species === 'cat') return 'grey';
  return BREED_COLOUR[pet?.breedId] || 'golden';
}

export function emptyWardrobe(pet) {
  const sp = pet?.species === 'cat' ? 'cat' : 'dog';
  const starter = freeSidePetFor(sp);
  return {
    colour: defaultColour(pet),
    owned: ['board-coral', 'board-ocean'],
    equipped: { board: defaultBoard(pet) },
    ownedCharacters: [],
    activeCharacter: null,
    ownedPets: [starter],
    activePet: starter,
    boardsV1: true,
    sidePetsV1: true
  };
}

export function isSidePetOwned(wardrobe, petId) {
  const info = getSidePet(petId);
  if (!info) return false;
  if (info.price === 0) return true;
  if (info.productId === 'char_gold' && Array.isArray(wardrobe?.ownedCharacters) && wardrobe.ownedCharacters.includes('char-gold')) {
    return true;
  }
  return Array.isArray(wardrobe?.ownedPets) && wardrobe.ownedPets.includes(petId);
}

export function canBuySidePet(wardrobe, bank, petId) {
  const info = getSidePet(petId);
  if (!info || info.productId || info.price == null || info.price <= 0) return false;
  if (isSidePetOwned(wardrobe, petId)) return false;
  return Number(bank || 0) >= info.price;
}

export function unlockGoldPet(wardrobe, species = 'dog', { equip = false } = {}) {
  const sp = species === 'cat' ? 'cat' : 'dog';
  const ownedChars = Array.isArray(wardrobe?.ownedCharacters) ? wardrobe.ownedCharacters : [];
  const nextChars = ownedChars.includes('char-gold') ? ownedChars : [...ownedChars, 'char-gold'];
  const ownedPets = Array.isArray(wardrobe?.ownedPets) ? wardrobe.ownedPets : [freeSidePetFor(sp)];
  const nextPets = [...new Set([...ownedPets, 'dog_gold', 'cat_gold'])];
  const goldId = goldSidePetFor(sp);
  return {
    ...wardrobe,
    ownedCharacters: nextChars,
    ownedPets: nextPets,
    activeCharacter: equip ? 'char-gold' : wardrobe?.activeCharacter ?? null,
    activePet: equip ? goldId : wardrobe?.activePet || freeSidePetFor(sp)
  };
}

export function buySidePet(wardrobe, bank, petId) {
  if (!canBuySidePet(wardrobe, bank, petId)) return { wardrobe, bank };
  const info = getSidePet(petId);
  const ownedPets = Array.isArray(wardrobe?.ownedPets) ? wardrobe.ownedPets : [];
  const nextOwned = ownedPets.includes(petId) ? ownedPets : [...ownedPets, petId];
  return {
    wardrobe: { ...wardrobe, ownedPets: nextOwned, activePet: petId },
    bank: Number(bank || 0) - info.price
  };
}

export function selectSidePet(wardrobe, petId) {
  const info = getSidePet(petId);
  if (!info || !isSidePetOwned(wardrobe, petId)) return wardrobe;
  return {
    ...wardrobe,
    activePet: petId,
    activeCharacter: info.productId === 'char_gold' ? 'char-gold' : null
  };
}

// Migrates saved wardrobes through boardsV1 (retired hats/glasses/neck/collars)
// and sidePetsV1 (retired 3-lane boards and character skins refunded to treats
// once, plus default side-scroller breed mapped from saved body colour).
// Free and streak items refund nothing. Gold ownership transfers to dog_gold & cat_gold.
export function migrateWardrobe(wardrobe, pet) {
  if (!wardrobe) return { wardrobe: emptyWardrobe(pet), refund: 0 };
  if (wardrobe.boardsV1 && wardrobe.sidePetsV1) return { wardrobe, refund: 0 };

  let current = { ...wardrobe };
  let refund = 0;

  if (!current.boardsV1) {
    const owned = Array.isArray(current.owned) ? current.owned : [];
    for (const id of owned) {
      const item = getItem(id);
      if (isRetired(item) && !item.streakOnly) refund += item.price || 0;
    }
    const kept = owned.filter((id) => !isRetired(getItem(id)));
    const hadChamp = owned.includes('bandana-champ');
    const nextOwned = [...new Set([...kept, 'board-coral', 'board-ocean', ...(hadChamp ? ['board-gold'] : [])])];
    current = {
      ...current,
      owned: nextOwned,
      equipped: { board: hadChamp ? 'board-gold' : defaultBoard(pet) },
      boardsV1: true
    };
  }

  if (!current.sidePetsV1) {
    const ownedItems = Array.isArray(current.owned) ? current.owned : [];
    for (const id of ownedItems) {
      const item = getItem(id);
      if (item && item.slot === 'board' && !item.streakOnly && (item.price || 0) > 0) {
        refund += item.price;
      }
    }
    const ownedChars = Array.isArray(current.ownedCharacters) ? current.ownedCharacters : [];
    for (const cid of ownedChars) {
      if (RETIRED_CHARACTER_PRICES[cid]) {
        refund += RETIRED_CHARACTER_PRICES[cid];
      }
    }
    const hasGold = ownedChars.includes('char-gold');
    const sp = pet?.species === 'cat' ? 'cat' : 'dog';
    const starter = freeSidePetFor(sp);
    const mapped = defaultSidePetForColour(sp, current.colour);
    const prevOwnedPets = Array.isArray(current.ownedPets) ? current.ownedPets : [];
    const nextOwnedPets = [...new Set([
      starter,
      mapped,
      ...prevOwnedPets,
      ...(hasGold ? ['dog_gold', 'cat_gold'] : [])
    ])];
    const nextActive =
      hasGold && current.activeCharacter === 'char-gold'
        ? goldSidePetFor(sp)
        : current.activePet && getSidePet(current.activePet)
        ? current.activePet
        : mapped;
    current = {
      ...current,
      owned: ['board-coral', 'board-ocean'],
      equipped: { board: defaultBoard(pet) },
      ownedCharacters: hasGold ? ['char-gold'] : [],
      activeCharacter: hasGold && current.activeCharacter === 'char-gold' ? 'char-gold' : null,
      ownedPets: nextOwnedPets,
      activePet: nextActive,
      sidePetsV1: true
    };
  }

  return { wardrobe: current, refund };
}

export function canBuy(wardrobe, bank, itemId) {
  const item = getItem(itemId);
  if (!item || item.streakOnly || isRetired(item)) return false;
  return !wardrobe.owned.includes(itemId) && bank >= item.price;
}

export function unlockItem(wardrobe, itemId) {
  const item = getItem(itemId);
  if (!item || wardrobe.owned.includes(itemId)) return wardrobe;
  return {
    ...wardrobe,
    owned: [...wardrobe.owned, itemId]
  };
}

// Returns { wardrobe, bank } after buying (and wearing) an item, or the same
// values when it can't be bought.
export function buy(wardrobe, bank, itemId) {
  if (!canBuy(wardrobe, bank, itemId)) return { wardrobe, bank };
  const item = getItem(itemId);
  return {
    wardrobe: { ...wardrobe, owned: [...wardrobe.owned, itemId], equipped: { ...wardrobe.equipped, [item.slot]: itemId } },
    bank: bank - item.price
  };
}

// Wear an owned item, or take it off if it's already on.
export function toggleWear(wardrobe, itemId) {
  const item = getItem(itemId);
  if (!item || !wardrobe.owned.includes(itemId)) return wardrobe;
  const on = wardrobe.equipped[item.slot] === itemId;
  const equipped = { ...wardrobe.equipped };
  if (on && item.slot === 'board') return wardrobe; // always riding one
  if (on) delete equipped[item.slot];
  else equipped[item.slot] = itemId;
  return { ...wardrobe, equipped };
}

export const setColour = (wardrobe, colour) => (getColour(colour).id === colour ? { ...wardrobe, colour } : wardrobe);

// Next unowned paid cosmetic item for the "just out of reach" StageEnd nudge.
export function nextUnownedItem(wardrobe, bank = 0) {
  const owned = new Set(wardrobe?.owned || []);
  const unownedPaid = ITEMS.filter((i) => !isRetired(i) && !i.streakOnly && i.price > 0 && !owned.has(i.id)).sort((a, b) => a.price - b.price);
  if (!unownedPaid.length) return null;
  const cleanBank = Math.max(0, Math.floor(Number(bank) || 0));
  const nextJustAbove = unownedPaid.find((i) => i.price > cleanBank);
  const item = nextJustAbove || unownedPaid[0];
  return {
    item,
    needed: Math.max(0, item.price - cleanBank),
    progress: Math.min(1, cleanBank / item.price)
  };
}
