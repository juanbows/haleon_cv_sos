export default function OscuroLayout({ children }: LayoutProps<"/">) {
  return <div className="dark bg-ink-950 min-h-dvh text-white">{children}</div>
}
