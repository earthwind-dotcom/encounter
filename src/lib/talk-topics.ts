/** What a Talk message can be about, with the words used for each when someone is told one arrived. '' is the form's default. */
export const TALK_ABOUT = {
  '': 'just want to talk',
  question: 'a question',
  follow: 'thinks they want to follow Jesus',
  church: 'finding a church or a group',
  hurt: 'something painful',
  course: 'joining or running the course',
} as const;
export type TalkTopic = keyof typeof TALK_ABOUT;
export const TALK_TOPICS = Object.keys(TALK_ABOUT) as [TalkTopic, ...TalkTopic[]];

/** A stored topic, or 'other'. The form is open to anyone, so a topic is never passed on as it came. */
export const knownTopic = (topic: string): TalkTopic | 'other' => TALK_TOPICS.find((t) => t === topic) ?? 'other';
