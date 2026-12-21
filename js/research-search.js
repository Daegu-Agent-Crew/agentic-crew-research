import { ResearchData } from "./research-data.js";

/**
 * Filters the hub's tracked topics. It reads only published topic data, never the page, so
 * the page's search action and the action bridge share one implementation.
 */
export class ResearchSearch {
  /** No filters: every topic, in signal order. */
  static DEFAULT_FILTERS = {
    query: "",
    category: "",
    kind: "",
    tag: "",
    minSignal: 0,
    maxAgeHours: 0,
    limit: 0,
  };

  /**
   * Every tag any topic carries, sorted.
   *
   * :return: The tag list.
   */
  static allTags() {
    const tags = new Set();
    for (const topic of ResearchData.TOPICS) {
      for (const tag of topic.tags) {
        tags.add(tag);
      }
    }
    return [...tags].sort();
  }

  /**
   * The input schema of search_topics, shared by the page's action and the bridge's.
   *
   * :return: The object schema.
   */
  static inputSchema() {
    return {
      type: "object",
      additionalProperties: false,
      properties: {
        query: {
          type: "string",
          maxLength: ResearchData.LIMITS.maxQueryLength,
          description: "Words to match in a topic's title, hook, summary, source or tags. Leave out for all.",
        },
        category: {
          type: "string",
          enum: ResearchData.CATEGORIES.map((category) => category.id),
          description: "Only topics in this category. Leave out for all.",
        },
        kind: {
          type: "string",
          enum: ResearchData.KINDS.map((kind) => kind.id),
          description: "Only topics from this kind of source. Leave out for all.",
        },
        tag: {
          type: "string",
          enum: ResearchSearch.allTags(),
          description: "Only topics carrying this tag. Leave out for all.",
        },
        minSignal: {
          type: "integer",
          minimum: 0,
          maximum: 5,
          description: "Only topics whose signal is at least this value (0 to 5). 0 or leave out for all.",
        },
        maxAgeHours: {
          type: "integer",
          minimum: 0,
          maximum: 1000,
          description: "Only topics at most this many hours old. 0 or leave out for all.",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 20,
          description: "Return at most this many topics, strongest signal first. Leave out for all matches.",
        },
      },
    };
  }

  /**
   * Check filter input and fill in defaults. A refusal changes nothing.
   *
   * :param input: The filter values given.
   * :return: {ok: true, filters} or {ok: false, reason, field}
   */
  static parse(input = {}) {
    const query = String(input.query ?? "").trim();
    if (query.length > ResearchData.LIMITS.maxQueryLength) {
      return {
        ok: false,
        reason: `Keep the search to ${ResearchData.LIMITS.maxQueryLength} characters or fewer.`,
        field: "query",
      };
    }
    const category = String(input.category ?? "");
    if (category !== "" && !ResearchData.CATEGORIES.some((entry) => entry.id === category)) {
      return { ok: false, reason: "Choose a category from the hub's own list.", field: "category" };
    }
    const kind = String(input.kind ?? "");
    if (kind !== "" && !ResearchData.KINDS.some((entry) => entry.id === kind)) {
      return { ok: false, reason: "Choose a kind of source from the hub's own list.", field: "kind" };
    }
    const tag = String(input.tag ?? "");
    if (tag !== "" && !ResearchSearch.allTags().includes(tag)) {
      return { ok: false, reason: "Choose a tag from the hub's own list.", field: "tag" };
    }
    const minSignal = input.minSignal === undefined || input.minSignal === null || input.minSignal === "" ? 0 : Number(input.minSignal);
    if (!Number.isInteger(minSignal) || minSignal < 0 || minSignal > 5) {
      return { ok: false, reason: "The minimum signal must be a whole number from 0 to 5.", field: "minSignal" };
    }
    const maxAgeHours = input.maxAgeHours === undefined || input.maxAgeHours === null || input.maxAgeHours === "" ? 0 : Number(input.maxAgeHours);
    if (!Number.isInteger(maxAgeHours) || maxAgeHours < 0 || maxAgeHours > 1000) {
      return { ok: false, reason: "The maximum age must be a whole number of hours from 0 to 1000.", field: "maxAgeHours" };
    }
    let limit = 0;
    if (input.limit !== undefined && input.limit !== null && input.limit !== "") {
      limit = Number(input.limit);
      if (!Number.isInteger(limit) || limit < 1 || limit > 20) {
        return { ok: false, reason: "The limit must be a whole number from 1 to 20.", field: "limit" };
      }
    }
    return {
      ok: true,
      filters: { query: query, category: category, kind: kind, tag: tag, minSignal: minSignal, maxAgeHours: maxAgeHours, limit: limit },
    };
  }

  /**
   * Say whether one topic passes the filters.
   *
   * :param topic: The tracked topic.
   * :param filters: The parsed filters.
   * :return: True when the topic matches.
   */
  static matches(topic, filters) {
    if (filters.category && topic.category !== filters.category) {
      return false;
    }
    if (filters.kind && topic.kind !== filters.kind) {
      return false;
    }
    if (filters.tag && !topic.tags.includes(filters.tag)) {
      return false;
    }
    if (filters.minSignal > 0 && topic.signal < filters.minSignal) {
      return false;
    }
    if (filters.maxAgeHours > 0 && topic.ageHours > filters.maxAgeHours) {
      return false;
    }
    if (filters.query) {
      const words = [topic.id, topic.title, topic.hook, topic.summary, topic.source, ...topic.tags].join(" ").toLowerCase();
      if (!words.includes(filters.query.toLowerCase())) {
        return false;
      }
    }
    return true;
  }

  /**
   * Put topics in the hub's display order: strongest signal first, then most mentions.
   *
   * :param topics: The topics to order.
   * :return: A new, ordered list.
   */
  static sort(topics) {
    return [...topics].sort((a, b) => b.signal - a.signal || b.mentions - a.mentions || a.id.localeCompare(b.id));
  }

  /**
   * The published view of one topic.
   *
   * :param topic: The tracked topic.
   * :return: The topic's public fields as plain JSON.
   */
  static card(topic) {
    return {
      id: topic.id,
      title: topic.title,
      source: topic.source,
      kind: topic.kind,
      category: topic.category,
      signal: topic.signal,
      mentions: topic.mentions,
      ageHours: topic.ageHours,
      tags: topic.tags.slice(),
      hook: topic.hook,
      summary: topic.summary,
      url: topic.url,
    };
  }

  /**
   * Find the topics that pass the filters, in display order.
   *
   * :param filters: The parsed filters.
   * :return: {totalMatched, count, topics}
   */
  static run(filters) {
    const matched = ResearchSearch.sort(ResearchData.TOPICS.filter((topic) => ResearchSearch.matches(topic, filters)));
    const shown = filters.limit > 0 ? matched.slice(0, filters.limit) : matched;
    return {
      totalMatched: matched.length,
      count: shown.length,
      topics: shown.map(ResearchSearch.card),
    };
  }

  /**
   * The full search: check the input, then find the topics. This is what the page's
   * search_topics action and the bridge's shared read both return.
   *
   * :param input: The filter values given.
   * :return: {ok: true, filters, totalMatched, count, topics}, or a refusal
   */
  static search(input = {}) {
    const parsed = ResearchSearch.parse(input);
    if (!parsed.ok) {
      return parsed;
    }
    const result = ResearchSearch.run(parsed.filters);
    return {
      ok: true,
      filters: parsed.filters,
      totalMatched: result.totalMatched,
      count: result.count,
      topics: result.topics,
    };
  }
}
