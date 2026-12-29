import { code, kind, type Route } from "./network";

export default function Badge({ route }: { route: Route }) {
  return (
    <span className={"badge " + kind(route).toLowerCase()}>{code(route)}</span>
  );
}
