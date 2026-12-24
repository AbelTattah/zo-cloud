export function Logo({
  variant = "on-light",
  className = "h-10 w-auto",
}: {
  /** Surface the logo sits on: "on-light" uses ink lettering, "on-dark" uses white lettering. */
  variant?: "on-light" | "on-dark";
  className?: string;
}) {
  const src = variant === "on-dark" ? "/brand/tattah-cloud-dark.png" : "/brand/tattah-cloud.png";
  return <img src={src} alt="Tattah Cloud" className={className} />;
}
