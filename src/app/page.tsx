import { WorkspaceDock } from "../ui/components/WorkspaceDock";
import { Panel, Stat } from "../ui/components/terminal";

export default function Home() {
  return (
    <>
      <main className="ledger-content grid gap-8 pt-8 md:grid-cols-[minmax(0,4fr)_minmax(0,6fr)] md:gap-9 md:pt-10 lg:gap-12 lg:pt-14">
        <Panel title="Salaried household" className="md:row-start-1">
          <dl className="divide-y divide-rule text-base">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 py-4">
              <dt>Annual salary</dt>
              <dd className="text-sm text-muted-ink">Unavailable</dd>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 py-4">
              <dt>Capital gains</dt>
              <dd className="text-sm text-muted-ink">Unavailable</dd>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 py-4">
              <dt>Deductions</dt>
              <dd className="text-sm text-muted-ink">Unavailable</dd>
            </div>
          </dl>
        </Panel>
        <section aria-labelledby="estimate-title" className="ledger-result min-w-0 pb-4 md:col-start-2 md:row-start-1 lg:pt-4">
          <h1 id="estimate-title" className="text-sm font-semibold tracking-[0.14em] text-plum uppercase">
            Estimated tax
          </h1>
          <Stat announcement="Estimate unavailable">₹—</Stat>
          <p className="max-w-[38ch] border-t border-rule pt-4 text-base leading-relaxed text-muted-ink sm:text-lg">
            A tax estimate will appear here once calculations are available.
          </p>
        </section>
      </main>
      <WorkspaceDock active="Tax" />
    </>
  );
}
