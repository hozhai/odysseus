import type { ComponentsV2Components } from "@/types/seyfert";
import {
  formatTotalStats,
  parseGearbuilderComponentsIntoPlayer,
  playerToTotalStats,
  serializeTopLevelComponent,
} from "@/utils";
import { ComponentCommand, MessageFlags, type ComponentContext } from "seyfert";

export default class GearbuilderGetButton extends ComponentCommand {
  componentType = "Button" as const;

  override filter(ctx: ComponentContext<typeof this.componentType>) {
    return ctx.customId === "gb_get";
  }

  async run(ctx: ComponentContext<typeof this.componentType>) {
    const components: ComponentsV2Components = ctx.message.components.map(
      serializeTopLevelComponent
    );

    const player = await parseGearbuilderComponentsIntoPlayer(components);
    const totalStats = await playerToTotalStats(player);
    const formatted = formatTotalStats(totalStats);

    await ctx.write({
      content: formatted,
      flags: MessageFlags.Ephemeral,
    });
  }
}
