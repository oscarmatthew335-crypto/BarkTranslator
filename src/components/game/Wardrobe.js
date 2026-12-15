import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { C, F, INK_WIDTH, R, SP } from '../../theme';
import { useI18n } from '../../i18n';
import { Sticker, StickerButton } from '../ui';
import {
  petsForSpecies,
  getSidePet,
  isSidePetOwned,
  canBuySidePet,
  freeSidePetFor,
  defaultSidePetForColour
} from '../../game/wardrobe';
import {
  TREAT_PACKS,
  STARTER_PACK,
  isStarterPackVisible,
  starterPackStrikethrough
} from '../../game/storeItems';
import { getStoreProducts, buyProduct, restorePremium, onPurchaseEvent } from '../../game/purchases';
import PetPreview from './PetPreview';
import { SlotTabIcon } from './WardrobeIcons';

// Unified 4.0 Wardrobe / Skaters picker: 5 breeds for the active species
// (1 free starter, 3 unlocked with treats, 1 Gold skater via store), plus Treat Packs below.
export default function Wardrobe({
  pet,
  species,
  wardrobe,
  bank,
  storeState,
  onSelectPet,
  onBuyPet,
  onViewPet,
  onTryPet,
  onBack,
  focusPacks = false
}) {
  const { t } = useI18n();
  const scrollRef = useRef(null);
  const packsY = useRef(null);
  const didFocus = useRef(false);
  const [tryPetId, setTryPetId] = useState(null);
  const [products, setProducts] = useState(() => getStoreProducts());
  const [busySku, setBusySku] = useState(null);
  const [restoreNote, setRestoreNote] = useState(null);
  const treatEmoji = species.id === 'cat' ? '🐟' : '🦴';

  const roster = useMemo(() => petsForSpecies(pet.species), [pet.species]);
  const activePetId = useMemo(() => {
    if (wardrobe?.activePet && getSidePet(wardrobe.activePet)) return wardrobe.activePet;
    if (wardrobe?.colour) return defaultSidePetForColour(pet.species, wardrobe.colour);
    return freeSidePetFor(pet.species);
  }, [wardrobe?.activePet, wardrobe?.colour, pet.species]);

  const scrollToPacks = () => {
    if (packsY.current != null) {
      scrollRef.current?.scrollTo({ y: Math.max(0, packsY.current - 12), animated: true });
    }
  };

  const onPacksLayout = (e) => {
    packsY.current = e.nativeEvent.layout.y;
    if (focusPacks && !didFocus.current) {
      didFocus.current = true;
      scrollToPacks();
    }
  };

  useEffect(() => {
    setProducts(getStoreProducts());
    return onPurchaseEvent((ev) => {
      if (ev?.type === 'products' && ev.products) setProducts(ev.products);
      if (ev?.type === 'character_granted' || ev?.type === 'character_restored') {
        setTryPetId(null);
      }
    });
  }, []);

  const showStarter = isStarterPackVisible(storeState);
  const strikePrice = showStarter ? starterPackStrikethrough(products) : null;
  const starterProduct = products[STARTER_PACK.id];
  const starterPriceLabel =
    starterProduct?.displayPrice || starterProduct?.localizedPrice || starterProduct?.price || null;

  const handleBuyPack = async (sku) => {
    if (busySku) return;
    setBusySku(sku);
    try {
      await buyProduct(sku);
    } finally {
      setBusySku(null);
    }
  };

  const handleRestore = async () => {
    if (busySku) return;
    setBusySku('restore');
    setRestoreNote(null);
    try {
      const ok = await restorePremium();
      setRestoreNote(ok ? t('game.premium.restoredMsg') : t('game.premium.nothingToRestore'));
    } finally {
      setBusySku(null);
    }
  };

  const previewPetId = tryPetId || activePetId;
  const tryPet = tryPetId ? getSidePet(tryPetId) : null;
  const tryProduct = tryPet?.productId ? products[tryPet.productId] : null;
  const tryPlayPrice = tryProduct?.displayPrice || tryProduct?.localizedPrice || tryProduct?.price || null;
  const tryNeed = tryPet && tryPet.price > 0 ? Math.max(0, tryPet.price - bank) : 0;

  return (
    <ScrollView ref={scrollRef} style={s.container} contentContainerStyle={s.content}>
      {/* Top currency bar */}
      <View style={s.topBar}>
        <View style={s.currencyPill} accessibilityLabel={t('game.treatsA11y', { n: bank })}>
          <Text style={s.currencyCoin}>🪙</Text>
          <Text style={s.currencyText}>
            {treatEmoji} {bank}
          </Text>
        </View>
        <Text style={s.subHint} numberOfLines={1}>
          {t('game.wardrobe.button')}
        </Text>
      </View>

      {/* Hero preview card */}
      <View style={s.heroCardWrap}>
        <Sticker radius={R.modal} offset={4} color={C.paper} innerStyle={s.heroCard}>
          <Text style={s.heroTitle} numberOfLines={1} maxFontSizeMultiplier={1.4}>
            {t('game.wardrobe.title', { petName: pet.name })}
          </Text>
          <View style={s.previewBox}>
            <PetPreview species={pet.species} wardrobe={wardrobe} petId={previewPetId} size={146} />
          </View>
          <Text style={s.heroBreed} numberOfLines={1}>
            {t(getSidePet(previewPetId)?.nameKey || 'game.pet.dog_golden')}
          </Text>
          <StickerButton
            small
            color={C.butter}
            label={`+ ${t('game.store.getMore')}`}
            onPress={scrollToPacks}
          />
        </Sticker>

        <Pressable
          onPress={onBack}
          style={s.closeBtnWrap}
          accessibilityRole="button"
          accessibilityLabel={t('game.back')}
        >
          <View style={s.closeShadow} />
          <View style={s.closeBtn}>
            <SlotTabIcon slot="close" active size={18} />
          </View>
        </Pressable>
      </View>

      {/* Preview / unlock bar when tapping a locked skater */}
      {tryPet && !isSidePetOwned(wardrobe, tryPet.id) ? (
        <Sticker radius={R.modal} color={C.butter} style={{ marginBottom: 14 }} innerStyle={{ padding: 12, gap: 8 }}>
          <Text style={s.packTitle}>{t('game.char.petAs', { petName: pet.name, character: t(tryPet.nameKey) })}</Text>
          <View style={s.tryRow}>
            {tryPet.productId ? (
              <StickerButton
                small
                color={C.mint}
                disabled={!tryPlayPrice || Boolean(busySku)}
                label={tryPlayPrice ? String(tryPlayPrice) : t('game.char.unavailable')}
                onPress={() => handleBuyPack(tryPet.productId)}
              />
            ) : canBuySidePet(wardrobe, bank, tryPet.id) ? (
              <StickerButton
                small
                color={C.mint}
                label={t('game.char.unlockFor', { n: tryPet.price, emoji: treatEmoji })}
                onPress={() => {
                  onBuyPet?.(tryPet.id);
                  setTryPetId(null);
                }}
              />
            ) : (
              <StickerButton
                small
                color={C.paper}
                label={t('game.char.needMore', { n: tryNeed })}
                onPress={scrollToPacks}
              />
            )}
            <StickerButton small color={C.paper} label={t('game.back')} onPress={() => setTryPetId(null)} />
          </View>
        </Sticker>
      ) : null}

      {/* Main Skaters Tray + Treat Packs */}
      <Sticker radius={R.modal} offset={4} color={C.paper} innerStyle={s.tray}>
        <Text style={s.trayHeading}>{t('game.wardrobe.petsTitle')}</Text>
        <View style={s.charGrid}>
          {roster.map((p) => {
            const owned = isSidePetOwned(wardrobe, p.id);
            const selected = activePetId === p.id;
            const prod = p.productId ? products[p.productId] : null;
            const playPrice = prod?.displayPrice || prod?.localizedPrice || prod?.price || null;
            const pct = p.price > 0 ? Math.min(1, Math.max(0, bank / p.price)) : 1;
            const affordable = p.price > 0 && bank >= p.price;

            return (
              <Pressable
                key={p.id}
                onPress={() => {
                  onViewPet?.(p.id);
                  if (owned) {
                    setTryPetId(null);
                    onSelectPet?.(p.id);
                  } else {
                    setTryPetId(p.id);
                    onTryPet?.(p.id);
                  }
                }}
                style={[s.charCard, selected && s.charCardOn, !owned && s.charCardLocked]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={t(p.nameKey)}
              >
                <PetPreview species={pet.species} wardrobe={wardrobe} petId={p.id} size={82} />
                <Text style={s.charName} numberOfLines={2}>
                  {t(p.nameKey)}
                </Text>
                {owned ? (
                  <View style={[s.statusPill, selected ? s.statusSelected : s.statusOwned]}>
                    <Text style={s.charBadge}>{selected ? t('game.wardrobe.selected') : t('game.wardrobe.wear')}</Text>
                  </View>
                ) : p.productId ? (
                  <View style={s.statusPillGold}>
                    <Text style={s.charBadge}>{playPrice || t('game.char.unavailable')}</Text>
                  </View>
                ) : (
                  <View style={s.charProgWrap}>
                    <View style={s.charProgTrack}>
                      <View style={[s.charProgFill, { width: `${Math.round(pct * 100)}%` }]} />
                    </View>
                    <Text style={[s.charProgText, affordable && s.charProgReady]}>
                      {affordable
                        ? `${treatEmoji} ${p.price}`
                        : `${Math.min(bank, p.price)} / ${p.price} ${treatEmoji}`}
                    </Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>

        {/* Treat packs / Starter pack */}
        <View onLayout={onPacksLayout} style={{ marginTop: 22 }}>
          <Text style={s.trayHeading}>{t('game.store.treatsTitle')}</Text>
          {showStarter ? (
            <Sticker radius={R.modal - 4} color={C.butter} style={{ marginBottom: 10 }} innerStyle={s.packCard}>
              <View style={{ flex: 1 }}>
                <Text style={s.packTitle}>👑 {t('game.store.starterTitle')}</Text>
                <Text style={s.packSub}>{t('game.store.starterSub', { emoji: treatEmoji })}</Text>
                {strikePrice ? <Text style={s.strikePrice}>{strikePrice}</Text> : null}
              </View>
              <StickerButton
                small
                color={C.paper}
                disabled={Boolean(busySku)}
                label={starterPriceLabel || t('game.store.buyBtn')}
                onPress={() => handleBuyPack(STARTER_PACK.id)}
              />
            </Sticker>
          ) : null}
          <View style={{ gap: 8 }}>
            {TREAT_PACKS.map((pack) => {
              const p = products[pack.id];
              const price = p?.displayPrice || p?.localizedPrice || p?.price || t('game.store.buyBtn');
              return (
                <View key={pack.id} style={s.packRow}>
                  <Text style={s.itemName}>
                    {treatEmoji} {t(`game.store.${pack.id}`, { n: pack.treats })}
                  </Text>
                  <StickerButton
                    small
                    color={C.butter}
                    disabled={Boolean(busySku)}
                    label={String(price)}
                    onPress={() => handleBuyPack(pack.id)}
                  />
                </View>
              );
            })}
          </View>
          <View style={s.restoreRow}>
            <StickerButton
              small
              color={C.paper}
              disabled={Boolean(busySku)}
              label={t('game.premium.restore')}
              onPress={handleRestore}
            />
            {restoreNote ? <Text style={s.restoreNote}>{restoreNote}</Text> : null}
          </View>
        </View>
      </Sticker>

      <Text style={s.note}>{t('game.wardrobe.note')}</Text>
      <View style={{ marginTop: 14 }}>
        <StickerButton label={t('game.back')} color={C.paper} onPress={onBack} />
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: SP.screenX, paddingTop: 12, paddingBottom: 32 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12
  },
  currencyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.ink,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: R.pill,
    borderWidth: 2,
    borderColor: C.shadow
  },
  currencyCoin: { fontSize: 15 },
  currencyText: { fontFamily: F.bold, fontSize: 15, color: C.paper, fontVariant: ['tabular-nums'] },
  subHint: { fontFamily: F.bold, fontSize: 18, color: C.ink },

  heroCardWrap: {
    position: 'relative',
    marginBottom: 14
  },
  heroCard: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 6
  },
  heroTitle: {
    fontFamily: F.bold,
    fontSize: 19,
    color: C.ink,
    textAlign: 'center'
  },
  previewBox: {
    marginVertical: 2,
    alignItems: 'center',
    justifyContent: 'center'
  },
  heroBreed: {
    fontFamily: F.semibold,
    fontSize: 15,
    color: C.inkSoft,
    marginBottom: 4
  },
  closeBtnWrap: {
    position: 'absolute',
    top: -10,
    right: -6,
    width: 38,
    height: 38
  },
  closeShadow: {
    position: 'absolute',
    top: 3,
    left: 3,
    width: 34,
    height: 34,
    borderRadius: R.pill,
    backgroundColor: C.shadow
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: R.pill,
    backgroundColor: C.coral,
    borderWidth: INK_WIDTH,
    borderColor: C.ink,
    alignItems: 'center',
    justifyContent: 'center'
  },

  tray: {
    padding: 14
  },
  trayHeading: {
    fontFamily: F.bold,
    fontSize: 16,
    color: C.ink,
    marginBottom: 10
  },
  charGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SP.gridGap
  },
  charCard: {
    width: '48%',
    padding: 10,
    borderRadius: R.tile + 2,
    borderWidth: 2,
    borderColor: C.tileBorder,
    backgroundColor: C.tileBg,
    alignItems: 'center',
    gap: 4
  },
  charCardOn: {
    borderColor: C.tileActiveBorder,
    borderWidth: INK_WIDTH,
    backgroundColor: C.tileActiveBg
  },
  charCardLocked: { opacity: 0.72 },
  charName: { fontFamily: F.bold, fontSize: 13, color: C.ink, textAlign: 'center', minHeight: 32 },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: R.pill
  },
  statusSelected: { backgroundColor: C.lime },
  statusOwned: { backgroundColor: C.tabInactive },
  statusPillGold: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: R.pill, backgroundColor: C.butter },
  charBadge: { fontFamily: F.bold, fontSize: 12, color: C.ink },
  charProgWrap: { width: '100%', gap: 3, alignItems: 'center' },
  charProgTrack: { width: '100%', height: 7, borderRadius: 4, borderWidth: 1.5, borderColor: C.ink, backgroundColor: C.bg, overflow: 'hidden' },
  charProgFill: { height: '100%', backgroundColor: C.lime },
  charProgText: { fontFamily: F.medium, fontSize: 11, color: C.inkSoft },
  charProgReady: { fontFamily: F.bold, color: C.ink },

  packCard: { padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  packRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: C.tileBg,
    borderRadius: R.tile,
    borderWidth: 2,
    borderColor: C.tileBorder,
    padding: 10
  },
  packTitle: { fontFamily: F.bold, fontSize: 15, color: C.ink },
  packSub: { fontFamily: F.regular, fontSize: 13, color: C.ink, marginTop: 2 },
  strikePrice: { fontFamily: F.medium, fontSize: 12, color: C.inkSoft, textDecorationLine: 'line-through', marginTop: 2 },
  itemName: { flex: 1, fontFamily: F.semibold, fontSize: 14, color: C.ink },
  tryRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  restoreRow: { marginTop: 12, alignItems: 'flex-start', gap: 6 },
  restoreNote: { fontFamily: F.medium, fontSize: 12, color: C.inkSoft },
  note: { fontFamily: F.regular, fontSize: 12, color: C.inkSoft, marginTop: 14, lineHeight: 17, textAlign: 'center' }
});
