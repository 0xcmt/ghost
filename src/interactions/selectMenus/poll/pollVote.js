import { MessageFlags } from 'discord.js';
import { getPollKey } from '../../../utils/database/keys.js';
import { buildPollEmbed } from '../../../utils/polls.js';

export default {
  name: 'poll_vote',
  async execute(interaction, client, [pollId]) {
    const scopeId = interaction.guildId || interaction.channelId;
    const key = getPollKey(scopeId, pollId);
    const poll = await client.db.get(key, null);

    if (!poll) {
      await interaction.reply({
        content: 'This poll is no longer available.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const optionIndex = Number(interaction.values?.[0]);
    if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= poll.options.length) {
      throw new Error(`Invalid option selected for poll ${pollId}.`);
    }

    if (poll.anonymous) {
      poll.counts[optionIndex] += 1;
    } else {
      if (!poll.votes || typeof poll.votes !== 'object') {
        throw new Error(`Poll ${pollId} has invalid vote data.`);
      }

      poll.votes[interaction.user.id] = optionIndex;
      poll.counts = poll.options.map((_, index) =>
        Object.values(poll.votes).filter((vote) => vote === index).length,
      );
    }

    await client.db.set(key, poll);
    await interaction.message.edit({ embeds: [buildPollEmbed(poll)] });
    await interaction.reply({
      content: 'Vote recorded.',
      flags: MessageFlags.Ephemeral,
    });
  },
};
