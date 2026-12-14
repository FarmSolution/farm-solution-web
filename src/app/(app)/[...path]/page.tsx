import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { farmHref } from "@/lib/farm-href";
import { defaultFarmId } from "@/lib/workspace";

const FARM_SECTIONS = [
  "map",
  "fields",
  "crop-plan",
  "machinery",
  "users",
  "settings",
];

/** Links without a farm, like `/map`, open that page of the account's default farm. */
export default function DefaultFarmPage({
  params,
}: {
  params: Promise<{ path: string[] }>;
}) {
  return (
    <Suspense
      fallback={<p className="m-auto p-6 text-ink-subtle">Opening your farm…</p>}
    >
      <OpenDefaultFarm params={params} />
    </Suspense>
  );
}

async function OpenDefaultFarm({
  params,
}: {
  params: Promise<{ path: string[] }>;
}): Promise<null> {
  const { path } = await params;
  if (!FARM_SECTIONS.includes(path[0]!)) notFound();

  const farmId = await defaultFarmId();
  redirect(farmId ? farmHref(farmId, `/${path.join("/")}`) : "/farms/new");
}
