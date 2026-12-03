import { useEffect, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowRight, Ticket } from 'lucide-react';
import { Walkthrough, type TourLink } from './walkthrough';
import { steps } from './showcase-steps';
import './static-showcase.css';
import './motion.css';

const Link: TourLink = ({ to, ...props }) => <a href={to} {...props} />;
const stepHref = (slug: string) => '#/' + slug;
const home = stepHref('');
const subscribe = (notify: () => void) => {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
};
const readHash = () => window.location.hash;

const yoga = [
  { slug: 'yoga', title: 'Lớp Yoga đã đầy', note: 'An đang giữ chỗ duy nhất. Minh có thẻ gym tháng với quyền lớp nhóm và có thể đăng ký chờ.', action: 'Vào hàng chờ' },
  { slug: 'yoga/cho', title: 'Minh đứng đầu hàng chờ', note: 'Minh đang chờ theo thứ tự đăng ký. Thử tình huống An hủy chỗ trước giờ học.', action: 'Minh họa An hủy chỗ' },
  { slug: 'yoga/giu-suat', title: 'Một suất giữ trong 10 phút', note: 'An vừa hủy. Minh được mời trước và cần xác nhận trong thời gian giữ suất.', action: 'Nhận suất' },
  { slug: 'yoga/da-nhan', title: 'Minh đã nhận suất Yoga', note: 'Chỗ của An chuyển sang Minh trong ví dụ này. Sĩ số vẫn là một người. Gói PT của An giữ nguyên.', action: 'Xem lại từ đầu' },
];

function Introduction() {
  return <div className="sc-intro">
    <div><h1>Một buổi tập ở Nhịp Club</h1>
      <p>Nhịp Club giúp phòng gym quản lý gói tập, lượt vào cửa và buổi PT. Theo chân An từ lúc đến quầy đến khi quản lý đối chiếu tiền công của huấn luyện viên.</p>
      <Link className="sc-action" to={stepHref(steps[0].slug)}>Bắt đầu demo <ArrowRight size={18} /></Link>
    </div>
    <aside className="sc-pass" aria-label="Lịch hẹn mẫu">
      <div><Ticket aria-hidden="true" /><span>Lịch hẹn của An</span></div>
      <h2>PT cá nhân</h2><p>08:00 – 09:00</p>
      <dl><div><dt>Huấn luyện viên</dt><dd>Hà Trần</dd></div><div><dt>Số dư đầu buổi</dt><dd>10/10 buổi</dd></div></dl>
    </aside>
  </div>;
}

function StaticShowcase() {
  const hash = useSyncExternalStore(subscribe, readHash);
  const slug = hash.startsWith('#/') ? hash.slice(2) : hash;
  const yogaIndex = yoga.findIndex(state => state.slug === slug);
  const state = yoga[yogaIndex];
  useEffect(() => {
    document.title = [steps.find(step => step.slug === slug)?.title || state?.title || (slug ? 'Không tìm thấy bước' : 'Demo portfolio'), 'Nhịp Club'].join(' · ');
  }, [slug, state]);
  useEffect(() => {
    const focusContent = () => document.getElementById('sc-content')?.focus();
    window.addEventListener('hashchange', focusContent);
    return () => window.removeEventListener('hashchange', focusContent);
  }, []);
  return <Walkthrough slug={slug} stepHref={stepHref} home={home} brandHome={home} Link={Link} portfolio
    headerLink={<a href="https://github.com/Phuoc1234565/Fitness-Club-PT-ERP">GitHub ↗</a>}>
    {!slug ? <Introduction /> : state ? <section className="sc-yoga">
      <h1>Hàng chờ lớp Yoga</h1>
      <div className="sc-scene" key={slug}><div className="sc-ticket"><p>Lớp nhóm · {yogaIndex + 1}/{yoga.length}</p><h2>{state.title}</h2></div>
        <p className="sc-note">{state.note}</p></div>
      <div className="sc-controls">
        <Link to={stepHref(yoga[yogaIndex - 1]?.slug || 'tien-cong')}>← Bước trước</Link>
        <Link className="sc-next" to={stepHref(yoga[yogaIndex + 1]?.slug || '')}>{state.action}</Link>
      </div>
    </section> : undefined}
  </Walkthrough>;
}

createRoot(document.getElementById('root')!).render(<StaticShowcase />);
