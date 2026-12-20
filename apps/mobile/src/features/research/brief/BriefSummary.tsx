import type { BriefSection, BriefSectionKey, PaperBrief } from '@doshomik/shared/papers';
import { Fragment } from 'react';
import { StyleSheet, View } from 'react-native';
import { useT, type MessageKey } from '@/i18n';
import { layout, space } from '@/theme/tokens';
import { BriefArtifact, hasBriefArtifact } from './artifacts';
import { BlockView } from './blocks';
import { Slab } from './parts';

/** Each section's title, shared with the Breakdown tab's slabs. */
export const SECTION_TITLE: Record<BriefSectionKey, MessageKey> = {
  problem: 'brief.problem',
  method: 'brief.method',
  data: 'brief.data',
  results: 'brief.results',
  limits: 'brief.limits',
};

/**
 * One of the five sections: a yellow slab whose band carries only the section's name (no number,
 * no subtitle; owner, 13 Dec 2026), then its blocks, all open: nothing to tap to read.
 */
export function BriefSectionView({ section, order, pdfUrl }: { section: BriefSection; order: number; pdfUrl: string | null }) {
  const t = useT();
  return (
    <Slab title={t(SECTION_TITLE[section.key])} order={order}>
      {section.blocks.map((block, index) => (
        <BlockView key={`${block.kind}-${index}`} block={block} pdfUrl={pdfUrl} />
      ))}
    </Slab>
  );
}

/**
 * The Summary tab of a paper with a brief: the five sections one after another, rising in turn. A
 * paper with a 3D artifact (artifacts/) gets it as its own section right after How It Works.
 */
export function BriefSummary({ brief, pdfUrl }: { brief: PaperBrief; pdfUrl: string | null }) {
  const artifactAfter = hasBriefArtifact(brief.key) ? brief.sections.findIndex((s) => s.key === 'method') : -1;
  return (
    <View style={styles.list}>
      {brief.sections.map((section, index) => (
        <Fragment key={section.key}>
          <BriefSectionView section={section} order={artifactAfter >= 0 && index > artifactAfter ? index + 1 : index} pdfUrl={pdfUrl} />
          {index === artifactAfter ? <BriefArtifact paperKey={brief.key} order={index + 1} pdfUrl={pdfUrl} /> : null}
        </Fragment>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.lg, maxWidth: layout.maxTextWidth, width: '100%', alignSelf: 'center' },
});
