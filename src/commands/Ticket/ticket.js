import { getColor } from '../../config/bot.js';
import { SlashCommandBuilder, PermissionFlagsBits, ChannelType, MessageFlags } from 'discord.js';
import { createEmbed, successEmbed, infoEmbed, warningEmbed } from '../../utils/embeds.js';
import { getGuildConfig, setGuildConfig } from '../../services/config/guildConfig.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { logger } from '../../utils/logger.js';
import { handleInteractionError, replyUserError, ErrorTypes } from '../../utils/errorHandler.js';
import {
    buildTicketPanelMessage,
    findTicketPanel,
    getLegacyTicketPanel,
    MAX_TICKET_PANELS,
    normalizeTicketPanel,
    normalizeTicketPanelId,
} from '../../services/ticketPanelService.js';

async function parsePanelId(interaction) {
    try {
        return normalizeTicketPanelId(interaction.options.getString('id'));
    } catch (error) {
        await replyUserError(interaction, { type: ErrorTypes.VALIDATION, message: error.message });
        return null;
    }
}

import ticketConfig from './modules/ticket_dashboard.js';

export default {
    data: new SlashCommandBuilder()
        .setName("ticket")
        .setDescription("Manages the server's ticket system.")
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
        .addSubcommand((subcommand) =>
            subcommand
                .setName("setup")
                .setDescription(
                    "Sets up the ticket creation panel in a specified channel.",
                )
                .addChannelOption((option) =>
                    option
.setName("panel_channel")
                        .setDescription(
                            "The channel where the ticket panel will be sent.",
                        )
                        .addChannelTypes(ChannelType.GuildText)
                        .setRequired(true),
                )

                .addStringOption((option) =>
                    option
                        .setName("panel_message")
                        .setDescription(
                            "The main message/description for the ticket panel.",
                        )
                        .setMaxLength(2000)
                        .setRequired(true),
                )
                .addStringOption((option) =>
                    option
                        .setName("button_label")
                        .setDescription(
                            "The label for the ticket creation button (default: Create Ticket)",
                        )
                        .setRequired(false),
                )
                .addStringOption((option) =>
                    option
                        .setName("panel_title")
                        .setDescription("The title shown on the ticket panel.")
                        .setMaxLength(256)
                        .setRequired(false),
                )
                .addStringOption((option) =>
                    option
                        .setName("thumbnail_url")
                        .setDescription("Small image shown beside the panel text.")
                        .setMaxLength(2048)
                        .setRequired(false),
                )
                .addStringOption((option) =>
                    option
                        .setName("image_url")
                        .setDescription("Large image shown below the panel text.")
                        .setMaxLength(2048)
                        .setRequired(false),
                )
                .addChannelOption((option) =>
                    option
                        .setName("category")
                        .setDescription(
                            "The category where new tickets will be created (optional).",
                        )
                        .addChannelTypes(ChannelType.GuildCategory)
                        .setRequired(false),
                )
                .addChannelOption((option) =>
                    option
                        .setName("closed_category")
                        .setDescription(
                            "The category where closed tickets will be moved (optional).",
                        )
                        .addChannelTypes(ChannelType.GuildCategory)
                        .setRequired(false),
                )
                .addRoleOption((option) =>
                    option
                        .setName("staff_role")
                        .setDescription(
                            "The role that can access tickets (optional).",
                        )
                        .setRequired(false),
                )
                .addIntegerOption((option) =>
                    option
                        .setName("max_tickets_per_user")
                        .setDescription("Maximum number of tickets a user can create (default: 3)")
                        .setMinValue(1)
                        .setMaxValue(10)
                        .setRequired(false),
                )
                .addBooleanOption((option) =>
                    option
                        .setName("dm_on_close")
                        .setDescription("Send DM to user when their ticket is closed (default: true)")
                        .setRequired(false),
                ),
        )
        .addSubcommand((subcommand) =>
            subcommand
                .setName("dashboard")
                .setDescription("Open the interactive ticket system dashboard"),
        )
        .addSubcommand((subcommand) =>
            subcommand
                .setName("panel-create")
                .setDescription("Create an additional ticket panel")
                .addStringOption((option) =>
                    option.setName("id").setDescription("Unique panel ID, such as billing").setMaxLength(32).setRequired(true),
                )
                .addChannelOption((option) =>
                    option.setName("channel").setDescription("Where to post this panel").addChannelTypes(ChannelType.GuildText).setRequired(true),
                )
                .addStringOption((option) =>
                    option.setName("title").setDescription("Panel title").setMaxLength(256).setRequired(true),
                )
                .addStringOption((option) =>
                    option.setName("message").setDescription("Panel description").setMaxLength(2000).setRequired(true),
                )
                .addStringOption((option) =>
                    option.setName("button_label").setDescription("Ticket button label").setMaxLength(80),
                )
                .addChannelOption((option) =>
                    option.setName("category").setDescription("Category for tickets from this panel").addChannelTypes(ChannelType.GuildCategory),
                )
                .addStringOption((option) =>
                    option.setName("thumbnail_url").setDescription("Small image beside the panel text").setMaxLength(2048),
                )
                .addStringOption((option) =>
                    option.setName("image_url").setDescription("Large image below the panel text").setMaxLength(2048),
                ),
        )
        .addSubcommand((subcommand) =>
            subcommand
                .setName("panel-edit")
                .setDescription("Edit an additional ticket panel")
                .addStringOption((option) =>
                    option.setName("id").setDescription("Panel ID to edit").setMaxLength(32).setRequired(true),
                )
                .addStringOption((option) =>
                    option.setName("title").setDescription("New panel title").setMaxLength(256),
                )
                .addStringOption((option) =>
                    option.setName("message").setDescription("New panel description").setMaxLength(2000),
                )
                .addStringOption((option) =>
                    option.setName("button_label").setDescription("New ticket button label").setMaxLength(80),
                )
                .addChannelOption((option) =>
                    option.setName("category").setDescription("New ticket category").addChannelTypes(ChannelType.GuildCategory),
                )
                .addBooleanOption((option) =>
                    option.setName("clear_category").setDescription("Remove this panel's ticket category"),
                )
                .addStringOption((option) =>
                    option.setName("thumbnail_url").setDescription("New small panel image URL").setMaxLength(2048),
                )
                .addBooleanOption((option) =>
                    option.setName("clear_thumbnail").setDescription("Remove the panel thumbnail"),
                )
                .addStringOption((option) =>
                    option.setName("image_url").setDescription("New large panel image URL").setMaxLength(2048),
                )
                .addBooleanOption((option) =>
                    option.setName("clear_image").setDescription("Remove the panel image"),
                ),
        )
        .addSubcommand((subcommand) =>
            subcommand
                .setName("panel-delete")
                .setDescription("Delete an additional ticket panel")
                .addStringOption((option) =>
                    option.setName("id").setDescription("Panel ID to delete").setMaxLength(32).setRequired(true),
                ),
        )
        .addSubcommand((subcommand) =>
            subcommand
                .setName("panel-list")
                .setDescription("List the server's additional ticket panels"),
        ),
    category: "ticket",

    async execute(interaction, config, client) {
        const deferred = await InteractionHelper.safeDefer(interaction, { flags: MessageFlags.Ephemeral });
        if (!deferred) {
            return;
        }

        if (
            !interaction.member.permissions.has(
                PermissionFlagsBits.ManageChannels,
            )
        ) {
            logger.warn('Ticket command permission denied', {
                userId: interaction.user.id,
                guildId: interaction.guildId,
                commandName: 'ticket'
            });
            return await replyUserError(interaction, { type: ErrorTypes.PERMISSION, message: 'You need the`Manage Channels` permission for this action.' });
        }

        const subcommand = interaction.options.getSubcommand();

        if (subcommand === "dashboard") {
            return ticketConfig.execute(interaction, config, client);
        }

        if (subcommand === "panel-list") {
            const guildConfig = await getGuildConfig(client, interaction.guildId);
            const panels = Array.isArray(guildConfig.ticketPanels) ? guildConfig.ticketPanels : [];
            const description = panels.length
                ? panels.map((panel) => `**${panel.id}** · <#${panel.channelId}> · Category: ${panel.categoryId ? `<#${panel.categoryId}>` : 'server default'}`).join('\n')
                : 'No additional ticket panels are configured.';
            return InteractionHelper.safeEditReply(interaction, {
                embeds: [infoEmbed('Ticket Panels', description)],
            });
        }

        if (subcommand === "panel-create") {
            const guildConfig = await getGuildConfig(client, interaction.guildId);
            const id = await parsePanelId(interaction);
            if (!id) return;
            const panels = Array.isArray(guildConfig.ticketPanels) ? guildConfig.ticketPanels : [];
            if (panels.some((panel) => panel.id === id)) {
                return replyUserError(interaction, { type: ErrorTypes.VALIDATION, message: `Panel \`${id}\` already exists.` });
            }
            if (panels.length >= MAX_TICKET_PANELS) {
                return replyUserError(interaction, { type: ErrorTypes.VALIDATION, message: `A server can have up to ${MAX_TICKET_PANELS} additional panels.` });
            }

            const channel = interaction.options.getChannel('channel');
            const category = interaction.options.getChannel('category');
            let panel;
            try {
                panel = normalizeTicketPanel({
                    id,
                    title: interaction.options.getString('title'),
                    description: interaction.options.getString('message'),
                    buttonLabel: interaction.options.getString('button_label'),
                    channelId: channel.id,
                    categoryId: category?.id || null,
                    thumbnailUrl: interaction.options.getString('thumbnail_url'),
                    imageUrl: interaction.options.getString('image_url'),
                });
            } catch (error) {
                return replyUserError(interaction, { type: ErrorTypes.VALIDATION, message: error.message });
            }
            const message = await channel.send(buildTicketPanelMessage(panel));
            panel.messageId = message.id;
            guildConfig.ticketPanels = [...panels, panel];
            try {
                await setGuildConfig(client, interaction.guildId, guildConfig);
            } catch (error) {
                await message.delete().catch((deleteError) => {
                    logger.error('Failed to remove an unconfigured ticket panel after save failed', {
                        guildId: interaction.guildId,
                        panelId: id,
                        error: deleteError,
                    });
                });
                throw error;
            }
            return InteractionHelper.safeEditReply(interaction, {
                embeds: [successEmbed('Ticket Panel Created', `Panel \`${id}\` was posted in ${channel}.`)],
            });
        }

        if (subcommand === "panel-edit") {
            const guildConfig = await getGuildConfig(client, interaction.guildId);
            const id = await parsePanelId(interaction);
            if (!id) return;
            const panels = Array.isArray(guildConfig.ticketPanels) ? guildConfig.ticketPanels : [];
            const index = panels.findIndex((panel) => panel.id === id);
            if (index === -1) {
                return replyUserError(interaction, { type: ErrorTypes.VALIDATION, message: `Panel \`${id}\` was not found.` });
            }

            const panel = { ...panels[index] };
            let changed = false;
            const title = interaction.options.getString('title');
            const messageText = interaction.options.getString('message');
            const buttonLabel = interaction.options.getString('button_label');
            const category = interaction.options.getChannel('category');
            const thumbnailUrl = interaction.options.getString('thumbnail_url');
            const imageUrl = interaction.options.getString('image_url');

            if (title !== null) { panel.title = title; changed = true; }
            if (messageText !== null) { panel.description = messageText; changed = true; }
            if (buttonLabel !== null) { panel.buttonLabel = buttonLabel; changed = true; }
            if (category) { panel.categoryId = category.id; changed = true; }
            if (interaction.options.getBoolean('clear_category')) { panel.categoryId = null; changed = true; }
            if (thumbnailUrl !== null) { panel.thumbnailUrl = thumbnailUrl; changed = true; }
            if (interaction.options.getBoolean('clear_thumbnail')) { panel.thumbnailUrl = null; changed = true; }
            if (imageUrl !== null) { panel.imageUrl = imageUrl; changed = true; }
            if (interaction.options.getBoolean('clear_image')) { panel.imageUrl = null; changed = true; }
            if (!changed) {
                return replyUserError(interaction, { type: ErrorTypes.VALIDATION, message: 'Choose at least one panel setting to update.' });
            }

            let updatedPanel;
            try {
                updatedPanel = normalizeTicketPanel(panel);
            } catch (error) {
                return replyUserError(interaction, { type: ErrorTypes.VALIDATION, message: error.message });
            }
            let panelChannel;
            try {
                panelChannel = await interaction.guild.channels.fetch(updatedPanel.channelId);
            } catch (error) {
                if (error.code !== 10003) throw error;
            }
            if (!panelChannel?.isTextBased?.() || typeof panelChannel.send !== 'function') {
                return replyUserError(interaction, { type: ErrorTypes.CONFIGURATION, message: 'The panel channel is unavailable. Recreate the panel in a valid text channel.' });
            }
            panels[index] = updatedPanel;
            guildConfig.ticketPanels = panels;
            await setGuildConfig(client, interaction.guildId, guildConfig);

            let refreshedMessage;
            try {
                const panelMessage = updatedPanel.messageId
                    ? await panelChannel.messages.fetch(updatedPanel.messageId).catch((error) => {
                        if (error.code === 10008) return null;
                        throw error;
                    })
                    : null;
                refreshedMessage = panelMessage
                    ? await panelMessage.edit(buildTicketPanelMessage(updatedPanel))
                    : await panelChannel.send(buildTicketPanelMessage(updatedPanel));
            } catch (error) {
                logger.error('Ticket panel settings saved but the published panel could not be refreshed', {
                    guildId: interaction.guildId,
                    panelId: id,
                    error,
                });
                return replyUserError(interaction, {
                    type: ErrorTypes.CONFIGURATION,
                    message: 'Panel settings were saved, but the posted panel could not be refreshed. Check bot permissions and run `/ticket panel-edit` again.',
                });
            }

            if (updatedPanel.messageId !== refreshedMessage.id) {
                updatedPanel.messageId = refreshedMessage.id;
                try {
                    await setGuildConfig(client, interaction.guildId, guildConfig);
                } catch (error) {
                    await refreshedMessage.delete().catch((deleteError) => {
                        logger.error('Failed to remove an untracked ticket panel after save failed', {
                            guildId: interaction.guildId,
                            panelId: id,
                            error: deleteError,
                        });
                    });
                    throw error;
                }
            }
            return InteractionHelper.safeEditReply(interaction, {
                embeds: [successEmbed('Ticket Panel Updated', `Panel \`${id}\` and its posted message were updated.`)],
            });
        }

        if (subcommand === "panel-delete") {
            const guildConfig = await getGuildConfig(client, interaction.guildId);
            const id = await parsePanelId(interaction);
            if (!id) return;
            const panels = Array.isArray(guildConfig.ticketPanels) ? guildConfig.ticketPanels : [];
            const panel = findTicketPanel(guildConfig, id);
            if (!panel) {
                return replyUserError(interaction, { type: ErrorTypes.VALIDATION, message: `Panel \`${id}\` was not found.` });
            }

            if (panel.channelId && panel.messageId) {
                let channel;
                try {
                    channel = await interaction.guild.channels.fetch(panel.channelId);
                } catch (error) {
                    if (error.code !== 10003) throw error;
                }
                if (channel?.messages) {
                    const message = await channel.messages.fetch(panel.messageId).catch((error) => {
                        if (error.code === 10008) return null;
                        throw error;
                    });
                    if (message) await message.delete();
                }
            }
            guildConfig.ticketPanels = panels.filter((entry) => entry.id !== id);
            await setGuildConfig(client, interaction.guildId, guildConfig);
            return InteractionHelper.safeEditReply(interaction, {
                embeds: [successEmbed('Ticket Panel Deleted', `Panel \`${id}\` was deleted.`)],
            });
        }

        if (subcommand === "setup") {
            const existingConfig = await getGuildConfig(client, interaction.guildId);
            if (existingConfig?.ticketPanelChannelId) {
                return await replyUserError(interaction, { type: ErrorTypes.UNKNOWN, message: `The default ticket panel is already set up in <#${existingConfig.ticketPanelChannelId}>. Use \`/ticket dashboard\` to edit it, or \`/ticket panel-create\` to add more panels.` });
            }

            const panelChannel =
                interaction.options.getChannel("panel_channel");
            const categoryChannel = interaction.options.getChannel("category");
            const closedCategoryChannel = interaction.options.getChannel("closed_category");
            const staffRole = interaction.options.getRole("staff_role");
const panelMessage = interaction.options.getString("panel_message") || "Click the button below to create a support ticket.";
            const buttonLabel =
                interaction.options.getString("button_label") ||
"Create Ticket";
            const panelTitle = interaction.options.getString("panel_title") || "Support Tickets";
            const thumbnailUrl = interaction.options.getString("thumbnail_url");
            const imageUrl = interaction.options.getString("image_url");
            const maxTicketsPerUser = interaction.options.getInteger("max_tickets_per_user") || 3;
const dmOnClose = interaction.options.getBoolean("dm_on_close") !== false;

            try {
                const sentPanel = await panelChannel.send(buildTicketPanelMessage({
                    ...getLegacyTicketPanel(existingConfig),
                    title: panelTitle,
                    description: panelMessage,
                    buttonLabel,
                    thumbnailUrl,
                    imageUrl,
                }));

                if (client.db && interaction.guildId) {
                    const currentConfig = existingConfig;
                    currentConfig.ticketCategoryId = categoryChannel ? categoryChannel.id : null;
                    currentConfig.ticketClosedCategoryId = closedCategoryChannel ? closedCategoryChannel.id : null;
                    currentConfig.ticketStaffRoleId = staffRole ? staffRole.id : null;
                    currentConfig.ticketPanelChannelId = panelChannel.id;
                    currentConfig.ticketPanelMessageId = sentPanel?.id || null;
                    currentConfig.ticketPanelMessage = panelMessage;
                    currentConfig.ticketPanelTitle = panelTitle;
                    currentConfig.ticketPanelThumbnailUrl = thumbnailUrl || null;
                    currentConfig.ticketPanelImageUrl = imageUrl || null;
                    currentConfig.ticketButtonLabel = buttonLabel;
                    currentConfig.maxTicketsPerUser = maxTicketsPerUser;
                    currentConfig.dmOnClose = dmOnClose;

                    await setGuildConfig(client, interaction.guildId, currentConfig);
                    logger.info('Ticket configuration saved', {
                        guildId: interaction.guildId,
                        categoryId: categoryChannel?.id,
                        closedCategoryId: closedCategoryChannel?.id,
                        staffRoleId: staffRole?.id,
                        maxTickets: maxTicketsPerUser,
                        dmOnClose: dmOnClose,
                    });
                } else {
                    logger.error('Ticket setup: database unavailable, panel sent but configuration was NOT saved', {
                        guildId: interaction.guildId,
                    });
                }

                let successMessage = `The ticket creation panel has been sent to ${panelChannel}.`;
                
                if (categoryChannel) {
                    successMessage += `New tickets will be created in the **${categoryChannel.name}** category.`;
                } else {
                    successMessage += 'New tickets will be created in a new "Tickets" category.';
                }
                
                if (closedCategoryChannel) {
                    successMessage += `Closed tickets will be moved to **${closedCategoryChannel.name}**.`;
                }
                
                if (staffRole) {
                    successMessage += `**${staffRole.name}** role will have access to tickets.`;
                }
                
                successMessage += `\n\n**Max Tickets Per User:** ${maxTicketsPerUser}\n**DM on Close:** ${dmOnClose ? 'Enabled' : 'Disabled'}`;

                await InteractionHelper.safeEditReply(interaction, {
                    embeds: [
                        successEmbed(
                            "Ticket Panel Set Up",
                            successMessage,
                        ),
                    ],
                });

                logger.info('Ticket panel setup completed', {
                    userId: interaction.user.id,
                    userTag: interaction.user.tag,
                    guildId: interaction.guildId,
                    panelChannelId: panelChannel.id,
                    categoryId: categoryChannel?.id,
                    closedCategoryId: closedCategoryChannel?.id,
                    staffRoleId: staffRole?.id,
                    maxTickets: maxTicketsPerUser,
                    dmOnClose: dmOnClose,
                    commandName: 'ticket_setup'
                });

                const logEmbed = createEmbed({
                    title: "Ticket System Setup (Configuration Log)",
                    description: `The ticket panel was set up in ${panelChannel} by ${interaction.user}.`,
                    color: getColor('warning')
                })
                    .addFields(
                        {
                            name: "Panel Channel",
                            value: panelChannel.toString(),
                            inline: true,
                        },
                        {
                            name: "Ticket Category",
                            value: categoryChannel
                                ? categoryChannel.toString()
                                : "None specified.",
                            inline: true,
                        },
                        {
                            name: "Closed Category",
                            value: closedCategoryChannel
                                ? closedCategoryChannel.toString()
                                : "None specified.",
                            inline: true,
                        },
                        {
                            name: "Staff Role",
                            value: staffRole
                                ? staffRole.toString()
                                : "None specified.",
                            inline: true,
                        },
                        {
                            name: "Max Tickets Per User",
                            value: maxTicketsPerUser.toString(),
                            inline: true,
                        },
                        {
                            name: "DM on Close",
                            value: dmOnClose ? 'Enabled' : 'Disabled',
                            inline: true,
                        },
                        {
                            name: "Moderator",
                            value: `${interaction.user.tag} (${interaction.user.id})`,
                            inline: false,
                        },
                    );

            } catch (error) {
                logger.error('Ticket setup error', {
                    error: error.message,
                    stack: error.stack,
                    userId: interaction.user.id,
                    guildId: interaction.guildId,
                    commandName: 'ticket_setup'
                });
                if (interaction.deferred || interaction.replied) {
                    await replyUserError(interaction, { type: ErrorTypes.UNKNOWN, message: 'Could not send the ticket panel or save configuration. Check the bot\'s permissions (especially the ability to send messages in the target channel) and database connection.' }).catch(err => {
                        logger.error('Failed to send error reply', {
                            error: err.message,
                            guildId: interaction.guildId
                        });
                    });
                } else {
                    await handleInteractionError(interaction, error, {
                        commandName: 'ticket_setup',
                        source: 'ticket_setup_command'
                    });
                }
            }
        }
    }
};