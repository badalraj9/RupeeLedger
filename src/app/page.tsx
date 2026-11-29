import { WorkspaceDock } from "../ui/components/WorkspaceDock";
import { Panel, Stat, TraceTree } from "../ui/components/terminal";

export default function Home() {
  return (
    <>
      <main className="ledger-content grid items-start">
        <Panel title="Salaried household" engraved>
          <dl className="ledger-salary mb-4 rounded-sm bg-paper/50 px-4 py-3 max-[22rem]:mb-3 max-[22rem]:py-2.5 lg:mb-6 lg:px-5 lg:py-3.5">
            <dt className="text-xs font-semibold tracking-[0.09em] text-muted-ink uppercase">Annual salary</dt>
            <dd className="ledger-amount mt-2 text-[clamp(2.5rem,5vw,4rem)]">
              <span aria-hidden="true"><span className="ledger-currency">₹</span>—</span><span className="sr-only">No salary entered</span>
            </dd>
          </dl>
          <TraceTree label="Capital gains">
            <p>
              The tax engine will treat short-term and long-term gains from listed equity separately.
            </p>
          </TraceTree>
          <TraceTree label="Deductions and other income" className="border-t-0">
            <p>
              The tax engine will account for other taxable income and eligible deductions under the selected regime.
            </p>
          </TraceTree>
        </Panel>
        <section aria-labelledby="estimate-title" className="ledger-result min-w-0">
          <h1 id="estimate-title" className="text-xs font-bold tracking-[0.17em] text-plum uppercase md:text-sm">
            Estimated tax
          </h1>
          <Stat announcement="Estimate unavailable"><span className="ledger-currency">₹</span>—</Stat>
          <p className="max-w-[29ch] border-t border-rule pt-3 text-sm leading-relaxed text-muted-ink md:pt-4 md:text-base">
            Tax calculations are unavailable in this build.
          </p>
        </section>
      </main>
      <WorkspaceDock active="Tax" />
    </>
  );
}
