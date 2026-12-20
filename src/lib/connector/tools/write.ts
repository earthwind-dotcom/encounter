import 'server-only';
import { z } from 'zod';
import { studyPassage } from '../../bible';
import { cohortProgress, cohortSkips, createCohort, holdMembers, recordAttendance, setCohortCourse, setSchedule, setSkip, type GroupResult } from '../../cohorts';
import { describeItem } from '../../describe-item';
import { GROUP_COURSE_IDS, GROUP_COURSES, type GroupCourse } from '../../group-course';
import { groupUnits } from '../../group-units';
import { addToNote, isPracticeDay, setDone, setPracticeDay, setTalkStatus, TALK_STATUS, writeNote } from '../../member-writes';
import { addToEntry, deleteStudy, getStudy, MAX_ENTRY, MAX_STUDIES, normalizePassage, resumeStudy, saveEntry, startStudy } from '../../notebook';
import { buildSchedule, isClockTime, isIsoDate, todayIn, weekdayOf } from '../../schedule';
import { allFields } from '../../study';
import { LIMITS, listSuggestions, MAX_NOTE, noteSuggestion, reviewSuggestion, submitSuggestion } from '../../suggestions';
import { houseRules } from '../house-rules';
import { undoCall, UndoError } from '../undo';
import { findContent, findGroupToChange, itemKey, link, pickOne, tool, ToolError } from './kit';

const group = z.union([z.string().max(80), z.number().int()]).describe('Name or id');
const date = z.string().refine(isIsoDate, 'Use YYYY-MM-DD');
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;
const course = z.enum(GROUP_COURSE_IDS as unknown as [string, ...string[]]).describe(GROUP_COURSE_IDS.map((c) => `${c}: ${GROUP_COURSES[c].name.en}.`).join(' '));
const done = (r: GroupResult) => { if ('error' in r) throw new ToolError(r.error); };
/** A page that keeps a person's progress and notes. */
const keyOf = (page: string) => {
  const row = findContent(page), key = itemKey(row);
  if (!key) throw new ToolError(`“${row.title}” doesn’t keep progress or notes.`);
  return { row, key };
};

/** Every tool that changes something. Each returns a summary for Claude and the subject the Claude page shows. */
export const WRITE_TOOLS = [
  tool({
    name: 'create_group', title: 'Start a group', writes: true,
    description: 'Start a new group, led by you. People join with the link on the group’s page, which this returns; the join code itself isn’t shown here.',
    input: { name: z.string().trim().min(1).max(80), course: course.default('course'), starts_on: date.optional() },
    async run(a, { db, user }) {
      const g = await createCohort(db, a.name, user.id, a.starts_on ?? null, a.course as GroupCourse);
      return { summary: `Started the group ${g.name}`, subject: g.name, id: g.id, page: link(`/facilitate/groups/${g.id}`) };
    },
  }),
  tool({
    name: 'update_group', title: 'Change a group', writes: 'removes',
    description: 'Change a group’s course, schedule or archived state, skip a week, or put a skipped week back. Only the fields you give change; null clears one. Nobody is notified, so say so if people need to be told.',
    input: {
      group, course: course.optional(), starts_on: date.nullable().optional(), meets_on: z.enum(DAYS).nullable().optional(), time: z.string().refine(isClockTime, 'Use 24-hour HH:MM').nullable().optional(),
      place: z.string().trim().max(120).nullable().optional(), skip_week: date.optional().describe('The date of a meeting to skip; later ones move on a week'), meet_again: date.optional().describe('A skipped date to put back'), archived: z.boolean().optional(),
    },
    async run(a, call) {
      const { db, user } = call;
      const g = await findGroupToChange(call, a.group);
      const did: string[] = [];
      if (a.course && a.course !== g.course) { await setCohortCourse(db, g.id, a.course as GroupCourse); did.push(`course is now ${GROUP_COURSES[a.course as GroupCourse].name.en}`); }
      if ([a.starts_on, a.meets_on, a.time, a.place].some((v) => v !== undefined)) {
        done(await setSchedule(db, user, g.id, {
          startsOn: a.starts_on === undefined ? g.starts_on : a.starts_on, weekday: a.meets_on === undefined ? (g.meets_weekday ?? null) : a.meets_on && DAYS.indexOf(a.meets_on),
          meetsAt: a.time === undefined ? (g.meets_at ?? null) : a.time, place: a.place === undefined ? (g.place ?? null) : a.place,
        }));
        did.push('schedule changed');
      }
      for (const [d, skip] of [[a.skip_week, true], [a.meet_again, false]] as const) {
        if (!d) continue;
        const startsOn = a.starts_on === undefined ? g.starts_on : a.starts_on;
        const weekday = a.meets_on ? DAYS.indexOf(a.meets_on) : (a.meets_on === null ? null : g.meets_weekday) ?? (startsOn ? weekdayOf(startsOn) : null);
        if (!startsOn || weekday === null) throw new ToolError('The group has no start date yet, so there is no week to skip.');
        const skips = await cohortSkips(db, g.id);
        if (skips.includes(d) === skip) throw new ToolError(skip ? `${d} is already skipped.` : `${d} isn’t a skipped week.`);
        if (skip && weekdayOf(d) !== weekday) throw new ToolError(`The group meets on a ${DAYS[weekday]}, and ${d} is a ${DAYS[weekdayOf(d)]}.`);
        const { meetings } = buildSchedule({ startsOn, weekday, skips, count: groupUnits((a.course ?? g.course) as GroupCourse, 'en').length });
        if (skip && !meetings.some((m) => m.date === d)) throw new ToolError(`The group doesn’t meet on ${d}. Its meetings run from ${meetings[0]?.date} to ${meetings.at(-1)?.date}.`);
        done(await setSkip(db, user, g.id, d, skip));
        did.push(skip ? `no meeting on ${d}` : `meeting again on ${d}`);
      }
      if (a.archived !== undefined && a.archived !== g.archived) { await db.query('UPDATE cohorts SET archived = $1 WHERE id = $2', [a.archived, g.id]); did.push(a.archived ? 'archived' : 'back from the archive'); }
      if (!did.length) throw new ToolError('That is how the group already is. Say what should change.');
      return { summary: `${g.name}: ${did.join(', ')}`, subject: g.name, page: link(`/facilitate/groups/${g.id}`) };
    },
  }),
  tool({
    name: 'take_attendance', title: 'Take attendance', writes: 'removes',
    description: 'Save who came to one meeting. Give everyone who was there: every other member is marked absent, and an earlier register for that meeting is replaced. Use whole names (a first or last name will do if only one member has it) or ids. Read the returned names back to the person. Meeting numbers are in the group tool.',
    input: { group, meeting: z.number().int().min(1).max(100), came: z.array(z.union([z.string().max(80), z.number().int()])).max(200).describe('Names or ids of the members who came') },
    async run(a, call) {
      const { db, user } = call;
      const g = await findGroupToChange(call, a.group);
      await holdMembers(db, g.id);
      const members = (await cohortProgress(db, g.id, g.course)).map((m) => ({ id: m.user_id, name: m.name }));
      if (!members.length) throw new ToolError('Nobody has joined this group yet.');
      const ids = new Set(a.came.map((who) => pickOne(members, who, 'member').id));
      done(await recordAttendance(db, user, g.id, a.meeting, [...ids], groupUnits(g.course, 'en').length));
      return { summary: `Saved attendance for ${g.name}, meeting ${a.meeting}: ${ids.size} of ${members.length} came`, subject: `${g.name}, ${a.meeting}`, present: members.filter((m) => ids.has(m.id)).map((m) => m.name), absent: members.filter((m) => !ids.has(m.id)).map((m) => m.name) };
    },
  }),
  tool({
    name: 'set_talk_status', title: 'Mark a Talk message', writes: true,
    description: 'Mark a message from “Talk to someone” as new, replied or closed. This sends nothing to anyone: mark it replied only once someone really has.',
    input: { id: z.number().int().positive().describe('From talk_requests'), status: z.enum(TALK_STATUS) },
    async run(a, { db }) {
      if (!(await setTalkStatus(db, a.id, a.status))) throw new ToolError('There is no message with that number.');
      return { summary: `Marked Talk message ${a.id} as ${a.status}`, subject: `${a.id}` };
    },
  }),
  tool({
    name: 'suggest_edit', title: 'Suggest an edit to a page', writes: true,
    description: 'Leave a proposed change on a page for an admin to review: a session, lesson, Hard Question, practice, word family or Library article. This is the only way to write about site content from here; nothing changes for readers until a person makes the edit in a pull request. The wording must pass the house rules.',
    input: { page: z.string().min(1).max(200), language: z.enum(['en', 'es', 'pt']).default('en'), whats_wrong: z.string().trim().min(3).max(LIMITS.wrong), suggested_wording: z.string().trim().max(LIMITS.suggested).optional(), source: z.string().trim().max(LIMITS.source).optional().describe('Only a source you have checked exists and says this') },
    async run(a, { db, user }) {
      const row = findContent(a.page);
      const broken = houseRules([a.suggested_wording, a.source].filter(Boolean).join('\n\n')).must;
      if (broken.length) throw new ToolError(`The wording breaks a house rule. ${broken.join(' ')}`);
      const r = await submitSuggestion(db, user, { page: row.href, wrong: a.whats_wrong, suggested: a.suggested_wording, source: a.source, lang: a.language });
      if (!r.ok) throw new ToolError(r.error === 'page' ? `Suggested edits don’t cover “${row.title}” (${row.href}). They are for sessions, lessons, Hard Questions, practices, word families and Library articles.` : `Check the ${r.error} field.`);
      return { summary: `Suggested an edit to ${row.title}`, subject: row.title, id: r.id, review_at: link('/facilitate/suggestions') };
    },
  }),
  tool({
    name: 'review_suggestion', title: 'Review a suggested edit', writes: 'removes',
    description: 'Accept, decline or reopen a suggested edit, or save a private note on it. Accepting records the decision; it does not change the page, which still needs a pull request. The person who sent it isn’t told.',
    input: { id: z.number().int().positive(), decision: z.enum(['accept', 'decline', 'reopen']).optional(), note: z.string().max(MAX_NOTE).optional().describe('Private, admins only. Replaces the note that is there') },
    async run(a, { db, user }) {
      if (!a.decision && a.note === undefined) throw new ToolError('Give a decision, a note, or both.');
      const ok = a.decision ? await reviewSuggestion(db, user, a.id, { accept: 'accepted', decline: 'declined', reopen: 'new' }[a.decision], a.note) : await noteSuggestion(db, user, a.id, a.note!);
      if (!ok) throw new ToolError('There is no suggestion with that number.');
      const page = ((await listSuggestions(db, user)) ?? []).find((s) => s.id === a.id)?.page ?? '';
      return { summary: `${{ accept: 'Accepted', decline: 'Declined', reopen: 'Reopened', note: 'Saved a note on' }[a.decision ?? 'note']} suggestion ${a.id}${page ? ` on ${page}` : ''}`, subject: page || `${a.id}` };
    },
  }),

  tool({
    name: 'mark_done', title: 'Mark something done for yourself', writes: 'removes',
    description: 'Mark a session, lesson, Hard Question, practice or Library article done (or not done) on your own account. Nobody else’s progress can be changed.',
    input: { page: z.string().min(1).max(200), done: z.boolean().default(true) },
    async run(a, { db, user }) {
      const { row, key } = keyOf(a.page);
      await setDone(db, user.id, key, a.done);
      return { summary: `Marked ${row.title} ${a.done ? 'done' : 'not done'}`, subject: row.title };
    },
  }),
  tool({
    name: 'save_my_note', title: 'Save your own note', writes: 'removes',
    description: 'Write the private note you keep on a page. add puts it after what is there; replace overwrites it; an empty replace removes it. Use the person’s own words, not yours.',
    input: { page: z.string().min(1).max(200), text: z.string().max(MAX_ENTRY), mode: z.enum(['add', 'replace']).default('add') },
    async run(a, { db, user }) {
      const { row, key } = keyOf(a.page);
      if (a.mode === 'add' && !a.text.trim()) throw new ToolError('There is nothing to add.');
      if (!(await (a.mode === 'add' ? addToNote : writeNote)(db, user.id, key, a.text))) throw new ToolError(`A note can hold ${MAX_ENTRY.toLocaleString('en-US')} characters.`);
      return { summary: `Saved your note on ${row.title}`, subject: row.title };
    },
  }),
  tool({
    name: 'log_practice', title: 'Check in a practice', writes: 'removes',
    description: 'Record that you did a practice today (or take it back). One a day. A second one the same day replaces the first. Only today, give or take a day for time zones, so a week can’t be filled in afterwards.',
    input: { practice: z.string().min(1).max(200), day: date.optional().describe('Today if left out'), did_it: z.boolean().default(true) },
    async run(a, { db, user }) {
      const { row, key } = keyOf(a.practice);
      if (row.kind !== 'practice') throw new ToolError(`“${row.title}” isn’t a practice.`);
      const day = a.day ?? todayIn();
      if (!isPracticeDay(day)) throw new ToolError('A practice can only be checked in for today.');
      const [was] = a.did_it ? [] : await db.query<{ item_key: string }>('SELECT item_key FROM practice_log WHERE user_id = $1 AND day = $2 FOR UPDATE', [user.id, day]);
      if (was && was.item_key !== key) throw new ToolError(`That day has a different practice: ${describeItem(was.item_key, 'en').title}.`);
      await setPracticeDay(db, user.id, key, day, a.did_it);
      return { summary: `${a.did_it ? 'Checked in' : 'Took back'} ${row.title} on ${day}`, subject: row.title };
    },
  }),
  tool({
    name: 'my_notebook', title: 'Start, resume or delete your notebook', writes: 'removes',
    description: 'Your own study notebooks. start: a new one on a passage of 60 verses or fewer. resume: bring one to the front. delete: remove one with every answer in it; ask first. undo_change brings it back for 30 days.',
    input: { action: z.enum(['start', 'resume', 'delete']), passage: z.string().max(60).optional(), study: z.number().int().positive().optional() },
    async run(a, { db, user }) {
      if (a.action === 'start' ? a.study : a.passage) throw new ToolError(a.action === 'start' ? 'start takes a passage, not a study number.' : `${a.action} takes a study number, not a passage.`);
      if (a.action === 'start') {
        const ref = studyPassage(normalizePassage(a.passage));
        if (!ref) throw new ToolError('Give one passage of 60 verses or fewer, like “Mark 4:35-41”.');
        const s = await startStudy(db, user.id, ref);
        if (!s) throw new ToolError(`You already have ${MAX_STUDIES} notebooks, which is the most one account can keep.`);
        return { summary: `Started a notebook on ${s.passage}`, subject: s.passage, study: s.id };
      }
      const s = a.study ? await getStudy(db, user.id, a.study) : null;
      if (!s) throw new ToolError('Give the number of one of your own notebooks (my_learning lists them).');
      await (a.action === 'delete' ? deleteStudy : resumeStudy)(db, user.id, s.id);
      return { summary: `${a.action === 'delete' ? 'Deleted' : 'Picked up'} your notebook on ${s.passage}`, subject: s.passage };
    },
  }),
  tool({
    name: 'save_notebook_answer', title: 'Save an answer in your notebook', writes: 'removes',
    description: 'Write one answer in your own study notebook. my_learning with the study number lists the questions and their field names. add puts it after what is there; replace overwrites it; an empty replace removes it. The study is the person’s own work: write down what they say, and don’t answer for them.',
    input: { study: z.number().int().positive(), field: z.string().max(41), text: z.string().max(MAX_ENTRY), mode: z.enum(['add', 'replace']).default('add') },
    async run(a, { db, user }) {
      const s = await getStudy(db, user.id, a.study);
      if (!s) throw new ToolError('You have no notebook with that number.');
      const f = allFields('en').find((x) => x.id === a.field);
      if (!f) throw new ToolError(`No question is called “${a.field}”. my_learning with study ${s.id} lists them.`);
      if (a.mode === 'add' && !a.text.trim()) throw new ToolError('There is nothing to add.');
      // No lock on the notebook first: the app writes the answer, then the notebook, and so do these.
      if (!(await (a.mode === 'add' ? addToEntry : saveEntry)(db, user.id, s.id, f.id, a.text))) throw new ToolError(`An answer can hold ${MAX_ENTRY.toLocaleString('en-US')} characters.`);
      return { summary: `Saved “${f.label}” in your notebook on ${s.passage}`, subject: s.passage };
    },
  }),

  tool({
    name: 'undo_change', title: 'Undo a change', writes: 'removes',
    description: 'Put back everything one earlier change did. Use the change number from that call’s result or from recent_changes. It stops without touching anything if the same things were changed again since. An undo can itself be undone.',
    input: { change: z.number().int().positive() },
    async run(a, { db, user, callId }) {
      try {
        const r = await undoCall(db, { userId: user.id, callId: a.change, undoCallId: callId });
        return { summary: `Undid change ${a.change}`, subject: r.subject, put_back: r.rows };
      } catch (e) {
        if (e instanceof UndoError) throw Object.assign(new ToolError(e.message), { code: e.code });
        throw e;
      }
    },
  }),
];
