import { createEmbed } from './embeds.js';

export function buildPollEmbed(poll) {
  const options = poll.options.map((option, index) =>
    `${index + 1}. ${option.slice(0, 250)} - ${poll.counts[index] || 0} votes`,
  );
  const votingNote = poll.anonymous
    ? 'Votes are anonymous. Each submission counts.'
    : 'Select an option to vote. You can change your vote.';

  return createEmbed({
    title: poll.anonymous ? 'Anonymous Poll' : 'Poll',
    description: `**${poll.question.slice(0, 256)}**\n\n${options.join('\n')}\n\n${votingNote}`,
    color: 'primary',
  });
}
