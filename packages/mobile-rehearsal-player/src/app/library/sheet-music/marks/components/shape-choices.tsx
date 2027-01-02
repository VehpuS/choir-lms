import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Ellipse, G, Path } from 'react-native-svg';

import { ariaStateProps } from '../../../../components/aria-state';
import {
  buttonInteractionGuardStyle,
  interactionGuardProps,
} from '../../../../components/interaction-guard';
import { appTheme } from '../../../../utils/theme';
import type { MarkShape } from '../marks-tools';
import type { MarksSession } from '../session/use-marks-session';
import { MARK_SHAPES } from '../shapes/mark-shapes';
import { ACCENT_PATH, BREATH_PATH } from '../shapes/shape-svg';

const ICON_SIZE = 24;
const LINE_PATHS = {
  crescendo: 'M23 7.5 1 12l22 4.5',
  diminuendo: 'M1 7.5 23 12 1 16.5',
  line: 'M4 17 20 7',
} as const;

const ShapeIcon = ({ color, shape }: { color: string; shape: MarkShape }) => {
  if (shape === 'breath') {
    return (
      <G transform="translate(12 12) scale(18)">
        <Path d={BREATH_PATH} fill={color} />
      </G>
    );
  }

  if (shape === 'accent') {
    // Over a note, or it reads as a small hairpin.
    return (
      <>
        <G transform="translate(12 6) scale(13)">
          <Path
            d={ACCENT_PATH}
            fill="none"
            stroke={color}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={0.17}
          />
        </G>
        <Ellipse
          cx={12}
          cy={17}
          fill={color}
          rx={4.6}
          ry={3.3}
          transform="rotate(-20 12 17)"
        />
      </>
    );
  }

  return (
    <Path
      d={LINE_PATHS[shape]}
      fill="none"
      stroke={color}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
    />
  );
};

/** What the `Lines and symbols` tool puts on the score. */
export const ShapeChoices = ({ session }: { session: MarksSession }) => (
  <View accessibilityLabel="What to add" role="group" style={styles.row}>
    {MARK_SHAPES.map(({ label, shape }) => {
      const isChosen = session.shape === shape;

      return (
        <Pressable
          accessibilityLabel={label}
          accessibilityRole="button"
          accessibilityState={{ selected: isChosen }}
          {...ariaStateProps({ selected: isChosen })}
          {...interactionGuardProps}
          key={shape}
          onPress={() => session.chooseShape(shape)}
          style={[
            styles.choice,
            buttonInteractionGuardStyle,
            isChosen ? styles.chosen : undefined,
          ]}
        >
          <Svg height={ICON_SIZE} viewBox="0 0 24 24" width={ICON_SIZE}>
            <ShapeIcon
              color={
                isChosen ? appTheme.colors.accentText : appTheme.colors.icon
              }
              shape={shape}
            />
          </Svg>
        </Pressable>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  choice: {
    width: appTheme.space.touchTarget,
    height: appTheme.space.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: appTheme.colors.transparent,
    borderRadius: appTheme.radius.md,
  },
  chosen: {
    borderColor: appTheme.colors.accent,
    backgroundColor: appTheme.colors.surfaceAccent,
  },
  row: {
    flexDirection: 'row',
  },
});
