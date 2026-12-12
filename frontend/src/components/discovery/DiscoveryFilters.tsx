import type {ComponentProps} from "react";
import {ListFilters} from "@/components/proto/ListFilters";
import "./discovery.css";

/** The prototype filter bar for the public libraries: dropdowns and sort on desktop, a bottom sheet on phones. */
export function DiscoveryFilters(props: ComponentProps<typeof ListFilters>) {
  return <div className="discovery-filters"><ListFilters {...props} /></div>;
}
