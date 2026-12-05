export function isDemoLocationEnabled(): boolean {
  return (
    process.env.NEXT_PUBLIC_ENABLE_DEMO_LOCATION === "true" ||
    process.env.ENABLE_DEMO_LOCATION === "true"
  );
}
