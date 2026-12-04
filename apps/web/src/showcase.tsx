import { Link, useParams } from 'react-router-dom';
import { Walkthrough } from './walkthrough';

export default function Showcase() {
  const slug = useParams()['*'] || 'goi-tap';
  return <Walkthrough slug={slug} stepHref={step => '/demo/' + step}
    home="/demo" brandHome="/" Link={Link}
    headerLink={<Link to="/dang-nhap">Đăng nhập riêng →</Link>} />;
}
