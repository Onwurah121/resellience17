const CreatorCardsMessages = {
  SLUG_TAKEN: 'Slug is already taken',
  ACCESS_CODE_REQUIRED: 'access_code is required when access_type is private',
  ACCESS_CODE_NOT_ALLOWED: 'access_code can only be set on private cards',
  CARD_NOT_FOUND: 'Creator card not found',
  CARD_IS_DRAFT: 'Creator card is a draft and cannot be retrieved',
  PRIVATE_CARD_ACCESS_CODE_REQUIRED: 'This card is private. An access code is required',
  INVALID_ACCESS_CODE: 'Invalid access code',
  CARD_CREATED: 'Creator Card Created Successfully.',
  CARD_RETRIEVED: 'Creator Card Retrieved Successfully.',
  CARD_DELETED: 'Creator Card Deleted Successfully.',
  INVALID_ACCESS_CODE_FORMAT: 'access_code must contain only letters and numbers',
  INVALID_SLUG_CHARACTERS: 'Slug contains invalid characters',
  INVALID_LINK_URL: 'Link URL must start with http:// or https://',
  SERVICE_RATES_EMPTY: 'service_rates.rates must be a non-empty array',
};

module.exports = CreatorCardsMessages;
