"use client";

import { useState } from "react";
import { exampleItems } from "@/lib/example-items";
import OrganizationDemoView from "./OrganizationDemoView";

// Isolated, unsaved exercise. Never load a membership or call the real editor.
const initial = exampleItems.slice(0, 2).map(item => item.id);

export default function OrganizationDemoClient() {
  const [selected, setSelected] = useState(initial);
  const items = exampleItems.map(item => ({ ...item, selected: selected.includes(item.id) }));

  function toggle(id: string) {
    setSelected(ids => ids.includes(id) ? ids.filter(value => value !== id) : [...ids, id]);
  }

  return <OrganizationDemoView items={items} onToggle={toggle} onReset={() => setSelected(initial)} />;
}
