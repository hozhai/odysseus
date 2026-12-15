import {
  getData,
  type Enchant,
  type FightingStyle,
  type Gem,
  type Item,
  type Magic,
  type MainType,
  type Modifier,
} from "@data";

/**
 * Find an item from the ID.
 * @param id The ID of the item to find
 * @returns A Promise that resolves to either the item if found or null if not found.
 */
export async function findItemById(id: string): Promise<Item | null> {
  const itemData = (await getData()).items;
  const item = itemData[id];

  return item ?? null;
}

/**
 * Find an enchant from the ID
 * @param id The ID of the enchant to find
 * @returns A Promise that resolves to either the enchant if found or null if not found
 */
export async function findEnchantById(id: string): Promise<Enchant | null> {
  const enchantData = (await getData()).enchants;
  const enchant = enchantData[id];

  return enchant ?? null;
}

/**
 * Find a modifier from the ID
 * @param id The ID of the modifier to find
 * @returns A Promise that resolves to either the modifier if found or null if not found
 */
export async function findModifierById(id: string): Promise<Modifier | null> {
  const modifierData = (await getData()).modifiers;
  const modifier = modifierData[id];

  return modifier ?? null;
}

/**
 * Find a modifier from the ID
 * @param id The ID of the gem to find
 * @returns A Promise that resolves to either the gem if found or null if not found
 */
export async function findGemById(id: string): Promise<Gem | null> {
  const gemData = (await getData()).gems;
  const gem = gemData[id];

  return gem ?? null;
}

export async function findItemByName(
  name: string,
  mainType?: MainType
): Promise<Item | null> {
  const itemData = (await getData()).items;
  const item = Object.values(itemData).find((item) => {
    if (mainType) {
      return (
        item.name.toLowerCase() === name.toLowerCase() &&
        item.mainType === mainType
      );
    }

    return item.name.toLowerCase() === name.toLowerCase();
  });

  return item ?? null;
}

/**
 * Find an enchant from the name
 * @param name The name of the enchant to find
 * @returns A Promise that resolves to either the enchant if found or null if not found
 */
export async function findEnchantByName(name: string): Promise<Enchant | null> {
  const enchantData = (await getData()).enchants;
  const enchant = Object.values(enchantData).find(
    (ench) => ench.name.toLowerCase() === name.toLowerCase()
  );

  return enchant ?? null;
}

/**
 * Find a modifier from the name
 * @param name The name of the modifier to find
 * @returns A Promise that resolves to either the modifier if found or null if not found
 */
export async function findModifierByName(
  name: string
): Promise<Modifier | null> {
  const modifierData = (await getData()).modifiers;
  const modifier = Object.values(modifierData).find(
    (mod) => mod.name.toLowerCase() === name.toLowerCase()
  );

  return modifier ?? null;
}

export async function findMagicByName(name: string): Promise<Magic | null> {
  const magicData = (await getData()).magics;
  const magic = magicData.find(
    (m) => m.name.toLowerCase() === name.toLowerCase()
  );

  return magic ?? null;
}

export async function findFightingStyleByName(
  name: string
): Promise<FightingStyle | null> {
  const fsData = (await getData()).fightingStyles;
  const fs = fsData.find((fs) => fs.name.toLowerCase() === name.toLowerCase());

  return fs ?? null;
}
