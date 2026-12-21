// Registers this website's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// Each action wraps an operation of the running hub page (App.page) or the search module.
// The business rules stay in js/research-search.js and js/research-page.js. Operations
// return {ok: false, reason, field} when they refuse input, before changing anything. A
// throw is reported as "unknown". js/app.js is imported by the same URL that index.html
// uses, so there is one page state.
import { App } from "./js/app.js";
import { ResearchData } from "./js/research-data.js";
import { ResearchSearch } from "./js/research-search.js";

/**
 * Describes the hub's operations as actions the agents can call.
 *
 * The runtime validates arguments against inputSchema before execute runs, and asks the
 * visitor to confirm "irreversible" actions first.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.hubStateAction());
    actions.register(SiteActions.searchTopicsAction());
    actions.register(SiteActions.setTopicStageAction());
    actions.register(SiteActions.addResearchNoteAction());
    actions.register(SiteActions.removeResearchNoteAction());
    actions.register(SiteActions.finalizeResearchBriefAction());
  }

  /**
   * Describe a topic id argument, limited to the real tracked topics.
   *
   * :return: The schema.
   */
  static topicField() {
    return {
      type: "string",
      enum: ResearchData.TOPICS.map((topic) => topic.id),
      description: "Topic id from website_get_hub_state.",
    };
  }

  /**
   * The read action for the hub's data and the page's state.
   *
   * :return: The action definition.
   */
  static hubStateAction() {
    return {
      name: "get_hub_state",
      description: ResearchData.DESCRIPTIONS.getHubState,
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.readState,
    };
  }

  /**
   * Return a fresh copy of the page state.
   *
   * :return: The page state as plain JSON data.
   */
  static readState() {
    return App.page.readState();
  }

  /**
   * The read action that filters the published topics without changing the page.
   *
   * :return: The action definition.
   */
  static searchTopicsAction() {
    return {
      name: "search_topics",
      description: ResearchData.DESCRIPTIONS.searchTopics,
      effect: "read",
      inputSchema: ResearchSearch.inputSchema(),
      execute: SiteActions.searchTopics,
    };
  }

  /**
   * Filter the published topics through the page's own search.
   *
   * :param args: The validated filter values.
   * :return: The matches, or a refusal.
   */
  static searchTopics(args) {
    return App.page.searchTopics(args);
  }

  /**
   * A reversible write: move a topic to another curation stage.
   *
   * :return: The action definition.
   */
  static setTopicStageAction() {
    return {
      name: "set_topic_stage",
      description: ResearchData.DESCRIPTIONS.setTopicStage,
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["topicId", "stage"],
        properties: {
          topicId: SiteActions.topicField(),
          stage: {
            type: "string",
            enum: ResearchData.STAGES.map((entry) => entry.id),
            description: "The stage to move the topic to: triage, watching or handoff.",
          },
        },
      },
      execute: SiteActions.setTopicStage,
    };
  }

  /**
   * Move a topic's stage through the page's own operation.
   *
   * :param args: The validated arguments with topicId and stage.
   * :return: The new version and stage, or a refusal.
   */
  static setTopicStage(args) {
    return App.page.setTopicStage(args.topicId, args.stage);
  }

  /**
   * A reversible write: save a research note on a topic.
   *
   * :return: The action definition.
   */
  static addResearchNoteAction() {
    return {
      name: "add_research_note",
      description: ResearchData.DESCRIPTIONS.addResearchNote,
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["topicId", "text"],
        properties: {
          topicId: SiteActions.topicField(),
          text: {
            type: "string",
            maxLength: 800,
            description: "The note text the visitor gave. The site refuses an empty note or one over 600 characters, with its reason.",
          },
        },
      },
      execute: SiteActions.addResearchNote,
    };
  }

  /**
   * Add a research note through the page's own operation.
   *
   * :param args: The validated arguments with topicId and text.
   * :return: The saved note and version, or a refusal.
   */
  static addResearchNote(args) {
    return App.page.addResearchNote(args.topicId, args.text);
  }

  /**
   * A reversible write: remove a research note.
   *
   * :return: The action definition.
   */
  static removeResearchNoteAction() {
    return {
      name: "remove_research_note",
      description: ResearchData.DESCRIPTIONS.removeResearchNote,
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["noteId"],
        properties: {
          noteId: {
            type: "string",
            maxLength: 16,
            description: "The note id from website_get_hub_state, such as RN-003.",
          },
        },
      },
      execute: SiteActions.removeResearchNote,
    };
  }

  /**
   * Remove a research note through the page's own operation.
   *
   * :param args: The validated arguments with noteId.
   * :return: The new version and removed id, or a refusal.
   */
  static removeResearchNote(args) {
    return App.page.removeResearchNote(args.noteId);
  }

  /**
   * The irreversible operation: finalize a research brief from a topic's notes.
   *
   * :return: The action definition.
   */
  static finalizeResearchBriefAction() {
    return {
      name: "finalize_research_brief",
      description: ResearchData.DESCRIPTIONS.finalizeResearchBrief,
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["topicId", "title", "expectedVersion"],
        properties: {
          topicId: SiteActions.topicField(),
          title: {
            type: "string",
            maxLength: 200,
            description: "The brief title the visitor gave. The site refuses a title under 10 or over 120 characters after trimming, with its reason.",
          },
          expectedVersion: {
            type: "integer",
            minimum: 0,
            description: "The latest hub version in this turn, from website_get_hub_state or from a change made after that read.",
          },
        },
      },
      execute: SiteActions.finalizeResearchBrief,
    };
  }

  /**
   * Finalize a brief through the page's own operation.
   *
   * :param args: The validated, visitor-confirmed arguments.
   * :return: The finalized brief, or a refusal.
   */
  static finalizeResearchBrief(args) {
    return App.page.finalizeResearchBrief(args);
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
