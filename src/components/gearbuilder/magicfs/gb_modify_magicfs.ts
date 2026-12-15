import { getData } from "@/data";
import type { ComponentsV2Components } from "@/types/seyfert";
import {
  calculateStatBuild,
  emojiResolvableToComponent,
  fsToEmoji,
  magicToEmoji,
  parseGearbuilderComponentsIntoPlayer,
  serializeTopLevelComponent,
} from "@/utils";
import {
  ComponentCommand,
  ComponentContext,
  Label,
  MessageFlags,
  Modal,
  StringSelectMenu,
  StringSelectOption,
} from "seyfert";

type SelectionType = "magic" | "fighting_style";

async function createSelectionLabel(
  selectionType: SelectionType,
  selectionCount: number,
  originalMessageId: string,
  options: { name: string }[]
) {
  const isMagic = selectionType === "magic";
  const label =
    selectionCount === 1
      ? `Choose a ${isMagic ? "magic" : "fighting style"}`
      : `Choose ${selectionCount} ${isMagic ? "magics" : "fighting styles"}`;
  const customId = `gb_select_magicfs_${selectionType}_${originalMessageId}`;
  const emojiForOption = isMagic ? magicToEmoji : fsToEmoji;
  const menu = new StringSelectMenu()
    .setCustomId(customId)
    .setRequired(true)
    .setValuesLength({ min: selectionCount, max: selectionCount })
    .setOptions(
      ...(await Promise.all(
        options.map(async ({ name }) => {
          return new StringSelectOption({
            label: name,
            value: name,
            emoji: emojiResolvableToComponent(await emojiForOption(name)),
          });
        })
      ))
    );

  return new Label().setLabel(label).setComponent(menu);
}

export default class GearbuilderModifyMagicFsButton extends ComponentCommand {
  componentType = "Button" as const;

  override filter(ctx: ComponentContext<typeof this.componentType>) {
    return ctx.customId === "gb_modify_magicfs";
  }

  async run(ctx: ComponentContext<typeof this.componentType>) {
    const originalMessage = ctx.message;
    const originalMessageId = originalMessage.id;
    const components: ComponentsV2Components = originalMessage.components.map(
      serializeTopLevelComponent
    );

    const player = await parseGearbuilderComponentsIntoPlayer(components);

    const statBuild = calculateStatBuild(
      player.vitalityPoints,
      player.magicPoints,
      player.strengthPoints,
      player.weaponPoints
    );

    if (["Oracle", "Warrior", "Knight"].includes(statBuild)) {
      await ctx.write({
        content: `Your stat build (${statBuild}) does not use magics nor fighting styles.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const { magics: magicData, fightingStyles: fsData } = await getData();

    const modal = new Modal()
      .setTitle(`Magic/FS for ${statBuild}`)
      .setCustomId(
        `gb_select_magicfs_${statBuild.toLowerCase()}_${originalMessageId}`
      );

    switch (statBuild) {
      case "Mage":
        modal.setComponents([
          await createSelectionLabel("magic", 2, originalMessageId, magicData),
        ]);
        break;
      case "Berserker":
        modal.setComponents([
          await createSelectionLabel(
            "fighting_style",
            2,
            originalMessageId,
            fsData
          ),
        ]);
        break;
      case "Warlock":
      // fall through
      case "Savant":
        modal.setComponents([
          await createSelectionLabel("magic", 1, originalMessageId, magicData),
          await createSelectionLabel(
            "fighting_style",
            1,
            originalMessageId,
            fsData
          ),
        ]);
        break;
      case "Conjurer":
      // fall through
      case "Paladin":
        modal.setComponents([
          await createSelectionLabel("magic", 1, originalMessageId, magicData),
        ]);
        break;
      case "Warlord":
      // fall through
      case "Juggernaut":
        modal.setComponents([
          await createSelectionLabel(
            "fighting_style",
            1,
            originalMessageId,
            fsData
          ),
        ]);
        break;
    }

    await ctx.interaction.modal(modal);
  }
}
