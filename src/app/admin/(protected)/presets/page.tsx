import { PresetsManager } from "@/components/admin/presets-manager";
import { listAdminPresets, listAdminSounds } from "@/lib/admin-data";

export const instant = false;

export default async function AdminPresetsPage() {
  const [presets, sounds] = await Promise.all([
    listAdminPresets(),
    listAdminSounds(),
  ]);

  const soundOptions = sounds.map((sound) => ({
    id: sound.id,
    name: sound.name,
    categoryName: sound.categoryName,
  }));

  return <PresetsManager presets={presets} soundOptions={soundOptions} />;
}
