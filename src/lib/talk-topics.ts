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

/**
 * What Claude is told a message is about. Someone saying they want to follow Jesus is between them and the people who
 * answer Talk, so Claude gets 'other'. The form's default, which most messages carry, is 'other' too: with nothing else
 * behind that word, it would say exactly what it is there to keep back.
 */
export const topicForClaude = (topic: string): Exclude<TalkTopic, '' | 'follow'> | 'other' => {
  const t = knownTopic(topic);
  return t === '' || t === 'follow' ? 'other' : t;
};
