import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { TextInput } from '../ui/Text';
import { useTheme } from '../../context/ThemeContext';
import { LOG_COPY as COPY } from '../../constants/marksCopy';
import type { PaperMarks } from '../../utils/marksReadiness';
import { topicChipLabels } from '../../utils/topicLabel';
import { MAX_TOPIC_CHIPS, suggestedTopics, topicsByRecency, type LogContext } from './logDraft';
import { Chip, MText } from './ui';

const MAX_MATCHES = 12;

/** Chip label per topic: the paper's topics together, anything else on its own. */
export function labelsFor(
  ctx: Pick<LogContext, 'topics'>,
  row: PaperMarks | null,
): (topicId: string) => string {
  const inPaper = topicChipLabels(row?.topics ?? []);
  return (id) => {
    const known = inPaper.get(id);
    if (known) return known;
    const topic = ctx.topics.find((t) => t.id === id);
    return topic ? topicChipLabels([topic]).get(id)! : '';
  };
}

type Props = {
  ctx: LogContext;
  row: PaperMarks | null;
  /** Topics of the questions they did; the rest wait behind "Other topics". */
  only?: string[];
  selected: string[];
  onToggle: (topicId: string) => void;
};

/**
 * The paper's topics as chips. They keep their place when tapped, so a second tap never lands on
 * the wrong one. A long list ("Whole subject") gets a search field and a few suggestions.
 */
export default function TopicChips({ ctx, row, only, selected, onToggle }: Props) {
  const { theme } = useTheme();
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [fullName, setFullName] = useState<string | null>(null);
  const label = useMemo(() => labelsFor(ctx, row), [ctx, row]);
  const short = !!only && !showAll;
  const long = !short && (row?.topics.length ?? 0) > MAX_TOPIC_CHIPS;
  const base = useMemo(
    () =>
      !row
        ? []
        : short
          ? row.topics.filter((t) => only.includes(t.id))
          : long
            ? suggestedTopics(ctx, row)
            : topicsByRecency(ctx, row),
    [ctx, row, long, short, only],
  );

  const q = query.trim().toLowerCase();
  const matches =
    long && q
      ? (row?.topics ?? []).filter((t) => t.name.toLowerCase().includes(q)).slice(0, MAX_MATCHES)
      : base;
  // Picked topics that aren't in the list (found by search, or preselected) stay in sight.
  const extra = ctx.topics.filter(
    (t) => selected.includes(t.id) && !matches.some((m) => m.id === t.id),
  );

  return (
    <View>
      {long && (
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={COPY.searchTopics}
          accessibilityLabel={COPY.searchTopics}
          placeholderTextColor={theme.colors.textSecondary}
          autoCorrect={false}
          returnKeyType="done"
          clearButtonMode="while-editing"
          style={[
            styles.search,
            {
              color: theme.colors.inputText,
              backgroundColor: theme.colors.inputBg,
              borderColor: theme.colors.inputBorder,
              borderRadius: theme.radii.input,
              fontFamily: theme.fonts.body,
            },
          ]}
        />
      )}
      <View style={styles.wrap}>
        {[...extra, ...matches].map((t) => (
          <Chip
            key={t.id}
            label={label(t.id)}
            a11yLabel={t.name}
            selected={selected.includes(t.id)}
            onPress={() => {
              onToggle(t.id);
              if (q) setQuery('');
            }}
            onLongPress={() => setFullName(t.name)}
          />
        ))}
        {short && <Chip label={COPY.otherTopics} onPress={() => setShowAll(true)} />}
      </View>
      {long && !!q && matches.length === 0 && <MText tone="secondary">{COPY.noTopicMatch}</MText>}
      {fullName && (
        <MText tone="secondary" style={styles.fullName}>
          {fullName}
        </MText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 8 },
  search: { minHeight: 44, borderWidth: 1, paddingHorizontal: 12, fontSize: 16, marginTop: 6 },
  fullName: { fontSize: 13, marginBottom: 6 },
});
