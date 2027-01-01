// @ts-nocheck
import { parseCustomKit } from '../../../shared/career/customKit'
import { loadWardrobeOverrides } from '../components/career/DriverViewer'
import { api } from './api'
export async function refreshCustomKit() {
  const next = parseCustomKit(await api?.wardrobe?.catalog?.().catch(() => null));
  await loadWardrobeOverrides().catch(() => 0);
  return next;
}
