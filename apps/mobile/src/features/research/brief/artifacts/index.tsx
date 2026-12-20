import { ForestArtifact } from './forest/ForestArtifact';
import { RewardArtifact } from './reward/RewardArtifact';

/**
 * The papers whose brief carries a "3D Interactive Artifact" section, after How It Works (owner,
 * 17 Dec 2026: a trial on the student dropout paper first; InstructGPT added 20 Dec 2026). An artifact is app
 * code, not brief content, so the five-section brief format (`@doshomik/shared/papers`) is unchanged.
 * To give another paper one: build it in its own folder here and add its paper key below.
 * To remove the trial: delete this folder and its two lines in BriefSummary.tsx.
 */
const PAPERS_WITH_ARTIFACT = new Set(['studentdropout', 'instructgpt']);

export const hasBriefArtifact = (paperKey: string) => PAPERS_WITH_ARTIFACT.has(paperKey);

/** The artifact section for a paper, or nothing. `order` staggers its entrance with the sections. */
export function BriefArtifact({ paperKey, order, pdfUrl }: { paperKey: string; order: number; pdfUrl: string | null }) {
  switch (paperKey) {
    case 'studentdropout':
      return <ForestArtifact order={order} pdfUrl={pdfUrl} />;
    case 'instructgpt':
      return <RewardArtifact order={order} pdfUrl={pdfUrl} />;
    default:
      return null;
  }
}
