import WorkspaceShell from './components/WorkspaceShell.jsx';

const navigation = [{ href: '/', label: 'Workspace' }];

export default function App({ pilotZone }) {
  return (
    <WorkspaceShell title="Workspace" navigation={navigation} activePath="/" pilotZone={pilotZone}>
      <section className="surface workspace-intro" aria-labelledby="workspace-intro-title">
        <p className="eyebrow">APAC Advisory</p>
        <h2 id="workspace-intro-title">Pilot workspace</h2>
        <p>Manage client work and track delivery in one place.</p>
      </section>
    </WorkspaceShell>
  );
}
