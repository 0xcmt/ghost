import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} from 'discord.js';
import { getColor } from '../config/bot.js';
import { applyEmbedMedia, validateImageUrl } from '../utils/embedMedia.js';

export const MAX_TICKET_PANELS = 20;

export function normalizeTicketPanelId(value) {
  const id = String(value || '').trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9_-]{0,31}$/.test(id)) {
    throw new Error('Panel IDs must be 1–32 characters using letters, numbers, hyphens, or underscores.');
  }
  if (id === 'default') throw new Error('The panel ID `default` is reserved.');
  return id;
}

export function normalizeTicketPanel(panel) {
  const title = String(panel.title || 'Support Tickets').trim();
  const description = String(panel.description || '').trim();
  const buttonLabel = String(panel.buttonLabel || 'Create Ticket').trim();
  if (!title || title.length > 256) throw new Error('Panel title must be 1–256 characters.');
  if (!description || description.length > 2000) throw new Error('Panel message must be 1–2000 characters.');
  if (!buttonLabel || buttonLabel.length > 80) throw new Error('Button label must be 1–80 characters.');

  return {
    id: normalizeTicketPanelId(panel.id),
    title,
    description,
    buttonLabel,
    channelId: panel.channelId || null,
    messageId: panel.messageId || null,
    categoryId: panel.categoryId || null,
    thumbnailUrl: validateImageUrl(panel.thumbnailUrl, 'Thumbnail URL'),
    imageUrl: validateImageUrl(panel.imageUrl, 'Image URL'),
  };
}

export function getLegacyTicketPanel(config) {
  return {
    id: 'default',
    title: config.ticketPanelTitle || 'Support Tickets',
    description: config.ticketPanelMessage || 'Click the button below to create a support ticket.',
    buttonLabel: config.ticketButtonLabel || 'Create Ticket',
    channelId: config.ticketPanelChannelId || null,
    messageId: config.ticketPanelMessageId || null,
    categoryId: config.ticketCategoryId || null,
    thumbnailUrl: config.ticketPanelThumbnailUrl || null,
    imageUrl: config.ticketPanelImageUrl || null,
  };
}

export function buildTicketPanelEmbed(panel) {
  const embed = new EmbedBuilder()
    .setTitle(panel.title || 'Support Tickets')
    .setDescription(panel.description || 'Click the button below to create a support ticket.')
    .setColor(getColor('info'));
  return applyEmbedMedia(embed, {
    thumbnailUrl: panel.thumbnailUrl,
    imageUrl: panel.imageUrl,
  });
}

export function buildTicketPanelMessage(panel) {
  const customId = panel.id === 'default' ? 'create_ticket' : `create_ticket:${panel.id}`;
  return {
    embeds: [buildTicketPanelEmbed(panel)],
    components: [
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(customId)
          .setLabel(panel.buttonLabel || 'Create Ticket')
          .setStyle(ButtonStyle.Secondary),
      ),
    ],
  };
}

export function findTicketPanel(config, panelId) {
  if (!panelId) return null;
  const panels = Array.isArray(config.ticketPanels) ? config.ticketPanels : [];
  return panels.find((panel) => panel.id === panelId) || null;
}
