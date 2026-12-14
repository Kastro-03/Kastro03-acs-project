import { useCallback, useRef, useState } from 'react';
import { useStudio } from './hooks/useStudio';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { TopBar } from './components/TopBar';
import { Toolbar } from './components/Toolbar';
import { CanvasStage } from './components/CanvasStage';
import { RightPanel } from './components/RightPanel';
import { StatusBar } from './components/StatusBar';
import { NewProjectDialog } from './components/NewProjectDialog';
import { ProjectsDialog } from './components/ProjectsDialog';
import { ExportDialog } from './components/ExportDialog';
import { HelpDialog } from './components/HelpDialog';

type DialogId = 'new' | 'projects' | 'export' | 'help' | null;

export default function App() {
  const studio = useStudio();
  const [dialog, setDialog] = useState<DialogId>(null);

  const importFile = useCallback(
    (file: File) => studio.importFile(file),
    [studio],
  );

  useKeyboardShortcuts(studio, {
    hasDialog: dialog !== null,
    onNew: () => setDialog('new'),
    onProjects: () => setDialog('projects'),
    onExport: () => setDialog('export'),
    onHelp: () => setDialog('help'),
  });

  const [dragOver, setDragOver] = useState(false);
  const dragDepth = useRef(0);

  const onDragEnter = (e: React.DragEvent): void => {
    if (Array.from(e.dataTransfer?.types ?? []).includes('Files')) {
      dragDepth.current += 1;
      setDragOver(true);
      e.preventDefault();
    }
  };
  const onDragOver = (e: React.DragEvent): void => {
    if (Array.from(e.dataTransfer?.types ?? []).includes('Files')) e.preventDefault();
  };
  const onDragLeave = (): void => {
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragOver(false);
  };
  const onDrop = (e: React.DragEvent): void => {
    e.preventDefault();
    dragDepth.current = 0;
    setDragOver(false);
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    if (file.type !== 'image/png') {
      window.alert('Please drop a PNG file (image/png).');
      return;
    }
    void studio.importFile(file).catch((err: unknown) => {
      window.alert(`Import failed: ${err instanceof Error ? err.message : String(err)}`);
    });
  };

  const close = useCallback((): void => setDialog(null), []);


  return (
    <div
      className="flex h-screen w-screen flex-col overflow-hidden bg-base text-zinc-200 antialiased"
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <TopBar
        studio={studio}
        actions={{
          onNew: () => setDialog('new'),
          onProjects: () => setDialog('projects'),
          onExport: () => setDialog('export'),
          onHelp: () => setDialog('help'),
          onImport: (file) => importFile(file),
        }}
      />
      <div className="flex min-h-0 flex-1">
        <Toolbar studio={studio} />
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
            <CanvasStage studio={studio} />
            {dragOver ? (
              <div className="pointer-events-none absolute inset-3 z-30 flex items-center justify-center rounded-xl border-2 border-dashed border-accent bg-accent/10">
                <p className="rounded-lg bg-panel px-5 py-3 text-sm font-medium text-accent-bright shadow-xl">
                  Drop a PNG to import it as a new project
                </p>
              </div>
            ) : null}
          </div>
          <StatusBar studio={studio} />
        </main>
        <RightPanel studio={studio} />
      </div>

      {dialog === 'new' ? <NewProjectDialog studio={studio} onClose={close} /> : null}
      {dialog === 'projects' ? <ProjectsDialog studio={studio} onClose={close} /> : null}
      {dialog === 'export' ? <ExportDialog studio={studio} onClose={close} /> : null}
      {dialog === 'help' ? <HelpDialog onClose={close} /> : null}
    </div>
  );
}
