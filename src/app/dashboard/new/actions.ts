'use server';
import { logSafeError } from "@/lib/safe-error-log";


import { revalidatePath } from 'next/cache';
import { getPhotoPack } from '@/lib/photoPacks';
import { authenticatedDb } from '@/lib/personas/api';
import { sanitizeAttributionSnapshot, type AttributionSnapshot } from '@/lib/marketingAttribution';
import { REQUIRED_ORDER_CONSENTS } from '@/lib/legal/consents';
import { requireCurrentConsents } from '@/lib/legal/server';
import { requireAvailableReferences } from '@/lib/storage-availability';

type CreatePhotoshootProps = {
  personaId: string;
  styleId: string;
  attribution?: AttributionSnapshot | null;
};

export async function createPhotoshoot({ personaId, styleId, attribution }: CreatePhotoshootProps) {
  const { db, user } = await authenticatedDb();
  if (!user) return { error: 'Нужно войти в систему', status: 401 };
  try {
    await requireCurrentConsents(db, user.id, REQUIRED_ORDER_CONSENTS);
  } catch {
    return { error: 'Подтвердите актуальные юридические согласия', status: 403 };
  }
  if (!personaId) return { error: 'Выберите Persona для фотосессии', status: 400 };

  const pack = getPhotoPack(styleId);
  if (!pack) return { error: 'Фотопак не найден', status: 400 };

  const { data: persona } = await db
    .from('personas')
    .select('gender,eye_color,height,weight')
    .eq('id', personaId)
    .single();

  if (!persona) return { error: 'Persona не найдена. Выберите её заново', status: 404 };

  const { data: photos, error: photoError } = await db.from('persona_photos')
    .select('storage_path').eq('persona_id', personaId);
  if (photoError) return { error: 'Не удалось проверить фотографии. Попробуйте позже.', status: 503 };
  try {
    await requireAvailableReferences((photos ?? []).map((photo: { storage_path: string }) => photo.storage_path));
  } catch (error) {
    if (error instanceof Error && error.message === 'STORAGE_CHECK_UNAVAILABLE') {
      return { error: 'Не удалось проверить хранилище. Попробуйте позже.', status: 503 };
    }
    return { error: 'Исходные фотографии недоступны. Создайте новую персону и загрузите фотографии заново.', status: 409 };
  }

  const { data, error } = await db.rpc('create_photoshoot_with_persona', {
    p_persona_id: personaId,
    p_style_id: pack.id,
    p_images: [],
    p_gender: persona.gender === 'man' ? 'man' : 'woman',
    p_body_type: 'average',
    p_eye_color: persona.eye_color ?? '',
    // Persona does not store hair color yet; keep it unknown instead of inventing a default.
    p_hair_color: '',
    p_height_cm: persona.height,
    p_weight_kg: persona.weight,
    p_height_class: null,
    p_body_shape: null,
    p_body_build: null,
    p_requested_images_count: pack.photoCount,
    p_package_snapshot: {
      id: pack.id,
      slug: pack.slug,
      name: pack.title,
      price_crystals: pack.priceCrystals,
      price_rub: pack.priceRub,
    },
    p_attribution_snapshot: sanitizeAttributionSnapshot(attribution),
  }).single();

  if (error) {
    logSafeError("photoshoot_create", error);
    if (error.code === 'P0002' || error.message.includes('PERSONA_NOT_FOUND')) {
      return { error: 'Persona не найдена. Выберите её заново', status: 404 };
    }
    if (error.message.includes('PERSONA_NOT_ACTIVE')) {
      return { error: 'Выбранная Persona ещё не готова к фотосессии', status: 409 };
    }
    if (error.message.includes('PERSONA_HAS_NO_PHOTOS')) {
      return { error: 'Добавьте хотя бы одну фотографию Persona', status: 409 };
    }
    return { error: 'Не удалось создать фотосессию', status: 500 };
  }

  revalidatePath('/account/generated');
  return { success: true, data };
}
