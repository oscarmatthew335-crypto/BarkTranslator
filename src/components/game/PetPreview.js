import React from 'react';
import { Image, View } from 'react-native';
import Svg from 'react-native-svg';
import PetSprite from './PetSprite';
import { SIDE_PET_FRAMES, SIDE_ANCHORS } from './sideArt';
import { defaultSidePetForColour, freeSidePetFor, getSidePet } from '../../game/wardrobe';

// The pet in menus, the wardrobe/shop, and on stage end / share cards:
// uses the friendly side-view wave pose of the player's active pet breed.
export default function PetPreview({ species = 'dog', wardrobe, petId = null, size = 90, pose = 'wave' }) {
  const sp = species === 'cat' ? 'cat' : 'dog';
  const resolvedId =
    (petId && getSidePet(petId)?.id) ||
    (wardrobe?.activePet && getSidePet(wardrobe.activePet)?.id) ||
    (wardrobe?.activeCharacter === 'char-gold' ? (sp === 'cat' ? 'cat_gold' : 'dog_gold') : null) ||
    (wardrobe?.colour ? defaultSidePetForColour(sp, wardrobe.colour) : freeSidePetFor(sp));

  const validId = SIDE_PET_FRAMES[resolvedId] ? resolvedId : freeSidePetFor(sp);
  const frameKey = SIDE_PET_FRAMES[validId][pose] ? pose : 'wave';
  const href = SIDE_PET_FRAMES[validId][frameKey];
  const anchor = SIDE_ANCHORS[validId]?.[frameKey];

  if (pose === 'front') {
    return (
      <Svg width={size} height={(size * 60) / 64} viewBox="-4 -14 64 60">
        <PetSprite petId={validId} species={sp} pose="wave" />
      </Svg>
    );
  }

  const ratio = anchor && anchor.w ? anchor.h / anchor.w : 0.88;
  const h = Math.round(size * Math.min(1.05, ratio));
  return (
    <View style={{ width: size, height: h, alignItems: 'center', justifyContent: 'flex-end' }}>
      <Image source={href} style={{ width: size, height: h }} resizeMode="contain" />
    </View>
  );
}
