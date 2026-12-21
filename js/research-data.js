// The hub's published data: the AI and agent topics the crew is tracking, the filters it
// offers, and the partner desk it can ask. The page, the site actions and the action bridge
// all read this one module, so every view of the hub agrees.
export class ResearchData {
  /** Categories a topic can belong to. */
  static CATEGORIES = [
    { id: "agents", label: "Agents" },
    { id: "tools", label: "Tools" },
    { id: "research", label: "Research" },
    { id: "safety", label: "Safety" },
    { id: "community", label: "Community" },
  ];

  /** Kinds of source a topic can come from. */
  static KINDS = [
    { id: "news", label: "News" },
    { id: "paper", label: "Paper" },
    { id: "repo", label: "Repo" },
    { id: "discussion", label: "Discussion" },
  ];

  /** Curation stages a topic can be in. */
  static STAGES = [
    { id: "triage", label: "Triage" },
    { id: "watching", label: "Watching" },
    { id: "handoff", label: "Handoff" },
  ];

  /** The partner desk the hub's assistant can ask, after the visitor agrees on a card. */
  static PARTNER = {
    label: "Open Agentic Columnist Desk",
    networkUrl: "https://sfex11.github.io/agentic-column-desk/column_desk",
    pageUrl: "https://sfex11.github.io/agentic-column-desk/",
  };

  /**
   * Topics the crew is tracking. `signal` is 1 to 5 (how strong the story looks right now),
   * `mentions` counts community mentions seen so far, `ageHours` is how old the item is.
   */
  static TOPICS = [
    {
      id: "t-agent-deploy",
      title: "Agent pilots stall at the review gate, not the model",
      source: "Crew field notes",
      kind: "news",
      category: "agents",
      signal: 5,
      mentions: 412,
      ageHours: 3,
      tags: ["adoption", "review"],
      hook: "Twelve platform teams describe the same wall between a demo and a reviewed release.",
      summary: "Field notes from platform teams: prototypes delight, but no one owns the approval path for an agent that writes to production.",
      url: "https://crew-notes.example.org/agent-review-gate",
    },
    {
      id: "t-memory-handoff",
      title: "Team memory outlives the agent that wrote it",
      source: "Engineering digest",
      kind: "news",
      category: "agents",
      signal: 4,
      mentions: 268,
      ageHours: 7,
      tags: ["memory", "handoff"],
      hook: "Handoff notes written for the next agent are the real unit of team memory.",
      summary: "What survives when an assistant session ends: a folder of decisions that the next person, or the next agent, can pick up.",
      url: "https://engineering-digest.example.org/team-memory",
    },
    {
      id: "t-permission-prompt",
      title: "The permission prompt is the product",
      source: "Product notes",
      kind: "discussion",
      category: "tools",
      signal: 4,
      mentions: 190,
      ageHours: 12,
      tags: ["approval", "ux"],
      hook: "Users judge an agent by the quality of the questions it asks before it acts.",
      summary: "When an agent asks to send an email or delete a file, the approval prompt is the moment the user decides whether to trust it.",
      url: "https://product-notes.example.org/permission-prompt",
    },
    {
      id: "t-rubric-eval",
      title: "Eval farms are the new content farms",
      source: "Leaderboard watch",
      kind: "news",
      category: "research",
      signal: 4,
      mentions: 233,
      ageHours: 20,
      tags: ["evaluation", "labour"],
      hook: "Low-paid teams writing answer rubrics are the quiet labour behind every strong score.",
      summary: "Who writes the test questions, who grades them, and what happens when leaderboards compete for volume.",
      url: "https://leaderboard-watch.example.org/eval-farms",
    },
    {
      id: "t-benchmark-leak",
      title: "Public agent benchmarks leak their own test sets",
      source: "Modelwire blog",
      kind: "paper",
      category: "research",
      signal: 3,
      mentions: 145,
      ageHours: 26,
      tags: ["evaluation", "benchmarks"],
      hook: "Leaderboards reward memorized answers unless the test sets stay private.",
      summary: "A short paper argues that public agent benchmarks leak their test sets and stop measuring useful work.",
      url: "https://modelwire.example.org/benchmark-leak",
    },
    {
      id: "t-token-bill",
      title: "The token invoice nobody budgeted for",
      source: "Community forum",
      kind: "discussion",
      category: "community",
      signal: 3,
      mentions: 210,
      ageHours: 30,
      tags: ["cost", "adoption"],
      hook: "The first surprise in an agent rollout is often the bill.",
      summary: "A forum thread where finance and engineering teams compare notes on unexpected agent spending.",
      url: "https://forum.example.org/token-invoice",
    },
    {
      id: "t-voice-edit",
      title: "Your voice, edited out by a helpful rewrite",
      source: "Reader letter",
      kind: "discussion",
      category: "community",
      signal: 2,
      mentions: 88,
      ageHours: 44,
      tags: ["writing", "voice"],
      hook: "Polished rewrites sand off the odd details that make a column sound like its author.",
      summary: "What gets lost when a writing assistant rewrites a paragraph: the uneven rhythm, the private joke, the aside that carried the point.",
      url: "https://reader-letter.example.org/voice-edit",
    },
    {
      id: "t-approval-attack",
      title: "Prompt injection through tool results: a field report",
      source: "SecLab preprint",
      kind: "paper",
      category: "safety",
      signal: 5,
      mentions: 305,
      ageHours: 5,
      tags: ["injection", "safety"],
      hook: "An agent that reads a web page can be told what to do by that page.",
      summary: "A field report on instructions hidden in tool results and why treating every result as data is not optional.",
      url: "https://seclab.example.org/tool-result-injection",
    },
    {
      id: "t-open-runtime",
      title: "A browser runtime that runs a partner network on your own key",
      source: "GitHub Trending",
      kind: "repo",
      category: "tools",
      signal: 5,
      mentions: 377,
      ageHours: 9,
      tags: ["runtime", "interop"],
      hook: "Open agentic sites call each other after a consent card, all inside the visitor's browser.",
      summary: "A runtime that loads another site's published agent network, checks the peer policy, and runs it on the visitor's own model key.",
      url: "https://github.example.org/agentic-web-runtime",
    },
  ];

  /** Research notes the hub starts with: the crew's own open notes. */
  static SEED_NOTES = [
    {
      id: "RN-001",
      topicId: "t-agent-deploy",
      text: "Cross-check the twelve rollout teams against the survey sample before citing the 58 percent figure.",
    },
    {
      id: "RN-002",
      topicId: "t-approval-attack",
      text: "Find the original disclosure thread and check whether the fix shipped before the preprint.",
    },
  ];

  /** Limits the page, the actions and the schema share. */
  static LIMITS = {
    minBriefTitleLength: 10,
    maxBriefTitleLength: 120,
    maxNoteLength: 600,
    maxQueryLength: 80,
  };

  /** Action names and descriptions shared by the page and the action bridge. */
  static DESCRIPTIONS = {
    getHubState: "Read the hub: categories, kinds, stages, every tracked topic with its metadata and curation stage, the research notes, the finalized research briefs, the latest brief, the current filter, the filter's results and the page facts, such as the partner desk link. Call it before answering about topics, notes or briefs, and again in each turn that needs it: the visitor can also use the page.",
    searchTopics: "Search the tracked AI and agent topics without changing the page. Every filter is optional: query matches words in a topic's title, hook, summary, source or tags; category and kind pick one list value; tag picks one tag; minSignal keeps topics with signal at least that value (1 to 5); maxAgeHours keeps topics at most that many hours old; limit caps how many are returned. Returns the matches, strongest signal first. Changes nothing.",
    setTopicStage: "Move one tracked topic to a curation stage: triage, watching or handoff. Returns the new version and the topic's stage, or ok false with a reason. Call it only when the visitor asks to change a topic's stage.",
    addResearchNote: "Add a research note to one tracked topic. Returns the note with its id and the new version, or ok false with a reason, such as an empty note or a topic whose brief is already finalized. Call it only when the visitor asks to save a note.",
    removeResearchNote: "Remove one research note by its id, unless it belongs to a finalized brief. Returns the new version, or ok false with a reason. Call it only when the visitor asks to remove a note.",
    finalizeResearchBrief: "Finalize a research brief for one topic from its research notes. First ask the visitor for the brief title unless they gave one. In the turn you call it, first call website_get_hub_state and wait for its result: this needs its current version, and results from earlier turns are not kept. The browser asks the visitor to confirm. A finalized brief locks its notes and cannot be undone on the page. Returns the brief, or ok false with the site's reason.",
  };
}
