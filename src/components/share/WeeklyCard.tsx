import React from 'react';
import { Text, View } from 'react-native';
import ViewShot from 'react-native-view-shot';

const CONF_COLORS = ['#E24B4A', '#EF9F27', '#FAC775', '#97C459', '#1D9E75'];
const MAX_LISTED = 6;

export type WeeklyCardTopic = { id: string; name: string; subjectName: string };

type Props = {
  cardRef: React.RefObject<any>;
  /** e.g. "23–29 Nov" */
  rangeLabel: string;
  /** Topics that turned green (confidence 4–5) this week, most recent first. */
  greenTopics: WeeklyCardTopic[];
  checkins: number;
  topicsRevised: number;
};

/**
 * "Show someone" weekly card. Rendered visibly in Home's preview sheet and captured with
 * ViewShot; the student shares it themselves via the share sheet. Nothing is posted anywhere.
 * Deliberately no streak and no comparison with anyone else.
 */
export default function WeeklyCard({
  cardRef,
  rangeLabel,
  greenTopics,
  checkins,
  topicsRevised,
}: Props) {
  const listed = greenTopics.slice(0, MAX_LISTED);
  const more = greenTopics.length - listed.length;
  const green = greenTopics.length;

  return (
    <ViewShot ref={cardRef} options={{ format: 'png', quality: 1 }}>
      <View
        style={{ width: 320, backgroundColor: '#0A0A0C', borderRadius: 20, overflow: 'hidden' }}
      >
        {/* Header */}
        <View style={{ backgroundColor: green > 0 ? '#1D9E75' : '#3C3489', padding: 20 }}>
          <Text
            style={{
              color: 'rgba(255,255,255,0.7)',
              fontSize: 10,
              fontWeight: '600',
              letterSpacing: 0.8,
              textTransform: 'uppercase',
              marginBottom: 8,
            }}
          >
            NailExams · {rangeLabel}
          </Text>
          <Text style={{ color: '#FFF', fontSize: 22, fontWeight: '800', marginBottom: 4 }}>
            {green > 0
              ? `${green} topic${green === 1 ? '' : 's'} turned green`
              : 'My revision week'}
          </Text>
          <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 13 }}>
            {checkins} check-in{checkins === 1 ? '' : 's'} · {topicsRevised} topic
            {topicsRevised === 1 ? '' : 's'} revised
          </Text>
        </View>

        {/* Body */}
        <View style={{ padding: 20, gap: 10 }}>
          {listed.length > 0 ? (
            listed.map((t) => (
              <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ flexDirection: 'row', gap: 2 }}>
                  {[0, 1, 2, 3, 4].map((i) => (
                    <View
                      key={i}
                      style={{
                        width: 6,
                        height: 12,
                        borderRadius: 2,
                        backgroundColor: CONF_COLORS[i],
                      }}
                    />
                  ))}
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{ color: '#FFF', fontSize: 13, fontWeight: '600' }}
                    numberOfLines={1}
                  >
                    {t.name}
                  </Text>
                  <Text style={{ color: '#888', fontSize: 11 }} numberOfLines={1}>
                    {t.subjectName}
                  </Text>
                </View>
              </View>
            ))
          ) : (
            <Text style={{ color: '#AAA', fontSize: 13 }}>
              Turning up is the hard part. Green comes next.
            </Text>
          )}
          {more > 0 && <Text style={{ color: '#888', fontSize: 11 }}>+ {more} more</Text>}
        </View>

        {/* Footer */}
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'flex-end',
            paddingHorizontal: 20,
            paddingBottom: 16,
          }}
        >
          <Text style={{ color: '#444', fontSize: 10 }}>nailexams.com</Text>
        </View>
      </View>
    </ViewShot>
  );
}
