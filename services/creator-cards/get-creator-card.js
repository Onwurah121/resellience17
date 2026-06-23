const validator = require('@app-core/validator');
const { throwAppError } = require('@app-core/errors');
const { appLogger } = require('@app-core/logger');
const CreatorCard = require('@app/repository/creator-card');
const CreatorCardsMessages = require('@app/messages/creator-cards');

const spec = `root {
  slug string<trim|minLength:5|maxLength:50>
  access_code? string<trim|length:6>
}`;

const parsedSpec = validator.parse(spec);

async function getCreatorCard(serviceData, options = {}) {
  let response;
  const data = validator.validate(serviceData, parsedSpec);

  try {
    const { slug, access_code } = data;

    const card = await CreatorCard.findOne({
      query: { slug },
    });

    // --- Access Rule 1: Card not found → NF01 ---
    if (!card) {
      throwAppError(CreatorCardsMessages.CARD_NOT_FOUND, 'NF01');
    }

    // --- Access Rule 2: Card is draft → NF02 ---
    if (card.status === 'draft') {
      throwAppError(CreatorCardsMessages.CARD_IS_DRAFT, 'NF02');
    }

    // --- Access Rule 3: Private card, no access_code → AC03 ---
    if (card.access_type === 'private' && !access_code) {
      throwAppError(CreatorCardsMessages.PRIVATE_CARD_ACCESS_CODE_REQUIRED, 'AC03');
    }

    // --- Access Rule 4: Private card, wrong access_code → AC04 ---
    if (card.access_type === 'private' && access_code && card.access_code !== access_code) {
      throwAppError(CreatorCardsMessages.INVALID_ACCESS_CODE, 'AC04');
    }

    // --- Build response (serialize _id → id, omit access_code) ---
    response = {
      id: card._id,
      title: card.title,
      description: card.description || null,
      slug: card.slug,
      creator_reference: card.creator_reference,
      links: card.links || [],
      service_rates: card.service_rates || null,
      status: card.status,
      access_type: card.access_type,
      created: card.created,
      updated: card.updated,
      deleted: card.deleted && card.deleted > 0 ? card.deleted : null,
    };
  } catch (error) {
    appLogger.errorX(error, 'get-creator-card-error');
    throw error;
  }

  return response;
}

module.exports = getCreatorCard;
