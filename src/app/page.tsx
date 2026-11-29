import { WorkspaceDock } from "../ui/components/WorkspaceDock";
import { Panel, Stat, TraceTree } from "../ui/components/terminal";

export default function Home() {
  return (
    <>
      <main className="ledger-content grid items-start gap-8 pt-8 md:grid-cols-[minmax(0,4.3fr)_minmax(0,5.7fr)] md:gap-8 md:pt-8 lg:gap-12 lg:pt-11">
        <Panel title="Salaried household" className="md:row-start-1">
          <dl className="my-4 rounded-lg border-4 border-double border-plum/55 px-4 py-3 sm:px-5">
            <dt className="font-medium">Annual salary</dt>
            <dd className="mt-1 font-ledger text-[clamp(2.25rem,5vw,4.25rem)] leading-none text-plum">
              <span aria-hidden="true">₹—</span><span className="sr-only">No salary entered</span>
            </dd>
          </dl>
          <TraceTree label="Capital gains">
            <p className="text-sm leading-relaxed text-muted-ink">
              The estimate considers gains from listed equity, with separate treatment for short-term and long-term gains.
            </p>
          </TraceTree>
          <TraceTree label="Deductions and other income" className="border-t-0">
            <p className="text-sm leading-relaxed text-muted-ink">
              Other taxable income, eligible deductions, and the selected regime affect the estimate.
            </p>
          </TraceTree>
        </Panel>
        <section aria-labelledby="estimate-title" className="ledger-result min-w-0 pb-4 md:col-start-2 md:row-start-1 md:pt-6 lg:pt-10">
          <h1 id="estimate-title" className="text-sm font-semibold tracking-[0.14em] text-plum uppercase">
            Estimated tax
          </h1>
          <Stat announcement="Estimate unavailable">₹—</Stat>
          <p className="max-w-[38ch] border-t border-rule pt-4 text-base leading-relaxed text-muted-ink sm:text-lg">
            Tax calculations are unavailable in this build.
          </p>
        </section>
      </main>
      <WorkspaceDock active="Tax" />
    </>
  );
}
