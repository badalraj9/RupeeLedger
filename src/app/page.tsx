import { Workspace } from "../ui/components/Workspace";
import { Panel, Stat, TraceTree } from "../ui/components/terminal";

export default function Home() {
  return (
    <Workspace tax={
      <main className="ledger-content grid items-start">
        <Panel title="Salaried household" engraved>
          <dl className="ledger-salary mb-2.5 rounded-sm px-4 py-3 max-[22rem]:mb-2 max-[22rem]:py-2.5 lg:mb-[1.125rem] lg:px-5 lg:py-3.5">
            <dt className="text-xs font-semibold tracking-[0.09em] text-muted-ink uppercase">Annual salary</dt>
            <dd className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2">
              <span className="ledger-amount text-[clamp(2.5rem,5vw,4rem)]" aria-hidden="true"><span className="ledger-currency">₹</span>—</span>
              <span className="ledger-salary-status text-[0.6875rem] leading-tight text-muted-ink">No salary entered</span>
            </dd>
          </dl>
          <TraceTree label="Capital gains" indexTab>
            <p>
              The tax engine will treat short-term and long-term gains from listed equity separately.
            </p>
          </TraceTree>
          <TraceTree label="Deductions and other income" indexTab>
            <p>
              The tax engine will account for other taxable income and eligible deductions under the selected regime.
            </p>
          </TraceTree>
        </Panel>
        <section aria-labelledby="estimate-title" className="ledger-result min-w-0">
          <h1 id="estimate-title" className="text-xs font-bold tracking-[0.17em] text-plum uppercase md:text-sm">
            Estimated tax
          </h1>
          <Stat><span aria-hidden="true"><span className="ledger-currency">₹</span>—</span></Stat>
          <p className="text-xs leading-normal text-muted-ink md:text-sm">
            Estimate unavailable
          </p>
        </section>
      </main>
    } />
  );
}
