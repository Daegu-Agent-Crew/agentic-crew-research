// The actions this site shares with other agent sites, through its action bridge.
// The build names this file in bridge/agent-manifest.json. When another site's assistant
// calls this site, the bridge loads it in a hidden frame on this site's origin, which has
// no page. Only the names in the manifest's "actions.agentTools" reach a partner's agents.
//
// The shared read matches the page's own search_topics: same name, same input, same result.
// It reads only published topic data (js/research-data.js through js/research-search.js),
// never the page or anything one visitor did on it, such as notes or briefs.
import { ResearchData } from "../js/research-data.js";
import { ResearchSearch } from "../js/research-search.js";

/**
 * Shares the hub's public topic search with the site that calls its network.
 *
 * A partner's agent calls it from the partner's page. The read runs here, in a hidden frame
 * on this site's origin, with this site's own code. Nothing here can see the page or what
 * one visitor did on it.
 */
class BridgeActions {
  /**
   * The sites allowed to call this read, as exact origins with the port: the Columnist Desk
   * that is paired with this hub.
   */
  static CALLERS = [
    "https://sfex11.github.io",
  ];

  /**
   * Register the shared read.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(BridgeActions.searchTopicsAction());
  }

  /**
   * Describe the shared read of the topic search. Same name, input and result as the page's
   * own search_topics.
   *
   * :return: The action definition.
   */
  static searchTopicsAction() {
    return {
      name: "search_topics",
      description: ResearchData.DESCRIPTIONS.searchTopics,
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: ResearchSearch.inputSchema(),
      execute: BridgeActions.searchTopics,
    };
  }

  /**
   * Search the published topics.
   *
   * :param args: The filter values.
   * :return: The matches, or a refusal.
   */
  static searchTopics(args) {
    return ResearchSearch.search(args);
  }
}

// The bridge calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
