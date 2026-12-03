import type { ComponentType, PropsWithChildren, ReactNode } from 'react';
import { ArrowLeft, ArrowRight, ClipboardCheck } from 'lucide-react';
import { Brand } from './brand';
import { steps } from './showcase-steps';
import './showcase.css';

export type TourLink = ComponentType<PropsWithChildren<{
  to: string;
  className?: string;
  'aria-label'?: string;
  'aria-current'?: 'step';
}>>;

interface WalkthroughProps {
  slug: string;
  stepHref: (slug: string) => string;
  home: string;
  brandHome: string;
  Link: TourLink;
  headerLink: ReactNode;
  portfolio?: boolean;
  children?: ReactNode;
}

export function Walkthrough({ slug, stepHref, home, brandHome, Link, headerLink, portfolio, children }: WalkthroughProps) {
  const index = steps.findIndex(step => step.slug === slug);
  const current = steps[index];
  const next = steps[index + 1];
  return <div className="showcase">
    <a className="sc-skip" href="#sc-content" onClick={event => {
      event.preventDefault();
      document.getElementById('sc-content')?.focus();
    }}>Đến nội dung chính</a>
    <header className="sc-header">
      <div><Link to={brandHome} aria-label="Trang chủ Nhịp Club"><Brand /></Link>{headerLink}</div>
      <p><ClipboardCheck size={16} aria-hidden="true" />Dữ liệu mẫu · Không ghi vào hệ thống</p>
    </header>
    <main id="sc-content" tabIndex={-1} className="sc-main">
      {portfolio && <p className="sc-kicker">Demo portfolio</p>}
      {children || <>
        <h1>Một buổi tập ở Nhịp Club</h1>
        {current ? <>
          <div className="sc-layout">
            <nav aria-label="Các bước trải nghiệm">{steps.map(({ slug, role, title, icon: Icon }, i) =>
              <Link key={slug} to={stepHref(slug)} aria-current={index === i ? 'step' : undefined}>
                <Icon size={20} aria-hidden="true" /><span><small>{role}</small>{title}</span>
              </Link>)}</nav>
            <section className="sc-scene" aria-live="polite" aria-atomic="true" aria-labelledby="sc-title">
              <div className="sc-progress" aria-hidden="true">
                <span style={{ transform: 'scaleX(' + (index + 1) / steps.length + ')' }} />
              </div>
              <div className="sc-ticket" key={slug}>
                <p>{current.role} · Bước {index + 1}/{steps.length}</p><h2 id="sc-title">{current.title}</h2>
                <div className="sc-balance"><current.icon size={38} aria-hidden="true" />
                  <div><span>{current.subject}</span><strong>{current.value}</strong></div>
                </div>
              </div>
              <dl key={'details-' + slug}>{current.rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
              <p className="sc-note">{current.note}</p>
            </section>
          </div>
          <div className="sc-controls">
            {(index > 0 || portfolio) && <Link to={index > 0 ? stepHref(steps[index - 1].slug) : home}>
              <ArrowLeft size={17} />Bước trước</Link>}
            <Link className="sc-next" to={next ? stepHref(next.slug) : home}>
              {next ? 'Bước tiếp theo' : 'Xem lại từ đầu'}<ArrowRight size={17} />
            </Link>
          </div>
          {portfolio && !next && <p className="sc-extra"><Link to={stepHref('yoga')}>Thử hàng chờ lớp Yoga →</Link></p>}
        </> : <section><h2>Không tìm thấy bước này</h2><Link className="sc-action" to={home}>Về đầu kịch bản</Link></section>}
      </>}
    </main>
  </div>;
}
