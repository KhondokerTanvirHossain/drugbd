/*
 * Product copy. The §3.6 safety strings are rendered from these constants and never retyped (copy.test.ts pins
 * each one and greps the tree for paraphrases). New copy for the states the boards do not draw (§1.7) lives in
 * NEW_COPY, keyed by the verbatim §1.7 row; each plan adds the keys for the states it builds.
 */
import { PAGE_ERROR } from "./page-error-copy";

// ---- §3.6 fixed safety strings ----
export const NO_DATA_SENTENCE = "This substance was not found in the interaction data source. This does not mean it is safe to combine.";
/** D81: the desk's not-checked line when it names two or more no-data substances. */
export const NO_DATA_SENTENCE_PLURAL = "These substances were not found in the interaction data source. This does not mean it is safe to combine.";
export const NOT_REVIEWED = "Not yet reviewed by a pharmacist";
export const APPROVED = "Approved by a pharmacist";
export const BACK_IN_REVIEW = "Back in review";
export const ENGINEER_CHECKED = "Engineer checked";
export const ISSUE_REPORTED = "Issue reported";
export const SEVERITY_NOT_CLASSIFIED = "Severity not classified by DDInter";
/** The only em dash in the product (§3.5). Keep the literal character: copy.test.ts counts it. */
export const STALE_TITLE = "This record changed — reload to review the latest data";
export const FULL_TEXT = "Full text from DDInter 2.0";
export const UNKNOWN_PAIR_LINE = 'DDInter 2.0 lists this pair with action "unknown" and no text. It is not treated as low risk.';
export const UNKNOWN_PAIRS_LINE = 'DDInter 2.0 lists these pairs with action "unknown" and no text. They are not treated as low risk.';
export const NO_MANAGEMENT = "DDInter 2.0 gives no management text for this pair.";
export const NO_TEXT = "DDInter 2.0 has no interaction or management text for this pair.";
export const DECISION_SUPPORT = "IntelliDrugs is decision support. It is not a substitute for clinical judgement. Severity levels and management text come from DDInter 2.0 and are shown truncated, never rewritten.";
/** Decision bar. `lead` renders in <b>; `{n}` is the reviewer's undo window in seconds (8 by default). */
export const PROMISE_PHARMACIST = {
  lead: "You're reviewing as a pharmacist.",
  body: (n: number) => `"Looks correct" publishes this record after an ${n}-second undo window.`,
} as const;
export const PROMISE_ENGINEER = {
  lead: "You're reviewing as an engineer.",
  body: '"Looks correct" records your check. It does not publish; a pharmacist still needs to approve.',
} as const;
export const PROMISE_PAUSED = {
  lead: "Decisions are paused.",
  body: "This record changed after you opened it. Reload it to review the latest data.",
} as const;
export const NO_PHI_HELP = "Don't include patient names or other personal health details.";
export const NOT_RUN = "Not checked yet: DDInter mapping has not run";

// ---- §3.6 P1C additions (each pinned by copy.test.ts) ----
/** Decision bar for role `senior` (§5.7). Same consequence as the pharmacist's: a senior's approval publishes (D49). */
export const PROMISE_SENIOR = {
  lead: "You're reviewing as a senior pharmacist.",
  body: PROMISE_PHARMACIST.body,
} as const;
/** The label on every pair card whose text or severity comes from DDInter (§5.6.2, §6.5, §6.6, §6.7.3). */
export const FROM_DDINTER = "From DDInter 2.0";
/** `{date}` = DD/MM/YYYY of the counting pair review, Dhaka (fmtDhakaDate). Plain text, never green (§3.4). */
export const PAIR_REVIEWED = "Pair reviewed by a senior pharmacist on {date}";
/** Never hides the pair or its text (G3); the copy test allows it next to NOT_REVIEWED: it is not a paraphrase of it. */
export const PAIR_NOT_REVIEWED = "Pair not yet reviewed by a senior pharmacist";

// ---- §3.6 D74 additions (show mode, §6.10; each pinned by copy.test.ts and guarded against paraphrase) ----
/** Right after the NOT_REVIEWED pill of a public record whose label is `problem` (ProblemLine, §3.4). Show mode only. */
export const PROBLEM_REPORTED = "A problem has been reported with this record; it may be wrong.";
/** Once, first in <main>, on a public page that renders a record that is not approved (UnreviewedCaution). Show mode only. */
export const UNREVIEWED_CAUTION = "Some of this information has not yet been reviewed by a pharmacist. Check it before relying on it.";
/** A public pair card or alert with a side that is not approved and no side `problem` (PairRecordLine). Not a paraphrase of NOT_REVIEWED. */
export const PAIR_UNREVIEWED = "This pair involves a medicine not yet reviewed by a pharmacist.";
/** As PAIR_UNREVIEWED, when either side is `problem`. */
export const PAIR_PROBLEM = "This pair involves a medicine with a reported problem; it may be wrong.";

/** P0 (spec §12.1): what anonymous and `user` sessions see on /batches and /batches/[id]. Both pages import it. */
export const BATCHES_REVIEWERS_ONLY = "Only pharmacists and engineers can see batches.";

// ---- Board copy used by P1A ----
export const SIGN_IN = {
  heading: "Sign in to IntelliDrugs",
  sub: "New here? The same button creates your account.",
  button: "Continue with Google",
  loading: "Opening Google",
  loadingHint: "Finish signing in in the Google window. This page updates when you're done.",
  captchaTitle: "We couldn't confirm you're a person.",
  captchaBody: "You weren't signed in. Retry the check. If it fails again, turn off extensions that block scripts on this page.",
  retry: "Retry check",
  cancelledTitle: "Sign-in cancelled.",
  cancelledBody: "You closed the Google window before finishing. Nothing changed. Continue with Google to try again.",
  blockedTitle: "Your browser blocked the Google window.",
  blockedBody: "Allow pop-ups for drugdb.eliooo.org, or continue in this tab instead.",
  continueInTab: "Continue in this tab",
} as const;
/** Board P footer line. */
export const FOOTER_LINE = "A drug knowledge base for Bangladesh. Decision support, not a substitute for clinical judgement.";
/** §9.3: every 429 from the middleware. */
export const TOO_MANY_REQUESTS = "Too many requests. Please slow down.";

// ---- §1.7 new copy ----
export const NEW_COPY_ROWS = {
  decisionUnconfirmed: "Decision sent but not confirmed (timeout, lost response, 5xx)",
  sessionExpired: "Session expired during an undo window or at commit",
  undoWhileSaving: "U pressed while the decision is saving",
  approvalRefused: "Approval refused because a check failed or did not run",
  drawerOpen: "A or R pressed while the evidence drawer is open",
  deskSettings: "Desk settings: undo window length and single-key shortcuts",
  noPhiHelp: "\"Don't include patient names or other personal health details.\" help on free-text fields",
  notRun: "DDInter mapping not run (product page, desk, checker)",
  productIngredientNoData: "Product page: ingredient with no data or no entry for its route",
  removedStub: "Record removed from the DGDA batch file (public stub)",
  checkerMax: "Maximum of 20 medicines reached in the checker",
  heroCard: "Landing hero card while the hero product is not approved; its `aria-label` in both states",
  learnSnapshotDate: "Learn: snapshot-value date suffix \"as stored on {date}\"",
  learnStatsFailed: "Learn: chapter not shown because the live numbers did not load",
  committing: "Decision saving (`committing`): promise and toast",
  deskMisc: "Desk: narrow-screen \"Back to list\", the no-JavaScript notices, loading and loaded announcements",
  deskLoad: "Desk: batch load error, batch not found",
  history: "History: role variants, the \"No longer counts\" suffix, shared-change entries; the carried-approval line \"Approval carried over from batch {batchId}: nothing it covered changed.\"",
  shortcutsMenuItem: "Account menu item \"Keyboard shortcuts and settings\"",
  reviewLists: "Batch list and problem-report and partner-request lists (`/review`, `/review/flags`)",
  phase0Gate: "Phase-0 `/batches` gate for non-reviewers",
  signIn: "Sign-in: not configured, session request failed, sign-in rate limit, engineer welcome step, \"Invite sent to another Google account\" placement",
  search: "Search: validation, page cap, substance hit with no data or not run",
  routeAware: "Desk and product page: route-aware data line, chosen-entry statement, other not-checked reasons in the batch block",
  productNotFound: "Product not found",
  productPage: "Product page: \"Report a problem\" field label, \"No other approved brand\" line",
  checker: "Checker: summary segments, \"Other not checked\" count, unknown id (404), check failed (5xx), scenario announcement",
  partnerSent: "Partner request sent",
  routeAssumed: "Route assumed because the product has no route",
  // P1C (the spec's "*(P1C)* " marker removed from each key: P1C plan rule)
  seniorRole: "Senior pharmacist role: role badge, promise (`PROMISE_SENIOR`), welcome step, invite role, account-menu and sidebar links",
  seniorReview: "Senior review: substance list, substance page, pair queue, the scope filter (\"All pairs\", \"Applies to our brands\"), pair row, the non-applying pair line, the brand list cap (\"and {n} more.\", \"All brands of {substance}\"), pair actions and their outcomes, pair history, keyboard sheet, empty, loading, error and not-authorised states, announcements",
  pairLines: "Pair label and pair review state lines: `FROM_DDINTER`, `PAIR_REVIEWED`, `PAIR_NOT_REVIEWED` (public and reviewer), and the reviewer-only \"changed\" and \"issue\" lines",
  deskOtherMedicines: "Desk: \"With other medicines\" groups, cross-batch partner lines, the partner `<details>` summaries (\"All {n} medicines\", \"{s} of {n} medicines\"), \"and {k} more.\" and \"See every brand of {partner substance}\", the outside-this-batch text-missing note, the same-product text-missing note, the no-data line for other batches, \"no other batches\" lines",
  dismissIssue: "Dismiss issue: control, panel, consequence sentence, hints, 409 outcomes, the not-saved and unconfirmed failure banners (report channel), announcements, history entries and the dismissal \"No longer counts\" suffix",
  sourceLinks: "Source links: link labels, \"fetched on {date}\", the ICD-11 code link, the evidence drawer's \"Sources\" section, the product page's \"Source\" column",
  productOtherApproved: "Product page \"With other approved medicines\" (cross-batch, grouped by partner substance) and its paging",
  // P2 final review finding 3 (the spec's "*(P2)* " marker removed, as for P1C)
  pageError: "Public page could not load (`app/error.tsx`)",
  // QA portal (the spec's "*(QA portal)* " marker removed, as for P1C)
  qaRole: "QA role: role badge \"QA\", welcome state, invite role, the \"QA tools\" account-menu item and toolbar link",
  qaAccount: "QA account on a review page",
  qaPage: "QA tools page: heading, \"Connect your AI\", \"API\" and \"Rules\" sections, copy buttons and their announcements, the pharmacist banner",
  qaKeys: "QA keys: create form, name rules and errors, the one-time key panel, the key list and statuses, revoke confirmation and outcomes, limit, bot-check, sign-in and network failures, load error, no-JavaScript line, announcements",
  // QA API reference (the spec's "*(QA API reference)* " marker removed, as for P1C)
  qaReference: "QA tools page: the API reference (every request and answer, the endpoint panels with their parameters, examples, key fields and errors, MCP over HTTP)",
  // QA guide (the spec's "*(QA guide)* " marker removed, as for P1C)
  qaGuide: "QA tools page: the six-tools line and the MCP panel's QA guide part (its heading, lead and result line, the resource error fix, and the amended arguments line and MCP fixes)",
  // D74 (the spec's "*(D74)* " marker removed, as for P1C)
  showMode: "Show mode: the problem line, the page caution line, the two pair lines, and the show-mode variants of the landing page, hero card, search, stubs, product page, substance page, checker, Learn sentences and the desk's reader-visibility lines",
} as const;
export type NewCopyState = (typeof NEW_COPY_ROWS)[keyof typeof NEW_COPY_ROWS];

// ---- P1C §1.7 rows. Each object is the NEW_COPY entry for its row; P1C_COPY (below) is the typed view. ----
const SENIOR_ROLE = {
  badge: "Senior pharmacist",
  seniorReview: "Senior review",
  pairQueue: "Pair queue",
  welcomeHeading: "You're a senior pharmacist reviewer for batch {id}",
  welcomeStep: "Senior review shows every interaction pair between the medicines we hold, from all batches. Mark each pair reviewed, or report a pair issue.",
  welcomeLink: "Open the pair queue",
  invite: "Role: Senior pharmacist. You review batches as a pharmacist, and the interaction pairs of every batch in Senior review. Sign in at drugdb.eliooo.org with this Google account.",
} as const;

const SENIOR_REVIEW = {
  pairsToReviewOne: "{t} pair to review",
  pairsToReviewMany: "{t} pairs to review",
  queueSub: "Every DDInter 2.0 pair between substances we hold, from all batches. Major first.",
  showTodo: "To review",
  showChanged: "Changed since review",
  showReviewed: "Reviewed",
  allPairs: "All pairs",
  emptyTodo: "No pairs to review.",
  emptyChanged: "No pair changed in DDInter since its review.",
  emptyIssue: "No pair issues reported.",
  emptyReviewed: "No pairs reviewed yet.",
  emptyAll: "No pairs between the substances we hold.",
  showAllPairs: "Show all pairs",
  applies: "Applies to our brands",
  range: "{from}–{to} of {total} pairs",
  notApplies: "Does not apply to the medicines we hold: none of them is checked against {id} for its route.",
  eitherId: "{a} or {b}",
  brandsLine: "{a} {brandsA} of {substanceA} and {b} {brandsB} of {substanceB}, in {k} {batches}.",
  brands: "Brands",
  andMore: "and {n} more.",
  allBrandsOf: "All brands of {substance}",
  markReviewed: "Mark reviewed",
  reportPairIssue: "Report pair issue",
  alreadyReviewed: "This pair is already reviewed.",
  noteLabel: "What's wrong with this pair? Pharmacists, engineers and senior pharmacists read this note.",
  notePlaceholder: "For example: the management text says to avoid the combination but the severity is Minor",
  noteError: "Add at least 5 characters so the team knows what to check.",
  changedSummary: "What changed in DDInter",
  atReview: "At review",
  historySummary: "Pair history",
  historyReviewed: "Reviewed by a senior pharmacist",
  historyReviewedMine: "Reviewed by a senior pharmacist (you)",
  historyChangedAfter: "DDInter data changed after this review",
  announceReviewed: "Pair {a} + {b} marked reviewed.",
  announceIssue: "Pair issue reported for {a} + {b}.",
  contentTitle: "This pair changed in DDInter after you opened the page.",
  contentBody: "Nothing was saved. Reload to review the latest text.",
  otherTitle: "Another senior pharmacist decided on this pair after you opened the page.",
  otherBody: "Nothing was saved. Reload to see their decision.",
  netTitle: "Couldn't save your pair review.",
  unconfirmedTitle: "Couldn't confirm your pair review.",
  unconfirmedBody: "Try again to find out; it will not be saved twice.",
  substancesSub: "Every substance carried by a medicine we hold, from all batches.",
  filterLabel: "Filter substances by name or BDS id",
  filterPlaceholder: "Filter by name or BDS id",
  noMatch: "No substances match “{q}”.",
  showAllSubstances: "Show all substances",
  substancesCaption: "Substances we hold",
  colPairsToReview: "Pairs to review",
  colMajorToReview: "Major pairs to review",
  substanceMeta: "{k} {brands} in {b} {batches}",
  brandsCaption: "Brands of {name} in every batch",
  colBrand: "Brand",
  colChecked: "Checked against",
  pairsHeading: "Pairs with substances we hold",
  pairsEmpty: "No stored DDInter pair links {name} with another substance we hold.",
  notChecked: "Pairs with {name} are not checked.",
  loading: "Loading senior review",
  errorTitle: "Couldn't load senior review.",
  notFound: "No substance with the id {id}.",
  openSubstances: "Open the substances list",
  notAuthTitle: "Senior review is for senior pharmacists.",
  notAuthBody: "Your account reviews batches. Ask the IntelliDrugs team if you need senior access.",
  regionPlain: "IntelliDrugs senior review.",
  regionLabel: "IntelliDrugs senior review. Shortcuts work while focus is inside. Press question mark for the list.",
  lastPair: "This is the last pair on this page.",
  firstPair: "This is the first pair on this page.",
  sheetNext: "Next and previous pair",
  sheetMark: "Mark the pair reviewed",
  sheetReport: "Report a pair issue",
  sheetClose: "Close the sheet or the note",
  sheetEnter: "Never marks a pair reviewed",
  enterBlocked: "Enter does not mark a pair reviewed. Press M, or Space on this button.",
  noScript: "Reviewing pairs needs JavaScript for the bot check.",
  flagsLine: "Pair issues reported by senior pharmacists: {k}",
} as const;

const PAIR_LINES = {
  you: " (you)",
  changed: "Pair changed in DDInter after a senior pharmacist reviewed it on {date}.",
  issue: "Pair issue reported by a senior pharmacist on {date}{you}. Note:",
} as const;

const OTHER_MEDICINES = {
  title: "With other medicines",
  inBatch: "In batch {batchId}",
  inOther: "In other batches",
  withApproved: "With approved medicines",
  withNotApproved: "With medicines not yet approved",
  chips: "Pairs with other batches by severity",
  partnerRef: "{name} (batch {batchId})",
  andMoreInline: "and {k} more",
  detailsAll: "All {n} medicines",
  detailsSome: "{s} of {n} medicines",
  andMoreList: "and {k} more.",
  seeEveryBrand: "See every brand of {substance}",
  noDataOther: "Not checked, {j} {pairs} with medicines in other batches:",
  noOtherBatches: "There are no other batches yet.",
  noneOther: "DDInter 2.0 lists no interaction between {name} and the medicines in other batches. This is not a guarantee that they are safe to combine.",
  textMissingSame: "DDInter text not found for {n} {pairs} between ingredients of this product.",
  textMissingOther: "DDInter text not found for {n} {pairs} with medicines outside this batch.",
} as const;

const DISMISS = {
  button: "Dismiss issue",
  keyRow: "dismiss issue",
  sheetRow: "Dismiss an open issue",
  title: "Dismiss this issue",
  quote: "Reported by {who} on {date}:",
  byPharmacist: "a pharmacist",
  bySenior: "a senior pharmacist",
  byEngineer: "an engineer",
  byYou: "you",
  consequence: `Dismissing records that the report was a mistake. The record goes back to “${NOT_REVIEWED}”, and a pharmacist approves it again. The report stays in the history.`,
  noteLabel: "Why was the report a mistake? Pharmacists and engineers read this note.",
  notePlaceholder: "For example: the strength matches the DGDA register; the report misread it",
  noteError: "Add at least 5 characters so the team knows why the report was dismissed.",
  busy: "Dismissing",
  paused: "Dismissing is paused until you reload the record. Your note is kept.",
  promiseSavingLead: "Dismissing the issue.",
  promiseSavingBody: "Saving now.",
  promiseSeniorIssueBody: "If the report was a mistake, dismiss it. Otherwise it returns to review after the fix and re-run.",
  hintNoIssue: "No issue is open on this record.",
  hintFinish: "Finish or undo your decision on this record first.",
  conflictNoIssue: "No issue is open on this record any more. Nothing was saved.",
  announceDismissed: "Issue dismissed for {name}. The record is back in review for a pharmacist.",
  failedTitle: "Couldn't send your dismissal.",
  unconfirmedTitle: "Couldn't confirm your dismissal.",
  unconfirmedBody: "We couldn't confirm your dismissal was saved. Try again to find out; it will not be saved twice.",
  historyDismissed: "Issue dismissed by a senior pharmacist. Note:",
  historyDismissedMine: "Issue dismissed (you). Note:",
  noLongerCountsDismiss: "No longer counts: a senior pharmacist dismissed the issue after it.",
} as const;

const SOURCE_LINKS = {
  fetchedOn: " fetched on {date}",
  newTab: " (opens in a new tab)",
  sourcesNote: "Where each value came from. Links open the source's own page.",
  dgda: "DGDA register (OCL)",
  rxnav: "RxNav",
  who: "WHO ATC/DDD Index",
} as const;

// ---- QA portal §1.7 rows (§5.1, §5.12, §5.13, §6.2). Each object is the NEW_COPY entry for its row; QA_COPY is the typed view. ----
const QA_ROLE = {
  badge: "QA",
  qaTools: "QA tools",
  welcomeHeading: "You have QA access",
  welcomeStepKey: "Create a key on the QA tools page. It is shown once, so copy it then.",
  welcomeStepConnect: "Connect Claude Code, Cursor or a script with the key. What it reads may not be reviewed yet, and it can't change anything.",
  welcomeStepNoReview: "QA accounts don't review records. Reviewing needs a reviewer invite.",
  openQaTools: "Open QA tools",
  invite: "Role: QA. You read IntelliDrugs data for quality checks through QA tools: your own keys, the MCP server and the QA API. You can't review or publish records. Sign in at drugdb.eliooo.org with this Google account.",
} as const;

/** §5.12 "QA account on a review page": a qa session on any /review/* page except /review and /review/qa (D66). */
const QA_ACCOUNT = {
  title: "Your account has QA access, not reviewer access.",
  body: "QA accounts read data through QA tools. Reviewing records needs a reviewer invite.",
  openQaTools: QA_ROLE.openQaTools,
} as const;

/**
 * §5.18 "QA tools page": the heading, "Connect your AI", "API" and "Rules", the copy buttons and their announcements, and the
 * pharmacist banner ("Example" is SHARED_WORDS.example, "Open the review desk" DESK.openDesk). Snippets, paths and filter names are code, not copy (§1.7); `{t1}`…`{t5}`, `{path}`,
 * `{filter}` and the like are filled with mono code by the page.
 */
const QA_PAGE = {
  heading: QA_ROLE.qaTools,
  sub: "Read IntelliDrugs data for quality checks from your AI assistant or a script. Everything here is read-only.",
  connectHeading: "Connect your AI",
  connectLead: "The QA MCP server runs on this site. Add it to your AI client with this address, and send one of your keys as a Bearer token.",
  mcpAddressLabel: "MCP server address",
  copyAddress: "Copy address",
  claudeCodeHeading: "Claude Code",
  copyCommand: "Copy command",
  claudeCodeHelp: "Set INTELLIDRUGS_QA_KEY to your key first. Claude Code saves the header in your own settings. Never add it with --scope project, which writes the key into the project's files.",
  cursorHeading: "Cursor and other clients",
  copyConfiguration: "Copy configuration",
  cursorHelp: "Replace YOUR_KEY with your key. Keep this file out of version control.",
  oauthHeading: "claude.ai and ChatGPT",
  oauthBody: "Their connectors sign in with OAuth, which IntelliDrugs does not offer. Use Claude Code, Cursor or another client that can send an Authorization header.",
  toolsLine: "The server has six read-only tools: {t1}, {t2}, {t3}, {t4}, {t5} and {t6}. {t6} gives your AI the QA guide: how the data is built, which source to check each field against, and how to report a finding. A local version that runs on your computer is in {path}.",
  apiHeading: "API",
  apiLead: "The same data over HTTPS, for scripts. Send your key in the Authorization header. Each key may make 60 requests a minute, shared with the MCP server.",
  apiBaseLabel: "API base address",
  returnsBatches: "Every batch, with its status and counts.",
  returnsBatch: "One batch's current records, with each pipeline stage's result.",
  returnsRecord: "One record in full: DGDA source, extraction, codes with source links, stages, pairs and decision history.",
  returnsRecords: "Records with a problem, 100 a page. Optional: stage (with stage_warn only), batch and page.",
  returnsPairs: "One substance's DDInter pairs, 50 a page. Optional: page.",
  filtersHeading: "Problem filters",
  filterStrengthMissing: "A parsed ingredient has no strength.",
  filterParsePartial: "The generic content was parsed only in part.",
  filterRouteAssumed: "The pipeline assumed the DDInter route.",
  filterNoDdinterData: "A substance has DDInter coverage \"none\". This never means a combination is safe.",
  filterUnaligned: "An ingredient has no substance.",
  filterStageWarn: "A pipeline stage warns. Add stage to name one: dgda, substances, clinical or ddinter.",
  filterStageFail: "A pipeline stage failed.",
  copyExample: "Copy example",
  envelopeLine: "Every answer uses the same envelope: success, data, message, errors and metadata. Quote metadata.requestId with each finding, so the team can find the exact read.",
  rulesHeading: "Rules",
  rulesLead: "Every answer from the MCP server starts with these rules. Follow them in every report.",
  rulesKeys: "Use only your own keys. Never paste a key into a chat, a ticket or a file under version control. If a key may have leaked, revoke it at once.",
  copied: "Copied.",
  copyFailed: "Couldn't copy. The text is selected; press Ctrl C (Cmd C on Mac) to copy it.",
  pharmacistTitle: "QA tools are for QA team members, engineers and senior pharmacists.",
  pharmacistBody: "Your account reviews batches. Ask the IntelliDrugs team if you need QA access.",
} as const;

/**
 * §5.18 "QA keys": the create form, the name rule, the one-time key panel, the list and statuses, the revoke confirmation,
 * every create and revoke outcome, the load error, the no-JavaScript line and the announcements. Words other modules print
 * already are not repeated here (P1A's retyping guard): the "Name", "Status" and "Actions" headers and "Reload" are
 * SHARED_WORDS, "Retry check" and "Open the review desk" are DESK's (lib/review-copy.ts), and "Sign in" is NAV.signIn.
 */
const QA_KEYS = {
  heading: "Your keys",
  lead: "A key lets a client read QA data on your behalf. It expires 90 days after you create it, and you can revoke it at any time. You can have up to 5 active keys.",
  nameLabel: "Key name",
  nameCounter: "{n} of 40",
  nameHelp: "1–40 characters, for example the laptop or tool that will use it.",
  nameError: "Name the key with 1–40 characters.",
  create: "Create key",
  creating: "Creating",
  activeLimitHelp: "You have 5 active keys. Revoke one to create another.",
  noScript: "Creating and revoking keys needs JavaScript for the bot check.",
  panelHeading: "Copy your new key now",
  panelBody: "This is the only time it is shown. IntelliDrugs keeps only a fingerprint of it and can't show it again.",
  panelLabel: "Key {name}",
  copyKey: "Copy key",
  saved: "I've saved it",
  createdAnnounce: "Key {name} created. Copy it now; it is shown only once.",
  activeLimitTitle: "You already have 5 active keys.",
  activeLimitBody: "No key was created. Revoke one, then create another.",
  dailyLimitTitle: "You've created 10 keys in the last 24 hours.",
  dailyLimitBody: "No key was created. Try again tomorrow.",
  captchaTitle: "We couldn't confirm you're a person.",
  captchaCreateBody: "No key was created. Retry the check, then try again.",
  captchaRevokeBody: "No key was revoked. Retry the check, then try again.",
  forbiddenTitle: "Your account no longer has QA access.",
  forbiddenCreateBody: "No key was created. Ask the IntelliDrugs team if you need QA access.",
  forbiddenRevokeBody: "No key was revoked. Ask the IntelliDrugs team if you need QA access.",
  unauthenticatedTitle: "Your sign-in expired.",
  unauthenticatedCreateBody: "No key was created. Sign in again to continue.",
  unauthenticatedRevokeBody: "No key was revoked. Sign in again to continue.",
  createFailedTitle: "Couldn't create the key.",
  createFailedBody: "If a new key appears in your list, revoke it: it can't be shown again. Check your connection and try again.",
  tryAgain: "Try again",
  listLabel: "Your QA keys",
  colCreated: "Created",
  colExpires: "Expires",
  colLastUsed: "Last used",
  never: "Never",
  statusActive: "Active",
  statusExpired: "Expired",
  statusRevoked: "Revoked",
  revoke: "Revoke",
  revokeSr: " key {name}",
  empty: "You have no keys yet.",
  confirm: "Revoke {name}? Clients using it stop working at once.",
  revokeKey: "Revoke key",
  revoking: "Revoking",
  cancel: "Cancel",
  revokedAnnounce: "Key {name} revoked.",
  alreadyRevoked: "Key {name} was already revoked.",
  notFoundTitle: "That key isn't in your list any more.",
  notFoundBody: "Nothing was changed. Reload the page.",
  rateLimitedTitle: "Too many changes to your keys.",
  rateLimitedBody: "Nothing was changed. Wait a few minutes and try again.",
  revokeFailedTitle: "Couldn't revoke the key.",
  revokeFailedBody: "It still works. Check your connection and try again.",
  loadErrorTitle: "Couldn't load your keys.",
  loadErrorBody: "Nothing was changed. Check your connection and try again.",
} as const;

/**
 * §5.18 section 3 "API" (QA API reference, D72): "Every request and answer", the endpoint panels (request, parameters,
 * response, key fields, errors) and "MCP over HTTP". Short words other modules print are SHARED_WORDS (status, code, yes,
 * no, endpoints); the "Returns" sentences, "Copy command", "Copy example" and the envelope line stay QA_PAGE strings.
 * Not copy (§1.7): commands, example answers, paths, parameter names, patterns, values, headers, field paths, codes and
 * messages, which app/review/qa/ApiReference.tsx fills into `{name}` placeholders as mono code.
 */
const QA_REFERENCE = {
  // 3a "Every request and answer"
  commonHeading: "Every request and answer",
  commonHeader: "Send GET requests with one header, {header}, where {key} is one of your keys. The examples read the key from the INTELLIDRUGS_QA_KEY environment variable, so it stays out of your shell history.",
  envSuccess: "true for a 200 answer, false for every error.",
  envData: "The endpoint's data, shown in each panel below. null on an error.",
  envMessage: "OK, or the error's fixed message.",
  envErrors: "Empty on success. On an error, one entry: field (the input that was refused or not found, or null), code and message.",
  envMetadata: "timestamp (UTC) and requestId. Quote requestId when you report a finding or a problem.",
  errorAnswer: "Error answer",
  exampleNote: "Anything marked {marker} is an illustration, not a stored record. Its field names and shapes are the API's own.",
  headersLine: "Answers are JSON and never cached. A 401 answer has the header {auth}; a 429 answer has {retry}, the seconds to wait.",
  pageLine: "{page} counts from 0. A list answer has {total} and {size}: the last page is {total} divided by {size}, rounded up, minus 1.",
  notFoundLine: "A path that is not one of the five endpoints answers 404 with no field. No QA answer is ever a 500.",
  // 3b "Endpoints"
  endpointsLead: "Open an endpoint to see what to send, an example answer, and the errors it can give.",
  forRequest: " for {request}",
  regionLabel: "{label} for {request}",
  request: "Request",
  requiredHeader: "Required header: {header}.",
  paramsCaption: "Parameters for {request}",
  colParameter: "Parameter",
  colIn: "In",
  colRequired: "Required",
  colRule: "Rule",
  inPath: "Path",
  inQuery: "Query",
  noParams: "This endpoint takes no parameters.",
  otherParams: "Any other query parameter, or one sent twice, is refused with 400.",
  command: "Command",
  response: "Response",
  answer: "Answer",
  keyFields: "Key fields",
  errors: "Errors",
  errorsCaption: "Errors for {request}",
  colWhen: "When",
  colFix: "What to do",
  // parameter rules
  ruleBatchId: "1 to {max} letters, digits, dots, underscores or hyphens ({pattern}), as {source} lists it.",
  ruleConceptId: "1 to {max} characters, with no control characters, exactly as {source} lists it. Percent-encode any character other than a letter, digit, dot, underscore, hyphen or tilde.",
  ruleFilter: "One of {values}. Problem filters, below, says what each one matches.",
  ruleStage: "One of {values}, and only with {only}. With any other filter it is refused.",
  ruleBatch: "A batch id, by the batchId rule ({pattern}). Only that batch's records are listed.",
  ruleBdsId: "BDS- and six digits ({pattern}), as a record's {source} gives it.",
  rulePage: "A whole number from 0 to {max}; 0 when left out. {size} a page.",
  // key fields: batches
  fieldBatchesBatchId: "The id to use in the other endpoints.",
  fieldBatchesStatus: "The batch's state: in_review, approved or rejected.",
  fieldBatchesItemCount: "How many current records the batch holds.",
  fieldBatchesApprovedCount: "How many of them a pharmacist has approved.",
  fieldBatchesRunAt: "When the pipeline last ran the batch, in UTC.",
  // key fields: batch
  fieldBatchConceptId: "The record's DGDA concept id, for the record endpoint.",
  fieldBatchDisplayStatus: "The review state: pending, engineer_checked, approved, issue or back_in_review.",
  fieldBatchStage: "dgda, substances, clinical or ddinter, in pipeline order. A stage with no result is left out.",
  fieldBatchStageStatus: "ok, warn or fail.",
  fieldBatchStageNote: "The pipeline's note for that stage, whole.",
  // key fields: record
  fieldRecordSourceJson: "The DGDA register record exactly as stored. Check the extraction against it.",
  fieldRecordSourceLink: "The register page to cite for the source.",
  fieldRecordStrength: "The parsed strength, with strengthUnit, perValue and perUnit. null means none was found.",
  fieldRecordCodes: "Each code with its system, method, confidence and source link.",
  fieldRecordCoverage: "full, none or not_run. none never means a combination is safe.",
  fieldRecordChosen: "The DDInter entries chosen for the product's route, and whether the route was assumed.",
  fieldRecordRoute: "The route used to choose DDInter entries. Compare routeAssumed with the ddinter stage's evidence.",
  fieldRecordEvidence: "What the pipeline stored for that stage, unchanged.",
  fieldRecordTextMissing: "true where DDInter has no interaction or management text for the pair.",
  fieldRecordOtherPairs: "Pairs with records in other batches. partnerCount counts every partner.",
  fieldRecordHistory: "Runs and decisions, oldest first: role, time and decision only.",
  // key fields: records
  fieldRecordsTotal: "How many current records match.",
  fieldRecordsPage: "This page's index, from 0, with size records a page.",
  fieldRecordsStage: "The stage you sent, or null.",
  fieldRecordsBatch: "The batch you sent, or null.",
  fieldRecordsItems: "The matching records, by batch id, then concept id.",
  fieldRecordsStages: "Each stage's status: ok, warn, fail, or null when the stage has no result.",
  // key fields: pairs
  fieldPairsTotal: "How many stored DDInter pairs link this substance with another substance we hold. 50 a page.",
  fieldPairsEntry: "This substance's DDInter entry in the pair, with its route scope.",
  fieldPairsPartner: "The other substance and its entry. When both sides are this substance, side b.",
  fieldPairsSeverity: "DDInter's severity: major, moderate, minor or unknown.",
  fieldPairsInteraction: "DDInter's interaction text as stored, like management. null when DDInter has none.",
  fieldPairsApplies: "true when a medicine we hold is checked against both entries for its route.",
  fieldPairsReview: "The senior review state and time: not_reviewed, reviewed, changed or issue.",
  fieldPairsChanges: "What changed in DDInter since the review. Only when the state is changed.",
  // errors
  when400: "{field} is the first input refused: {fields}, or a query parameter this endpoint doesn't take, or one sent twice.",
  when400None: "{field} is the query parameter you sent: this endpoint takes none.",
  fix400: "Fix that input by the rule in Parameters, then send again.",
  when401: "The Authorization header is missing or malformed, the key is unknown, expired or revoked, or your account no longer has QA access. The answer never says which.",
  fix401: "Check the header is Authorization: Bearer and your key. In Your keys, check the key is Active; if it isn't, create a new one.",
  when404: "{field} names the id that wasn't found: {fields}.",
  fix404: "Check the id. Ids are case-sensitive: copy them from another answer.",
  when429: "Your key made more than {limit} requests in a minute, counting the API and the MCP server together.",
  fix429: "Wait the seconds in Retry-After, then send again. A plain-text 429 without the envelope is the site's per-address limit: send fewer requests a second.",
  when502: "IntelliDrugs couldn't read the data, or couldn't record the read.",
  fix502: "Try again in a minute. If it keeps failing, report it with metadata.requestId.",
  // 3d "MCP over HTTP"
  mcpHeading: "MCP over HTTP",
  mcpLead: "The MCP server address takes the same keys and returns the same data over JSON-RPC 2.0. Your AI client sends these requests for you; use this to test the server from a script.",
  mcpReturns: "JSON-RPC 2.0 for AI clients and scripts: initialize, then list and call the six tools and read the QA guide.",
  headersCaption: "Headers for {request}",
  colHeader: "Header",
  colValue: "Value",
  acceptLine: "Accept may be left out; if you send it, it must allow application/json.",
  versionLine: "Send MCP-Protocol-Version on every request after initialize, with the version initialize returned. Without it the server assumes {default}. Supported versions: {versions}.",
  bodyLine: "Send one JSON-RPC 2.0 message per request, at most {max} KiB, and get one JSON answer. A batch (a JSON array) is refused. The server answers {methods}; a notification gets 202 with no body. It keeps no session between requests.",
  initializeHeading: "Initialize",
  initializeLead: "Ask for a protocol version. The answer gives the version to send in MCP-Protocol-Version, the server's name and version, and the rules as instructions.",
  callHeading: "Call a tool",
  callLead: "The result has two text blocks: the rules, then the answer of the matching endpoint as indented JSON, here the same envelope as {path}. Parse the second block's text as JSON.",
  guideHeading: "Read the QA guide",
  guideLead: "The QA guide tells your AI how IntelliDrugs data is built, which source to check each field against, the known traps and how to report a finding. List its topics with resources/list, then read one with resources/read and its uri, or call {tool} with a {topic}. Each topic is Markdown, and {version} changes whenever the guide does.",
  guideResultLine: "A {tool} result has the same two text blocks as any tool; the second is JSON with {fields}.",
  toolsHeading: "Tools",
  toolsCaption: "MCP tools",
  colTool: "Tool",
  colArguments: "Arguments",
  colSameData: "Same data as",
  argRequired: " required",
  argOptional: " optional",
  noArguments: "No arguments.",
  argsLine: "Arguments follow the rules in each endpoint's Parameters. {page} is a JSON integer, not text. {topic} is one of {topics}, or left out. A tool refuses any argument it doesn't list, and a {batchId}, {batch} or {conceptId} of {dot} or {dotdot}.",
  colRpcCode: "JSON-RPC code",
  colMessage: "Message",
  mcpFix405: "Send POST.",
  mcpFix403: "Leave out Origin, or send this site's own address.",
  mcpFix502: "Your key couldn't be checked. Try again in a minute.",
  mcpFix415: "Send Content-Type: application/json.",
  mcpFix406: "Leave out Accept, or allow application/json in it.",
  mcpFix413: "Keep the body under {max} KiB.",
  mcpFixParse: "Send one JSON value in UTF-8.",
  mcpFixInvalidRequest: 'Send one object with jsonrpc "2.0", a method, and a string or number id. Never an array.',
  mcpFixVersion: "Send a supported MCP-Protocol-Version, or leave it out.",
  mcpFixParams: "initialize needs params.protocolVersion; tools/call needs params.name, and arguments must be an object; resources/read needs params.uri.",
  mcpFixResource: "Use a uri from resources/list.",
  mcpFixMethod: "Use initialize, ping, tools/list, tools/call, resources/list, resources/templates/list or resources/read.",
  mcpFixInternal: "Try again. If it keeps failing, tell the IntelliDrugs team when it happened.",
  mcpFixInput: "Fix that argument by the rule of the endpoint's parameter. For topic, use one of the guide's topics.",
  mcpFixUnknownTool: "Use a tool name from tools/list.",
  mcpFixQaError: "See that status in the endpoint's Errors table.",
} as const;
/**
 * The reference's strings are read by server code only (app/review/qa/ApiReference.tsx, lib/qa-api-reference.ts), but the
 * islands import this module too. Next compiles `typeof window` to "object" in client bundles, so there the row is an empty
 * object and its strings never ship in the shared copy chunk (§10.6: the reference adds no client JavaScript). Server code
 * and the node tests get the full row; an island must never read QA_COPY.reference.
 */
const QA_REFERENCE_ROW = (typeof window === "undefined" ? QA_REFERENCE : {}) as typeof QA_REFERENCE;
/**
 * §1.7 (QA guide): the QA guide row is a view of strings that live in QA_PAGE and QA_REFERENCE (one source each), server-only
 * like the reference row. The guide's own text, titles and summaries are machine-facing (lib/qa-guide.ts), never page copy.
 */
const QA_GUIDE_ROW = (typeof window === "undefined" ? {
  toolsLine: QA_PAGE.toolsLine, mcpReturns: QA_REFERENCE.mcpReturns, guideHeading: QA_REFERENCE.guideHeading,
  guideLead: QA_REFERENCE.guideLead, guideResultLine: QA_REFERENCE.guideResultLine, mcpFixResource: QA_REFERENCE.mcpFixResource,
  argsLine: QA_REFERENCE.argsLine, mcpFixParams: QA_REFERENCE.mcpFixParams, mcpFixMethod: QA_REFERENCE.mcpFixMethod,
  mcpFixInput: QA_REFERENCE.mcpFixInput,
} : {}) as Record<string, string>;

/** Strings per §1.7 state. Empty records are filled by the plan that builds that state (P1B, P2, P3; the QA portal page). */
// ---- D74 §1.7 row (§6.10): show-mode variants. SHOW_COPY (below) is the typed view; approved-only strings stay where they are. ----
const NR = `"${NOT_REVIEWED}"`;
const APPR = `"${APPROVED}"`;
const SHOW_MODE = {
  // landing (§6.1, §6.10)
  landingH1: "Bangladesh's medicines, traced from brand to substance, each marked with whether a pharmacist has approved it.",
  landingLede: `IntelliDrugs maps every DGDA-registered brand to its clinical drug and active substances, with ICD-11, RxNorm, ATC, DrugBank and SNOMED CT codes and DDInter 2.0 interactions. Records a pharmacist has not approved yet are shown, marked ${NR}.`,
  landingLedeNarrow: "Every DGDA-registered brand mapped to its clinical drug, active substances, international codes and DDInter 2.0 interactions. Records a pharmacist has not approved yet are marked.",
  audSub: "The same record serves the prescriber at the desk, the pharmacist at the counter and the systems that move prescriptions around, and says whether a pharmacist has approved it.",
  pharmacistTick: "Invited pharmacists review records. Their approval marks them approved.",
  pharmacistTickBold: "Their approval marks them approved.",
  partnerTick3: "An interaction check that labels every record a pharmacist has not approved.",
  partnerTick3Bold: "labels every record",
  howSub: `Every product follows the same path. Until a pharmacist approves a record, it is shown marked ${NR}, and a change to what an approval covered sends it back to that person.`,
  stepApproval: "A pharmacist compares the register with the result and approves it. An engineer's check is recorded but never approves.",
  stepPublic: `Search, product pages, the checker and the partner API show the record, marked ${NR} before step 4 and ${APPR} after it.`,
  loopText: `The record shows ${NR} until a pharmacist approves it again.`,
  promiseApproval: "Every record shows whether a pharmacist has approved it",
  promiseApprovalNote: `A record no pharmacist has approved carries ${NR}. An engineer's check never changes that, and a change to what an approval covered sends the record back to review.`,
  partnersSub: "EMR, pharmacy and pharma systems get what the site shows: every record with its review label, permanent ids and crosswalk codes, in one response envelope.",
  partnerTick2: "No-data substances and withdrawn products are listed by name, ",
  responseNoneApproved: `None of the three is approved by a pharmacist yet, so each carries "review": "not_reviewed", and all three are checked. An empty alerts list does not mean they are safe together.`,
  heroHidden: "This record is withdrawn from public view.",
  // search (§6.3)
  searchStub: "This record is withdrawn from public view, so its substance, codes and interactions are hidden.",
  searchSubstanceOne: "{n} product, {k} approved by a pharmacist",
  searchSubstanceMany: "{n} products, {k} approved by a pharmacist",
  // stubs (§6.4)
  stubUnavailable: "The DGDA register did not return this record in its latest run, so IntelliDrugs hides its clinical drug, codes and interactions.",
  stubUnavailableBatch: 'This is not the same as "not found" or "no data". The record exists in batch {batchId}.',
  stubNoBatch: "This record is in no review batch yet, so IntelliDrugs hides its clinical drug, codes and interactions.",
  substanceStub: "No public medicine carries this substance yet, so IntelliDrugs hides its codes and interactions.",
  // product page (§6.5)
  notVerified: "A pharmacist has not yet compared this record with the DGDA register.",
  checksWithheld: "Not shown while a problem is reported with this record.",
  checksValueWithheld: "Not shown",
  verificationRerun: `If the pipeline changes data this approval covered, {brand} goes back to review and shows ${NR} until it is approved again.`,
  noOtherBrand: "No other brand maps to {bdcId} yet. Other DGDA brands of this clinical drug appear here as later batches load them.",
  otherHeading: "With other medicines",
  otherMeta: "With {k} {brands}: {list}. Action: {actions}",
  otherMetaMore: "With {k} {brands}: {list} and {n} more. Action: {actions}",
  otherNotCheckedIn: "Not checked: {substance} + {partner}, in {k} {brands}",
  otherEmpty: "No other medicine on IntelliDrugs has an interaction with {substance} listed in DDInter 2.0 yet. Other medicines appear here as later batches load them.",
  // checker (§6.7)
  checkerWithdrawn: " · {nr} withdrawn {medicines} not checked",
  withdrawnHeading: "Withdrawn from public view, {k} {products}",
  withdrawnNote: "These products were not checked. They are withdrawn from public view.",
  // desk (§5.2, §5.12)
  deskVisPending: `Readers see this record marked “${NOT_REVIEWED}” until a pharmacist approves it.`,
  deskDoneBody: `Each record was approved by a pharmacist. If the pipeline changes data a record's approval covered, it goes back in review and readers see it marked “${NOT_REVIEWED}” until a pharmacist approves it again.`,
  // Learn (§6.8, §6.10)
  learnPharmacistsCard: `Check a dispensing list, read DDInter's management text, and review records. Your approval is what marks a record ${APPR}.`,
  learnGateTitle: "Marked until a pharmacist approves",
  learnGateBody: `A loaded record is public, marked ${NR}, until a pharmacist approves it. Engineer checks are recorded but never change that mark.`,
  learnLegend2: `${NR} means no pharmacist has approved the record yet.`,
  learnGateProse: `A record shows ${APPR} only when a pharmacist said "Looks correct" after its latest extraction, and nobody reported an issue after that. Until then the public site shows it marked ${NR}.`,
  learnGateMarked: "Marked",
  learnGateNote: `Marked: shown on the public site with ${NR}. An issue reported also shows "${PROBLEM_REPORTED}"`,
  learnJourney2: `A pharmacist presses A. When the undo window closes, the record shows ${APPR}.`,
  learnJourney3: `An engineer re-runs the record. The approval stops counting and the record shows ${NR} again.`,
  learnWhyReview: `Saying a brand contains a substance, and that the substance carries these interactions, is a clinical claim. Engineers check the extraction and their check is recorded, but only a pharmacist's approval marks a record ${APPR} on the public site and in the API.`,
  learnWhyPilot: "on all {n} records, so none is approved.",
  learnApiProduct: "One product with ingredients, clinical drug and DDInter entries, and its review label. Withdrawn: a hidden stub.",
  learnApiSearch: "Search by brand, substance or DAR number: every public record with its review label, and stubs for withdrawn ones",
  learnApiSuggest: "Up to 10 suggestions for the checker, each with its review label.",
  learnApiPairs: "Pairs with public products of every batch, by partner substance, 20 a page",
  learnApiClinical: "A clinical drug, its ingredients and its public brands",
  learnApiPublicMode: "Which records the public site shows: approved records only, or every record with its review label",
  learnAccessPublic: "The default. Every public record, each with its review label; withdrawn records come back as stubs.",
  learnAccessReviewer: `Readers and the public API see an unapproved product in full, labelled ${NR}.`,
  learnNapaCaption: `While the public site shows unreviewed records, a public caller gets Napa in full, with "review": "not_reviewed", instead of this stub.`,
  learnCheckCaption: `While the public site shows unreviewed records, a public check returns all three in products, each with "review": "not_reviewed", and checks them, instead of this answer.`,
  learnMustReview: `Show "not_reviewed" as ${NR}. Show "problem" as ${NR} followed by "${PROBLEM_REPORTED}"`,
  learnGlossApproved: `A record a pharmacist marked "Looks correct" after its latest extraction, with no issue since. Only these show ${APPR}.`,
  learnGlossBack: `An approved record that was re-run, or whose shared substance data changed. It shows ${NR} until a pharmacist approves it again.`,
  learnGlossEngineer: "An engineer marked the extraction correct. Recorded, but it does not approve the record.",
  learnGlossNotReviewed: "A record no pharmacist has approved. Public pages and public API answers show it with this label.",
  // Not in the §6.10 Learn table: Board L's "Issue reported" definition says the record "stays hidden", which the §6.10
  // claim guard forbids in show mode, so show mode reads it this way (recorded as a spec gap in the D74 PR).
  // The start, process and partners ledes: §6.10 Learn table rows recorded in fix round 4 (07/11/2026).
  learnLedeStart: "IntelliDrugs links every medicine registered in Bangladesh to the substances inside it, to the codes other systems use, and to published interaction data. Each record says whether a pharmacist has checked it.",
  learnLedeProcess: "Records enter in small batches. A pipeline runs four checks on each one and keeps every source response. People then compare the source with what we extracted, and only a pharmacist's approval marks a record approved.",
  // §6.10 Learn table rows added in the D74 fix round 4: chapter 5's lede and its pharmacist rule heading (page and rail),
  // and chapter 4's swimlane diagram (the Public lane's sub, the box an engineer check leads to, and the <desc>).
  learnLedeWhy: `Each rule below exists because the simpler choice would put a wrong or unchecked fact in front of a prescriber without saying so. Records a pharmacist has not approved yet are shown, marked ${NR}.`,
  learnWhyPharmacistTitle: "Why only a pharmacist can approve",
  learnSwimPublicSub: "every record, labelled",
  learnSwimMarked: "Public, marked",
  learnSwimDesc: `A batch file of 10 concept ids enters the pipeline. Four stages run in order: DGDA load reads the DGDA register, Substances reads NLM RxNav, Clinical drug parses, DDInter reads DDInter 2.0. Every stage keeps its evidence, which signed-in reviewers see on the batch page. An engineer check is recorded but keeps the record marked ${NR}. A pharmacist presses A and after an {undoWindow} the record shows ${APPR} on the site, checker and API. An issue or a re-run sends the record back to the pipeline and back to review.`,
  learnLedePartners: "The REST API serves the same records as the website. Each public record carries its review label, so a caller always knows whether a pharmacist has approved it.",
  learnGlossIssue: `A reviewer flagged a problem with a note. Until it is fixed and re-run, the public site shows the record marked ${NR} and "${PROBLEM_REPORTED}"`,
  learnFaqEngineerQ: "Can an engineer approve a record?",
  learnFaqEngineerA: `No. An engineer's "Looks correct" is recorded as Engineer checked and the record keeps ${NR}. Only a pharmacist's approval marks it approved.`,
  // §6.10 Learn table rows added in the D74 fix round (Start "What it is"; FAQ no-alerts and reviewer answers).
  learnStartReaders: "Doctors, pharmacists and partner systems read every loaded record, each marked with whether a pharmacist has approved it.",
  // The checker has no "not reviewed" section in show mode: unapproved products are checked, hidden ones are listed under
  // withdrawnHeading, so the safety advice names that heading.
  learnFaqNoAlertsA: "Not necessarily. No alert means DDInter 2.0 records no interaction for those pairs. Check that no product is listed under withdrawn from public view and no substance under no data; those pairs were not checked at all.",
  learnFaqReviewerA: "Anyone can read every public record, each marked with whether a pharmacist approved it, without signing in, and anyone can sign in with Google to report a problem. Reviewer roles are by invitation from the IntelliDrugs team.",
} as const;

export const NEW_COPY: Record<NewCopyState, Record<string, string>> = {
  [NEW_COPY_ROWS.decisionUnconfirmed]: {
    bannerTitle: "Couldn't confirm your decision.",
    bannerBody: "We couldn't confirm your decision was saved. Try again to find out; it will not be saved twice. Decision: Looks correct on {name}.",
    promiseLead: "Your decision may not have been saved.",
    promiseBody: "Use Try again above to find out.",
    rowHint: "Decision not confirmed",
    hint: "Your last decision on this record is not confirmed yet. Use Try again.",
    announce: "Couldn't confirm your decision. We couldn't confirm your decision was saved. Try again to find out; it will not be saved twice.",
  },
  [NEW_COPY_ROWS.sessionExpired]: {
    block: "Your sign-in expired. Your decision on {name} was not saved.",
    signInAgain: "Sign in again",
    hint: "Your sign-in expired. Sign in again to keep reviewing.",
  },
  [NEW_COPY_ROWS.undoWhileSaving]: { hint: "Too late to undo: {name} is saving. Use Report issue to withdraw it." },
  [NEW_COPY_ROWS.approvalRefused]: {
    promiseLead: "A check failed on this record.",
    promiseBody: "It returns to review after the fix and re-run.",
    hint: "A check failed on this record. It returns to review after the fix and re-run.",
    commitHint: "A check failed on this record. It returns to review after the fix and re-run. Nothing was saved.",
    removedHint: "This record was removed from the batch file. Nothing was saved.",
  },
  [NEW_COPY_ROWS.drawerOpen]: { hint: "Close the evidence first (Esc)." },
  [NEW_COPY_ROWS.deskSettings]: {
    heading: "Settings", undoLabel: "Undo window", undo8: "8 seconds", undo20: "20 seconds", undo60: "60 seconds",
    keysLabel: "Single-key shortcuts", on: "On", off: "Off", workspacePlain: "IntelliDrugs review workspace.",
  },
  [NEW_COPY_ROWS.notRun]: {
    rowHint: "DDInter not run yet",
    notCheckedNotRun: "Not checked: DDInter mapping has not run for {substance} in {brand}.",
  },
  [NEW_COPY_ROWS.productIngredientNoData]: {
    codesNoEntry: "No entry for route {route}",
    codesNoEntryNoRoute: "No entry for this product's route",
  },
  [NEW_COPY_ROWS.removedStub]: { removed: "Removed from the DGDA batch file." },
  [NEW_COPY_ROWS.checkerMax]: { help: "20 medicines is the maximum. Remove one to add another." },
  [NEW_COPY_ROWS.heroCard]: {
    pendingLine: "Its clinical drug, codes and interactions appear here after a pharmacist approves it.",
    ariaLabel: "Lookup for {name}",
    statBatches: "medicines in {k} batches, under pharmacist review now",
  },
  [NEW_COPY_ROWS.search]: {
    tooShort: "Type at least 2 characters.",
    tooLong: "Use 100 characters or fewer.",
    pageCap: "Showing the first 200 results. Refine your search to see more.",
    hitRxnorm: "Matched {matched}, the RxNorm name.",
    hitDdinter: "Matched {matched}, the DDInter name.",
    approvedOne: "{k} approved product",
    approvedMany: "{k} approved products",
  },
  [NEW_COPY_ROWS.productNotFound]: { text: "No medicine with the id {id}." },
  [NEW_COPY_ROWS.productPage]: {
    reportLabel: "What's wrong? The IntelliDrugs team reads this.",
    reportHelp: "5 to 2000 characters.",
    signInToReport: "Sign in to report a problem",
    noOtherBrand: "No other approved brand maps to {bdcId} yet. Other DGDA brands of this clinical drug appear here as pharmacists approve them.",
    verificationRerun: "If the pipeline changes data this approval covered, {brand} goes back to review and leaves public view until it is approved again.",
  },
  [NEW_COPY_ROWS.checker]: {
    summary: "{m} {medicines} · {checked} of {total} {pairs} checked · {alerts} with an interaction listed",
    ncNoData: " · {nc} {pairs} not checked because {names} {has} no interaction data",
    nc: " · {nc} {pairs} not checked",
    nr: " · {nr} {medicines} not yet reviewed by a pharmacist",
    otherNotChecked: "Other not checked",
    noInteractionHeading: "No interaction listed in DDInter 2.0, {k} {pairs}",
    noInteractionCaveat: "DDInter 2.0 lists no interaction for these pairs. This is not a guarantee that they are safe to combine.",
    sameProduct: "Not checked: {a} + {b} are in the same product, {brand}. Pairs inside one product are not checked.",
    routeAssumedPair: "Route assumed: {brand}'s route is {route} and DDInter has no {route} entry for {substance}, so the systemic entry {id} was used.",
    routeAssumedPairNoRoute: "Route assumed: {brand} has no route on record, so the systemic entry {id} was used.",
    sameSubstanceHeading: "Same substance in more than one product",
    notReviewedCount: "{k} {products}",
    notReviewedNote: "These products were not checked. A pharmacist hasn't approved them yet.",
    whatChecked: "What was checked",
    checkedLine: "{brand}: {substance} checked against {id} {name} ({route})",
    unknownId: "One medicine in the link no longer exists, so it was removed.",
    failTitle: "Couldn't check these medicines.",
    failBody: "Nothing was saved. Try again in a moment.",
    find: "Find",
    noMatch: 'No medicine matches "{q}".',
  },
  [NEW_COPY_ROWS.partnerSent]: {
    sent: "Request sent. The IntelliDrugs team replies to {email}.",
    organisation: "Organisation",
    kind: "Kind of system",
    kindEmr: "EMR",
    kindPharmacy: "Pharmacy",
    kindPharma: "Pharma company",
    kindOther: "Other",
    use: "What you will build",
    useHelp: "20 to 1500 characters.",
    volume: "Expected checks per day",
    volumeLow: "Under 1,000",
    volumeMid: "1,000–10,000",
    volumeHigh: "Over 10,000",
  },
  [NEW_COPY_ROWS.noPhiHelp]: {
    help: NO_PHI_HELP,
    privacyAudit: "Each reviewer decision and sign-in is recorded with the account and time, for the team's audit trail. These records are never public.",
    privacyNoPhi: "Don't include patient names or other personal health details in notes, reports or requests. We don't ask for patient information.",
  },
  [NEW_COPY_ROWS.learnSnapshotDate]: { asStored: "as stored on {date}" },
  [NEW_COPY_ROWS.learnStatsFailed]: {
    failTitle: "Couldn't load this chapter.",
    failBody: "The live pilot numbers did not load, so no example is shown. Nothing was changed.",
    retry: "Try again",
  },
  [NEW_COPY_ROWS.committing]: {
    lead: "Marked correct.", pharmacistBody: "Publishing now.", engineerBody: "Saving your check now.", toastSaving: "saving.",
  },
  [NEW_COPY_ROWS.deskMisc]: {
    backToList: "Back to list",
    noScript: "Reviewing needs JavaScript for the bot check. You can still read this record.",
    skipRecord: "Skip to record",
    skipBar: "Skip to decision bar",
    staleOtherReviewer: "Another reviewer decided on {name} after you opened it. Decisions are paused and nothing was saved. Any note you were writing is kept.",
    reportFailedTitle: "Couldn't send your report.",
    reportFailedBody: "Nothing was saved. Check your connection and try again.",
    confirmTitle: "Confirm your decision on {name}.",
    confirmBody: "Your browser didn't load the undo window, so nothing is saved until you confirm.",
    confirmPharmacist: "Confirming publishes this record.",
    confirmEngineer: "Confirming records your check. It does not publish.",
    confirm: "Confirm",
    cancel: "Cancel",
    rawDgdaRecord: "Raw DGDA record",
  },
  [NEW_COPY_ROWS.deskLoad]: {
    errorTitle: "Couldn't load batch {id}.",
    errorBody: "Nothing was changed. Check your connection and try again.",
    notFound: "No batch with the id {id}.",
  },
  [NEW_COPY_ROWS.history]: {
    run: "Batch {id} run started",
    sharedChange: "Shared substance data for this record changed",
    engineerChecked: "Engineer checked. Not published.",
    engineerCheckedMine: "Engineer checked (you). Not published.",
    issuePharmacist: "Issue reported by a pharmacist. Note:",
    issueEngineer: "Issue reported by an engineer. Note:",
    noLongerCounts: "No longer counts: the record was re-run after it.",
    backSharedChange: `Shared substance data for this record changed after a pharmacist approved it. Readers see “${NOT_REVIEWED}” until a pharmacist approves it again.`,
    carriedOver: "Approval carried over from batch {batchId}: nothing it covered changed.",
    approvedSenior: "Approved by a senior pharmacist. Published.",
    approvedSeniorMine: "Approved by a senior pharmacist (you). Published.",
    issueSenior: "Issue reported by a senior pharmacist. Note:",
  },
  [NEW_COPY_ROWS.shortcutsMenuItem]: { item: "Keyboard shortcuts and settings" },
  [NEW_COPY_ROWS.reviewLists]: {
    waitingOne: "Batch {id} has 1 record waiting for a pharmacist.",
    waitingMany: "Batch {id} has {w} records waiting for a pharmacist.",
    noBatches: "No batches are in review.",
    flagsLink: "Reported issues",
    issuesHeading: "Issues reported by reviewers ({n})",
    issuesBatch: "Batch {id}",
    noIssues: "No records have an issue reported.",
    reportsHeading: "Problem reports",
    partnerHeading: "Partner access requests",
    reported: "Reported {date}",
    resolve: "Resolve",
    resolving: "Resolving",
    reportResolved: "Report resolved.",
    requestResolved: "Request resolved.",
    noReports: "No open problem reports.",
    noRequests: "No open partner requests.",
    loadErrorTitle: "Couldn't load the reports.",
    loadErrorBody: "Nothing was changed. Check your connection and try again.",
    tryAgain: "Try again",
    nextPage: "Next page",
    previousPage: "Previous page",
    noScriptResolve: "Resolving needs JavaScript for the bot check.",
    interactionCheck: "Interaction check",
  },
  [NEW_COPY_ROWS.phase0Gate]: { notReviewer: BATCHES_REVIEWERS_ONLY },
  [NEW_COPY_ROWS.signIn]: {
    notConfiguredTitle: "Sign-in is not available right now.",
    notConfiguredBody: "Searching and checking interactions don't need an account.",
    requestFailedTitle: "Couldn't sign you in.",
    requestFailedBody: "Nothing changed. Check your connection and try again.",
    rateLimited: "Too many sign-in attempts. Wait a few minutes and try again.",
    noScript: "Sign-in needs JavaScript for Google and the bot check.",
    // The three 401 answers of POST /api/session (Task 19), shown under requestFailedTitle by the island.
    unverifiedBody: "Your Google account email is not verified.",
    staleAuthBody: "Sign-in is too old. Please sign in again.",
    invalidBody: "Sign-in could not be verified. Please try again.",
    welcomeEngineerStep: "Your check is recorded but does not publish. A pharmacist approves each record.",
  },
  [NEW_COPY_ROWS.routeAware]: {
    dataFound: "Interaction data found for this product's route ({route}): {ids}",
    dataFoundNoRoute: "Interaction data found: {ids}, route assumed",
    routeAssumedSuffix: ", route assumed",
    allEntries: "All DDInter entries for {name}: {ids}, {total} drug pairs.",
    noRouteEntry: "Not found in the interaction data source for this product's route ({route}). Its pairs are not checked.",
    noRouteEntryNoRoute: "Not found in the interaction data source for this product, which has no route on record. Its pairs are not checked.",
    checkedAgainst: "{substance} is checked against {id} {ddinterName} ({route}).",
    assumedStatement: "Route assumed: this product's route is {route} and DDInter has no {route} entry for {substance}, so the systemic entry {id} is used.",
    mappingChecked: "Checked against {id} ({route})",
    notCheckedNoRoute: "Not checked: {substance} was not found in the interaction data source for {brand}'s route ({route}).",
    notCheckedNoRouteNoRoute: "Not checked: {substance} was not found in the interaction data source for {brand}, which has no route on record.",
    notCheckedUnmapped: "Not checked: {ingredient} in {brand} has no substance mapping yet.",
    notCheckedSameProduct: "Not checked: {a} + {b} are ingredients of this product.",
  },
  [NEW_COPY_ROWS.routeAssumed]: {
    noRouteStatement: "Route assumed: this product has no route on record, so the systemic entry {id} is used.",
  },
  [NEW_COPY_ROWS.seniorRole]: SENIOR_ROLE,
  [NEW_COPY_ROWS.seniorReview]: SENIOR_REVIEW,
  [NEW_COPY_ROWS.pairLines]: PAIR_LINES,
  [NEW_COPY_ROWS.deskOtherMedicines]: OTHER_MEDICINES,
  [NEW_COPY_ROWS.dismissIssue]: DISMISS,
  [NEW_COPY_ROWS.sourceLinks]: SOURCE_LINKS,
  [NEW_COPY_ROWS.productOtherApproved]:
  {
    heading: "With other approved medicines",
    meta: "With {k} approved {brands}: {list}. Action: {actions}",
    metaMore: "With {k} approved {brands}: {list} and {n} more. Action: {actions}",
    allBrands: "All {k} brands",
    unclassifiedWith: "{substance} with {partners}.",
    reviewedBracket: "(pair reviewed by a senior pharmacist on {date})",
    notReviewedBracket: "(pair not yet reviewed by a senior pharmacist)",
    notCheckedIn: "Not checked: {substance} + {partner}, in {k} approved {brands}",
    brandsMore: "and {n} more.",
    allBrandsOf: "All brands of {substance}",
    more: "More interactions",
    previous: "Previous interactions",
    empty: "No other approved medicine has an interaction with {substance} listed in DDInter 2.0 yet. Other medicines appear here as pharmacists approve them.",
  },
  // Defined in lib/page-error-copy.ts so the root error boundary does not ship this module to every page (§10.6).
  [NEW_COPY_ROWS.pageError]: PAGE_ERROR,
  [NEW_COPY_ROWS.qaRole]: QA_ROLE,
  [NEW_COPY_ROWS.qaAccount]: QA_ACCOUNT,
  [NEW_COPY_ROWS.qaPage]: QA_PAGE,
  [NEW_COPY_ROWS.qaKeys]: QA_KEYS,
  [NEW_COPY_ROWS.qaReference]: QA_REFERENCE_ROW,
  [NEW_COPY_ROWS.qaGuide]: QA_GUIDE_ROW,
  [NEW_COPY_ROWS.showMode]: SHOW_MODE,
};
/** Typed shortcut for the sign-in row. */
export const SIGN_IN_STATES = NEW_COPY[NEW_COPY_ROWS.signIn] as {
  notConfiguredTitle: string; notConfiguredBody: string; requestFailedTitle: string; requestFailedBody: string;
  rateLimited: string; noScript: string; unverifiedBody: string; staleAuthBody: string; invalidBody: string;
};

/** Board R, the closing line of the no-text pairs block when an unclassified pair is present (§5.6.2). */
export const UNCLASSIFIED_NOT_LOW_RISK = "A pair whose severity is not classified by DDInter is never treated as low risk.";

/** Substitutes `{key}` placeholders; a placeholder with no value stays as it is. */
export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** Typed views of the P1B rows, so review modules never index NEW_COPY by row text. */
export const DESK_NEW = {
  decisionUnconfirmed: NEW_COPY[NEW_COPY_ROWS.decisionUnconfirmed] as Record<
    "bannerTitle" | "bannerBody" | "promiseLead" | "promiseBody" | "rowHint" | "hint" | "announce", string>,
  sessionExpired: NEW_COPY[NEW_COPY_ROWS.sessionExpired] as Record<"block" | "signInAgain" | "hint", string>,
  undoWhileSaving: NEW_COPY[NEW_COPY_ROWS.undoWhileSaving] as Record<"hint", string>,
  approvalRefused: NEW_COPY[NEW_COPY_ROWS.approvalRefused] as Record<"promiseLead" | "promiseBody" | "hint" | "commitHint" | "removedHint", string>,
  drawerOpen: NEW_COPY[NEW_COPY_ROWS.drawerOpen] as Record<"hint", string>,
  deskSettings: NEW_COPY[NEW_COPY_ROWS.deskSettings] as Record<
    "heading" | "undoLabel" | "undo8" | "undo20" | "undo60" | "keysLabel" | "on" | "off" | "workspacePlain", string>,
  committing: NEW_COPY[NEW_COPY_ROWS.committing] as Record<"lead" | "pharmacistBody" | "engineerBody" | "toastSaving", string>,
  deskMisc: NEW_COPY[NEW_COPY_ROWS.deskMisc] as Record<"backToList" | "noScript" | "skipRecord" | "skipBar" | "staleOtherReviewer"
    | "reportFailedTitle" | "reportFailedBody" | "confirmTitle" | "confirmBody" | "confirmPharmacist" | "confirmEngineer" | "confirm"
    | "cancel" | "rawDgdaRecord", string>,
  deskLoad: NEW_COPY[NEW_COPY_ROWS.deskLoad] as Record<"errorTitle" | "errorBody" | "notFound", string>,
  history: NEW_COPY[NEW_COPY_ROWS.history] as Record<"run" | "sharedChange" | "engineerChecked" | "engineerCheckedMine"
    | "issuePharmacist" | "issueEngineer" | "noLongerCounts" | "backSharedChange" | "carriedOver" | "approvedSenior"
    | "approvedSeniorMine" | "issueSenior", string>,
  shortcutsMenuItem: NEW_COPY[NEW_COPY_ROWS.shortcutsMenuItem] as Record<"item", string>,
  reviewLists: NEW_COPY[NEW_COPY_ROWS.reviewLists] as Record<"waitingOne" | "waitingMany" | "noBatches" | "flagsLink" | "issuesHeading"
    | "issuesBatch" | "noIssues" | "reportsHeading"
    | "partnerHeading" | "reported" | "resolve" | "resolving" | "reportResolved" | "requestResolved" | "noReports" | "noRequests"
    | "loadErrorTitle" | "loadErrorBody" | "tryAgain" | "nextPage" | "previousPage" | "noScriptResolve" | "interactionCheck", string>,
  routeAware: NEW_COPY[NEW_COPY_ROWS.routeAware] as Record<"dataFound" | "dataFoundNoRoute" | "routeAssumedSuffix" | "allEntries"
    | "noRouteEntry" | "noRouteEntryNoRoute" | "checkedAgainst" | "assumedStatement" | "mappingChecked" | "notCheckedNoRoute"
    | "notCheckedNoRouteNoRoute" | "notCheckedUnmapped" | "notCheckedSameProduct", string>,
  routeAssumed: NEW_COPY[NEW_COPY_ROWS.routeAssumed] as Record<"noRouteStatement", string>,
  notRun: NEW_COPY[NEW_COPY_ROWS.notRun] as Record<"rowHint" | "notCheckedNotRun", string>,
} as const;

/** Typed views of the P1C rows (§1.7), so modules never index NEW_COPY by row text. */
export const P1C_COPY = {
  senior: SENIOR_ROLE, review: SENIOR_REVIEW, pair: PAIR_LINES, other: OTHER_MEDICINES, dismiss: DISMISS, sources: SOURCE_LINKS,
} as const;

/** Typed view of the D74 row (§6.10): the show-mode variants. Each replaces an approved-only string in show mode only. */
export const SHOW_COPY = SHOW_MODE;

// ---- D75 (§6.11): the header search combobox and the medicine list, pinned verbatim by tests/browse-copy.test.ts. ----
/** §6.11.1 the HeaderSearch island: its sr-only help (`hs-help`) and the last option of an open list. Defined in
 *  lib/header-search-copy.ts so the island, which loads with every page, does not ship this module (§10.6). */
export { HEADER_SEARCH } from "./header-search-copy";

/**
 * §6.11.2 the medicine list (`/search` with no query). The `0-9` choice reads `digitsPhrase` wherever a line names the
 * letter ("{n} medicines starting with a number or symbol"). 500 is the page cap: 10 pages of 50.
 */
export const BROWSE_COPY = {
  h1: "Medicines",
  lede: "Every medicine on IntelliDrugs, A to Z. To find one by brand, substance or DAR number, use the search above.",
  countOne: "{n} medicine",
  countMany: "{n} medicines",
  countLetterOne: "{n} medicine starting with {letter}",
  countLetterMany: "{n} medicines starting with {letter}",
  digitsPhrase: "a number or symbol",
  barLabel: "Browse by first letter",
  all: "All",
  digits: "0–9",
  capAll: "Showing the first 500 medicines. Choose a letter or search to find the others.",
  capLetter: "Showing the first 500 medicines starting with {letter}. Search to find the others.",
  emptyAll: "No medicines on IntelliDrugs yet.",
  emptyLetter: "No medicine on IntelliDrugs starts with {letter} yet.",
} as const;

/** Typed views of the QA portal rows (§1.7), so modules never index NEW_COPY by row text. */
export const QA_COPY = { role: QA_ROLE, account: QA_ACCOUNT, page: QA_PAGE, keys: QA_KEYS, reference: QA_REFERENCE_ROW } as const;

/** Learn (§6.8): the date suffix after a snapshot-only value, and the footer's batch line. */
export const LEARN_NEW = NEW_COPY[NEW_COPY_ROWS.learnSnapshotDate] as Record<"asStored", string>;

/** Learn (§6.8 "Stats unavailable"): the banner shown in place of a chapter when GET /v1/stats fails. */
export const LEARN_FAIL = NEW_COPY[NEW_COPY_ROWS.learnStatsFailed] as Record<"failTitle" | "failBody" | "retry", string>;

/** §1.6 item 14's parenthetical, held once: the glossary prints it alone, the gate table and keys inside `undoWindow`. */
const UNDO_WINDOW_DETAIL = "(8 seconds by default; 20 or 60 in desk settings)";

/**
 * Board L sentences that name a phrase the paraphrase guard bans elsewhere ("low risk", "no interactions"), and §1.6
 * item 14's undo-window wording, which Learn repeats in five places. Learn imports them; copy.test.ts pins them.
 */
export const LEARN_BOARD = {
  unclassifiedLegend: "DDInter lists the pair but gives no grade. It is not low risk and is never counted with Minor.",
  unclassifiedGlossary: "DDInter lists the pair without a grade. Not low risk, never merged with Minor.",
  unclassifiedMust: 'Never "low risk", never merged with Minor.',
  checkerNeverSays: 'The checker never says "no interactions found" for this list. It reports one Major pair and two pairs it could not check. Chapter 8 shows the same check as an API response.',
  undoWindowDetail: UNDO_WINDOW_DETAIL,
  undoWindow: `undo window ${UNDO_WINDOW_DETAIL}`,
  /** The FAQ's shorter form of the same window (§1.6 item 14). */
  undoWindowFaq: "(8 seconds unless you lengthened it)",
} as const;

/** Typed views of the P2 rows, so public modules never index NEW_COPY by row text. */
export const PUBLIC_NEW = {
  ingredient: NEW_COPY[NEW_COPY_ROWS.productIngredientNoData] as Record<"codesNoEntry" | "codesNoEntryNoRoute", string>,
  removed: NEW_COPY[NEW_COPY_ROWS.removedStub] as Record<"removed", string>,
  checkerMax: NEW_COPY[NEW_COPY_ROWS.checkerMax] as Record<"help", string>,
  hero: NEW_COPY[NEW_COPY_ROWS.heroCard] as Record<"pendingLine" | "ariaLabel" | "statBatches", string>,
  search: NEW_COPY[NEW_COPY_ROWS.search] as Record<"tooShort" | "tooLong" | "pageCap" | "hitRxnorm" | "hitDdinter" | "approvedOne"
    | "approvedMany", string>,
  notFound: NEW_COPY[NEW_COPY_ROWS.productNotFound] as Record<"text", string>,
  productPage: NEW_COPY[NEW_COPY_ROWS.productPage] as Record<"reportLabel" | "reportHelp" | "signInToReport" | "noOtherBrand"
    | "verificationRerun", string>,
  checker: NEW_COPY[NEW_COPY_ROWS.checker] as Record<"summary" | "ncNoData" | "nc" | "nr" | "otherNotChecked" | "noInteractionHeading"
    | "noInteractionCaveat" | "sameProduct" | "routeAssumedPair" | "routeAssumedPairNoRoute" | "sameSubstanceHeading"
    | "notReviewedCount" | "notReviewedNote" | "whatChecked" | "checkedLine" | "unknownId" | "failTitle" | "failBody" | "find"
    | "noMatch", string>,
  partner: NEW_COPY[NEW_COPY_ROWS.partnerSent] as Record<"sent" | "organisation" | "kind" | "kindEmr" | "kindPharmacy" | "kindPharma"
    | "kindOther" | "use" | "useHelp" | "volume" | "volumeLow" | "volumeMid" | "volumeHigh", string>,
  privacy: { audit: NEW_COPY[NEW_COPY_ROWS.noPhiHelp].privacyAudit, noPhi: NEW_COPY[NEW_COPY_ROWS.noPhiHelp].privacyNoPhi },
  welcome: {
    welcomeEngineerStep: (NEW_COPY[NEW_COPY_ROWS.signIn] as Record<"welcomeEngineerStep", string>).welcomeEngineerStep,
    welcomeSeniorHeading: P1C_COPY.senior.welcomeHeading,
    welcomeSeniorStep: P1C_COPY.senior.welcomeStep,
    openPairQueue: P1C_COPY.senior.welcomeLink,
  },
  otherApproved: NEW_COPY[NEW_COPY_ROWS.productOtherApproved] as Record<"heading" | "meta" | "metaMore" | "allBrands" | "unclassifiedWith"
    | "reviewedBracket" | "notReviewedBracket" | "notCheckedIn" | "brandsMore" | "allBrandsOf" | "more" | "previous" | "empty", string>,
} as const;

/** Board P strings that name "low risk" (the paraphrase guard allows them only here). */
export const PUBLIC_BOARD = {
  unknownPromise: "Unknown severity is never called low risk",
  legendUnclassified: "Never treated as low risk, never merged with Minor.",
} as const;