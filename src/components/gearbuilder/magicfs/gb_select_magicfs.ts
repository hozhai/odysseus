import type { ComponentsV2Components } from "@/types/seyfert";
import {
  calculateStatBuild,
  fsNameToEnum,
  magicNameToEnum,
  parseGearbuilderComponentsIntoPlayer,
  parsePlayerIntoGearbuilderComponents,
  serializeTopLevelComponent,
} from "@/utils";
import { MessageFlags, ModalCommand, type ModalContext } from "seyfert";

const selectionRequirements: Record<
  string,
  { magics: number; fightingStyles: number }
> = {
  mage: { magics: 2, fightingStyles: 0 },
  berserker: { magics: 0, fightingStyles: 2 },
  warlock: { magics: 1, fightingStyles: 1 },
  conjurer: { magics: 1, fightingStyles: 0 },
  warlord: { magics: 0, fightingStyles: 1 },
  paladin: { magics: 1, fightingStyles: 0 },
  juggernaut: { magics: 0, fightingStyles: 1 },
  savant: { magics: 1, fightingStyles: 1 },
};

function getSelectedValues(value: string | string[] | undefined): string[] {
  if (value === undefined) {
    return [];
  }

  return Array.isArray(value) ? value : [value];
}

function isValidSelection(values: string[], expectedCount: number): boolean {
  return (
    values.length === expectedCount && new Set(values).size === values.length
  );
}

export default class GearbuilderSelectMagicFsModal extends ModalCommand {
  override filter(ctx: ModalContext) {
    return ctx.customId.startsWith("gb_select_magicfs_");
  }

  async run(ctx: ModalContext) {
    const match = ctx.customId.match(/^gb_select_magicfs_([a-z]+)_(\d+)$/);
    const statBuild = match?.[1];
    const originalMessageId = match?.[2];
    const requirements = statBuild
      ? selectionRequirements[statBuild]
      : undefined;

    if (!requirements || !originalMessageId) {
      await ctx.write({
        content:
          "Could not identify the Gearbuilder selection. Reopen it from the Gearbuilder message.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const originalMessage = await ctx.client.messages.fetch(
      originalMessageId,
      ctx.channelId
    );
    const components: ComponentsV2Components = originalMessage.components.map(
      serializeTopLevelComponent
    );
    const player = await parseGearbuilderComponentsIntoPlayer(components);
    const currentStatBuild = calculateStatBuild(
      player.vitalityPoints,
      player.magicPoints,
      player.strengthPoints,
      player.weaponPoints
    );

    if (currentStatBuild.toLowerCase() !== statBuild) {
      await ctx.write({
        content:
          "Your stat build changed while the modal was open. Reopen it and try again.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const selectedMagics =
      requirements.magics > 0
        ? getSelectedValues(
            ctx.getInputValue(
              `gb_select_magicfs_magic_${originalMessageId}`,
              false
            )
          )
        : [];
    const selectedFightingStyles =
      requirements.fightingStyles > 0
        ? getSelectedValues(
            ctx.getInputValue(
              `gb_select_magicfs_fighting_style_${originalMessageId}`,
              false
            )
          )
        : [];

    const magics = selectedMagics.map(magicNameToEnum);
    const fightingStyles = selectedFightingStyles.map(fsNameToEnum);

    if (
      !isValidSelection(selectedMagics, requirements.magics) ||
      magics.some((magic) => magic === null) ||
      !isValidSelection(selectedFightingStyles, requirements.fightingStyles) ||
      fightingStyles.some((fightingStyle) => fightingStyle === null)
    ) {
      await ctx.write({
        content:
          "The submitted selections were invalid. Reopen the modal from the Gearbuilder message and try again.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    player.magics = magics.filter((magic) => magic !== null);
    player.fightingStyles = fightingStyles.filter(
      (fightingStyle) => fightingStyle !== null
    );

    const newComponents = await parsePlayerIntoGearbuilderComponents(
      player,
      ctx.author.username
    );

    await originalMessage.edit({
      components: [newComponents],
      flags: MessageFlags.IsComponentsV2,
    });

    await ctx.write({
      content: "Successfully set magic and fighting styles.",
    });
    await ctx.deleteResponse();
  }
}
