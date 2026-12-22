import { ActionRowBuilder, MessageFlags, SlashCommandBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder } from 'discord.js';
import { logger } from '../../utils/logger.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { getPollKey } from '../../utils/database/keys.js';
import { buildPollEmbed } from '../../utils/polls.js';

const MAX_OPTIONS = 10;

export default {
    data: new SlashCommandBuilder()
        .setName('poll')
        .setDescription('Create a simple poll with up to 10 options')
        .addStringOption(option =>
            option.setName('question')
                .setDescription('The poll question')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('option1')
                .setDescription('First option')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('option2')
                .setDescription('Second option')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('option3')
                .setDescription('Third option (optional)')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('option4')
                .setDescription('Fourth option (optional)')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('option5')
                .setDescription('Fifth option (optional)')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('option6')
                .setDescription('Sixth option (optional)')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('option7')
                .setDescription('Seventh option (optional)')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('option8')
                .setDescription('Eighth option (optional)')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('option9')
                .setDescription('Ninth option (optional)')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('option10')
                .setDescription('Tenth option (optional)')
                .setRequired(false))
        .addBooleanOption(option =>
            option.setName('anonymous')
                .setDescription('Do not record voter IDs')
                .setRequired(false)),

    async execute(interaction, _guildConfig, client) {
        const deferSuccess = await InteractionHelper.safeDefer(interaction, { flags: MessageFlags.Ephemeral });
        if (!deferSuccess) {
            logger.warn(`Poll interaction defer failed`, {
                userId: interaction.user.id,
                guildId: interaction.guildId,
                commandName: 'poll'
            });
            return;
        }

        const question = interaction.options.getString('question');
        const isAnonymous = interaction.options.getBoolean('anonymous') || false;

        const options = [];
        for (let i = 1; i <= MAX_OPTIONS; i++) {
            const option = interaction.options.getString(`option${i}`);
            if (option) options.push(option);
        }

        if (options.length < 2) {
            throw new Error("You must provide at least 2 options for the poll.");
        }

        const pollId = interaction.id;
        const poll = {
            question,
            options,
            anonymous: isAnonymous,
            counts: options.map(() => 0),
            votes: isAnonymous ? null : {},
        };
        const menu = new StringSelectMenuBuilder()
            .setCustomId(`poll_vote:${pollId}`)
            .setPlaceholder('Cast your vote')
            .setMinValues(1)
            .setMaxValues(1)
            .addOptions(options.map((option, index) =>
                new StringSelectMenuOptionBuilder()
                    .setLabel(`${index + 1}. ${option}`.slice(0, 100))
                    .setValue(String(index)),
            ));

        const message = await interaction.channel.send({
            embeds: [buildPollEmbed(poll)],
            components: [new ActionRowBuilder().addComponents(menu)],
        });
        await client.db.set(getPollKey(interaction.guildId || interaction.channelId, pollId), {
            ...poll,
            channelId: message.channelId,
            messageId: message.id,
        });

        await InteractionHelper.safeEditReply(interaction, {
            content: 'Poll created.',
        });
    },
};