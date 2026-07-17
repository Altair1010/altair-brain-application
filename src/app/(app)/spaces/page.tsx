import { SpaceManager } from '@/components/spaces/SpaceManager';

export default function SpacesPage() {
  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b border-border p-4">
        <h1 className="font-heading text-xl font-semibold">Không gian</h1>
      </div>
      <SpaceManager />
    </div>
  );
}
