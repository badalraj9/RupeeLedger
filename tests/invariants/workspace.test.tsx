import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import RootLayout from "../../src/app/layout";
import { generateStaticParams } from "../../src/app/[view]/page";
import Home from "../../src/app/page";
import { advanceDockSpring } from "../../src/ui/components/dockSpring";
import { WorkspaceDock } from "../../src/ui/components/WorkspaceDock";
import { Panel, Stat, Table, TraceTree } from "../../src/ui/components/terminal";

describe("ledger workspace", () => {
  it("keeps the disclaimer, one dock and explicit unavailable states in the shell", () => {
    const html = renderToStaticMarkup(<RootLayout><Home /></RootLayout>);

    expect(html).toContain("NOT TAX ADVICE");
    expect(html.match(/<nav\b/g)).toHaveLength(1);
    expect(html).toContain("No salary entered");
    expect(html.match(/Estimate unavailable/g)).toHaveLength(1);
    expect(html).toMatch(/<p class="[^"]*">Estimate unavailable<\/p>/);
    expect(html).not.toMatch(/<(button|input|select)\b/);
  });

  it("labels a panel with its visible heading", () => {
    const html = renderToStaticMarkup(<Panel title="Salaried household">Annual salary</Panel>);
    const headingId = html.match(/<h2 id="([^"]+)"/)?.[1];

    expect(headingId).toBeDefined();
    expect(html).toContain(`aria-labelledby="${headingId}"`);
    expect(html).toContain("Salaried household</h2>");
  });

  it("limits the engraved treatment to the household card", () => {
    const workspace = renderToStaticMarkup(<Home />);
    const standardPanel = renderToStaticMarkup(<Panel title="Audit">Calculation steps</Panel>);

    expect(workspace.match(/\bledger-household\b/g)).toHaveLength(1);
    expect(standardPanel).not.toContain("ledger-household");
  });

  it("provides a spoken label for an unavailable amount", () => {
    const html = renderToStaticMarkup(<Stat announcement="Estimate unavailable">₹—</Stat>);

    expect(html).toContain('aria-hidden="true">₹—');
    expect(html).toContain('class="sr-only">Estimate unavailable');
  });

  it("labels the table and each column", () => {
    const html = renderToStaticMarkup(
      <Table caption="Tax regimes" columnHeaders={["Component"]}>
        <tr><td>Total</td></tr>
      </Table>,
    );

    expect(html).toContain("Tax regimes</caption>");
    expect(html).toContain('<th scope="col"');
    expect(html).toContain("Component</th>");
  });

  it("uses a native disclosure for calculation steps", () => {
    const html = renderToStaticMarkup(<TraceTree label="See the calculation">Slab tax</TraceTree>);

    expect(html).toContain("<details");
    expect(html).toContain("See the calculation</summary>");
    expect(html).toContain("Slab tax");
  });

  it("uses ledger tabs with decorative state marks for both household disclosures", () => {
    const html = renderToStaticMarkup(<Home />);

    expect(html.match(/class="ledger-disclosure ledger-disclosure-tab /g)).toHaveLength(2);
    expect(html.match(/<span aria-hidden="true" class="ledger-disclosure-seal"/g)).toHaveLength(2);
    expect(html).toMatch(/<summary[^>]*>Capital gains<span/);
    expect(html).toMatch(/<summary[^>]*>Deductions and other income<span/);
  });

  it("links each view, marks the current one, and renders one shared droplet", () => {
    const html = renderToStaticMarkup(<WorkspaceDock active="Harvest" />);

    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toContain('aria-current="page" href="/harvest/"');
    for (const path of ["/", "/harvest/", "/debt/", "/audit/"]) {
      expect(html).toContain(`href="${path}"`);
    }
    expect(html.match(/<a /g)).toHaveLength(4);
    expect(html.match(/class="ledger-dock-drop" aria-hidden="true"/g)).toHaveLength(1);
  });

  it("statically exports the three additional workspace views", () => {
    expect(generateStaticParams()).toEqual([{ view: "harvest" }, { view: "debt" }, { view: "audit" }]);
  });

  it("mounts one dock refraction filter with a local displacement map", () => {
    const html = renderToStaticMarkup(<WorkspaceDock active="Tax" />);

    expect(html.match(/id="workspace-dock-refraction"/g)).toHaveLength(1);
    expect(html).toContain('href="/art/dock-refraction.png"');
    expect(html).toContain('<feDisplacementMap in="SourceGraphic" in2="lens"');
  });
});

describe("dock spring", () => {
  it("reaches the same position and velocity when a frame is subdivided", () => {
    const initial = { position: 0, velocity: 0 };
    const direct = advanceDockSpring(initial, 4, 0.06);
    const subdivided = advanceDockSpring(advanceDockSpring(initial, 4, 0.02), 4, 0.04);

    expect(direct.position).toBeCloseTo(subdivided.position, 10);
    expect(direct.velocity).toBeCloseTo(subdivided.velocity, 10);
  });

  it("keeps its velocity when the target changes and settles back at rest", () => {
    const moving = advanceDockSpring({ position: 0, velocity: 0 }, 4, 0.04);
    const retargeted = advanceDockSpring(moving, -4, 0);
    const settled = advanceDockSpring(retargeted, -4, 1);

    expect(moving.velocity).toBeGreaterThan(0);
    expect(retargeted.position).toBeCloseTo(moving.position, 10);
    expect(retargeted.velocity).toBeCloseTo(moving.velocity, 10);
    expect(settled.position).toBeCloseTo(-4, 6);
    expect(settled.velocity).toBeCloseTo(0, 6);
  });
});
