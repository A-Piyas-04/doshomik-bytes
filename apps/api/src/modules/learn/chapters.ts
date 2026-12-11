// A course's chapters (§2.18 and §2.21 of docs/prototype-2-implementation-notes.md). Courses are
// written as chapters, runs of steps on one concept (watch, work it through, try it), so the shape
// is read from the steps rather than stored. GET /courses/:id returns it with each chapter's quiz,
// and the seed uses it to give chapters their quizzes. No imports, so scripts can use it freely.

type TopicLike = { slug: string };

export interface Chapter<T extends TopicLike> {
  /** 1-based, in course order. */
  n: number;
  /** The chapter's concept; null only for steps with no concept before the first concept. */
  topic: T | null;
  first_step: number;
  last_step: number;
}

/**
 * Runs of consecutive steps that share a concept. A step with no concept joins the run before it,
 * so it never splits a chapter. A concept that comes back later in the course starts a new chapter.
 */
export function chaptersOf<T extends TopicLike>(items: { step: number; topic: T | null }[]): Chapter<T>[] {
  const chapters: Chapter<T>[] = [];
  for (const item of items) {
    const last = chapters[chapters.length - 1];
    if (last && (!item.topic || last.topic?.slug === item.topic.slug)) last.last_step = item.step;
    else if (last && !last.topic) {
      // Leading steps with no concept belong to the first concept's chapter.
      last.topic = item.topic;
      last.last_step = item.step;
    } else chapters.push({ n: chapters.length + 1, topic: item.topic, first_step: item.step, last_step: item.step });
  }
  return chapters;
}

/**
 * Each chapter with its quiz: the chapter quiz on the chapter's concept, or null. A concept that
 * fills two chapters of one course has one quiz, after the later chapter.
 */
export function withChapterQuizzes<T extends TopicLike, Q extends { topic: TopicLike | null }>(
  chapters: Chapter<T>[],
  quizzes: Q[],
): (Chapter<T> & { quiz: Q | null })[] {
  const lastChapterOf = new Map<string, number>();
  for (const chapter of chapters) if (chapter.topic) lastChapterOf.set(chapter.topic.slug, chapter.n);
  return chapters.map((chapter) => {
    const slug = chapter.topic?.slug;
    const quiz = slug && lastChapterOf.get(slug) === chapter.n ? (quizzes.find((q) => q.topic?.slug === slug) ?? null) : null;
    return { ...chapter, quiz };
  });
}
