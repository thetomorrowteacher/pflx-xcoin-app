import RoleGuard from "../components/RoleGuard";

// The separate "PFLX Coach" assistant (PlayerAssistant) is retired (Ennis, 18 Dec 2026:
// "There shouldn't be separate AI helpers. X-Bot should have all features.").
// X-Bot in the PFLX shell now carries its chips: X-Tracker, Prioritize, Deadlines, How to level up.
export default function PlayerLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <RoleGuard />
      {children}
    </>
  );
}
