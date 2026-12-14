import { PAPER_SUMMARY_ENTRY_MAX_LENGTH, PAPER_SUMMARY_SECTIONS } from '@doshomik/shared';
import { LIBRARY_FIELDS, PAPER_LIBRARY } from '@doshomik/shared/papers';
import { describe, expect, it } from 'vitest';
import { edges, papers, prerequisites, roadmaps, topics } from '../src/scripts/seed-data';

// The app shows every paper from this library, so each must have the whole card: all 11 parts.
describe('paper library', () => {
  it('has twenty-one papers, four per area and five in ML fundamentals, with unique ids, keys and titles', () => {
    expect(PAPER_LIBRARY).toHaveLength(21);
    for (const field of LIBRARY_FIELDS) {
      expect(PAPER_LIBRARY.filter((paper) => paper.field === field.slug), field.slug).toHaveLength(field.slug === 'ml-fundamentals' ? 5 : 4);
    }
    for (const key of ['id', 'key', 'title'] as const) expect(new Set(PAPER_LIBRARY.map((paper) => paper[key])).size, key).toBe(PAPER_LIBRARY.length);
    for (const paper of PAPER_LIBRARY) expect(paper.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it('gives every paper every section, within the database limits', () => {
    for (const paper of PAPER_LIBRARY) {
      for (const [lang, card] of Object.entries(paper.cards)) {
        for (const section of PAPER_SUMMARY_SECTIONS) {
          const items = card[section.key];
          const where = `${paper.key} ${lang} ${section.key}`;
          expect(items.length, where).toBeGreaterThan(0);
          expect(items.length, where).toBeLessThanOrEqual(section.maxItems);
          for (const item of items) {
            expect(item.trim(), where).toBe(item);
            expect(item.length, where).toBeGreaterThan(0);
            expect(item.length, where).toBeLessThanOrEqual(PAPER_SUMMARY_ENTRY_MAX_LENGTH);
          }
        }
      }
    }
  });

  it('gives every paper figures that point at real sections', () => {
    const keys = new Set<string>(PAPER_SUMMARY_SECTIONS.map((section) => section.key));
    for (const paper of PAPER_LIBRARY) {
      expect(paper.figures.length, paper.key).toBeGreaterThan(0);
      for (const figure of paper.figures) {
        expect(figure.sections.length, `${paper.key} ${figure.label}`).toBeGreaterThan(0);
        for (const section of figure.sections) expect(keys.has(section), `${paper.key} ${figure.label} ${section}`).toBe(true);
        expect(figure.caption.en && figure.explanation.en, `${paper.key} ${figure.label}`).toBeTruthy();
      }
    }
  });

  it('seeds Learn first for every paper, from topics the seed has', () => {
    const topicNames = new Set(topics.map((topic) => topic.name));
    expect(Object.keys(prerequisites).sort()).toEqual(PAPER_LIBRARY.map((paper) => paper.key).sort());
    for (const paper of papers) {
      expect(paper.prerequisites.length, paper.key).toBeGreaterThan(0);
      for (const pre of paper.prerequisites) expect(topicNames.has(pre.topic), `${paper.key}: ${pre.topic}`).toBe(true);
    }
  });

  it('builds lineage and roadmaps only from library papers', () => {
    const titles = new Set(PAPER_LIBRARY.map((paper) => paper.title));
    for (const edge of edges) {
      expect(titles.has(edge.citing) && titles.has(edge.cited), `${edge.citing} → ${edge.cited}`).toBe(true);
      expect(edge.citing).not.toBe(edge.cited);
    }
    expect(Object.keys(roadmaps).sort()).toEqual(LIBRARY_FIELDS.map((field) => field.name).sort());
    for (const steps of Object.values(roadmaps)) for (const step of steps) expect(titles.has(step.paper), step.paper).toBe(true);
  });
});
