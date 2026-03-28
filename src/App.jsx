import { useState } from 'react';
import { useAuth } from './hooks/useAuth';
import { usePresentations } from './hooks/usePresentations';
import Landing from './pages/Landing';
import Dashboard from './pages/Dashboard';
import Editor from './pages/Editor';
import './index.css';

export default function App() {
  const auth = useAuth();
  const presManager = usePresentations(auth.user?.id || 'guest');
  const [openPres, setOpenPres] = useState(null);

  const handleOpenPres = (pres) => setOpenPres(pres);
  const handleBack = () => setOpenPres(null);
  const handleSave = (slides) => {
    if (!openPres) return;
    presManager.update(openPres.id, { slides });
    setOpenPres(prev => prev ? { ...prev, slides } : null);
  };

  if (!auth.user) {
    return (
      <Landing onAuth={{ login: auth.login, register: auth.register }} />
    );
  }

  if (openPres) {
    return (
      <Editor
        user={auth.user}
        presentation={openPres}
        onSave={handleSave}
        onBack={handleBack}
      />
    );
  }

  return (
    <Dashboard
      user={auth.user}
      presentations={presManager.presentations}
      onCreate={presManager.create}
      onOpen={handleOpenPres}
      onRename={presManager.rename}
      onDelete={presManager.remove}
      onImport={presManager.importPres}
      onLogout={auth.logout}
    />
  );
}
