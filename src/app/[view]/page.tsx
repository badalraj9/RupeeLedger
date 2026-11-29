import Home from "../page";
import { workspaceViews } from "../../ui/components/workspaceViews";

export const dynamicParams = false;

export function generateStaticParams() {
  return workspaceViews.slice(1).map(({ path }) => ({ view: path.slice(1, -1) }));
}

export default Home;
