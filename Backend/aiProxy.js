import { answer as answerFromKnownFacts } from './chatbot.js';

const MAX_REPLY_LENGTH = 1200;

export class AssistantConfigurationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'AssistantConfigurationError';
  }
}

export class AssistantProviderError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = 'AssistantProviderError';
  }
}

const productCard = ({ id, name, price, stock, category }) => ({ id, name, price, stock, category });

function normalizeResponse(response, products) {
  if (!response || typeof response.text !== 'string' || !response.text.trim()) {
    throw new Error('The AI service returned an invalid response.');
  }
  const allowedProducts = new Map(products.map((product) => [product.id, product]));
  const productIds = Array.isArray(response.productIds) ? response.productIds : [];
  const cards = [...new Set(productIds)]
    .filter((id) => typeof id === 'string' && allowedProducts.has(id))
    .slice(0, 3)
    .map((id) => productCard(allowedProducts.get(id)));
  const suggestions = Array.isArray(response.suggestions)
    ? response.suggestions
      .filter((value) => typeof value === 'string' && value.trim())
      .slice(0, 3)
      .map((value) => value.trim().slice(0, 120))
    : [];
  return {
    text: response.text.trim().slice(0, MAX_REPLY_LENGTH),
    products: cards,
    ...(suggestions.length ? { suggestions } : {}),
  };
}

function buildAiPayload(message, data, contextProductId) {
  const { business, cfg, products } = data;
  const settings = business.storeSettings || {};
  return {
    message,
    contextProductId,
    business: {
      name: business.name,
      type: business.type,
      description: business.description,
      address: business.address,
      email: settings.contactEmail || business.email,
      phone: settings.contactPhone || business.phone,
    },
    assistant: {
      name: cfg.name,
      about: cfg.about,
      instructions: cfg.instructions,
      faqs: cfg.faqs || [],
    },
    products: products.map(({ id, name, description, category, price, stock, featured }) => ({
      id, name, description, category, price, stock, featured,
    })),
  };
}

export async function generateAssistantReply(
  message,
  data,
  contextProductId,
  { fetchImpl = fetch, env = process.env } = {},
) {
  const knownFactsReply = answerFromKnownFacts(message, data, contextProductId);
  if (!knownFactsReply.text.startsWith("I'm not sure I can answer that from this store's information.")) {
    return knownFactsReply;
  }

  if (!env.AI_SERVICE_URL || !env.AI_SERVICE_TOKEN) {
    throw new AssistantConfigurationError('The AI assistant is not configured. Please contact the store.');
  }
  let endpoint;
  try {
    endpoint = new URL(`${env.AI_SERVICE_URL.replace(/\/+$/, '')}/chat`);
  } catch {
    throw new AssistantConfigurationError('The AI service URL is invalid.');
  }
  if (!['http:', 'https:'].includes(endpoint.protocol)) {
    throw new AssistantConfigurationError('The AI service URL must use HTTP or HTTPS.');
  }

  let response;
  try {
    response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${env.AI_SERVICE_TOKEN}`,
      },
      body: JSON.stringify(buildAiPayload(message, data, contextProductId)),
      signal: AbortSignal.timeout(25000),
    });
  } catch (error) {
    throw new AssistantProviderError('Could not reach the AI service.', { cause: error });
  }
  if (response.status === 503) {
    throw new AssistantConfigurationError('The AI assistant is temporarily unavailable. Please try again.');
  }
  if (!response.ok) {
    throw new AssistantProviderError(`AI service request failed with status ${response.status}.`);
  }
  return normalizeResponse(await response.json(), data.products);
}
