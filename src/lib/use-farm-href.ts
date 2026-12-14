"use client";

import { useParams } from "next/navigation";

import { farmHref } from "@/lib/farm-href";

/** Builds links to other pages of the farm the current URL names. */
export function useFarmHref() {
  const { farm } = useParams<{ farm: string }>();
  return (path: string) => farmHref(farm, path);
}
