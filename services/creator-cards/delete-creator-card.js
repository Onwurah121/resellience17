const validator = require('@app-core/validator');
const { throwAppError } = require('@app-core/errors');
const { appLogger } = require('@app-core/logger');
const CreatorCard = require('@app/repository/creator-card');
const CreatorCardsMessages = require('@app/messages/creator-cards');

const spec = `root {
  slug string<trim|minLength:5|maxLength:50>
  creator_reference string<trim|length:20>
}`;

const parsedSpec = validator.parse(spec);

async function deleteCreatorCard(serviceData, options = {}) {
  let response;
  const data = validator.validate(serviceData, parsedSpec);

  try {
    const { slug } = data;

    const card = await CreatorCard.findOne({
      query: { slug },
    });

    if (!card) {
      throwAppError(CreatorCardsMessages.CARD_NOT_FOUND, 'NF01');
    }

    const now = Date.now();

    // Perform soft delete
    await CreatorCard.updateOne({
      query: { _id: card._id },
      updateValues: { deleted: now, updated: now },
    });

    // Build response with the updated deleted timestamp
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
      access_code: card.access_code || null,
      created: card.created,
      updated: now,
      deleted: now,
    };
  } catch (error) {
    appLogger.errorX(error, 'delete-creator-card-error');
    throw error;
  }

  return response;
}

module.exports = deleteCreatorCard;
