import { SiteShell } from '@/components/SiteShell';

export default function HomePage() {
  // Evaluated on the server when the static page is built; Contact's footer
  // starts from it (so server and client HTML match) and then switches to
  // the visitor's own year.
  return <SiteShell buildYear={new Date().getFullYear()} />;
}
