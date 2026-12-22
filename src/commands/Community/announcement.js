import {
  ChannelType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { handleInteractionError, replyUserError, ErrorTypes } from '../../utils/errorHandler.js';
import { getGuildConfig } from '../../services/config/guildConfig.js';
import { successEmbed, infoEmbed } from '../../utils/embeds.js';
import {
  addScheduledAnnouncement,
  cancelScheduledAnnouncement,
  findAnnouncementTemplate,
  normalizeAnnouncementPayload,
  postAnnouncement,
  removeAnnouncementTemplate,
  saveAnnouncementTemplate,
} from '../../services/announcementService.js';

const TEXT_CHANNELS = [ChannelType.GuildText, ChannelType.GuildAnnouncement];

function validationError(message) {
  const error = new Error(message);
  error.code = 'ANNOUNCEMENT_VALIDATION';
  return error;
}

function addPayloadOptions(command, { requiredDescription = false } = {}) {
  return command
    .addStringOption((option) => option.setName('title').setDescription('Embed title').setMaxLength(256))
    .addStringOption((option) => option.setName('description').setDescription('Announcement text').setMaxLength(4000).setRequired(requiredDescription))
    .addStringOption((option) => option.setName('color').setDescription('Six-digit hex color, such as #111111').setMaxLength(7))
    .addStringOption((option) => option.setName('thumbnail_url').setDescription('Small image shown beside the embed').setMaxLength(2048))
    .addStringOption((option) => option.setName('image_url').setDescription('Large image shown below the embed').setMaxLength(2048));
}

function getPayload(interaction) {
  return normalizeAnnouncementPayload({
    title: interaction.options.getString('title'),
    description: interaction.options.getString('description'),
    color: interaction.options.getString('color'),
    thumbnailUrl: interaction.options.getString('thumbnail_url'),
    imageUrl: interaction.options.getString('image_url'),
  });
}

function isPayloadProvided(interaction) {
  return ['title', 'description', 'color', 'thumbnail_url', 'image_url']
    .some((name) => interaction.options.getString(name) !== null);
}

function resolvePayload(interaction, config) {
  const templateName = interaction.options.getString('template');
  if (templateName) {
    if (isPayloadProvided(interaction)) {
      throw validationError('Choose a saved template or enter announcement content, not both.');
    }
    const template = findAnnouncementTemplate(config, templateName);
    if (!template) throw validationError(`Template \`${templateName}\` was not found.`);
    return template.payload;
  }
  return getPayload(interaction);
}

function resolveChannel(interaction) {
  const channel = interaction.options.getChannel('channel') || interaction.channel;
  if (!channel || !TEXT_CHANNELS.includes(channel.type)) {
    throw validationError('Choose a text or announcement channel.');
  }
  return channel;
}

function addTemplateOption(command, required = false) {
  return command.addStringOption((option) =>
    option.setName('template').setDescription('Use a saved announcement template').setMaxLength(32).setRequired(required),
  );
}

export default {
  data: new SlashCommandBuilder()
    .setName('announcement')
    .setDescription('Post, schedule, and manage announcement templates')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .setDMPermission(false)
    .addSubcommand((subcommand) =>
      addPayloadOptions(
        addTemplateOption(
          subcommand
            .setName('post')
            .setDescription('Post an announcement now')
            .addChannelOption((option) =>
              option.setName('channel').setDescription('Where to post').addChannelTypes(...TEXT_CHANNELS),
            ),
        ),
      ),
    )
    .addSubcommand((subcommand) =>
      addPayloadOptions(
        addTemplateOption(
          subcommand
            .setName('schedule')
            .setDescription('Schedule an announcement (ISO 8601 time with timezone)')
            .addStringOption((option) =>
              option.setName('at').setDescription('Example: 2027-01-01T12:00:00Z').setMaxLength(40).setRequired(true),
            )
            .addChannelOption((option) =>
              option.setName('channel').setDescription('Where to post').addChannelTypes(...TEXT_CHANNELS),
            ),
          false,
        ),
      ),
    )
    .addSubcommand((subcommand) =>
      addPayloadOptions(
        subcommand
          .setName('template-save')
          .setDescription('Save or replace an announcement template')
          .addStringOption((option) =>
            option.setName('name').setDescription('Template name').setMaxLength(32).setRequired(true),
          ),
      ),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('template-list')
        .setDescription('List saved announcement templates'),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('template-delete')
        .setDescription('Delete a saved announcement template')
        .addStringOption((option) =>
          option.setName('name').setDescription('Template name').setMaxLength(32).setRequired(true),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('schedule-list')
        .setDescription('List scheduled announcements'),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('schedule-cancel')
        .setDescription('Cancel a scheduled announcement')
        .addStringOption((option) =>
          option.setName('id').setDescription('Schedule ID from schedule-list').setMaxLength(8).setRequired(true),
        ),
    ),
  category: 'community',
  abuseProtection: { maxAttempts: 10, windowMs: 60_000 },

  async execute(interaction, _config, client) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageMessages)) {
      return replyUserError(interaction, {
        type: ErrorTypes.PERMISSION,
        message: 'You need **Manage Messages** to manage announcements.',
      });
    }

    if (!await InteractionHelper.safeDefer(interaction, { flags: MessageFlags.Ephemeral })) return;

    try {
      const config = await getGuildConfig(client, interaction.guildId);
      const subcommand = interaction.options.getSubcommand();

      if (subcommand === 'post') {
        const channel = resolveChannel(interaction);
        const payload = resolvePayload(interaction, config);
        const message = await postAnnouncement(interaction.guild, channel.id, payload);
        return InteractionHelper.safeEditReply(interaction, {
          embeds: [successEmbed('Announcement Posted', `Posted in ${channel}. [Jump to message](${message.url})`)],
        });
      }

      if (subcommand === 'schedule') {
        const channel = resolveChannel(interaction);
        const runAt = interaction.options.getString('at');
        if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/i.test(runAt)) {
          throw validationError('Use an ISO 8601 time with a timezone, such as `2027-01-01T12:00:00Z`.');
        }
        const payload = resolvePayload(interaction, config);
        const job = await addScheduledAnnouncement(client, interaction.guild, interaction.guildId, channel.id, runAt, payload);
        return InteractionHelper.safeEditReply(interaction, {
          embeds: [successEmbed('Announcement Scheduled', `ID: \`${job.id}\`\nChannel: ${channel}\nTime: <t:${Math.floor(Date.parse(job.runAt) / 1000)}:F>`)],
        });
      }

      if (subcommand === 'template-save') {
        const template = await saveAnnouncementTemplate(
          client,
          interaction.guildId,
          interaction.options.getString('name'),
          getPayload(interaction),
        );
        return InteractionHelper.safeEditReply(interaction, {
          embeds: [successEmbed('Template Saved', `Template \`${template.name}\` is ready to use.`)],
        });
      }

      if (subcommand === 'template-list') {
        const templates = Array.isArray(config.announcementTemplates) ? config.announcementTemplates : [];
        const description = templates.length
          ? templates.map((template) => `• \`${template.name}\``).join('\n')
          : 'No templates saved.';
        return InteractionHelper.safeEditReply(interaction, {
          embeds: [infoEmbed('Announcement Templates', description)],
        });
      }

      if (subcommand === 'template-delete') {
        const name = interaction.options.getString('name');
        await removeAnnouncementTemplate(client, interaction.guildId, name);
        return InteractionHelper.safeEditReply(interaction, {
          embeds: [successEmbed('Template Deleted', `Template \`${name}\` was deleted.`)],
        });
      }

      if (subcommand === 'schedule-list') {
        const jobs = Array.isArray(config.scheduledAnnouncements) ? config.scheduledAnnouncements : [];
        const description = jobs.length
          ? jobs.map((job) => `\`${job.id}\` · <#${job.channelId}> · <t:${Math.floor(Date.parse(job.runAt) / 1000)}:F>${job.failedAt ? ' · Failed' : ''}`).join('\n')
          : 'No announcements scheduled.';
        return InteractionHelper.safeEditReply(interaction, {
          embeds: [infoEmbed('Scheduled Announcements', description)],
        });
      }

      const id = interaction.options.getString('id');
      await cancelScheduledAnnouncement(client, interaction.guildId, id);
      return InteractionHelper.safeEditReply(interaction, {
        embeds: [successEmbed('Schedule Cancelled', `Scheduled announcement \`${id}\` was cancelled.`)],
      });
    } catch (error) {
      if (error.code === 'ANNOUNCEMENT_VALIDATION') {
        return replyUserError(interaction, {
          type: ErrorTypes.VALIDATION,
          message: error.message,
        });
      }
      await handleInteractionError(interaction, error, {
        commandName: 'announcement',
        subcommand: interaction.options.getSubcommand(),
      });
    }
  },
};
