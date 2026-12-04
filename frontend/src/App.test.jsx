import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useState } from 'react';
import App from './App.jsx';
import Dialog from './components/Dialog.jsx';
import { Field, Status } from './components/Feedback.jsx';
import WorkspaceShell from './components/WorkspaceShell.jsx';

function DialogHarness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Open settings</button>
      <Dialog open={open} title="Settings" onClose={() => setOpen(false)}>
        <Field label="Time zone" hint="Use an IANA time zone." error="Enter a valid zone.">
          {(controlProps) => <input {...controlProps} />}
        </Field>
        <Status>Changes not saved.</Status>
      </Dialog>
    </>
  );
}

/** e8c1b0c64cc147a8afe264d4a00a53d3 TASK-002 AC-003: Verifies the shell landmarks and zone. */
test('renders the workspace masthead, active navigation and configured footer', () => {
  render(<App pilotZone="Asia/Singapore" />);

  expect(screen.getByRole('banner')).toHaveTextContent('Work Management');
  expect(screen.getByRole('navigation', { name: 'Workspace' })).toContainElement(
    screen.getByRole('link', { name: 'Workspace', current: 'page' }),
  );
  expect(screen.getByRole('main')).toContainElement(screen.getByRole('heading', { level: 1 }));
  expect(screen.getByRole('contentinfo')).toHaveTextContent('Pilot time zone: Asia/Singapore');
  expect(screen.queryByRole('button', { name: /sign out/i })).not.toBeInTheDocument();
});

/** e8c1b0c64cc147a8afe264d4a00a53d3 TASK-002 AC-004: Verifies skip and theme by keyboard. */
test('skips to main and toggles the named theme control from the keyboard', async () => {
  const user = userEvent.setup();
  render(<App />);

  await user.tab();
  expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(screen.getByRole('main')).toHaveFocus();

  const theme = screen.getByRole('button', { name: 'Dark theme', pressed: false });
  theme.focus();
  await user.keyboard(' ');
  expect(theme).toHaveAttribute('aria-pressed', 'true');
  expect(theme.closest('[data-theme]')).toHaveAttribute('data-theme', 'dark');
});

/** e8c1b0c64cc147a8afe264d4a00a53d3 TASK-002 AC-004: Verifies focus follows navigation. */
test('moves focus to the new page heading when navigation changes', () => {
  const navigation = [{ href: '/', label: 'Workspace' }, { href: '/next', label: 'Next' }];
  const onNavigate = jest.fn();
  const { rerender } = render(
    <WorkspaceShell title="Workspace" activePath="/" navigation={navigation} onNavigate={onNavigate} />,
  );

  fireEvent.click(screen.getByRole('link', { name: 'Next' }));
  expect(onNavigate).toHaveBeenCalledWith('/next');
  rerender(<WorkspaceShell title="Next" activePath="/next" navigation={navigation} />);
  expect(screen.getByRole('heading', { name: 'Next' })).toHaveFocus();
  expect(screen.getByRole('link', { name: 'Next', current: 'page' })).toBeInTheDocument();
});

/** e8c1b0c64cc147a8afe264d4a00a53d3 TASK-002 AC-004: Verifies dialog focus and error links. */
test('names the modal, links field feedback and returns focus on native Escape cancellation', async () => {
  const user = userEvent.setup();
  const { container } = render(<StrictMode><DialogHarness /></StrictMode>);
  const dialog = container.querySelector('dialog');
  dialog.showModal = function showModal() { this.open = true; };
  dialog.close = function close() { this.open = false; };

  const open = screen.getByRole('button', { name: 'Open settings' });
  await user.tab();
  await user.keyboard('{Enter}');
  expect(screen.getByRole('dialog', { name: 'Settings' })).toBe(dialog);
  expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
  const zone = screen.getByRole('textbox', { name: 'Time zone' });
  expect(zone).toHaveAccessibleDescription('Use an IANA time zone. Enter a valid zone.');
  expect(zone).toBeInvalid();
  expect(screen.getByRole('status')).toHaveTextContent('Changes not saved.');

  fireEvent(dialog, new Event('cancel', { cancelable: true }));
  expect(dialog).not.toHaveAttribute('open');
  expect(open).toHaveFocus();
});

/** e8c1b0c64cc147a8afe264d4a00a53d3 TASK-002 AC-004: Verifies native dialog dismissal. */
test('notifies the parent of native closes but not controlled cleanup closes', () => {
  const onClose = jest.fn();
  const { container, rerender } = render(<Dialog open={false} title="Settings" onClose={onClose} />);
  const dialog = container.querySelector('dialog');
  dialog.showModal = function showModal() { this.open = true; };
  dialog.close = function close() { this.open = false; };

  rerender(<Dialog open title="Settings" onClose={onClose} />);
  rerender(<Dialog open={false} title="Settings" onClose={onClose} />);
  rerender(<Dialog open title="Settings" onClose={onClose} />);
  dialog.close();

  fireEvent(dialog, new Event('close'));
  expect(onClose).not.toHaveBeenCalled();
  fireEvent(dialog, new Event('close'));
  expect(onClose).toHaveBeenCalledTimes(1);

  rerender(<Dialog open={false} title="Settings" onClose={onClose} />);
  rerender(<Dialog open title="Settings" onClose={onClose} />);
  expect(dialog).toHaveAttribute('open');
});
