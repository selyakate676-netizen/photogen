import { createClient } from '@/utils/supabase/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import dashboardStyles from '../../dashboard.module.css';
import { resultImageUrls } from '@/lib/photoshoots/api';
import AnalyticsEvent from '@/components/AnalyticsEvent';
import TrackedDownloadLink from '@/components/TrackedDownloadLink';
import { attributionAnalyticsParams, sanitizeAttributionSnapshot } from '@/lib/marketingAttribution';

export default async function ResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return redirect('/login');
  }

  // Получаем данные о фотосессии
  const { data: photoshoot } = await supabase
    .from('photoshoots')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single();

  if (!photoshoot || photoshoot.status !== 'completed') {
    return redirect('/dashboard');
  }

  const resultImages = await resultImageUrls(
    photoshoot.id,
    Array.isArray(photoshoot.result_images)
      ? photoshoot.result_images.filter((image: unknown): image is string => typeof image === 'string')
      : [],
  );

  return (
    <>
      <AnalyticsEvent
        goal="generation_completed"
        dedupeKey={`generation-completed:${photoshoot.id}`}
        params={{
          package_slug: photoshoot.style_id,
          requested_images_count: photoshoot.result_images?.length ?? 0,
          order_status: photoshoot.status,
          lifecycle_status: photoshoot.status,
          source_page: 'result',
          ...attributionAnalyticsParams(sanitizeAttributionSnapshot(photoshoot.attribution_snapshot)),
        }}
      />
      <AnalyticsEvent
        goal="generation_result_view"
        params={{
          package_slug: photoshoot.style_id,
          requested_images_count: photoshoot.result_images?.length ?? 0,
          order_status: photoshoot.status,
          lifecycle_status: photoshoot.status,
          source_page: 'result',
          ...attributionAnalyticsParams(sanitizeAttributionSnapshot(photoshoot.attribution_snapshot)),
        }}
      />
      <Navbar />
      <main className={dashboardStyles.wrapper} style={{ paddingBottom: 'var(--space-4xl)'}}>
        <div className={dashboardStyles.container}>
          <div className={dashboardStyles.header}>
             <Link href="/dashboard" style={{ color: 'var(--text-on-dark-secondary)', textDecoration: 'none' }}>
               ← Вернуться в дашборд
             </Link>
             <h1 style={{ marginTop: 'var(--space-md)', fontSize: 'var(--font-size-2xl)' }}>
               Твои результаты ✨
             </h1>
          </div>
          
          <div style={{ marginTop: 'var(--space-xl)' }}>
             <p style={{ color: 'var(--text-on-dark-secondary)', marginBottom: 'var(--space-xl)' }}>
                Стиль: <strong style={{color: 'var(--text-on-dark)', textTransform: 'capitalize'}}>{photoshoot.style_id}</strong>
             </p>

            <div style={{
               display: 'grid',
               gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
               gap: 'var(--space-lg)'
            }}>
               {resultImages.map((image, index) => (
                  <div key={index} style={{
                     borderRadius: 'var(--radius-lg)',
                     overflow: 'hidden',
                     border: '1px solid var(--border-dark)',
                     position: 'relative',
                     aspectRatio: '3/4'
                  }}>
                     {/* eslint-disable-next-line @next/next/no-img-element */}
                     <img
                        src={image}
                        alt={`Result ${index + 1}`} 
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                     />
                     <div style={{
                         position: 'absolute',
                         bottom: 0,
                         left: 0,
                         right: 0,
                         padding: '1rem',
                         background: 'linear-gradient(to top, rgba(0,0,0,0.8), transparent)',
                         display: 'flex',
                         justifyContent: 'center'
                     }}>
                        <TrackedDownloadLink
                          href={image}
                          download={`ai-portrait-${index + 1}.jpg`} 
                          target="_blank" 
                          rel="noreferrer"
                          analyticsParams={{ package_slug: photoshoot.style_id, source_page: 'result' }}
                          className="btn btn-primary btn-sm"
                        >
                          ⬇ Скачать HD
                        </TrackedDownloadLink>
                     </div>
                  </div>
               ))}
               
               {resultImages.length === 0 && (
                   <div className={dashboardStyles.emptyState} style={{ gridColumn: '1 / -1' }}>
                       <p role="status">Сохранённые фотографии недоступны. История заказа сохранена. Для новой фотосессии создайте новую персону и загрузите исходные фотографии заново.</p>
                       <Link href="/account/profile">Перейти к персонам</Link>
                   </div>
               )}
               {resultImages.length > 0 && resultImages.length < (photoshoot.result_images?.length ?? 0) && (
                 <p role="status">Часть сохранённых фотографий недоступна. Доступные результаты и история заказа сохранены.</p>
               )}
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
