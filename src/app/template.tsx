// Şablon her sayfa geçişinde yeniden kurulur: içerik yumuşak bir giriş hareketiyle açılır (globals.css `.page-enter`).
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
