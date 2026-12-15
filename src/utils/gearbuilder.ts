import type { Player, Slot } from "@src-types";
import {
  getData,
  getEmojis,
  type Enchant,
  type Gem,
  type Item,
  type MainType,
  type Modifier,
} from "@data";
import Fuse from "fuse.js/basic";
import {
  ActionRow,
  Button,
  ButtonStyle,
  ComponentType,
  Container,
  Formatter,
  Label,
  Modal,
  Section,
  Separator,
  StringSelectMenu,
  StringSelectOption,
  TextInput,
  TextInputStyle,
  TextDisplay,
  type TopLevelComponents,
  type ComponentContext,
} from "seyfert";
import type { ComponentsV2Components } from "@/types/seyfert";
import {
  createEmptyPlayer,
  emojiTextToResolvable,
  emojiToEnchant,
  emojiToModifier,
  FightingStylesEnum,
  fsToEmoji,
  findEnchantById,
  findGemById,
  findItemById,
  findModifierById,
  findModifierByName,
  itemEnchantToEmoji,
  itemGemToEmoji,
  itemModifierToEmoji,
  magicToEmoji,
  MagicsEnum,
  fsEnumToName,
  magicEnumToName,
  clamp,
} from "@utils";
import { findItemByName } from "@utils";
import {
  EMBED_FOOTER,
  EMPTY_ACCESSORY_ID,
  EMPTY_CHESTPLATE_ID,
  EMPTY_ENCHANTMENT_ID,
  EMPTY_GEM_ID,
  EMPTY_MODIFIER_ID,
  EMPTY_PANTS_ID,
} from "@constants";
import {
  containsEmoji,
  emojiToFsEnum,
  emojiToGem,
  emojiToMagicEnum,
} from "@utils";

export function calculateStatBuild(
  spiritPoints: number,
  magicPoints: number,
  strengthPoints: number,
  weaponPoints: number
):
  | "Oracle"
  | "Mage"
  | "Berserker"
  | "Warrior"
  | "Warlock"
  | "Conjurer"
  | "Warlord"
  | "Paladin"
  | "Juggernaut"
  | "Knight"
  | "Savant" {
  const stats = [
    { points: spiritPoints, pureBuild: "Oracle" },
    { points: magicPoints, pureBuild: "Mage" },
    { points: strengthPoints, pureBuild: "Berserker" },
    { points: weaponPoints, pureBuild: "Warrior" },
  ] as const;
  const totalPoints = stats.reduce((total, stat) => total + stat.points, 0);

  if (totalPoints === 0) {
    return "Savant";
  }

  const meetsThreshold = (points: number, percentage: number) =>
    points * 100 >= totalPoints * percentage;

  const pureBuild = stats.find((stat) => meetsThreshold(stat.points, 60));
  if (pureBuild) {
    return pureBuild.pureBuild;
  }

  const hybridBuilds = [
    { first: 1, second: 2, build: "Warlock" },
    { first: 1, second: 3, build: "Conjurer" },
    { first: 2, second: 3, build: "Warlord" },
    { first: 0, second: 1, build: "Paladin" },
    { first: 0, second: 2, build: "Juggernaut" },
    { first: 0, second: 3, build: "Knight" },
  ] as const;
  const hybridBuild = hybridBuilds.find(
    ({ first, second }) =>
      meetsThreshold(stats[first].points, 40) &&
      meetsThreshold(stats[second].points, 40)
  );
  if (hybridBuild) {
    return hybridBuild.build;
  }

  const defaultPureBuild = stats.find((stat) =>
    meetsThreshold(stat.points, 50)
  );
  return defaultPureBuild?.pureBuild ?? "Savant";
}

export async function findItemsFromQuery(
  query: string,
  mainType: MainType
): Promise<Item[]> {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  if (!normalizedQuery) {
    return [];
  }

  const items = (await getData()).items;

  const fuse = new Fuse(Object.values(items), {
    keys: ["name"],
  });

  return fuse
    .search(normalizedQuery)
    .filter((result) => result.item.mainType === mainType)
    .slice(0, 5)
    .map(({ item }) => item);
}

export async function openGearbuilderItemSearchModal(
  ctx: ComponentContext<"Button">,
  slotId: "acc_1" | "acc_2" | "acc_3" | "chest" | "pants",
  slotLabel: string,
  originalMessageId: string
) {
  await openGearbuilderSearchModal(
    ctx,
    "item",
    slotId,
    slotLabel,
    originalMessageId
  );
}

export async function openGearbuilderSearchModal(
  ctx: ComponentContext<"Button">,
  searchType: "item" | "enchant" | "gem",
  slotId: "acc_1" | "acc_2" | "acc_3" | "chest" | "pants",
  slotLabel: string,
  originalMessageId: string,
  gemIndex?: number,
  gemCount?: number
) {
  if (
    searchType === "gem" &&
    (gemIndex === undefined || gemCount === undefined)
  ) {
    throw new Error("Gem search modals require a gem index and gem count.");
  }

  const queryInput = new TextInput()
    .setCustomId(`gb_search_${searchType}_query`)
    .setStyle(TextInputStyle.Short)
    .setLength({ max: 100, min: 1 });

  const modalTitle =
    searchType === "gem"
      ? `Search Gem ${gemIndex}/${gemCount}`
      : searchType === "item"
        ? `Search ${slotLabel}`
        : `Search ${searchType}`;
  const gemIndexSuffix = searchType === "gem" ? `_${gemIndex}` : "";

  const modal = new Modal()
    .setTitle(modalTitle)
    .setCustomId(
      `gb_search_${searchType}_${slotId}_${originalMessageId}_${ctx.message.id}${gemIndexSuffix}`
    )
    .addComponents([
      new Label()
        .setLabel(`${searchType[0]?.toUpperCase() + searchType.slice(1)} name`)
        .setComponent(queryInput),
    ]);

  await ctx.interaction.modal(modal);
}

export type GearbuilderSlotId = "acc_1" | "acc_2" | "acc_3" | "chest" | "pants";

export function getGearbuilderSlotItemId(
  player: Player,
  slotId: GearbuilderSlotId
) {
  switch (slotId) {
    case "acc_1":
      return player.accessories[0].itemId;
    case "acc_2":
      return player.accessories[1].itemId;
    case "acc_3":
      return player.accessories[2].itemId;
    case "chest":
      return player.chestplate.itemId;
    case "pants":
      return player.boots.itemId;
  }
}

export async function openGearbuilderModifierSelectMenu(
  ctx: ComponentContext<"Button">,
  slotId: GearbuilderSlotId,
  slotLabel: string,
  originalMessageId: string
) {
  const originalMessage = await ctx.client.messages.fetch(
    originalMessageId,
    ctx.channelId
  );
  const components: ComponentsV2Components = originalMessage.components.map(
    serializeTopLevelComponent
  );
  const player = await parseGearbuilderComponentsIntoPlayer(components);
  const item = await findItemById(getGearbuilderSlotItemId(player, slotId));

  if (!item) {
    await ctx.update({
      content: `The item for ${slotLabel} could not be found.`,
      components: [],
    });
    await ctx.deleteResponse();
    return;
  }

  if (item.validModifiers.length === 0) {
    await ctx.update({
      content: `No modifiers are valid for ${slotLabel}.`,
      components: [],
    });
    await ctx.deleteResponse();
    return;
  }

  if (item.validModifiers.length > 25) {
    throw new Error(
      `Item "${item.name}" has more valid modifiers than a select menu supports.`
    );
  }

  const modifiers = await Promise.all(
    item.validModifiers.map(async (modifierName) => {
      const modifier = await findModifierByName(modifierName);
      if (!modifier) {
        throw new Error(
          `Valid modifier "${modifierName}" for item "${item.name}" was not found.`
        );
      }
      return modifier;
    })
  );

  const selectMenu = new StringSelectMenu()
    .setCustomId(`gb_select_modifier_${slotId}_${originalMessageId}`)
    .setPlaceholder("Select a modifier...")
    .setRequired(true)
    .setValuesLength({ max: 1, min: 1 })
    .setOptions(
      ...(await Promise.all(
        modifiers.map(async (modifier) => {
          const emoji = await itemModifierToEmoji(modifier);
          const option = new StringSelectOption()
            .setLabel(modifier.name)
            .setValue(modifier.id);

          if (emoji) option.setEmoji(emoji);

          return option;
        })
      ))
    );

  await ctx.update({
    content: `Select a modifier for ${slotLabel}:`,
    components: [new ActionRow().addComponents(selectMenu)],
  });
}

export async function findEnchantsFromQuery(query: string): Promise<Enchant[]> {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  if (!normalizedQuery) {
    return [];
  }

  const enchants = (await getData()).enchants;

  const fuse = new Fuse(Object.values(enchants), {
    keys: ["name"],
  });

  return fuse
    .search(normalizedQuery)
    .slice(0, 5)
    .map(({ item }) => item);
}

export async function findGemsFromQuery(query: string): Promise<Gem[]> {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  if (!normalizedQuery) {
    return [];
  }

  const gems = (await getData()).gems;

  const fuse = new Fuse(Object.values(gems), {
    keys: ["name"],
  });

  return fuse
    .search(normalizedQuery)
    .slice(0, 5)
    .map(({ item }) => item);
}

export async function findModifiersFromQuery(
  query: string,
  validModifiers: string[]
): Promise<Modifier[]> {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  if (!normalizedQuery) {
    return [];
  }

  const modifiers = (await getData()).modifiers;

  const fuse = new Fuse(Object.values(modifiers), {
    keys: ["name"],
  });

  return fuse
    .search(normalizedQuery)
    .slice(0, 5)
    .filter(({ item }) => validModifiers.includes(item.name))
    .map(({ item }) => item);
}

async function parseSlotFromComponentRaw(
  raw: string,
  emptyItemId: string,
  level: number,
  mainType: MainType
): Promise<Slot> {
  const [itemName, enchantEmoji, modifierEmoji, gemEmojis] = raw
    .split("\n")
    .map((line) => line.split(": ")[1]?.trim());

  const item = await findItemByName(itemName ?? "None", mainType);

  const itemId = item?.id ?? emptyItemId;
  const gemIds = (
    await Promise.all(
      gemEmojis
        ?.split(" ")
        .map(
          async (gemEmoji) =>
            (await emojiToGem(emojiTextToResolvable(gemEmoji)))?.id ??
            EMPTY_GEM_ID
        ) ?? []
    )
  ).filter((gem_id) => gem_id !== EMPTY_GEM_ID);
  const enchantId =
    (await emojiToEnchant(emojiTextToResolvable(enchantEmoji ?? null)))?.id ??
    EMPTY_ENCHANTMENT_ID;
  const modifierId =
    (await emojiToModifier(emojiTextToResolvable(modifierEmoji ?? null)))?.id ??
    EMPTY_MODIFIER_ID;

  const actualLevel = item ? clamp(item.minLevel, level, item.maxLevel) : level;

  return {
    itemId,
    gemIds,
    enchantId,
    modifierId,
    level: actualLevel,
  };
}

async function parseMagicFsRaw(
  raw: string
): Promise<[MagicsEnum[], FightingStylesEnum[]]> {
  const emojis = raw.split(" ");
  const magics: MagicsEnum[] = [];
  const fs: FightingStylesEnum[] = [];

  for (const emoji of emojis) {
    const possibleMagicEnum = await emojiToMagicEnum(emoji);
    const possibleFsEnum = await emojiToFsEnum(emoji);

    if (possibleMagicEnum !== null) {
      magics.push(possibleMagicEnum);
      continue;
    }

    if (possibleFsEnum !== null) {
      fs.push(possibleFsEnum);
    }
  }

  return [magics, fs];
}

export async function parseGearbuilderComponentsIntoPlayer(
  components: ComponentsV2Components
): Promise<Player> {
  const emojis = await getEmojis();
  const itemFallbackText =
    "Item: Unset\nEnchant: Unset\nModifier: Unset\nGem(s): Unset";

  const player = createEmptyPlayer();
  const container = components[0];

  if (!container || container.type !== ComponentType.Container) return player;

  const sections = container.components.filter(
    (component) => component.type === ComponentType.Section
  );

  // components[1] is the second textdisplay in each section
  // (which has the data)
  const accessoryOneRaw =
    sections[0]?.components[1]?.content ?? itemFallbackText;
  const accessoryTwoRaw =
    sections[1]?.components[1]?.content ?? itemFallbackText;
  const accessoryThreeRaw =
    sections[2]?.components[1]?.content ?? itemFallbackText;
  const chestplateRaw = sections[3]?.components[1]?.content ?? itemFallbackText;
  const pantsRaw = sections[4]?.components[1]?.content ?? itemFallbackText;

  const statAllocationRaw =
    sections[5]?.components[1]?.content ?? "🟨 0 🟦 0 🟥 0 ⬜️ 0";
  const magicFsRaw =
    sections[6]?.components[1]?.content ??
    Formatter.emojiMention(
      emojis.magics["Acid"]?.id ?? "",
      emojis.magics["Acid"]?.name ?? ""
    ) ??
    "";
  const levelRaw = sections[7]?.components[1]?.content;

  player.level = Number.isInteger(Number(levelRaw)) ? Number(levelRaw) : 175;

  const level = Math.floor(player.level / 10) * 10;
  player.accessories = await Promise.all([
    parseSlotFromComponentRaw(
      accessoryOneRaw,
      EMPTY_ACCESSORY_ID,
      level,
      "Accessory"
    ),
    parseSlotFromComponentRaw(
      accessoryTwoRaw,
      EMPTY_ACCESSORY_ID,
      level,
      "Accessory"
    ),
    parseSlotFromComponentRaw(
      accessoryThreeRaw,
      EMPTY_ACCESSORY_ID,
      level,
      "Accessory"
    ),
  ]);
  player.chestplate = await parseSlotFromComponentRaw(
    chestplateRaw,
    EMPTY_CHESTPLATE_ID,
    level,
    "Chestplate"
  );
  player.boots = await parseSlotFromComponentRaw(
    pantsRaw,
    EMPTY_PANTS_ID,
    level,
    "Pants"
  );

  const [magics, fs] = await parseMagicFsRaw(magicFsRaw);

  player.magics = magics;
  player.fightingStyles = fs;

  const [spiritPoints, magicPoints, strengthPoints, weaponPoints] =
    statAllocationRaw.split(" ").filter((char) => !containsEmoji(char));

  player.vitalityPoints = Number(spiritPoints ?? 0);
  player.magicPoints = Number(magicPoints ?? 0);
  player.strengthPoints = Number(strengthPoints ?? 0);
  player.weaponPoints = Number(weaponPoints ?? 0);

  return player;
}

export function serializeTopLevelComponent(
  component: TopLevelComponents
): ComponentsV2Components[number] {
  switch (component.type) {
    case ComponentType.ActionRow:
    case ComponentType.Container:
    case ComponentType.File:
    case ComponentType.Label:
    case ComponentType.MediaGallery:
    case ComponentType.Section:
    case ComponentType.Separator:
    case ComponentType.TextDisplay:
      return component.toJSON() as ComponentsV2Components[number];
    default:
      throw new Error(
        `Unsupported top-level message component type: ${component.type}`
      );
  }
}

async function slotToRaw(slot: Slot): Promise<string> {
  const item = (await findItemById(slot.itemId)) ?? null;
  const itemName = item?.name ?? "Unset";

  const enchant = (await findEnchantById(slot.enchantId)) ?? null;
  const enchantEmoji =
    enchant && enchant.id !== EMPTY_ENCHANTMENT_ID
      ? await itemEnchantToEmoji(enchant)
      : null;

  const modifier = (await findModifierById(slot.modifierId)) ?? null;
  const modifierEmoji = modifier ? await itemModifierToEmoji(modifier) : null;

  const gemEmojis = (
    await Promise.all(
      slot.gemIds.map(async (gemId) => {
        const gem = await findGemById(gemId);
        return gem ? await itemGemToEmoji(gem) : null;
      })
    )
  )
    .filter((emoji): emoji is string => emoji !== null)
    .join(" ");

  return [
    `Item: ${itemName === "None" ? "Unset" : itemName}`,
    `Enchant: ${(enchantEmoji as string) ?? "Unset"}`,
    `Modifier: ${(modifierEmoji as string) ?? "Unset"}`,
    `Gem(s): ${gemEmojis || "Unset"}`,
  ].join("\n");
}

export async function parsePlayerIntoGearbuilderComponents(
  player: Player,
  authorUsername: string
) {
  const magicEmojis = (await getEmojis()).magics;
  const defaultMagicEmoji = magicEmojis["Acid"];

  if (!defaultMagicEmoji) {
    throw new Error(
      "Default Acid emoji not found while parsing player into GearBuilder components."
    );
  }

  const accessoryRows = await Promise.all(
    player.accessories.map(async (accessory) => await slotToRaw(accessory))
  );

  const magicFsText = (
    await Promise.all([
      ...player.magics.map(async (magic: MagicsEnum) =>
        magicToEmoji(magicEnumToName(magic) ?? "Acid")
      ),
      ...player.fightingStyles.map(async (fightingStyle: FightingStylesEnum) =>
        fsToEmoji(fsEnumToName(fightingStyle) ?? "Basic Combat")
      ),
    ])
  )
    .filter(
      (emoji): emoji is string => typeof emoji === "string" && emoji.length > 0
    )
    .join(" ");

  const component = new Container().addComponents(
    new TextDisplay().setContent(`## Gearbuilder (BETA)`),
    new Section()
      .setComponents(
        new TextDisplay().setContent("Accessory:"),
        new TextDisplay().setContent(
          accessoryRows[0] ??
            "Item: Unset\nEnchant: Unset\nModifier: Unset\nGem(s): Unset"
        )
      )
      .setAccessory(
        new Button()
          .setLabel("Modify")
          .setStyle(ButtonStyle.Secondary)
          .setCustomId("gb_choose_acc_1")
      ),
    new Section()
      .setComponents(
        new TextDisplay().setContent("Accessory:"),
        new TextDisplay().setContent(
          accessoryRows[1] ??
            "Item: Unset\nEnchant: Unset\nModifier: Unset\nGem(s): Unset"
        )
      )
      .setAccessory(
        new Button()
          .setLabel("Modify")
          .setStyle(ButtonStyle.Secondary)
          .setCustomId("gb_choose_acc_2")
      ),
    new Section()
      .setComponents(
        new TextDisplay().setContent("Accessory:"),
        new TextDisplay().setContent(
          accessoryRows[2] ??
            "Item: Unset\nEnchant: Unset\nModifier: Unset\nGem(s): Unset"
        )
      )
      .setAccessory(
        new Button()
          .setLabel("Modify")
          .setStyle(ButtonStyle.Secondary)
          .setCustomId("gb_choose_acc_3")
      ),
    new Section()
      .setComponents(
        new TextDisplay().setContent("Chestplate:"),
        new TextDisplay().setContent(await slotToRaw(player.chestplate))
      )
      .setAccessory(
        new Button()
          .setLabel("Modify")
          .setStyle(ButtonStyle.Secondary)
          .setCustomId("gb_choose_chest")
      ),
    new Section()
      .setComponents(
        new TextDisplay().setContent("Pants:"),
        new TextDisplay().setContent(await slotToRaw(player.boots))
      )
      .setAccessory(
        new Button()
          .setLabel("Modify")
          .setStyle(ButtonStyle.Secondary)
          .setCustomId("gb_choose_pants")
      ),
    new Separator(),
    new Section()
      .setComponents(
        new TextDisplay().setContent("Stat Allocation"),
        new TextDisplay().setContent(
          `🟨 ${player.vitalityPoints} 🟦 ${player.magicPoints} 🟥 ${player.strengthPoints} ⬜️ ${player.weaponPoints}`
        )
      )
      .setAccessory(
        new Button()
          .setLabel("Modify")
          .setStyle(ButtonStyle.Secondary)
          .setCustomId("gb_modify_statalloc")
      ),
    new Section()
      .setComponents(
        new TextDisplay().setContent("Magic/Fighting Styles"),
        new TextDisplay().setContent(
          magicFsText ||
            `${Formatter.emojiMention(defaultMagicEmoji.id, defaultMagicEmoji.name)}`
        )
      )
      .setAccessory(
        new Button()
          .setLabel("Modify")
          .setStyle(ButtonStyle.Secondary)
          .setCustomId("gb_modify_magicfs")
      ),
    new Section()
      .setComponents(
        new TextDisplay().setContent("Player Level"),
        new TextDisplay().setContent(String(player.level || 175))
      )
      .setAccessory(
        new Button()
          .setLabel("Modify")
          .setStyle(ButtonStyle.Secondary)
          .setCustomId("gb_modify_level")
      ),
    new Separator(),
    new ActionRow().addComponents(
      new Button()
        .setLabel("Get Stats")
        .setStyle(ButtonStyle.Success)
        .setCustomId("gb_get")
    ),
    new TextDisplay().setContent(
      `-# ${EMBED_FOOTER} | Command executed by \`${authorUsername}\``
    )
  );

  return component;
}

export async function openGearbuilderGemSearchModal(
  ctx: ComponentContext<"Button">,
  originalMessageId: string,
  slotId: "acc_1" | "acc_2" | "acc_3" | "chest" | "pants",
  gemIndex: number,
  gemCount: number
) {
  const slotLabel =
    slotId === "chest"
      ? "Chestplate"
      : slotId === "pants"
        ? "Pants"
        : `Accessory ${slotId.slice(-1)}`;

  await openGearbuilderSearchModal(
    ctx,
    "gem",
    slotId,
    slotLabel,
    originalMessageId,
    gemIndex,
    gemCount
  );
}
