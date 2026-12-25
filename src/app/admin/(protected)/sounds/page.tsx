import { SoundsManager } from "@/components/admin/sounds-manager";
import { listAdminCategories, listAdminSounds } from "@/lib/admin-data";

export const instant = false;

export default async function AdminSoundsPage() {
  const [categories, sounds] = await Promise.all([
    listAdminCategories(),
    listAdminSounds(),
  ]);

  return <SoundsManager categories={categories} sounds={sounds} />;
}
