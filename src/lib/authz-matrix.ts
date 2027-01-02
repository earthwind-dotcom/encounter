/**
 * Who may do what: one table of every server action and every route, by role (F189, F224).
 * tests/authz-matrix.test.ts walks it: it signs in as each role, calls every action and opens
 * every protected route, and checks the outcome against the row. It fails when an action or a
 * route exists without a row here, so a new one can't ship without a decision about who may use it.
 *
 * Roles:
 *   visitor      no account, or signed out
 *   learner      a signed-in member
 *   facilitator  role 'facilitator', but NOT the leader of the group in question
 *   groupLeader  role 'facilitator' and the leader (cohorts.facilitator_id) of the group in question
 *   admin        role 'admin', with the second sign-in step done if they have one. Until it's done they get what a
 *                learner gets (src/lib/second-step.ts); the test walks this table for them too
 * (Co-leaders arrive with PR #73; add the column when it merges.)
 *
 * Outcomes: 'allow' (it takes effect / the page renders), 'deny' (no effect: refused, redirected
 * away, or 404), 'preview' (the page renders its locked preview and the join card).
 * Every member action works on the member's own data only; the test also checks one member can't
 * touch another's notebook, notes or group membership.
 *
 * Pure data, no imports beyond types, so tests and docs can read it anywhere.
 */
export const AUTHZ_ROLES = ['visitor', 'learner', 'facilitator', 'groupLeader', 'admin'] as const;
export type AuthzRole = (typeof AUTHZ_ROLES)[number];
export type Outcome = 'allow' | 'deny' | 'preview';
export type AuthzRow = Readonly<Record<AuthzRole, Outcome>>;

const row = (visitor: Outcome, learner: Outcome, facilitator: Outcome, groupLeader: Outcome, admin: Outcome): AuthzRow => ({
  visitor,
  learner,
  facilitator,
  groupLeader,
  admin,
});

/** Anyone, signed in or not. */
export const PUBLIC = row('allow', 'allow', 'allow', 'allow', 'allow');
/** Readable by anyone; a visitor gets the preview and the free-account card. */
export const PREVIEW = row('preview', 'allow', 'allow', 'allow', 'allow');
/** Any signed-in account, on its own data. */
export const MEMBER = row('deny', 'allow', 'allow', 'allow', 'allow');
/** Facilitators and admins. */
export const FACILITATOR = row('deny', 'deny', 'allow', 'allow', 'allow');
/** The group's own leader, and admins. Another facilitator is refused. */
export const GROUP_LEADER = row('deny', 'deny', 'deny', 'allow', 'allow');
/**
 * A group's forum: that group's members (tests/forum.test.ts covers the 'member' and 'coleader' roles,
 * ex-members and another group's members), its leaders, and admins. The learner here isn't in the group.
 */
export const GROUP_FORUM = row('deny', 'deny', 'deny', 'allow', 'allow');
/** Admins only. */
export const ADMIN = row('deny', 'deny', 'deny', 'deny', 'allow');
/** Nobody's browser session: only a connection's own token, which only an admin can get (tests/connector.test.ts). */
export const BEARER = row('deny', 'deny', 'deny', 'deny', 'deny');

/**
 * Every export of every 'use server' module (src/app/actions.ts, src/app/measure-actions.ts, src/app/suggest-actions.ts,
 * src/app/claude-actions.ts, src/app/forum-actions.ts, src/app/step-actions.ts). The
 * type makes a missing row a compile error too; the test also finds new 'use server' files.
 */
export const ACTION_MATRIX = {
  // anonymous measures beacon (src/app/measure-actions.ts): reads no session at all
  countBeacon: PUBLIC,
  // suggest an edit (src/app/suggest-actions.ts): members send, admins review
  suggestEditAction: MEMBER,
  reviewSuggestionAction: ADMIN,
  // Claude (src/app/claude-actions.ts): an admin's own connections and changes
  disconnectClaudeAction: ADMIN,
  undoClaudeChangeAction: ADMIN,
  // language and accounts
  setLanguage: PUBLIC,
  signUp: PUBLIC,
  signIn: PUBLIC,
  signOut: MEMBER,
  updateName: MEMBER,
  unlinkGoogleAction: MEMBER,
  deleteAccount: MEMBER,
  // the second sign-in step (src/app/step-actions.ts): anyone may be asked who they are; only admins set the step up
  confirmItsYouAction: MEMBER,
  startSecondStepAction: ADMIN,
  finishSecondStepAction: ADMIN,
  newRecoveryCodesAction: ADMIN,
  turnOffSecondStepAction: ADMIN,
  // progress, notes, stage (own data only)
  toggleProgress: MEMBER,
  logPractice: MEMBER,
  saveStep: MEMBER,
  saveNote: MEMBER,
  setStage: MEMBER,
  clearStageAction: MEMBER,
  // study notebook (own notebooks only)
  startStudyAction: MEMBER,
  resumeStudyAction: MEMBER,
  deleteStudyAction: MEMBER,
  saveNotebookEntry: MEMBER,
  appendNotebookEntry: MEMBER,
  // talk to someone
  requestConversation: PUBLIC,
  setRequestStatus: ADMIN, // #36: Talk messages are admin-only
  // roles
  setRole: ADMIN,
  // groups
  createCohortAction: FACILITATOR,
  joinCohortAction: MEMBER,
  joinOpenGroupAction: MEMBER, // a listed group only, once On Its Own Terms is finished
  leaveCohortAction: MEMBER,
  archiveCohortAction: GROUP_LEADER,
  setCohortCourseAction: GROUP_LEADER,
  // a group's leaders' tools (co-leaders too: tests/groups.test.ts covers groupRole 'coleader')
  scheduleAction: GROUP_LEADER,
  skipWeekAction: GROUP_LEADER,
  attendanceAction: GROUP_LEADER,
  removeMemberAction: GROUP_LEADER,
  newCodeAction: GROUP_LEADER,
  openToJoinAction: GROUP_LEADER,
  addCoLeaderAction: GROUP_LEADER,
  removeCoLeaderAction: GROUP_LEADER,
  // a group's forum (src/app/forum-actions.ts)
  startThreadAction: GROUP_FORUM,
  replyAction: GROUP_FORUM,
  editPostAction: GROUP_FORUM,
  reportPostAction: GROUP_FORUM,
  markForumReadAction: GROUP_FORUM,
  deletePostAction: MEMBER, // their own post, even after leaving the group
  deleteLeftPostsAction: MEMBER,
  moderatePostAction: ADMIN, // leaders and co-leaders can't hide posts
  handleReportAction: ADMIN,
  // password reset
  requestPasswordReset: PUBLIC,
  issueResetLink: ADMIN,
  resetPassword: PUBLIC,
} as const satisfies Record<keyof typeof import('@/app/actions') | keyof typeof import('@/app/measure-actions') | keyof typeof import('@/app/suggest-actions') | keyof typeof import('@/app/claude-actions') | keyof typeof import('@/app/forum-actions') | keyof typeof import('@/app/step-actions'), AuthzRow>;

/**
 * Every page.tsx and route.ts under src/app, by its route path. Public pages are listed too, so
 * a new page is a decision, not a default. Methods are listed for route handlers.
 */
export const ROUTE_MATRIX = {
  // open to everyone
  '/': PUBLIC,
  '/about': PUBLIC,
  '/about/[slug]': PUBLIC,
  '/course': PUBLIC,
  '/course/pathway/[slug]': PUBLIC,
  '/follow': PUBLIC,
  '/follow/first-weeks': PUBLIC,
  '/follow/first-weeks/[slug]': PUBLIC,
  '/follow/rhythm': PUBLIC,
  '/follow/threshold': PUBLIC,
  '/forgot': PUBLIC,
  '/join/[code]': PUBLIC,
  '/library': PUBLIC,
  '/library/[section]': PUBLIC,
  '/practices': PUBLIC,
  '/practices/[slug]': PUBLIC,
  '/privacy': PUBLIC,
  '/safeguarding': PUBLIC,
  '/questions': PUBLIC,
  '/questions/[slug]': PUBLIC,
  '/reset/[token]': PUBLIC,
  '/search': PUBLIC,
  '/signin': PUBLIC,
  '/signup': PUBLIC,
  '/study': PUBLIC,
  '/study/families': PUBLIC,
  '/study/families/[slug]': PUBLIC,
  '/talk': PUBLIC,
  'GET /api/health': PUBLIC,
  'GET /api/join-code': PUBLIC,
  'GET /api/search': PUBLIC,
  'GET /api/words': PUBLIC,
  'GET /auth/google': PUBLIC,
  'GET /auth/google/callback': PUBLIC,
  'GET /og/[lang]/[...card]': PUBLIC,
  // Claude's sign-in (src/lib/connector): how it finds and proves itself; no one's data without an admin's yes
  'GET /.well-known/oauth-authorization-server': PUBLIC,
  'GET /.well-known/oauth-protected-resource': PUBLIC,
  'GET /.well-known/oauth-protected-resource/api/mcp': PUBLIC,
  'GET /oauth/start': PUBLIC,
  'POST /api/oauth/register': PUBLIC,
  'POST /api/oauth/token': PUBLIC,
  'POST /api/oauth/revoke': PUBLIC,
  'GET /api/mcp': BEARER,
  'POST /api/mcp': BEARER,
  'DELETE /api/mcp': BEARER,
  // a preview for visitors, in full for members (src/lib/access.ts)
  '/course/[n]': PREVIEW,
  '/study/[n]': PREVIEW,
  '/library/[section]/[slug]': PREVIEW,
  // members
  '/account': MEMBER,
  '/you': MEMBER,
  '/second-step': MEMBER,
  // their own forum posts, in every group
  '/groups/posts': MEMBER,
  // anyone but an admin is told it isn't for them; no code is made (src/app/[lang]/oauth/authorize)
  '/oauth/authorize': MEMBER,
  '/course/complete': MEMBER,
  '/study/complete': MEMBER,
  '/study/notebook': MEMBER,
  '/study/words': MEMBER,
  '/facilitate/pathway/[slug]': MEMBER,
  'POST /api/notebook': MEMBER,
  'GET /api/notebook/export': MEMBER,
  // facilitators
  '/facilitate': FACILITATOR,
  '/facilitate/groups': FACILITATOR,
  '/facilitate/first-night': FACILITATOR,
  '/facilitate/first-night/[slug]': FACILITATOR,
  '/facilitate/first-night/summary': FACILITATOR,
  '/facilitate/gospel-plainly': FACILITATOR,
  '/facilitate/group-kit': FACILITATOR,
  '/facilitate/group-kit/run-sheet': FACILITATOR,
  // one group's leader
  '/facilitate/groups/[id]': GROUP_LEADER,
  '/facilitate/groups/[id]/card': GROUP_LEADER,
  '/facilitate/groups/[id]/week': GROUP_LEADER,
  // a group's forum: members too. A 404 for everyone else, as for a group that doesn't exist
  '/groups/[id]': GROUP_FORUM,
  '/groups/[id]/new': GROUP_FORUM,
  '/groups/[id]/[thread]': GROUP_FORUM,
  // only for a member of the group: none of these roles is one
  '/groups/[id]/leave': row('deny', 'deny', 'deny', 'deny', 'deny'),
  // admins
  '/facilitate/forum-reports': ADMIN,
  '/facilitate/measures': ADMIN,
  '/facilitate/suggestions': ADMIN,
  '/facilitate/content': ADMIN,
  '/facilitate/claude': ADMIN,
  'POST /api/oauth/decision': ADMIN,
  // learner progress: completion only, never notes (src/lib/learner-progress.ts)
  '/facilitate/learners': ADMIN,
  '/facilitate/learners/[id]': ADMIN,
  // sign-ins and what admins did, by account number (src/lib/activity.ts); opening it is written down too
  '/facilitate/activity': ADMIN,
  '/account/second-step': ADMIN,
  'GET /api/debug/ip': ADMIN,
} as const satisfies Record<string, AuthzRow>;
