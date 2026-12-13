import type {
  IntroTempoCandidates,
  IntroTempoSource,
  RankedIntroTempoCandidate,
} from '@org/audio-library-models';
import type { Dispatch } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { OutlinedActionButton } from '../../../components/outlined-action-button';
import { appTheme } from '../../../utils/theme';
import { introSheetStyles } from './intro-controls';
import type { IntroDraft, IntroDraftAction } from './model';
import { meterLabel } from './tempo-draft';

const SOURCE_TITLES: Record<IntroTempoSource, string> = {
  analysis: 'Audio check',
  manual: 'Typed',
  midi: 'Score file (MIDI)',
  musicxml: 'Score file (MusicXML)',
  online: 'Online',
  tap: 'Your taps',
};

const SOURCE_NAMES: Record<IntroTempoSource, string> = {
  analysis: 'the audio check',
  manual: 'your typed tempo',
  midi: 'the score file',
  musicxml: 'the score file',
  online: 'the online match',
  tap: 'your taps',
};

/** The one line under a source: whether another source backs it up. */
export const describeTempoSource = (
  candidate: RankedIntroTempoCandidate,
  sourcesDisagree: boolean,
) => {
  if (candidate.confident) {
    const names = [
      ...new Set(candidate.agreesWith.map((s) => SOURCE_NAMES[s])),
    ];

    return `Agrees with ${names.join(' and ')}.`;
  }

  return sourcesDisagree
    ? 'Does not agree with the other sources. The recording may be faster, slower or a different arrangement.'
    : 'Nothing else has confirmed it yet.';
};

const isInUse = (draft: IntroDraft, candidate: RankedIntroTempoCandidate) =>
  draft.tempo?.source === candidate.source && draft.tempo.bpm === candidate.bpm;

/** `Where the tempo came from`: one card per source with a `Use` chip. */
export const TempoSources = ({
  candidates,
  dispatch,
  draft,
}: {
  candidates: IntroTempoCandidates;
  dispatch: Dispatch<IntroDraftAction>;
  draft: IntroDraft;
}) => {
  if (candidates.candidates.length === 0) {
    return null;
  }

  return (
    <View style={introSheetStyles.section}>
      <Text style={introSheetStyles.helper}>Where the tempo came from</Text>
      {candidates.candidates.map((candidate) => {
        const title = SOURCE_TITLES[candidate.source];
        const meter =
          candidate.beatsPerBar !== undefined &&
          candidate.beatUnit !== undefined
            ? `, ${meterLabel({
                beatUnit: candidate.beatUnit,
                beatsPerBar: candidate.beatsPerBar,
              })}`
            : '';
        const inUse = isInUse(draft, candidate);

        return (
          <View
            key={`${candidate.source}:${candidate.bpm}`}
            style={styles.card}
          >
            <View style={styles.cardText}>
              <Text style={styles.cardTitle}>
                {`${title}: ${candidate.bpm} BPM${meter}`}
              </Text>
              <Text style={introSheetStyles.helper}>
                {describeTempoSource(candidate, candidates.sourcesDisagree)}
              </Text>
            </View>
            <OutlinedActionButton
              accessibilityLabel={
                inUse ? `${title} tempo in use` : `Use the ${title} tempo`
              }
              disabled={inUse}
              label={inUse ? 'In use' : 'Use'}
              onPress={() => {
                dispatch({ candidate, type: 'tempo-candidate-used' });
              }}
            />
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    backgroundColor: appTheme.colors.surfaceRaised,
    borderRadius: appTheme.radius.md,
    flexDirection: 'row',
    gap: appTheme.space.sm,
    padding: appTheme.space.md,
  },
  cardText: { flex: 1, gap: appTheme.space.xs },
  cardTitle: { color: appTheme.colors.text, fontSize: 15 },
});
