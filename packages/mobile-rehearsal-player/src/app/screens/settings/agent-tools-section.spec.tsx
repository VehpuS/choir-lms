import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { cleanup, fireEvent, render } from '@testing-library/react-native/pure';

import {
  AGENT_PERMISSION_COPY,
  type AgentPermissionAnswers,
} from '../../agent-tools/permissions/agent-permission-model';
import { AgentToolsSectionView } from './agent-tools-section';
import { visibleSettingsCategories } from './model';

const LOOK = AGENT_PERMISSION_COPY.look.settingsTitle;
const ADD = AGENT_PERMISSION_COPY.add.settingsTitle;

afterEach(cleanup);

const setUp = (answers: AgentPermissionAnswers) => {
  const calls: string[] = [];
  const screen = render(
    <AgentToolsSectionView
      answers={answers}
      onAnswer={(permission, answer) => calls.push(`${permission}:${answer}`)}
    />,
  );
  const stateOf = (label: string) => {
    const { props } = screen.getByLabelText(label);

    return {
      checked: props['aria-checked'],
      // react-native-web reports it as either.
      disabled: props['aria-disabled'] === true || props.disabled === true,
    };
  };

  return { calls, screen, stateOf };
};

describe('Agent tools settings', () => {
  it('shows each answer as a switch and changes it', () => {
    const { calls, screen, stateOf } = setUp({ look: 'allowed' });

    assert.deepEqual(stateOf(LOOK), { checked: true, disabled: false });
    assert.deepEqual(stateOf(ADD), { checked: false, disabled: false });

    fireEvent.press(screen.getByLabelText(ADD));
    fireEvent.press(screen.getByLabelText(LOOK));
    assert.deepEqual(calls, ['add:allowed', 'look:refused']);
  });

  it('keeps adding out of reach while looking is off', () => {
    assert.equal(setUp({ add: 'allowed' }).stateOf(ADD).disabled, true);
  });

  it('is listed only where the browser offers tools to agents', () => {
    const isListed = (canOfferAgentTools: boolean) =>
      visibleSettingsCategories({
        canListenForPitch: false,
        canOfferAgentTools,
        canPlayPiano: false,
        canShareDebugLog: false,
        canStoreOffline: false,
        canStoreRecordings: false,
      }).some(({ key }) => key === 'agent-tools');

    assert.deepEqual([isListed(true), isListed(false)], [true, false]);
  });
});
