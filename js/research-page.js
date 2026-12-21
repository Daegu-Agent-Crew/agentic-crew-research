import { ResearchData } from "./research-data.js";
import { ResearchSearch } from "./research-search.js";

/**
 * Connects index.html to the hub's data. The page's forms and buttons call these methods,
 * and so does the assistant's actions module.
 *
 * Operations return plain JSON: a refusal is {ok: false, reason, field} and changes
 * nothing. Focus moves and form clearing stay in the form and button handlers; an
 * operation only clears the error message its own panel showed before.
 *
 * State kept in the page: the research notes, each topic's stage, the finalized briefs and
 * the current filter, with a version that rises on every change.
 */
export class ResearchPage {
  /** Page-only facts the assistant reads, by topic, with the id of the element holding each. */
  static FACTS = {
    about: "about",
    demo: "demo-note",
    hubNotes: "hub-note",
    columnDesk: "column-desk-note",
    contact: "contact",
  };

  /** The form field each refusal can focus, per panel. */
  static FIELD_IDS = {
    filter: {
      query: "filter-query",
      category: "filter-category",
      kind: "filter-kind",
      tag: "filter-tag",
      minSignal: "filter-minSignal",
    },
    note: { topicId: "note-topicId", text: "note-text" },
    brief: { topicId: "brief-topicId", title: "brief-title" },
  };

  /**
   * Create the page controller.
   *
   * :param doc: the page's document
   */
  constructor(doc) {
    this.doc = doc;
    // Rises on every change to the notes, stages, briefs or filter.
    this.version = 0;
    // Research notes, starting from the hub's seeded open notes.
    this.notes = ResearchData.SEED_NOTES.map((note) => ({ id: note.id, topicId: note.topicId, text: note.text }));
    // Notes get the next id in a run that never reuses an id: RN-001, RN-002, RN-003...
    this.noteCounter = this.notes.reduce((highest, note) => Math.max(highest, Number(String(note.id).replace(/^RN-/, '')) || 0), 0) + 1;
    // Curation stage by topic id; a topic without an entry is in triage.
    this.stages = {};
    // Finalized research briefs: {id, topicId, title, noteIds, status}.
    this.briefs = [];
    // The newest finalized brief, shown in its own panel.
    this.latestBriefId = null;
    // The filter the page's topic list shows.
    this.filters = { ...ResearchSearch.DEFAULT_FILTERS };
  }

  /**
   * Render the filters, topics, notes and briefs, then connect the forms.
   */
  start() {
    this.fillFilterSelects();
    this.fillTopicSelect(this.byId("note-topicId"));
    this.fillTopicSelect(this.byId("brief-topicId"));
    this.renderTopics();
    this.renderNotes();
    this.renderBriefs();
    this.byId("filter-form").addEventListener("submit", this.filterSubmit.bind(this));
    this.byId("filter-reset").addEventListener("click", this.filterReset.bind(this));
    this.byId("note-form").addEventListener("submit", this.noteSubmit.bind(this));
    this.byId("brief-form").addEventListener("submit", this.briefSubmit.bind(this));
  }

  /**
   * Read the page state for the assistant. It leaves out nothing: the hub holds no other
   * visitors' records.
   *
   * :return: the state as plain JSON
   */
  readState() {
    return {
      version: this.version,
      categories: ResearchData.CATEGORIES.map((entry) => ({ id: entry.id, label: entry.label })),
      kinds: ResearchData.KINDS.map((entry) => ({ id: entry.id, label: entry.label })),
      stages: ResearchData.STAGES.map((entry) => ({ id: entry.id, label: entry.label })),
      tags: ResearchSearch.allTags(),
      topics: this.topicsState(),
      notes: this.notesState(),
      briefs: this.briefsState(),
      latestBrief: this.latestBriefState(),
      filter: this.filterState(),
      pageFacts: this.pageFacts(),
      partner: this.partnerState(),
      limits: ResearchData.LIMITS,
    };
  }

  /**
   * Describe every tracked topic in display order, with its stage, note count and brief.
   *
   * :return: the topics as plain JSON
   */
  topicsState() {
    return ResearchSearch.sort(ResearchData.TOPICS).map((topic) => {
      const brief = this.briefFor(topic.id);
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
        stage: this.stageOf(topic.id),
        noteCount: this.notesFor(topic.id).length,
        briefId: brief ? brief.id : null,
      };
    });
  }

  /**
   * Describe every research note, saying whether a finalized brief locks it.
   *
   * :return: the notes as plain JSON
   */
  notesState() {
    return this.notes.map((note) => {
      const topic = this.topic(note.topicId);
      const brief = this.briefFor(note.topicId);
      return {
        id: note.id,
        topicId: note.topicId,
        topicTitle: topic.title,
        text: note.text,
        locked: Boolean(brief),
        briefId: brief ? brief.id : null,
      };
    });
  }

  /**
   * Describe the finalized research briefs.
   *
   * :return: the briefs as plain JSON
   */
  briefsState() {
    return this.briefs.map((brief) => ({
      id: brief.id,
      topicId: brief.topicId,
      topicTitle: this.topic(brief.topicId).title,
      title: brief.title,
      noteIds: brief.noteIds.slice(),
      noteCount: brief.noteIds.length,
      status: brief.status,
    }));
  }

  /**
   * Describe the newest finalized brief, or null when none is shown.
   *
   * :return: the brief, or null
   */
  latestBriefState() {
    return this.briefsState().find((brief) => brief.id === this.latestBriefId) || null;
  }

  /**
   * Describe the current filter and the topics it shows.
   *
   * :return: the filter values and results
   */
  filterState() {
    const result = ResearchSearch.run(this.filters);
    return {
      filters: { ...this.filters },
      totalMatched: result.totalMatched,
      count: result.count,
      results: result.topics.map((topic) => topic.id),
    };
  }

  /**
   * Read the facts that only the page's HTML holds, such as the partner link and contact.
   *
   * :return: the facts by topic, each with its text and links
   */
  pageFacts() {
    return ResearchPage.factsIn(this.doc);
  }

  /**
   * Read the page's facts from a document of the page: the page itself, or the copy the
   * action bridge fetches.
   *
   * :param doc: the page's document
   * :return: the facts by topic, each with its text and links
   */
  static factsIn(doc) {
    const facts = {};
    for (const [topic, id] of Object.entries(ResearchPage.FACTS)) {
      facts[topic] = ResearchPage.fact(doc.getElementById(id));
    }
    return facts;
  }

  /**
   * Read one page element's text and the address of each link in it.
   *
   * :param element: the element
   * :return: the text and the links
   */
  static fact(element) {
    const links = [];
    for (const link of element.querySelectorAll("a")) {
      links.push({ text: ResearchPage.plain(link.textContent), href: link.href });
    }
    return { text: ResearchPage.plain(element.textContent), links: links };
  }

  /**
   * Collapse runs of whitespace in page text.
   *
   * :param text: the raw text
   * :return: one clean line
   */
  static plain(text) {
    return String(text || "").replace(/\s+/g, " ").trim();
  }

  /**
   * Describe the partner desk and where the page links to it.
   *
   * :return: the partner's label, network URL and page link
   */
  partnerState() {
    const link = this.byId("column-desk-link");
    return {
      label: ResearchData.PARTNER.label,
      networkUrl: ResearchData.PARTNER.networkUrl,
      pageUrl: link.href || ResearchData.PARTNER.pageUrl,
    };
  }

  /**
   * Find a tracked topic by id.
   *
   * :param topicId: the topic's id
   * :return: The topic, or null.
   */
  topic(topicId) {
    for (const topic of ResearchData.TOPICS) {
      if (topic.id === topicId) {
        return topic;
      }
    }
    return null;
  }

  /**
   * The stage a topic is in.
   *
   * :param topicId: the topic's id
   * :return: "triage", "watching" or "handoff"
   */
  stageOf(topicId) {
    return this.stages[topicId] || "triage";
  }

  /**
   * The research notes of one topic.
   *
   * :param topicId: the topic's id
   * :return: the notes, in the order they were saved
   */
  notesFor(topicId) {
    return this.notes.filter((note) => note.topicId === topicId);
  }

  /**
   * The finalized brief of one topic, if any.
   *
   * :param topicId: the topic's id
   * :return: the brief, or null
   */
  briefFor(topicId) {
    return this.briefs.find((brief) => brief.topicId === topicId) || null;
  }

  /**
   * Search the published topics without changing the page.
   *
   * :param input: the filter values
   * :return: {ok: true, filters, totalMatched, count, topics}, or a refusal
   */
  searchTopics(input = {}) {
    return ResearchSearch.search(input);
  }

  /**
   * Change the filter the page's topic list shows.
   *
   * :param input: the filter values
   * :return: {ok: true, version, filter}, or a refusal
   */
  applyFilters(input = {}) {
    const parsed = ResearchSearch.parse(input);
    if (!parsed.ok) {
      return parsed;
    }
    this.filters = parsed.filters;
    this.version += 1;
    this.clearError("filter");
    this.renderTopics();
    const result = ResearchSearch.run(this.filters);
    this.announce(`${result.count} of ${result.totalMatched} topics shown.`);
    return { ok: true, version: this.version, filter: this.filterState() };
  }

  /**
   * Move one topic to a curation stage.
   *
   * :param topicId: the topic's id
   * :param stage: "triage", "watching" or "handoff"
   * :return: {ok: true, version, topicId, stage}, or a refusal
   */
  setTopicStage(topicId, stage) {
    const topic = this.topic(topicId);
    if (!topic) {
      return { ok: false, reason: "There is no topic with that id in the hub.", field: "topicId" };
    }
    if (!ResearchData.STAGES.some((entry) => entry.id === stage)) {
      return { ok: false, reason: "Choose triage, watching or handoff as the stage.", field: "stage" };
    }
    this.stages[topic.id] = stage;
    this.version += 1;
    this.clearError("stage");
    this.renderTopics();
    const label = ResearchData.STAGES.find((entry) => entry.id === stage).label;
    this.announce(`Moved "${topic.title}" to ${label}.`);
    return { ok: true, version: this.version, topicId: topic.id, stage: stage };
  }

  /**
   * The id the next research note will get.
   *
   * :return: such as RN-003
   */
  nextNoteId() {
    return `RN-${String(this.noteCounter).padStart(3, "0")}`;
  }

  /**
   * The id the next finalized brief will get.
   *
   * :return: such as BR-001
   */
  nextBriefId() {
    return `BR-${String(this.briefs.length + 1).padStart(3, "0")}`;
  }

  /**
   * Add a research note to one topic.
   *
   * :param topicId: the topic's id
   * :param text: the note text, up to 600 characters
   * :return: {ok: true, version, note}, or a refusal
   */
  addResearchNote(topicId, text) {
    const topic = this.topic(topicId);
    if (!topic) {
      return { ok: false, reason: "There is no topic with that id in the hub.", field: "topicId" };
    }
    const trimmed = String(text ?? "").trim();
    if (trimmed.length === 0) {
      return { ok: false, reason: "Write the note text first.", field: "text" };
    }
    if (trimmed.length > ResearchData.LIMITS.maxNoteLength) {
      return {
        ok: false,
        reason: `Keep a research note to ${ResearchData.LIMITS.maxNoteLength} characters or fewer.`,
        field: "text",
      };
    }
    const brief = this.briefFor(topic.id);
    if (brief) {
      return {
        ok: false,
        reason: `"${topic.title}" has a finalized brief (${brief.id}). Its notes are read-only.`,
        field: "topicId",
      };
    }
    const note = { id: this.nextNoteId(), topicId: topic.id, text: trimmed };
    this.notes.push(note);
    this.noteCounter += 1;
    this.version += 1;
    this.clearError("note");
    this.renderNotes();
    this.renderTopics();
    this.announce(`Saved note ${note.id} on "${topic.title}".`);
    return {
      ok: true,
      version: this.version,
      note: { id: note.id, topicId: note.topicId, topicTitle: topic.title, text: note.text, locked: false, briefId: null },
    };
  }

  /**
   * Remove one research note, unless a finalized brief locks it.
   *
   * :param noteId: the note's id, such as RN-001
   * :return: {ok: true, version, removed}, or a refusal
   */
  removeResearchNote(noteId) {
    const index = this.notes.findIndex((note) => note.id === noteId);
    if (index < 0) {
      return { ok: false, reason: "There is no research note with that id.", field: "noteId" };
    }
    const note = this.notes[index];
    const brief = this.briefFor(note.topicId);
    if (brief) {
      return {
        ok: false,
        reason: `Note ${note.id} belongs to the finalized brief ${brief.id} and cannot be removed.`,
        field: "noteId",
      };
    }
    this.notes.splice(index, 1);
    this.version += 1;
    this.clearError("note");
    this.renderNotes();
    this.renderTopics();
    this.announce(`Removed note ${noteId}.`);
    return { ok: true, version: this.version, removed: noteId };
  }

  /**
   * The read-only check for finalizing a research brief. The operation and the confirmation
   * dialog both call it, so they agree.
   *
   * :param args: the call's arguments, with topicId, title and expectedVersion
   * :return: {ok: true, details}, or a refusal with a reason and a field
   */
  checkBrief(args) {
    const topic = this.topic(args.topicId);
    if (!topic) {
      return { ok: false, reason: "There is no topic with that id in the hub.", field: "topicId" };
    }
    const title = String(args.title ?? "").trim();
    const min = ResearchData.LIMITS.minBriefTitleLength;
    const max = ResearchData.LIMITS.maxBriefTitleLength;
    if (title.length < min || title.length > max) {
      return { ok: false, reason: `Give the brief a title of ${min} to ${max} characters.`, field: "title" };
    }
    const notes = this.notesFor(topic.id);
    if (notes.length === 0) {
      return {
        ok: false,
        reason: `"${topic.title}" has no research notes yet. Add at least one research note before finalizing a brief.`,
        field: "topicId",
      };
    }
    const existing = this.briefFor(topic.id);
    if (existing) {
      return {
        ok: false,
        reason: `"${topic.title}" already has a finalized brief (${existing.id}).`,
        field: "topicId",
      };
    }
    if (!Number.isInteger(args.expectedVersion) || args.expectedVersion !== this.version) {
      return {
        ok: false,
        reason: "The hub changed since you looked. Read the hub again and pass the current version.",
        field: "expectedVersion",
      };
    }
    return {
      ok: true,
      details: {
        briefId: this.nextBriefId(),
        topicId: topic.id,
        topic: topic.title,
        title: title,
        notes: notes.map((note) => ({ id: note.id, text: note.text })),
      },
    };
  }

  /**
   * Finalize a research brief for a topic from its notes. This cannot be undone on the page.
   *
   * :param args: the call's arguments, with topicId, title and expectedVersion
   * :return: {ok: true, version, brief}, or a refusal
   */
  finalizeResearchBrief(args) {
    const check = this.checkBrief(args);
    if (!check.ok) {
      return check;
    }
    const details = check.details;
    const brief = {
      id: details.briefId,
      topicId: details.topicId,
      title: details.title,
      noteIds: details.notes.map((note) => note.id),
      status: "final",
    };
    this.briefs.push(brief);
    this.latestBriefId = brief.id;
    this.stages[brief.topicId] = "handoff";
    this.version += 1;
    this.clearError("brief");
    this.renderBriefs();
    this.renderNotes();
    this.renderTopics();
    this.announce(`Finalized brief ${brief.id} for "${details.topic}".`);
    return { ok: true, version: this.version, brief: this.latestBriefState() };
  }

  /**
   * The filter form's submit: apply the chosen filters to the topic list.
   *
   * :param event: the form's submit event
   */
  filterSubmit(event) {
    event.preventDefault();
    const result = this.applyFilters({
      query: this.value("filter-query"),
      category: this.value("filter-category"),
      kind: this.value("filter-kind"),
      tag: this.value("filter-tag"),
      minSignal: this.value("filter-minSignal"),
    });
    if (!result.ok) this.showError("filter", result);
  }

  /**
   * The "Clear filters" button: show every topic again.
   */
  filterReset() {
    const result = this.applyFilters(ResearchSearch.DEFAULT_FILTERS);
    if (!result.ok) this.showError("filter", result);
  }

  /**
   * The note form's submit: save a research note on the chosen topic.
   *
   * :param event: the form's submit event
   */
  noteSubmit(event) {
    event.preventDefault();
    const result = this.addResearchNote(this.value("note-topicId"), this.value("note-text"));
    if (!result.ok) {
      this.showError("note", result);
      return;
    }
    this.byId("note-text").value = "";
  }

  /**
   * The brief form's submit: finalize a brief for the chosen topic.
   *
   * :param event: the form's submit event
   */
  briefSubmit(event) {
    event.preventDefault();
    const result = this.finalizeResearchBrief({
      topicId: this.value("brief-topicId"),
      title: this.value("brief-title"),
      expectedVersion: this.version,
    });
    if (!result.ok) {
      this.showError("brief", result);
      return;
    }
    this.byId("brief-title").value = "";
  }

  /**
   * A stage button on a topic card.
   *
   * :param topicId: the topic's id
   * :param stage: the stage to move it to
   */
  stageClick(topicId, stage) {
    const result = this.setTopicStage(topicId, stage);
    if (!result.ok) this.showError("stage", result);
  }

  /**
   * A note's "Remove note" button.
   *
   * :param noteId: the note's id
   */
  removeNoteClick(noteId) {
    const result = this.removeResearchNote(noteId);
    if (!result.ok) this.showError("note", result);
  }

  /**
   * Show a refusal under one panel and, when the field has an input, move focus to it.
   * Only handlers call this, never the operations.
   *
   * :param panel: "filter", "stage", "note" or "brief"
   * :param result: the refusal, with reason and field
   */
  showError(panel, result) {
    const message = this.byId(`${panel}-error`);
    message.textContent = result.reason;
    message.hidden = false;
    const fieldId = (ResearchPage.FIELD_IDS[panel] || {})[result.field];
    if (fieldId) {
      this.byId(fieldId).focus();
    }
  }

  /**
   * Clear the refusal message a panel showed before, without moving focus.
   *
   * :param panel: "filter", "stage", "note" or "brief"
   */
  clearError(panel) {
    const message = this.byId(`${panel}-error`);
    message.textContent = "";
    message.hidden = true;
  }

  /**
   * Announce a short status line for screen readers.
   *
   * :param text: the line
   */
  announce(text) {
    this.byId("status").textContent = text;
  }

  /**
   * Fill the filter selects with an "Any" choice and the hub's own values.
   */
  fillFilterSelects() {
    const category = this.byId("filter-category");
    category.replaceChildren(new Option("Any category", ""));
    for (const entry of ResearchData.CATEGORIES) {
      category.append(new Option(entry.label, entry.id));
    }
    const kind = this.byId("filter-kind");
    kind.replaceChildren(new Option("Any kind", ""));
    for (const entry of ResearchData.KINDS) {
      kind.append(new Option(entry.label, entry.id));
    }
    const tag = this.byId("filter-tag");
    tag.replaceChildren(new Option("Any tag", ""));
    for (const name of ResearchSearch.allTags()) {
      tag.append(new Option(name, name));
    }
    const signal = this.byId("filter-minSignal");
    signal.replaceChildren(new Option("Any signal", "0"));
    for (let value = 1; value <= 5; value += 1) {
      signal.append(new Option(`${value} and up`, String(value)));
    }
  }

  /**
   * Fill a topic select with every tracked topic, in display order.
   *
   * :param select: the select element
   */
  fillTopicSelect(select) {
    select.replaceChildren(new Option("Choose a topic", ""));
    for (const topic of ResearchSearch.sort(ResearchData.TOPICS)) {
      select.append(new Option(`${topic.title} (${topic.id})`, topic.id));
    }
  }

  /**
   * Read an element's value by id.
   *
   * :param id: the element's id
   * :return: its value
   */
  value(id) {
    return this.byId(id).value;
  }

  /**
   * Return the element with this id.
   *
   * :param id: the element's id
   * :return: the element
   */
  byId(id) {
    return this.doc.getElementById(id);
  }

  /**
   * Create a detached element with text and an optional class.
   *
   * :param tag: the tag name
   * :param text: the text, or "" for none
   * :param className: the class name, or "" for none
   * :return: the element
   */
  element(tag, text = "", className = "") {
    const node = this.doc.createElement(tag);
    if (className) node.className = className;
    if (text !== "") node.textContent = text;
    return node;
  }

  /**
   * Create a button with a click handler.
   *
   * :param label: the button's text
   * :param onClick: the click handler
   * @param className
   * @return: the button
   */
  button(label, onClick, className = "small") {
    const node = this.element("button", label, className);
    node.type = "button";
    node.addEventListener("click", onClick);
    return node;
  }

  /**
   * Label of a list entry by id, or the id itself when it is not found.
   *
   * :param list: ResearchData.CATEGORIES, KINDS or STAGES
   * :param id: the entry's id
   * :return: the label
   */
  static labelOf(list, id) {
    const entry = list.find((item) => item.id === id);
    return entry ? entry.label : id;
  }

  /**
   * Render the topic list for the current filter.
   */
  renderTopics() {
    const holder = this.byId("topic-list");
    const result = ResearchSearch.run(this.filters);
    holder.replaceChildren();
    const noun = result.totalMatched === 1 ? "topic" : "topics";
    this.byId("result-count").textContent = result.count === result.totalMatched
      ? `${result.count} ${noun}`
      : `${result.count} of ${result.totalMatched} ${noun} match`;
    if (result.count === 0) {
      holder.append(this.element("p", "No topics match these filters. Clear the filters or loosen them.", "placeholder"));
      return;
    }
    for (const card of result.topics) {
      const topic = this.topic(card.id);
      const article = this.element("article", "", "topic");
      article.append(this.element("h3", topic.title));
      const meta = `${topic.source} · ${ResearchPage.labelOf(ResearchData.KINDS, topic.kind)} · ${ResearchPage.labelOf(ResearchData.CATEGORIES, topic.category)} · signal ${topic.signal}/5 · ${topic.mentions} mentions · ${topic.ageHours}h old`;
      article.append(this.element("p", meta, "meta"));
      article.append(this.element("p", topic.hook, "hook"));
      article.append(this.element("p", topic.summary));
      article.append(this.element("p", `Tags: ${topic.tags.join(", ")}`, "tags"));
      const brief = this.briefFor(topic.id);
      const stage = this.stageOf(topic.id);
      const stateLine = `Stage: ${ResearchPage.labelOf(ResearchData.STAGES, stage)} · Notes: ${this.notesFor(topic.id).length}${brief ? ` · Brief: ${brief.id} (final)` : ""}`;
      article.append(this.element("p", stateLine, "state-line"));
      const actions = this.element("div", "", "topic-actions");
      for (const entry of ResearchData.STAGES) {
        if (entry.id !== stage) {
          actions.append(this.button(`Move to ${entry.label}`, () => this.stageClick(topic.id, entry.id)));
        }
      }
      article.append(actions);
      holder.append(article);
    }
  }

  /**
   * Render the research notes.
   */
  renderNotes() {
    const holder = this.byId("note-list");
    holder.replaceChildren();
    const notes = this.notesState();
    if (notes.length === 0) {
      holder.append(this.element("p", "No research notes yet.", "placeholder"));
      return;
    }
    const list = this.element("ol", "", "notes");
    for (const note of notes) {
      const item = this.element("li", "", "note-item");
      const lock = note.locked ? ` · locked in ${note.briefId}` : "";
      item.append(this.element("strong", `${note.id} · ${note.topicTitle}`));
      item.append(this.element("span", lock, "lock"));
      item.append(this.element("p", note.text, "note-text"));
      if (!note.locked) {
        item.append(this.button("Remove note", () => this.removeNoteClick(note.id)));
      }
      list.append(item);
    }
    holder.append(list);
  }

  /**
   * Render the newest finalized brief and the list of all finalized briefs.
   */
  renderBriefs() {
    const latest = this.byId("latest-brief");
    latest.replaceChildren();
    const briefs = this.briefsState();
    const newest = briefs.find((brief) => brief.id === this.latestBriefId);
    if (!newest) {
      latest.append(this.element("p", "A finalized research brief appears here.", "placeholder"));
    } else {
      latest.append(this.element("h3", `${newest.id} — ${newest.title}`));
      latest.append(this.element("p", `Topic: ${newest.topicTitle} (${newest.topicId})`, "meta"));
      latest.append(this.element("p", `Status: ${newest.status} · Notes: ${newest.noteIds.join(", ")}`, "meta"));
    }
    const holder = this.byId("brief-list");
    holder.replaceChildren();
    if (briefs.length === 0) {
      holder.append(this.element("p", "No finalized briefs yet.", "placeholder"));
      return;
    }
    for (const brief of briefs) {
      const card = this.element("article", "", "brief-card");
      card.append(this.element("h3", `${brief.id} · ${brief.title}`));
      card.append(this.element("p", `Topic: ${brief.topicTitle} · Notes: ${brief.noteIds.join(", ")} · Status: ${brief.status}`, "meta"));
      holder.append(card);
    }
  }
}
