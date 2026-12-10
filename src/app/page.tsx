import React from "react";
import { StorefrontClient } from "@/components/StorefrontClient";
import { getPublicDealershipData } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { vehicles, settings } = await getPublicDealershipData();

  return <StorefrontClient vehicles={vehicles} settings={settings} />;
}
