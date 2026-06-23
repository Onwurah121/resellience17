const validator = require('@app-core/validator');
const { throwAppError, ERROR_CODE } = require('@app-core/errors');
const { appLogger } = require('@app-core/logger');
const { randomBytes } = require('@app-core/randomness');
const CreatorCard = require('@app/repository/creator-card');
const CreatorCardsMessages = require('@app/messages/creator-cards');

const spec = `root {
  title string<trim|minLength:3|maxLength:100>
  description? string<trim|maxLength:500>
  slug? string<trim|minLength:5|maxLength:50>
  creator_reference string<trim|length:20>
  links[]? {
    title string<trim|minLength:1|maxLength:100>
    url string<trim|maxLength:200|startsWith:http>
  }
  service_rates? {
    currency string<trim|uppercase>(NGN|USD|GBP|GHS)
    rates[] {
      name string<trim|minLength:3|maxLength:100>
      description? string<trim|maxLength:250>
      amount number<min:1>
    }
  }
  status string(draft|published)
  access_type? string(public|private)
  access_code? string<trim|length:6>
}`;

const parsedSpec = validator.parse(spec);

const slugValidationSpec = `root {
  slug string<trim|minLength:5|maxLength:50>
}`;

const parsedSlugValidationSpec = validator.parse(slugValidationSpec);

function isValidSlugChar(char) {
  if (char >= 'a' && char <= 'z') return true;
  if (char >= 'A' && char <= 'Z') return true;
  if (char >= '0' && char <= '9') return true;
  if (char === '-') return true;
  if (char === '_') return true;
  return false;
}

function isValidAccessCodeChar(char) {
  if (char >= 'a' && char <= 'z') return true;
  if (char >= 'A' && char <= 'Z') return true;
  if (char >= '0' && char <= '9') return true;
  return false;
}

function generateSlugFromTitle(title) {
  const slug = title.toLowerCase();
  let result = '';
  for (let i = 0; i < slug.length; i++) {
    const char = slug[i];
    if (char === ' ' || char === '\t') {
      result += '-';
    } else if (isValidSlugChar(char)) {
      result += char;
    }
  }
  // Collapse multiple hyphens
  let cleaned = '';
  for (let i = 0; i < result.length; i++) {
    if (result[i] === '-' && (i === 0 || result[i - 1] === '-')) {
      continue;
    }
    cleaned += result[i];
  }
  // Remove trailing hyphen
  while (cleaned.length > 0 && cleaned[cleaned.length - 1] === '-') {
    cleaned = cleaned.substring(0, cleaned.length - 1);
  }
  // Remove leading hyphen
  while (cleaned.length > 0 && cleaned[0] === '-') {
    cleaned = cleaned.substring(1);
  }
  return cleaned;
}

async function createCreatorCard(serviceData, options = {}) {
  let response;
  const data = validator.validate(serviceData, parsedSpec);

  try {
    // --- Business Rule: access_type defaults to "public" ---
    const accessType = data.access_type || 'public';

    // --- Business Rule: AC01 - access_code required when access_type is private ---
    if (accessType === 'private' && !data.access_code) {
      throwAppError(CreatorCardsMessages.ACCESS_CODE_REQUIRED, 'AC01');
    }

    // --- Business Rule: AC05 - access_code must not be set on public cards ---
    if (accessType === 'public' && data.access_code) {
      throwAppError(CreatorCardsMessages.ACCESS_CODE_NOT_ALLOWED, 'AC05');
    }

    // --- Business Rule: Validate access_code is alphanumeric ---
    if (data.access_code) {
      for (let i = 0; i < data.access_code.length; i++) {
        if (!isValidAccessCodeChar(data.access_code[i])) {
          throwAppError(CreatorCardsMessages.INVALID_ACCESS_CODE_FORMAT, ERROR_CODE.VALIDATIONERR);
        }
      }
    }

    // --- Business Rule: Validate slug characters ---
    if (data.slug) {
      for (let i = 0; i < data.slug.length; i++) {
        if (!isValidSlugChar(data.slug[i])) {
          throwAppError(CreatorCardsMessages.INVALID_SLUG_CHARACTERS, 'SL02');
        }
      }
    }

    // --- Business Rule: Validate links URLs start with http:// or https:// ---
    if (data.links && data.links.length > 0) {
      for (let i = 0; i < data.links.length; i++) {
        const { url } = data.links[i];
        if (!url.startsWith('http://') && !url.startsWith('https://')) {
          throwAppError(CreatorCardsMessages.INVALID_LINK_URL, ERROR_CODE.VALIDATIONERR);
        }
      }
    }

    // --- Business Rule: service_rates.rates must be non-empty if service_rates present ---
    if (data.service_rates) {
      if (!data.service_rates.rates || data.service_rates.rates.length === 0) {
        throwAppError(CreatorCardsMessages.SERVICE_RATES_EMPTY, ERROR_CODE.VALIDATIONERR);
      }
    }

    // --- Slug handling ---
    let finalSlug;
    if (data.slug) {
      // Client-provided slug: check uniqueness
      const existingCard = await CreatorCard.findOne({
        query: { slug: data.slug },
      });
      if (existingCard) {
        throwAppError(CreatorCardsMessages.SLUG_TAKEN, 'SL02');
      }
      finalSlug = data.slug;
    } else {
      // Auto-generate slug from title
      let generatedSlug = generateSlugFromTitle(data.title);
      // If shorter than 5 or already taken, append suffix
      let needsSuffix = generatedSlug.length < 5;
      if (!needsSuffix) {
        const existingCard = await CreatorCard.findOne({
          query: { slug: generatedSlug },
        });
        if (existingCard) {
          needsSuffix = true;
        }
      }
      if (needsSuffix) {
        const suffix = randomBytes(6);
        if (generatedSlug.length > 0) {
          generatedSlug = `${generatedSlug}-${suffix}`;
        } else {
          generatedSlug = `card-${suffix}`;
        }
        // Ensure length is at least 5 and at most 50
        if (generatedSlug.length < 5) {
          generatedSlug += randomBytes(5 - generatedSlug.length);
        }
        if (generatedSlug.length > 50) {
          generatedSlug = generatedSlug.substring(0, 50);
        }
      }
      // Validate auto-generated slug against VSL rules
      validator.validate({ slug: generatedSlug }, parsedSlugValidationSpec);
      finalSlug = generatedSlug;
    }

    const now = Date.now();

    const cardData = {
      title: data.title,
      description: data.description || null,
      slug: finalSlug,
      creator_reference: data.creator_reference,
      links: data.links || [],
      service_rates: data.service_rates || null,
      status: data.status,
      access_type: accessType,
      access_code: data.access_code || null,
    };

    const createdCard = await CreatorCard.create(cardData);

    response = {
      id: createdCard._id,
      title: createdCard.title,
      description: createdCard.description,
      slug: createdCard.slug,
      creator_reference: createdCard.creator_reference,
      links: createdCard.links,
      service_rates: createdCard.service_rates,
      status: createdCard.status,
      access_type: createdCard.access_type,
      access_code: createdCard.access_code,
      created: createdCard.created,
      updated: createdCard.updated,
      deleted: null,
    };
  } catch (error) {
    appLogger.errorX(error, 'create-creator-card-error');
    throw error;
  }

  return response;
}

module.exports = createCreatorCard;
