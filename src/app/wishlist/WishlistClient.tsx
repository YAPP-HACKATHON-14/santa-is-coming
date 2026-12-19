"use client";

import Link from "next/link";
import { useState } from "react";
import { ParticipationView, RequestState, secondary } from "@/app/ParticipationView";
import { useParticipationData } from "@/hooks/useParticipation";
import { usePodActivityWrite } from "@/hooks/usePodActivityWrite";
import { getWishlist, saveWishlist, type Wishlist } from "@/lib/api/organization";
import WishlistView from "./WishlistView";

function Editor({ initial, onRefresh }: { initial: Wishlist; onRefresh: () => void }) {
  const [wishlist, setWishlist] = useState(initial);
  const [ids, setIds] = useState(() => initial.items.filter(item => item.selected).map(item => item.id));
  const [saved, setSaved] = useState(false);
  const { submit, busy, retrying, error, clearError } = usePodActivityWrite<Wishlist>();
  const changed = wishlist.items.some(item => item.selected !== ids.includes(item.id));
  const stale = error?.code === "STALE_VERSION" || error?.code === "INVALID_ITEM";

  function onToggle(id: string) {
    if (busy || retrying || stale) return;
    setSaved(false);
    clearError();
    setIds(ids.includes(id) ? ids.filter(value => value !== id) : [...ids, id]);
  }

  async function onSave() {
    if (!changed || stale) return;
    const result = await submit(key => saveWishlist(ids, wishlist.version, key));
    if (result) {
      setWishlist(result);
      setIds(result.items.filter(item => item.selected).map(item => item.id));
      setSaved(true);
    }
  }

  return (
    <WishlistView
      items={wishlist.items.map(item => ({ ...item, selected: ids.includes(item.id) }))}
      count={ids.length} changed={changed} saved={saved} stale={stale}
      busy={busy} error={error} retrying={retrying}
      onToggle={onToggle} onSave={onSave} onRefresh={onRefresh}
    />
  );
}

export default function WishlistClient() {
  const { result, onRetry } = useParticipationData(getWishlist);
  return (
    <ParticipationView title="기관 위시리스트">
      <Link href="/settings" className={secondary}>내 설정으로</Link>
      {result && "data" in result
        ? <Editor initial={result.data} onRefresh={onRetry} />
        : <RequestState error={result?.error} onRetry={onRetry} />}
    </ParticipationView>
  );
}
