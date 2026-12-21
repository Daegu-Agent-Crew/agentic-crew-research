import { ResearchPage } from "./research-page.js";

/**
 * Starts the research hub page. index.html loads this module.
 *
 * App.page is the running page. The assistant's actions and its confirmation dialog use
 * it too, so they share the page's notes, stages, briefs and filter.
 */
export class App {
  /** The running research hub page, set when this module loads. */
  static page = null;

  /**
   * Create the research hub page and connect it to the document.
   *
   * :param doc: the page's document
   * :return: the running research hub page
   */
  static start(doc) {
    const page = new ResearchPage(doc);
    page.start();
    return page;
  }
}

App.page = App.start(document);
