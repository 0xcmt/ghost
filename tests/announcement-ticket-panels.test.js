import assert from 'node:assert/strict';
import test from 'node:test';
import { ChannelType } from 'discord.js';
process.env.DISCORD_TOKEN ||= 'test-token';
process.env.CLIENT_ID ||= '123456789012345678';
process.env.NODE_ENV ||= 'test';
process.env.LOG_LEVEL ||= 'error';

const {
  addScheduledAnnouncement,
  buildAnnouncementEmbed,
  cancelScheduledAnnouncement,
  checkScheduledAnnouncements,
  saveAnnouncementTemplate,
} = await import('../src/services/announcementService.js');
const {
  buildTicketPanelMessage,
  getLegacyTicketPanel,
  normalizeTicketPanelId,
  normalizeTicketPanel,
} = await import('../src/services/ticketPanelService.js');
const { getGuildConfigKey } = await import('../src/utils/database/keys.js');

function createFakeClient(guilds = []) {
  const records = new Map();
  return {
    db: {
      async get(key, fallback) {
        return records.has(key) ? records.get(key) : fallback;
      },
      async set(key, value) {
        records.set(key, value);
        return true;
      },
    },
    guilds: { cache: new Map(guilds.map((guild) => [guild.id, guild])) },
    records,
  };
}

function createTextChannel() {
  const sent = [];
  let canSend = true;
  const channel = {
    id: 'channel-1',
    type: ChannelType.GuildText,
    isTextBased: () => true,
    permissionsFor: () => ({ has: () => canSend }),
    async send(payload) {
      const message = { id: `message-${sent.length + 1}`, url: 'https://discord.com/channels/guild/channel/message' };
      sent.push({ payload, message });
      return message;
    },
    setCanSend(value) {
      canSend = value;
    },
    sent,
  };
  return channel;
}

test('announcement embed keeps its thumbnail and large image distinct', () => {
  const embed = buildAnnouncementEmbed({
    title: 'Update',
    description: 'Details',
    thumbnailUrl: 'https://cdn.example.com/thumb.png',
    imageUrl: 'https://cdn.example.com/banner.png',
  }).toJSON();

  assert.equal(embed.thumbnail.url, 'https://cdn.example.com/thumb.png');
  assert.equal(embed.image.url, 'https://cdn.example.com/banner.png');
  assert.throws(() => normalizeTicketPanelId('default'), /reserved/);
  assert.throws(() => buildAnnouncementEmbed({ description: 'Bad', imageUrl: 'http://example.com/image.png' }), /HTTPS/);
});

test('ticket panel uses a scoped button and separate thumbnail and image', () => {
  const panel = normalizeTicketPanel({
    id: 'billing',
    title: 'Billing',
    description: 'Open a billing ticket.',
    buttonLabel: 'Contact billing',
    thumbnailUrl: 'https://cdn.example.com/thumb.png',
    imageUrl: 'https://cdn.example.com/banner.png',
  });
  const message = buildTicketPanelMessage(panel);
  const embed = message.embeds[0].toJSON();

  assert.equal(message.components[0].toJSON().components[0].custom_id, 'create_ticket:billing');
  assert.equal(embed.thumbnail.url, 'https://cdn.example.com/thumb.png');
  assert.equal(embed.image.url, 'https://cdn.example.com/banner.png');
  assert.equal(
    buildTicketPanelMessage({ ...getLegacyTicketPanel({}), description: 'Open a ticket.' })
      .components[0].toJSON().components[0].custom_id,
    'create_ticket',
  );
});

test('scheduled announcements persist, deliver once, and retain failed jobs for cancellation', async () => {
  const channel = createTextChannel();
  const guild = {
    id: 'guild-1',
    channels: { async fetch() { return channel; } },
    members: { me: {} },
  };
  const client = createFakeClient([guild]);
  const runAt = new Date(Date.now() + 10_000).toISOString();
  const payload = { title: 'Release', description: 'New update' };

  await saveAnnouncementTemplate(client, guild.id, 'release', payload);
  await addScheduledAnnouncement(client, guild, guild.id, channel.id, runAt, payload);
  const before = client.records.get(getGuildConfigKey(guild.id));
  assert.equal(before.announcementTemplates[0].name, 'release');
  assert.equal(before.scheduledAnnouncements.length, 1);

  await checkScheduledAnnouncements(client, Date.parse(runAt) + 1);

  assert.equal(channel.sent.length, 1);
  assert.equal(channel.sent[0].payload.embeds[0].toJSON().title, 'Release');

  const failedRunAt = new Date(Date.now() + 20_000).toISOString();
  const failedJob = await addScheduledAnnouncement(client, guild, guild.id, channel.id, failedRunAt, payload);
  channel.setCanSend(false);
  await checkScheduledAnnouncements(client, Date.parse(failedRunAt) + 1);
  let after = client.records.get(getGuildConfigKey(guild.id));
  assert.equal(after.scheduledAnnouncements[0].failedAt !== undefined, true);

  await checkScheduledAnnouncements(client, Date.parse(failedRunAt) + 10 * 60_000);
  assert.equal(channel.sent.length, 1);
  await cancelScheduledAnnouncement(client, guild.id, failedJob.id);
  after = client.records.get(getGuildConfigKey(guild.id));
  assert.equal(after.scheduledAnnouncements.length, 0);
});
