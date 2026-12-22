export function validateImageUrl(value, label = 'Image URL') {
  if (!value) return null;

  const text = String(value).trim();
  if (!text) return null;
  if (text.length > 2048) {
    throw new Error(`${label} must be 2048 characters or fewer.`);
  }

  let url;
  try {
    url = new URL(text);
  } catch {
    throw new Error(`${label} must be a valid HTTPS URL.`);
  }

  if (url.protocol !== 'https:' || url.username || url.password) {
    throw new Error(`${label} must be a valid HTTPS URL.`);
  }

  return url.toString();
}

export function applyEmbedMedia(embed, { thumbnailUrl, imageUrl } = {}) {
  if (thumbnailUrl) embed.setThumbnail(validateImageUrl(thumbnailUrl, 'Thumbnail URL'));
  if (imageUrl) embed.setImage(validateImageUrl(imageUrl, 'Image URL'));
  return embed;
}
