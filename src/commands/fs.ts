import {
  Declare,
  Command,
  type CommandContext,
  createStringOption,
  Options,
  Embed,
} from "seyfert";
import { getData } from "@data";
import { findFightingStyleByName } from "@utils";
import { EMBED_COLOR_DEFAULT, EMBED_FOOTER } from "@constants";

const options = {
  name: createStringOption({
    description: "The name of the fighting style to display.",
    required: true,
    autocomplete: async (interaction) => {
      const fsData = (await getData()).fightingStyles;
      const focus = interaction.getInput();
      const response = fsData
        .filter((val) => val.name.toLowerCase().includes(focus.toLowerCase()))
        .slice(0, 25)
        .map((val) => ({ name: val.name, value: val.name }));

      return interaction.respond(response);
    },
  }),
};

@Declare({
  name: "fs",
  description: "Gets the stats of a fighting style given its name.",
})
@Options(options)
export default class FsCommand extends Command {
  override async run(ctx: CommandContext<typeof options>) {
    const response = ctx.options.name;
    const fs = await findFightingStyleByName(response);

    if (!fs) {
      await ctx.write({
        content: `Selected fighting style does not exist! Item: ${response}`,
      });
      return;
    }

    const unimbuedStrs: string[] = [];

    if (fs.unimbued.damage.max === fs.unimbued.damage.min) {
      unimbuedStrs.push(
        `<:power:1392363667059904632> ${fs.unimbued.damage.max}x`
      );
    } else {
      unimbuedStrs.push(
        `<:power:1392363667059904632> ${fs.unimbued.damage.min}x - ${fs.unimbued.damage.max}x`
      );
    }

    if (fs.unimbued.speed.max === fs.unimbued.speed.min) {
      unimbuedStrs.push(
        `<:attackspeed:1392364933722804274> ${fs.unimbued.speed.max}x`
      );
    } else {
      unimbuedStrs.push(
        `<:attackspeed:1392364933722804274> ${fs.unimbued.speed.min}x - ${fs.unimbued.speed.max}x`
      );
    }

    if (fs.unimbued.size.max === fs.unimbued.size.min) {
      unimbuedStrs.push(
        `<:attacksize:1392364917616807956> ${fs.unimbued.size.max}x`
      );
    } else {
      unimbuedStrs.push(
        `<:attacksize:1392364917616807956> ${fs.unimbued.size.min}x - ${fs.unimbued.size.max}x`
      );
    }

    const unimbuedStr = unimbuedStrs.join("\n");

    const imbuedStrs: string[] = [];

    if (fs.imbued.damage.max === fs.imbued.damage.min) {
      imbuedStrs.push(`<:power:1392363667059904632> ${fs.imbued.damage.max}x`);
    } else {
      imbuedStrs.push(
        `<:power:1392363667059904632> ${fs.imbued.damage.min}x - ${fs.imbued.damage.max}x`
      );
    }

    if (fs.imbued.speed.max === fs.imbued.speed.min) {
      imbuedStrs.push(
        `<:attackspeed:1392364933722804274> ${fs.imbued.speed.max}x`
      );
    } else {
      imbuedStrs.push(
        `<:attackspeed:1392364933722804274> ${fs.imbued.speed.min}x - ${fs.imbued.speed.max}x`
      );
    }

    if (fs.imbued.size.max === fs.imbued.size.min) {
      imbuedStrs.push(
        `<:attacksize:1392364917616807956> ${fs.imbued.size.max}x`
      );
    } else {
      imbuedStrs.push(
        `<:attacksize:1392364917616807956> ${fs.imbued.size.min}x - ${fs.imbued.size.max}x`
      );
    }

    const imbuedStr = imbuedStrs.join("\n");

    const embed = new Embed()
      .setAuthor({
        name: ctx.author.username,
        iconUrl: ctx.author.avatarURL(),
      })
      .setThumbnail(fs.imageId)
      .setTitle(fs.name)
      .setColor(EMBED_COLOR_DEFAULT)
      .setFooter({ text: EMBED_FOOTER })
      .setFields([
        {
          name: "Description",
          value: fs.legend,
        },
        {
          name: "Special Effect",
          value: fs.specialEffect,
          inline: true,
        },
        {
          name: "Unimbued Stats",
          value: unimbuedStr,
          inline: true,
        },
        {
          name: "Imbued Stats",
          value: imbuedStr,
          inline: true,
        },
      ]);

    await ctx.write({
      embeds: [embed],
    });
  }
}
