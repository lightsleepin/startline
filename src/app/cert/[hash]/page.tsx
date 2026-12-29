import { CheckCircle2, Download } from "lucide-react";

export default async function CertificateVerifyPage(props: {
  params: Promise<{ hash: string }>;
}) {
  const { hash } = await props.params;

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <div className="rounded-2xl border border-hairline bg-surface p-8 shadow-[var(--shadow-card)]">
        <div className="inline-flex items-center gap-2 font-data text-xs font-semibold text-[var(--status-open)]">
          <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
          <span>AUTHENTIC STARTLINE FINISHER CERTIFICATE</span>
        </div>

        <h1 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.025em] text-ink">
          Aarav Negi
        </h1>
        <p className="mt-1 text-base text-ink-muted">
          Dehradun Foothills Half Marathon · 21.1K Half Marathon
        </p>

        <dl className="mt-6 grid grid-cols-2 gap-4 rounded-xl border border-hairline bg-canvas p-5 font-data text-xs sm:grid-cols-4">
          <div>
            <dt className="text-ink-muted">BIB</dt>
            <dd className="mt-1 text-sm font-bold text-ink">21-1042</dd>
          </div>
          <div>
            <dt className="text-ink-muted">NET TIME</dt>
            <dd className="mt-1 text-sm font-bold text-ink">01:44:28</dd>
          </div>
          <div>
            <dt className="text-ink-muted">RANK</dt>
            <dd className="mt-1 text-sm font-bold text-accent">#18</dd>
          </div>
          <div>
            <dt className="text-ink-muted">HASH</dt>
            <dd className="mt-1 truncate text-sm font-bold text-ink">{hash}</dd>
          </div>
        </dl>

        <a
          href={`/api/certificates/${hash}/pdf`}
          target="_blank"
          rel="noreferrer"
          className="mt-6 inline-flex h-11 items-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-white hover:bg-accent-hover"
        >
          <Download className="h-4 w-4" strokeWidth={1.75} />
          <span>Download Official PDF Certificate</span>
        </a>
      </div>
    </div>
  );
}
